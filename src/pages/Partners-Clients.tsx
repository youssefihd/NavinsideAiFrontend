// FILE: src/pages/Partners-Clients.tsx
// GOAL: Production-ready Clients page for Navinside AI (3PL). No new deps.
// - Top card: Company + Address + A/R (accounting) details
// - Contacts: dynamic list (add/remove) with first/last/email/phone
// - Rating + comments: quick qualitative assessment w/ feed
// - History table: previous loads (Load ID, Shipper, Consignee, Profit) with:
//      • Eye icon -> new-tab load view
//      • File icon -> documents dialog (Invoice, POD, BOL, Confirmation)
// DESIGN: Clean logistics aesthetic, readable at a glance, strong contrast,
//         sensible spacing, subtle glass accents to match the Partners shell.
// INTEGRATION: Wire `handleSave` and `fetch` stubs to your Spring backend later.

import React, { useMemo, useState, useEffect } from "react";
import api from "@/lib/axios";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, FileText, MapPin, Plus, Star, Save, Search, Truck } from "lucide-react";
import AutocompleteInput from "@/components/common/AutocompleteInput";

type Contact = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  languages: string[];
  birthday: string;
  rating: number;
};

type Company = {
  name: string;
  phone: string;
  email: string;
  website: string;
  city: string;
  address1: string;
  address2?: string;
  province: string;
  postalCode: string;
  country: string;
  arContactName: string;
  arEmail: string;
  arPhone: string;
  paymentTerms: string;
  companyRating: number;
  companyRatingComment: string;
  roles: { shipper: boolean; consignee: boolean };
};

const buildDefaultCompany = (): Company => ({
  name: "",
  phone: "",
  email: "",
  website: "",
  city: "",
  address1: "",
  address2: "",
  province: "",
  postalCode: "",
  country: "Canada",
  arContactName: "",
  arEmail: "",
  arPhone: "",
  paymentTerms: "",
  companyRating: 0,
  companyRatingComment: "",
  roles: { shipper: false, consignee: false },
});
type ClientDTO = {
  id: number;
  clientCompanyemail?: string;
  clientCompanyphone?: string;
  clientCompanyaddress?: string;
  clientCompanycontact?: string;
  clientCompanycity?: string;
  clientCompanypostalCode?: string;
  clientCompanycountry?: string;
  clientCompanyprovince?: string;
  clientCompanywebsite?: string;
  clientCompanyName?: string;
  arContactName?: string;
  arEmail?: string;
  arPhone?: string;
  paymentTerms?: string;
  contactFullname?: string;
  contactRole?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactLanguage?: string;
  contactBirthday?: string;
  contactRating?: number;
  companyRating?: number;
  companyRatingComment?: string;
};

type SuggestionItem = { id: number; label: string };

const normalizeCountry = (raw?: string | null): "Canada" | "USA" | "" => {
  const v = (raw ?? "").trim().toUpperCase();
  if (["CANADA", "CA"].includes(v)) return "Canada";
  if (["USA", "US", "UNITED STATES", "UNITED STATES OF AMERICA"].includes(v)) return "USA";
  return "";
};

const normalizeProvince = (raw?: string | null) => (raw ?? "").trim();
type LoadRow = {
  id: string; // loadId
  shipper: string;
  consignee: string;
  profit: number; // cents or dollars; here we’ll treat as dollars
  dateISO: string;
};

type Comment = {
  id: string;
  author: string; // e.g., company user
  company: string;
  rating: number;
  atISO: string;
  text: string;
};

type ClientFormSnapshot = {
  company: Company;
  contacts: Contact[];
  rating: number;
};


const buildBlankSearchCompany = (): Company => ({
  ...buildDefaultCompany(),
  country: "",
});

const buildContact = (): Contact => ({
  id: uid("c"),
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  languages: [] as string[],
  birthday: "",
  rating: 0,
});

const cloneContact = (contact: Contact): Contact => ({
  ...contact,
  languages: [...contact.languages],
});

const formatUsPhoneInput = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const withoutCountry = digits.startsWith("1") ? digits.slice(1) : digits;
  const capped = withoutCountry.slice(0, 10);
  const area = capped.slice(0, 3);
  const middle = capped.slice(3, 6);
  const last = capped.slice(6, 10);
  let formatted = "+1";
  if (area) {
    formatted += ` (${area}${area.length === 3 ? ")" : ""}`;
  }
  if (middle) {
    formatted += area.length === 3 ? ` ${middle}` : middle;
  }
  if (last) {
    formatted += `-${last}`;
  }
  return formatted;
};

const splitCompanyLocation = (value: string) => {
  const [company, location] = value.split(" - ");
  return {
    company: (company || value).trim(),
    location: (location || "").trim(),
  };
};

const truckLoaderCSS = `
@keyframes roadSlide { to { transform: translateX(-40px); } }
@keyframes suspension { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
.truck-road {
  width: 240px; height: 6px; border-radius: 9999px;
  background: #e2e8f0; position: relative; overflow: hidden;
  box-shadow: inset 0 1px 2px rgba(2,6,23,0.08);
}
.truck-road::after {
  content:""; position:absolute; inset:0;
  background: repeating-linear-gradient(90deg, transparent 0 26px, #ffffff 26px 36px);
  opacity: .9; animation: roadSlide .9s linear infinite;
}
.truck-bob { animation: suspension 1.1s ease-in-out infinite; }
`;

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function dollars(n: number) {
  try {
    return n.toLocaleString(undefined, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    });
  } catch {
    return `$${n.toFixed(2)}`;
  }
}

const mockLoads: LoadRow[] = [
  {
    id: "NI-10293",
    shipper: "Acme Foods - Chicago, IL",
    consignee: "FreshMart DC - Toronto, ON",
    profit: 548.25,
    dateISO: "2025-11-01",
  },
  {
    id: "NI-10212",
    shipper: "Maple Packing - Montreal, QC",
    consignee: "Cost-Plus DC - Boston, MA",
    profit: 421.0,
    dateISO: "2025-10-21",
  },
  {
    id: "NI-10177",
    shipper: "Green Farms - Waterloo, ON",
    consignee: "City Grocers - Buffalo, NY",
    profit: 389.5,
    dateISO: "2025-10-10",
  },
];

const mockDocs = ["Invoice", "POD", "Bill of Lading", "Load Confirmation"];

export default function PartnersClients() {
  /* ---------------------------------
    Company + A/R state
  ---------------------------------- */
  const [company, setCompany] = useState<Company>(() => buildDefaultCompany());
const companyId = localStorage.getItem("companyId") || "";

const [clientQuery, setClientQuery] = useState("");
const [clientSuggestions, setClientSuggestions] = useState<SuggestionItem[]>([]);
const [clientOpen, setClientOpen] = useState(false);
const [clientLoading, setClientLoading] = useState(false);
const [selectedClient, setSelectedClient] = useState<SuggestionItem | null>(null);


const loadClientDetailsAndAutofill = async (id: number) => {
  if (!companyId) return;

  const res = await api.get<ClientDTO>(`/api/clients/${id}`, { params: { companyId } });
  const dto = res.data;

  const normalizedCountry = normalizeCountry(dto.clientCompanycountry);

  setCompany((c) => ({
    ...c,
    name: dto.clientCompanyName ?? c.name,
    phone: dto.clientCompanyphone ?? c.phone,
    email: dto.clientCompanyemail ?? c.email,
    website: dto.clientCompanywebsite ?? c.website,
    city: dto.clientCompanycity ?? c.city,
    address1: dto.clientCompanyaddress ?? c.address1,
    country: (normalizedCountry || c.country) as any,
    province: normalizeProvince(dto.clientCompanyprovince) || c.province,
    postalCode: dto.clientCompanypostalCode ?? c.postalCode,
    arContactName: dto.arContactName ?? c.arContactName,
    arEmail: dto.arEmail ?? c.arEmail,
    arPhone: dto.arPhone ?? c.arPhone,
    paymentTerms: dto.paymentTerms ?? c.paymentTerms,
    companyRating: dto.companyRating ?? c.companyRating,
    companyRatingComment: dto.companyRatingComment ?? c.companyRatingComment,
  }));

  // Autofill contact fields if available
  if (dto.contactFullname || dto.contactEmail || dto.contactPhone) {
    setContacts((prevContacts) => {
      const newContact: Contact = {
        id: uid("c"),
        firstName: dto.contactFullname ?? "",
        lastName: dto.contactRole ?? "",
        email: dto.contactEmail ?? "",
        phone: dto.contactPhone ?? "",
        languages: dto.contactLanguage ? [dto.contactLanguage] : [],
        birthday: dto.contactBirthday ?? "",
        rating: dto.contactRating ?? 0,
      };
      // Replace first contact if it's empty, otherwise add new
      if (prevContacts.length === 1 && !prevContacts[0].firstName && !prevContacts[0].email) {
        return [newContact];
      }
      return [...prevContacts, newContact];
    });
  }

  // Add rating comment if exists
  if (dto.companyRatingComment) {
    setComments((prev) => [
      {
        id: uid("cm"),
        author: "System",
        company: dto.clientCompanyName ?? "",
        rating: dto.companyRating ?? 0,
        atISO: new Date().toISOString(),
        text: dto.companyRatingComment,
      },
      ...prev,
    ]);
  }

  setClientOpen(false);
};

  /* ---------------------------------
    Contacts (dynamic list)
  ---------------------------------- */
  const LANGUAGES = ["English", "Mandarin", "Spanish", "Arabic", "French", "Hindi"];
  const fieldControlClass =
    "h-11 w-full rounded-xl border border-slate-200/70 bg-white/95 px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-sky-100";
  const [contacts, setContacts] = useState<Contact[]>(() => [buildContact()]);
  const [searchMode, setSearchMode] = useState(false);
  const searchSnapshotRef = React.useRef<ClientFormSnapshot | null>(null);
  const [activeLanguageContact, setActiveLanguageContact] = useState<string | null>(null);
  const languageFieldRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const [hoverShipper, setHoverShipper] = useState<string | null>(null);
  const [hoverConsignee, setHoverConsignee] = useState<string | null>(null);

  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<"shipper" | "consignee" | null>(null);
useEffect(() => {
  const q = clientQuery.trim();
  if (!companyId || q.length < 1) {
    setClientSuggestions([]);
    return;
  }

  const t = setTimeout(async () => {
    try {
      setClientLoading(true);
      const res = await api.get<ClientDTO[]>("/api/clients/suggest", {
        params: { companyId, q, limit: 10 },
      });

      setClientSuggestions(
        (res.data ?? [])
          .filter((x) => x?.id != null)
          .map((c) => ({ id: c.id!, label: c.clientCompanyName || c.name || "" }))
          .filter((x) => x.label.trim().length > 0)
      );
    } catch {
      setClientSuggestions([]);
    } finally {
      setClientLoading(false);
    }
  }, 250);

  return () => clearTimeout(t);
}, [clientQuery, companyId]);

  React.useEffect(() => {
    if (!activeLanguageContact) return;
    const closeOnClickOutside = (event: MouseEvent) => {
      const field = languageFieldRefs.current[activeLanguageContact];
      if (field && !field.contains(event.target as Node)) {
        setActiveLanguageContact(null);
      }
    };
    document.addEventListener("mousedown", closeOnClickOutside);
    return () => document.removeEventListener("mousedown", closeOnClickOutside);
  }, [activeLanguageContact]);

  /* ---------------------------------
    Rating + comments
  ---------------------------------- */
  const [comments, setComments] = useState<Comment[]>([
    {
      id: uid("cm"),
      company: "Aurora Produce Group",
      author: "Lena M.",
      rating: 5,
      atISO: "2025-10-29T14:25:00Z",
      text: "On-time payer. Prefers email invoices by Friday EOD.",
    },
    {
      id: uid("cm"),
      company: "Summit Cold Chain",
      author: "Andre M.",
      rating: 4,
      atISO: "2025-10-12T10:05:00Z",
      text: "Requests PODs in the same email as invoices. Flexible dock as long as carrier calls ahead.",
    },
    {
      id: uid("cm"),
      company: "Greenleaf Organics",
      author: "Priya D.",
      rating: 3,
      atISO: "2025-09-18T08:40:00Z",
      text: "Payments slowed during Q3. Currently back on 35-day terms. Weekend pickup windows available.",
    },
  ]);
  const [draftCompanyRatingComment, setDraftCompanyRatingComment] = useState("");

  /* ---------------------------------
    Load dialogs (only docs)
  ---------------------------------- */
  const [viewLoadId, setViewLoadId] = useState<string | null>(null);
  const [docsLoadId, setDocsLoadId] = useState<string | null>(null);
  const [loadFrameLoaded, setLoadFrameLoaded] = useState(false);

  const loadFrameRef = React.useRef<HTMLIFrameElement | null>(null);
  const dialogTitleRef = React.useRef<HTMLHeadingElement | null>(null);
  const lastFocusedRef = React.useRef<HTMLElement | null>(null);

  const injectLoadEmbedCSS = React.useCallback(() => {
    // Leaving this unused injection code in case you want to re-enable embed later.
    const iframe = loadFrameRef.current;
    const doc = iframe?.contentDocument || iframe?.contentWindow?.document;
    if (!doc) return;

    doc.documentElement.setAttribute("data-embed", "1");
    if (!doc.getElementById("embed-hide-chrome")) {
      const style = doc.createElement("style");
      style.id = "embed-hide-chrome";
      style.textContent = `
        html[data-embed] header,
        html[data-embed] nav,
        html[data-embed] aside,
        html[data-embed] [data-app-chrome="topbar"],
        html[data-embed] [data-app-chrome="sidebar"],
        html[data-embed] .app-topbar,
        html[data-embed] .app-sidebar {
          display: none !important;
        }
        html[data-embed] main,
        html[data-embed] #root,
        html[data-embed] .content,
        html[data-embed] [data-app-content],
        html[data-embed] body {
          margin: 0 !important;
          padding: 0 !important;
          max-width: 100% !important;
          width: 100% !important;
          background: #fff !important;
          overflow: auto !important;
        }
        html[data-embed] .mx-auto {
          margin-left: 0 !important;
          margin-right: 0 !important;
        }
        html[data-embed] .max-w-\\[1400px\\] {
          max-width: 100% !important;
        }
        :root { --sidebar-width: 0px !important; }
      `;
      doc.head.appendChild(style);
    }
  }, []);

  React.useEffect(() => {
    if (viewLoadId) {
      const timer = setTimeout(() => dialogTitleRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }
  }, [viewLoadId]);

  React.useEffect(() => {
    setLoadFrameLoaded(false);
  }, [viewLoadId]);

  /* ---------------------------------
    Handlers
  ---------------------------------- */
  const updateCompany = <K extends keyof Company>(key: K, val: Company[K]) => {
    setCompany((c) => ({ ...c, [key]: val }));
  };

  const toggleRole = (role: "shipper" | "consignee") => {
    setCompany((c) => {
      const nextValue = !c.roles[role];

      // turning ON -> confirm first
      if (nextValue) {
        setPendingRole(role);
        setRoleConfirmOpen(true);
        return c; // don't change yet
      }

      // turning OFF -> no confirm
      return {
        ...c,
        roles: { ...c.roles, [role]: false },
      };
    });
  };

  const confirmRoleYes = () => {
    if (!pendingRole) return;
    setCompany((c) => ({
      ...c,
      roles: { ...c.roles, [pendingRole]: true },
    }));
    setRoleConfirmOpen(false);
    setPendingRole(null);
  };

  const confirmRoleNo = () => {
    setRoleConfirmOpen(false);
    setPendingRole(null);
  };

  const updateContact = <K extends keyof Contact>(
    idOrIndex: string | number,
    key: K,
    val: Contact[K]
  ) => {
    setContacts((arr) =>
      typeof idOrIndex === "number"
        ? arr.map((c, i) => (i === idOrIndex ? { ...c, [key]: val } : c))
        : arr.map((c) => (c.id === idOrIndex ? { ...c, [key]: val } : c))
    );
  };

  const addContact = () => {
    setContacts((arr) => [...arr, buildContact()]);
  };

  const removeContact = (id: string) => {
    setContacts((arr) => (arr.length === 1 ? arr : arr.filter((c) => c.id !== id)));
  };

  const submitComment = () => {
    const text = draftCompanyRatingComment.trim();
    if (!text) return;

    // persist to company (this is what you send to backend)
    updateCompany("companyRatingComment", text);

    // show in UI list
    setComments((arr) => [
      {
        id: uid("cm"),
        author: "You",
        company: company.name || "Navinside Client",
        rating: company.companyRating || 0,
        atISO: new Date().toISOString(),
        text,
      },
      ...arr,
    ]);

    // clear only the draft input
    setDraftCompanyRatingComment("");
  };
const handleSaveClient = async () => {
  try {
    const dto = {
      clientCompanyemail: company.email,
      clientCompanyphone: company.phone,
      clientCompanyaddress: company.address1,
      clientCompanycontact: "",
      clientCompanycity: company.city,
      clientCompanypostalCode: company.postalCode,
      clientCompanycountry: company.country,
      clientCompanyprovince: company.province,
      clientCompanywebsite: company.website,
      clientCompanyName: company.name,
      arContactName: company.arContactName,
      arEmail: company.arEmail,
      arPhone: company.arPhone,
      paymentTerms: company.paymentTerms,
      // Contact information from first contact
      contactFullname: contacts[0]?.firstName || "",
      contactRole: contacts[0]?.lastName || "",
      contactEmail: contacts[0]?.email || "",
      contactPhone: contacts[0]?.phone || "",
      contactLanguage: contacts[0]?.languages?.[0] || "",
      contactBirthday: contacts[0]?.birthday || null,
      contactRating: contacts[0]?.rating || 0,
      companyRating: company.companyRating ?? 0,
      companyRatingComment: company.companyRatingComment ?? "",
    };

    const res = await api.post("/api/clients", dto, { params: { companyId } });

    toast({ title: "Saved", description: `Client ID: ${res.data.id}` });
  } catch (e: any) {
    toast({ title: "Save failed", description: e?.message ?? "Error" });
  }
};

  const companyHasFilters = useMemo(
    () =>
      Object.values(company).some((value) =>
        typeof value === "string" ? value.trim() : ""
      ),
    [company]
  );

  const contactsHaveFilters = useMemo(
    () =>
      contacts.some((contact) => {
        const baseFields = [
          contact.firstName,
          contact.lastName,
          contact.email,
          contact.phone,
          contact.birthday,
        ].some((value) => (value ?? "").trim().length > 0);
        return baseFields || contact.languages.length > 0 || (contact.rating ?? 0) > 0;
      }),
    [contacts]
  );

  const searchFiltersFilled = companyHasFilters || contactsHaveFilters || (company.companyRating ?? 0) > 0;
  const hasPendingSearch = searchMode && searchFiltersFilled;

  const handleSearchClick = () => {
    if (!searchMode) {
      searchSnapshotRef.current = {
        company: { ...company },
        contacts: contacts.map(cloneContact),
        rating: company.companyRating,
      };
      setCompany(buildBlankSearchCompany());
      setContacts([buildContact()]);
      setActiveLanguageContact(null);
      setSearchMode(true);
      toast({
        title: "Search mode activated",
        description: "Fill any fields to filter, then press Submit to run the lookup.",
      });
      return;
    }

    if (!searchFiltersFilled) {
      toast({
        title: "Add filters",
        description: "Enter at least one field before submitting your search.",
      });
      return;
    }

    console.log("Submitting client search...", { company, contacts, rating });
    toast({
      title: "Search submitted",
      description: "Filters sent to backend stub. Wire API to retrieve results.",
    });
  };

  const handleClearSearch = () => {
    if (!searchMode) return;
    const snapshot = searchSnapshotRef.current;
    if (snapshot) {
      setCompany({ ...snapshot.company });
      setContacts(snapshot.contacts.map(cloneContact));
    } else {
      setCompany(buildDefaultCompany());
      setContacts([buildContact()]);
    }
    setSearchMode(false);
    setActiveLanguageContact(null);
    searchSnapshotRef.current = null;
    toast({
      title: "Search cleared",
      description: "Returned to full edit mode.",
    });
  };

  const StaticStars = ({ value, size = 14 }: { value: number; size?: number }) => (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((idx) => (
        <Star
          key={idx}
          size={size}
          aria-hidden
          className={idx <= value ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}
        />
      ))}
    </div>
  );

  /* ---------------------------------
    Render
  ---------------------------------- */
  return (
    <>
      <style>{truckLoaderCSS}</style>
      <div className="space-y-8 w-full px-2 md:px-6">
        {/* Company & A/R */}
        <Dialog open={roleConfirmOpen} onOpenChange={setRoleConfirmOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Confirm</DialogTitle>
              <DialogDescription>
                Are you sure you want to set this as{" "}
                <span className="font-semibold text-slate-900">
                  {pendingRole === "shipper"
                    ? "Shipper"
                    : pendingRole === "consignee"
                    ? "Consignee"
                    : ""}
                </span>
                ?
              </DialogDescription>
            </DialogHeader>

            <div className="mt-2 flex justify-end gap-2">
              <Button variant="outline" onClick={confirmRoleNo}>
                No
              </Button>
              <Button
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={confirmRoleYes}
              >
                Yes
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Company Info + Rating Side-by-Side */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Left: Company Info */}
          <Card className="md:col-span-2 border-sky-100/60 bg-white/90 backdrop-blur">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-lg font-semibold">Company Details</CardTitle>

              <div className="flex flex-wrap items-center gap-2">
                {/* Company Role Selector */}
                <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => toggleRole("shipper")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      company.roles.shipper
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Shipper
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleRole("consignee")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      company.roles.consignee
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Consignee
                  </button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSearchClick}
                  disabled={searchMode && !hasPendingSearch}
                  className={`border-sky-200 font-semibold transition-all duration-500 ${
                    searchMode
                      ? "bg-gradient-to-r from-amber-200/80 via-yellow-200/80 to-amber-100/90 text-amber-900 shadow-[0_0_12px_rgba(251,191,36,0.45)] hover:from-amber-200 hover:to-amber-50 border-amber-200"
                      : "bg-white text-sky-700 hover:bg-sky-50"
                  }`}
                >
                  <Search className="h-4 w-4" />
                  {searchMode ? "Submit" : "Search"}
                </Button>

                {searchMode && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleClearSearch}
                    className="text-xs font-semibold text-amber-700 hover:text-amber-900"
                  >
                    Clear
                  </Button>
                )}

                <Button
                  className="gap-2 rounded-lg bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110"
                  onClick={handleSaveClient}
                >
                  <Save className="h-4 w-4" />
                  Save
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
               <div className="relative">
  <label className="text-sm font-medium text-gray-700">Company name</label>
<div>
 <AutocompleteInput
  value={
    selectedClient
      ? { id: selectedClient.id, label: selectedClient.label }
      : { id: "", label: company.name }
  }
  suggestions={clientSuggestions}
  placeholder={clientLoading ? "Searching..." : "Start typing client name..."}
  onInputChange={(text: string) => {
    setClientQuery(text);
    setSelectedClient(null);
    updateCompany("name", text);
  }}
  onChange={async (item: SuggestionItem) => {
    const id = Number(item.id);
    setSelectedClient({ id, label: item.label });
    updateCompany("name", item.label);

    // autofill full client details
    await loadClientDetailsAndAutofill(id);
  }}
  onCreate={(name: string) => {
    updateCompany("name", name);
    toast({
      title: "Not found",
      description: `Create new client "${name}" (Phase 2).`,
    });
  }}
/>

</div>


</div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Company phone</label>
                  <Input
                    placeholder="+1 (555) 555-5555"
                    value={company.phone}
                    onChange={(e) => updateCompany("phone", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Address</label>
                  <Input
                    placeholder="Street address"
                    value={company.address1}
                    onChange={(e) => updateCompany("address1", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* City */}
                  <div>
                    <label className="text-sm font-medium text-gray-700">City</label>
                    <Input
                      placeholder="e.g., Montreal"
                      value={company.city}
                      onChange={(e) => updateCompany("city", e.target.value)}
                      className={fieldControlClass}
                    />
                  </div>

                  {/* Province / State */}
                  <div>
                    <label className="text-sm font-medium text-gray-700">Province / State</label>
                  <select
                    value={company.province}
                    onChange={(e) => updateCompany("province", e.target.value)}
                    className={`${fieldControlClass} appearance-none`}
                  >
                    <option value="">Select...</option>
                    {company.country === "Canada"
                      ? [
                          "Alberta",
                          "British Columbia",
                          "Manitoba",
                          "New Brunswick",
                          "Newfoundland and Labrador",
                          "Nova Scotia",
                          "Ontario",
                          "Prince Edward Island",
                          "Quebec",
                          "Saskatchewan",
                        ].map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))
                      : [
                          "Alabama",
                          "Alaska",
                          "Arizona",
                          "Arkansas",
                          "California",
                          "Colorado",
                          "Connecticut",
                          "Delaware",
                          "Florida",
                          "Georgia",
                          "Hawaii",
                          "Idaho",
                          "Illinois",
                          "Indiana",
                          "Iowa",
                          "Kansas",
                          "Kentucky",
                          "Louisiana",
                          "Maine",
                          "Maryland",
                          "Massachusetts",
                          "Michigan",
                          "Minnesota",
                          "Mississippi",
                          "Missouri",
                          "Montana",
                          "Nebraska",
                          "Nevada",
                          "New Hampshire",
                          "New Jersey",
                          "New Mexico",
                          "New York",
                          "North Carolina",
                          "North Dakota",
                          "Ohio",
                          "Oklahoma",
                          "Oregon",
                          "Pennsylvania",
                          "Rhode Island",
                          "South Carolina",
                          "South Dakota",
                          "Tennessee",
                          "Texas",
                          "Utah",
                          "Vermont",
                          "Virginia",
                          "Washington",
                          "West Virginia",
                          "Wisconsin",
                          "Wyoming",
                        ].map((state) => (
                          <option key={state} value={state}>
                            {state}
                          </option>
                        ))}
                  </select>
                </div>
</div>

                <div>
  <label className="text-sm font-medium text-gray-700">Company Email</label>
  <Input
    placeholder="e.g., support@navinside.ai"
    value={company.email}
    onChange={(e) => updateCompany("email", e.target.value)}
    className={fieldControlClass}
  />
</div>

<div>
  <label className="text-sm font-medium text-gray-700">Website</label>
  <Input
    placeholder="e.g., https://navinside.ai"
    value={company.website}
    onChange={(e) => updateCompany("website", e.target.value)}
    className={fieldControlClass}
  />
</div>


                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Postal Code / ZIP
                  </label>
                  <Input
                    placeholder="e.g., M5V 2T6"
                    value={company.postalCode}
                    onChange={(e) => updateCompany("postalCode", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Country</label>
                  <select
                    value={company.country}
                    onChange={(e) => updateCompany("country", e.target.value)}
                    className={`${fieldControlClass} appearance-none`}
                  >
                    <option value="">Select...</option>
                    <option value="Canada">Canada</option>
                    <option value="USA">USA</option>
                  </select>
                </div>
              </div>

              <Separator className="my-2" />

              {/* A/R Contact */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-gray-700">
                    A/R Contact Name
                  </label>
                  <Input
                    value={company.arContactName}
                    onChange={(e) =>
                      updateCompany("arContactName", e.target.value)
                    }
                    className={fieldControlClass}
                    placeholder="e.g., Sam Ouhsaine"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">
                    A/R Email
                  </label>
                  <Input
                    type="email"
                    placeholder="ar@company.com"
                    value={company.arEmail}
                    onChange={(e) =>
                      updateCompany("arEmail", e.target.value)
                    }
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">
                    A/R Phone
                  </label>
                  <Input
                    placeholder="+1 (555) 555-5555"
                    value={company.arPhone}
                    onChange={(e) =>
                      updateCompany("arPhone", e.target.value)
                    }
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Payment Terms
                  </label>

                  <div className="relative">
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      placeholder="e.g., 30"
                      value={company.paymentTerms.replace(/\D/g, "")}
                      onChange={(e) => {
                        const n = Math.max(0, parseInt(e.target.value || "0", 10));
                        const label = n === 1 ? "Day" : "Days";
                        updateCompany("paymentTerms", `${n} ${label}`);
                      }}
                      className={`${fieldControlClass} pr-14`}
                    />

                    <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm font-medium text-gray-500">
                      {(() => {
                        const n = parseInt(
                          company.paymentTerms.replace(/\D/g, ""),
                          10
                        );
                        if (!n) return "Days";
                        return n === 1 ? "Day" : "Days";
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right: Rating & Quick Reviews */}
          <Card className="border-violet-100/60 bg-gradient-to-br from-white via-violet-50/40 to-sky-50/40 backdrop-blur shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                Rating Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Rating display */}
              <div className="flex flex-col items-center text-center">
                <div className="mb-2">
                  <StaticStars value={company.companyRating || 0} size={18} />
                </div>
                <div className="text-sm text-gray-600">
                  {company.companyRating ? `${company.companyRating}/5 stars` : "No rating yet"}
                </div>
              </div>
              <div className="flex items-center justify-center gap-1">
                {[1,2,3,4,5].map((star) => (
                  <Star
                    key={star}
                    size={22}
                    className={`cursor-pointer transition-colors ${
                      star <= (company.companyRating || 0)
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-gray-300 hover:text-yellow-300"
                    }`}
                    onClick={() => updateCompany("companyRating", star)}
                  />
                ))}
              </div>
              <div className="text-xs text-gray-400 text-center">
                Rating syncs automatically once loads deliver.
              </div>

              <Separator />

              {/* Comment feed */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm font-semibold text-gray-700">
                  <span>Recent feedback</span>
                  <span className="text-xs font-normal text-gray-500">
                    {comments.length} reviews
                  </span>
                </div>
                <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-100 bg-white/80 p-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between text-xs text-gray-500">
                        <span className="font-semibold text-gray-700">
                          {c.company}
                        </span>
                        <span>{c.author}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <StaticStars value={c.rating} size={14} />
                        <span className="text-[10px] text-gray-400">
                          {new Date(c.atISO).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-snug text-gray-800">
                        {c.text}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Add comment</label>
                  <Input
                    value={draftCompanyRatingComment}
                    onChange={(e) => setDraftCompanyRatingComment(e.target.value)}
                    placeholder="Company rating comment..."
                    className={fieldControlClass}
                  />
                  <Button variant="outline" onClick={submitComment}>
                    Post
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contacts */}
        <Card className="relative z-10 border-sky-100/60 bg-white/90 backdrop-blur">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Contacts</CardTitle>
            <Button
              variant="outline"
              className="gap-2"
              onClick={addContact}
            >
              <Plus className="h-4 w-4" />
              Add contact
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            {contacts.map((contact, idx) => (
              <div
                key={contact.id || idx}
                className="grid md:grid-cols-7 gap-3 items-start border border-sky-100/60 rounded-xl p-3 bg-white/80 shadow-sm"
              >
                {/* Name & contact info */}
                <div>
                  <label className="text-xs font-medium text-gray-600">
                    Full Name
                  </label>
                  <Input
                    placeholder="First & Last name"
                    value={contact.firstName || ""}
                    onChange={(e) =>
                      updateContact(idx, "firstName", e.target.value)
                    }
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">
                    Role
                  </label>
                  <Input
                    placeholder="Logistics Director"
                    value={contact.lastName || ""}
                    onChange={(e) =>
                      updateContact(idx, "lastName", e.target.value)
                    }
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">
                    Email
                  </label>
                  <Input
                    type="email"
                    placeholder="contact@company.com"
                    value={contact.email || ""}
                    onChange={(e) =>
                      updateContact(idx, "email", e.target.value)
                    }
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">
                    Phone
                  </label>
                  <Input
                    type="tel"
                    inputMode="tel"
                    placeholder="+1 (438) 512-3245"
                    value={contact.phone || ""}
                    onChange={(e) =>
                      updateContact(idx, "phone", formatUsPhoneInput(e.target.value))
                    }
                    className={fieldControlClass}
                  />
                </div>

                {/* Language multi-select */}
                <div
                  className="relative"
                  ref={(el) => {
                    if (el) {
                      languageFieldRefs.current[contact.id] = el;
                    } else {
                      delete languageFieldRefs.current[contact.id];
                    }
                  }}
                >
                  <label className="text-xs font-medium text-gray-600">
                    Languages
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveLanguageContact((prev) =>
                        prev === contact.id ? null : contact.id
                      )
                    }
                    className={`w-full flex items-center gap-2 ${fieldControlClass}`}
                  >
                    <div className="flex-1 max-h-[28px] overflow-y-auto pr-1 text-left">
                      {!contact.languages.length ? (
                        <span className="text-gray-400 text-xs">Choose...</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {contact.languages.map((lang) => {
                            const code = lang.slice(0, 2).toUpperCase();
                            return (
                              <span
                                key={lang}
                                className="text-xs font-semibold px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-100/80 to-violet-100/80 
                                          text-sky-700 border border-sky-200/60 shadow-sm backdrop-blur-sm"
                              >
                                {code}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <span
                      className={`ml-auto text-gray-400 text-xs transition-transform ${
                        activeLanguageContact === contact.id
                          ? "rotate-180"
                          : ""
                      }`}
                    >
                      ▼
                    </span>
                  </button>

                  {activeLanguageContact === contact.id && (
                    <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-gray-200 bg-white/95 backdrop-blur-lg shadow-2xl max-h-48 overflow-y-auto">
                      {LANGUAGES.map((lang) => {
                        const isSelected = contact.languages.includes(lang);
                        return (
                          <label
                            key={lang}
                            className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-sky-50"
                          >
                            <input
                              type="checkbox"
                              className="accent-sky-500"
                              checked={isSelected}
                              onChange={() => {
                                const newLangs = isSelected
                                  ? contact.languages.filter((l) => l !== lang)
                                  : [...contact.languages, lang];
                                updateContact(idx, "languages", newLangs);
                              }}
                            />
                            {lang}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Birthday */}
                <div>
                  <label className="text-xs font-medium text-gray-600">
                    Birthday
                  </label>
                  <Input
                    type="date"
                    value={contact.birthday || ""}
                    onChange={(e) =>
                      updateContact(idx, "birthday", e.target.value)
                    }
                    className={fieldControlClass}
                  />
                </div>

                {/* Star Rating */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-600">
                    Rating
                  </label>
                  <div className="flex h-11 items-center justify-center gap-1 rounded-xl border border-slate-200/70 bg-white/95 px-3 shadow-sm">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={18}
                        className={`cursor-pointer transition-colors ${
                          star <= (contact.rating || 0)
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-gray-300 hover:text-yellow-300"
                        }`}
                        onClick={() =>
                          updateContact(idx, "rating", star)
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* History Table */}
        <Card className="relative border-sky-100/60 bg-white/90 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Load History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border bg-white/80 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Load ID</TableHead>
                    <TableHead>Shipper</TableHead>
                    <TableHead>Consignee</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockLoads.map((row) => {
                    const embedId =
                      row.id.replace(/[^0-9]/g, "") || row.id;
                    const shipperMeta = splitCompanyLocation(row.shipper);
                    const consigneeMeta = splitCompanyLocation(row.consignee);
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{row.id}</Badge>
                            <span className="text-xs text-gray-500">
                              {new Date(row.dateISO).toLocaleDateString()}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span
                            onMouseEnter={() => setHoverShipper(row.id)}
                            onMouseLeave={() => setHoverShipper(null)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
                          >
                            <MapPin
                              className="h-3 w-3 text-sky-500"
                              aria-hidden="true"
                            />
                            <motion.span layout className="whitespace-nowrap">
                              <AnimatePresence
                                initial={false}
                                mode="popLayout"
                              >
                                <motion.span
                                  key={
                                    hoverShipper === row.id
                                      ? "company"
                                      : "location"
                                  }
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{
                                    duration: 0.28,
                                    ease: [0.22, 0.61, 0.36, 1],
                                  }}
                                  className="inline-block"
                                >
                                  {hoverShipper === row.id
                                    ? shipperMeta.company ??
                                      shipperMeta.location ??
                                      "—"
                                    : shipperMeta.location ??
                                      shipperMeta.company ??
                                      "—"}
                                </motion.span>
                              </AnimatePresence>
                            </motion.span>
                          </span>
                        </TableCell>

                        <TableCell>
                          <span
                            onMouseEnter={() => setHoverConsignee(row.id)}
                            onMouseLeave={() => setHoverConsignee(null)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
                          >
                            <MapPin
                              className="h-3 w-3 text-sky-500"
                              aria-hidden="true"
                            />
                            <motion.span layout className="whitespace-nowrap">
                              <AnimatePresence
                                initial={false}
                                mode="popLayout"
                              >
                                <motion.span
                                  key={
                                    hoverConsignee === row.id
                                      ? "company"
                                      : "location"
                                  }
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{
                                    duration: 0.28,
                                    ease: [0.22, 0.61, 0.36, 1],
                                  }}
                                  className="inline-block"
                                >
                                  {hoverConsignee === row.id
                                    ? consigneeMeta.company ??
                                      consigneeMeta.location ??
                                      "—"
                                    : consigneeMeta.location ??
                                      consigneeMeta.company ??
                                      "—"}
                                </motion.span>
                              </AnimatePresence>
                            </motion.span>
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {dollars(row.profit)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* View button: open load in new tab instead of embedded modal */}
                            <Button
                              variant="ghost"
                              className="gap-2 hover:bg-sky-50"
                              onClick={() =>
                                window.open(
                                  `/loads/update/${embedId}`,
                                  "_blank",
                                  "noopener,noreferrer"
                                )
                              }
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </Button>

                            {/* Documents dialog */}
                            <Dialog
                              open={docsLoadId === row.id}
                              onOpenChange={(o) =>
                                setDocsLoadId(o ? row.id : null)
                              }
                            >
                              <DialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  className="gap-2 hover:bg-violet-50"
                                >
                                  <FileText className="h-4 w-4" />
                                  Docs
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-lg">
                                <DialogHeader>
                                  <DialogTitle>
                                    Documents — {row.id}
                                  </DialogTitle>
                                  <DialogDescription>
                                    Invoice, POD, BOL, Confirmation
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="grid grid-cols-2 gap-3">
                                  {mockDocs.map((d) => (
                                    <Button
                                      key={d}
                                      variant="outline"
                                      className="justify-start"
                                    >
                                      <FileText className="h-4 w-4 mr-2" />
                                      {d}
                                    </Button>
                                  ))}
                                </div>
                              </DialogContent>
                            </Dialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
