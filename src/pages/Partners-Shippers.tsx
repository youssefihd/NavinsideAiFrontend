// FILE: src/pages/Partners-Clients.tsx
// NOTE: Phase 1 implemented here: shipper suggest + select -> autofill

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import api from "@/lib/axios";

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
import { Eye, FileText, MapPin, Plus, Star, Save, Search } from "lucide-react";

import AutocompleteInput from "@/components/common/AutoCompleteInput";

/* -----------------------------
  Types
------------------------------*/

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
  email: string; // ✅ FIX: added
  website: string; // ✅ FIX: added
  city: string;              // ✅ ADD

  companyRating: number;      // ✅ ADD (maps to companyRating)
  companyRatingComment: string;
  address1: string;
  address2?: string;
  province: string;
  postalCode: string;
  country: string;

  arContactName: string;
  arEmail: string;
  arPhone: string;
  paymentTerms: string;

  roles: {
    Consignee: boolean;
    Client: boolean;
  };
};

type LoadRow = {
  id: string; // loadId
  Consignee: string;
  Client: string;
  profit: number;
  dateISO: string;
};

type Comment = {
  id: string;
  author: string;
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

// What your backend returns from /api/shippers/*
type ShipperDTO = {
  id: number;
  companyShipperName: string;
  companyShipperAddress?: string;
  companyShipperCity?: string;
  companyShipperState?: string;
  companyShipperNumber?: string;
  companyShipperContact?: string;
  companyShipperEmail?: string;
  companyShipperWebsite?: string;
  companyShipperPostalCode?: string;
  companyShipperProvince?: string;
  companyShipperCountry?: string;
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

/* -----------------------------
  Builders
------------------------------*/

const buildDefaultCompany = (): Company => ({
  name: "",
  phone: "",
  email: "",
  website: "",
city: "",
  companyRating: 0,            // ✅
  companyRatingComment: "",
  address1: "",
  address2: "",
  province: "",
  postalCode: "",
  country: "Canada",

  arContactName: "",
  arEmail: "",
  arPhone: "",
  paymentTerms: "",

  roles: {
    Consignee: false,
    Client: false,
  },
});

const buildBlankSearchCompany = (): Company => ({
  ...buildDefaultCompany(),
  country: "",
});

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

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

/* -----------------------------
  Helpers
------------------------------*/

const formatUsPhoneInput = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const withoutCountry = digits.startsWith("1") ? digits.slice(1) : digits;
  const capped = withoutCountry.slice(0, 10);
  const area = capped.slice(0, 3);
  const middle = capped.slice(3, 6);
  const last = capped.slice(6, 10);
  let formatted = "+1";
  if (area) formatted += ` (${area}${area.length === 3 ? ")" : ""}`;
  if (middle) formatted += area.length === 3 ? ` ${middle}` : middle;
  if (last) formatted += `-${last}`;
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

const mockLoads: LoadRow[] = [
  {
    id: "NI-10293",
    Consignee: "Acme Foods - Chicago, IL",
    Client: "FreshMart DC - Toronto, ON",
    profit: 548.25,
    dateISO: "2025-11-01",
  },
  {
    id: "NI-10212",
    Consignee: "Maple Packing - Montreal, QC",
    Client: "Cost-Plus DC - Boston, MA",
    profit: 421.0,
    dateISO: "2025-10-21",
  },
  {
    id: "NI-10177",
    Consignee: "Green Farms - Waterloo, ON",
    Client: "City Grocers - Buffalo, NY",
    profit: 389.5,
    dateISO: "2025-10-10",
  },
];

const mockDocs = ["Invoice", "POD", "Bill of Lading", "Load Confirmation"];

/* -----------------------------
  Component
------------------------------*/

export default function PartnersClients() {
  // TODO: Replace with real tenant/companyId (from auth/store)

  /* ---------------------------------
    Company state (used as shipper form in Phase 1)
  ---------------------------------- */
  const [company, setCompany] = useState<Company>(() => buildDefaultCompany());
   const companyId = localStorage.getItem("companyId") || undefined;
  /* ---------------------------------
    Shipper autocomplete state (Phase 1)
  ---------------------------------- */
  const [shipperQuery, setShipperQuery] = useState("");
  const [shipperSuggestions, setShipperSuggestions] = useState<SuggestionItem[]>([]);
  const [selectedShipper, setSelectedShipper] = useState<SuggestionItem | null>(null);
  const [shipperLoading, setShipperLoading] = useState(false);

React.useEffect(() => {
  const q = shipperQuery.trim();
  if (q.length < 2) {
    setShipperSuggestions([]);
    return;
  }

  const t = setTimeout(async () => {
    try {
        const companyId = localStorage.getItem("companyId") || undefined;
           

      const res = await api.get("/api/shippers/suggest", {
        params: { companyId, q, limit: 10 },
      });

      setShipperSuggestions((res.data ?? []).map((s: any) => ({ id: s.id, label: s.companyShipperName || s.name })));
    } catch (e) {
      console.error("SUGGEST failed:", e);
      setShipperSuggestions([]);
    }
  }, 250);

  return () => clearTimeout(t);
}, [shipperQuery, companyId]);

const normalizeCountry = (raw?: string | null): "Canada" | "USA" | "" => {
  const v = (raw ?? "").trim().toUpperCase();

  if (["CANADA", "CA"].includes(v)) return "Canada";
  if (["USA", "US", "UNITED STATES", "UNITED STATES OF AMERICA"].includes(v)) return "USA";

  return "";
};

  const loadShipperDetailsAndAutofill = async (id: number) => {
       const companyId = localStorage.getItem("companyId") || undefined;
    const res = await api.get<ShipperDTO>(`/api/shippers/${id}`, {
      params: { companyId },
    });

    const dto = res.data;
const normalizedCountry = normalizeCountry(dto.companyShipperCountry);
    // Autofill the form - company fields
    setCompany((c) => ({
      ...c,
      name: dto.companyShipperName ?? c.name,
      city: dto.companyShipperCity ?? c.city,
  companyRating: dto.companyRating ?? c.companyRating,
  companyRatingComment: dto.companyRatingComment ?? c.companyRatingComment,
      phone: dto.companyShipperNumber ?? c.phone,
      email: dto.companyShipperEmail ?? c.email,
      website: dto.companyShipperWebsite ?? c.website,
      address1: dto.companyShipperAddress ?? c.address1,
      province: dto.companyShipperProvince ?? dto.companyShipperState ?? c.province,
      postalCode: dto.companyShipperPostalCode ?? c.postalCode,
      country: normalizedCountry || c.country,
      arContactName: dto.arContactName ?? c.arContactName,
      arEmail: dto.arEmail ?? c.arEmail,
      arPhone: dto.arPhone ?? c.arPhone,
      paymentTerms: dto.paymentTerms ?? c.paymentTerms,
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

  if (dto.companyRating != null) updateCompany("companyRating", dto.companyRating);

    // Add rating comment if exists
    if (dto.companyRatingComment) {
      setComments((prev) => [
        {
          id: uid("cm"),
          author: "System",
          company: dto.companyShipperName,
          rating: dto.companyRating ?? 0,
          atISO: new Date().toISOString(),
          text: dto.companyRatingComment,
        },
        ...prev,
      ]);
    }
  };



  /* ---------------------------------
    Contacts
  ---------------------------------- */
  const LANGUAGES = ["English", "Mandarin", "Spanish", "Arabic", "French", "Hindi"];
  const fieldControlClass =
    "h-11 w-full rounded-xl border border-slate-200/70 bg-white/95 px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-sky-100";
  const [contacts, setContacts] = useState<Contact[]>(() => [buildContact()]);
  const [searchMode, setSearchMode] = useState(false);
  const searchSnapshotRef = React.useRef<ClientFormSnapshot | null>(null);
  const [activeLanguageContact, setActiveLanguageContact] = useState<string | null>(null);
  const languageFieldRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const [hoverConsignee, setHoverConsignee] = useState<string | null>(null);
  const [hoverClient, setHoverClient] = useState<string | null>(null);

  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<"Consignee" | "Client" | null>(null);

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
    Handlers
  ---------------------------------- */
  const updateCompany = <K extends keyof Company>(key: K, val: Company[K]) => {
    setCompany((c) => ({ ...c, [key]: val }));
  };

  const toggleRole = (role: "Consignee" | "Client") => {
    setCompany((c) => {
      const nextValue = !c.roles[role];
      if (nextValue) {
        setPendingRole(role);
        setRoleConfirmOpen(true);
        return c;
      }
      return { ...c, roles: { ...c.roles, [role]: false } };
    });
  };

  const confirmRoleYes = () => {
    if (!pendingRole) return;
    setCompany((c) => ({ ...c, roles: { ...c.roles, [pendingRole]: true } }));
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

  const addContact = () => setContacts((arr) => [...arr, buildContact()]);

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


const handleSaveShipper = async () => {
  try {
    // Map to backend DTO structure
    const dto = {
      companyShipperName: company.name,
      companyShipperAddress: company.address1,
  companyShipperCity: company.city,            // ✅
      companyShipperState: "",             // same
      companyShipperNumber: company.phone,
      companyShipperContact: "",           // if not in UI yet
      companyShipperEmail: company.email,
      companyShipperWebsite: company.website,
      companyShipperPostalCode: company.postalCode,
      companyShipperProvince: company.province,
      companyShipperCountry: company.country,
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
        companyRating: company.companyRating ?? 0,                 // ✅
  companyRatingComment: company.companyRatingComment ?? "",
    };
   const companyId = localStorage.getItem("companyId") || undefined;
    const res = await api.post("/api/shippers", dto, { params: { companyId } });

    toast({ title: "Saved", description: `Shipper ID: ${res.data.id}` });
  } catch (e: any) {
    toast({ title: "Save failed", description: e?.message ?? "Error" });
  }
};


  // ✅ FIX: ignore roles object so filters work correctly
  const companyHasFilters = useMemo(() => {
    const { roles, ...rest } = company;
    const baseHas = Object.values(rest).some(
      (value) => (typeof value === "string" ? value.trim() : "").length > 0
    );
    const rolesHas = Object.values(roles).some(Boolean);
    return baseHas || rolesHas;
  }, [company]);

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

const searchFiltersFilled =
  companyHasFilters || contactsHaveFilters || (company.companyRating ?? 0) > 0;
  const hasPendingSearch = searchMode && searchFiltersFilled;

  const handleSearchClick = () => {
    if (!searchMode) {
      searchSnapshotRef.current = {
        company: { ...company },
        contacts: contacts.map(cloneContact),
        rating,
      };
      setCompany(buildBlankSearchCompany());
      setContacts([buildContact()]);
      setRating(0);
      setActiveLanguageContact(null);
      setSelectedShipper(null);
      setShipperQuery("");
      setShipperSuggestions([]);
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
      setRating(snapshot.rating);
    } else {
      setCompany(buildDefaultCompany());
      setContacts([buildContact()]);
      setRating(0);
    }
    setSearchMode(false);
    setActiveLanguageContact(null);
    setSelectedShipper(null);
    setShipperQuery("");
    setShipperSuggestions([]);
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
        {/* Role confirm */}
        <Dialog open={roleConfirmOpen} onOpenChange={setRoleConfirmOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Confirm</DialogTitle>
              <DialogDescription>
                Are you sure you want to set this as{" "}
                <span className="font-semibold text-slate-900">
                  {pendingRole === "Consignee" ? "Consignee" : pendingRole === "Client" ? "Client" : ""}
                </span>
                ?
              </DialogDescription>
            </DialogHeader>

            <div className="mt-2 flex justify-end gap-2">
              <Button variant="outline" onClick={confirmRoleNo}>
                No
              </Button>
              <Button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={confirmRoleYes}>
                Yes
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Company + Rating */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Left */}
          <Card className="md:col-span-2 border-sky-100/60 bg-white/90 backdrop-blur">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-lg font-semibold">Company Details</CardTitle>

              <div className="flex flex-wrap items-center gap-2">
                {/* Roles */}
                <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => toggleRole("Consignee")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      company.roles.Consignee ? "bg-emerald-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Consignee
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleRole("Client")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      company.roles.Client ? "bg-emerald-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Client
                  </button>
                </div>

                {/* Search mode */}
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
                  onClick={handleSaveShipper}
                >
                  <Save className="h-4 w-4" />
                  Save
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                {/* ✅ CHANGE: Company name -> AutocompleteInput wired to /api/shippers/suggest */}
                <div>
                  <AutocompleteInput
                    label="Company name"
                  value={
  selectedShipper
    ? { id: selectedShipper.id, label: selectedShipper.label }
    : { id: "", label: company.name }
}

                    suggestions={shipperSuggestions}
                    placeholder={shipperLoading ? "Searching..." : "Start typing shipper name..."}
                    onInputChange={(text: string) => {
                       console.log("INPUT CHANGE:", text);
                      setShipperQuery(text);
                      setSelectedShipper(null);
                      updateCompany("name", text);
                    }}
                    onChange={async (item: SuggestionItem) => {
                      const id = Number(item.id);
                      setSelectedShipper({ id, label: item.label });
                      updateCompany("name", item.label);

                      try {
                        await loadShipperDetailsAndAutofill(id);
                        toast({
                          title: "Shipper loaded",
                          description: "Autofilled from existing shipper.",
                        });
                      } catch (e: any) {
                        toast({
                          title: "Could not load shipper",
                          description: e?.message ?? "Try again.",
                        });
                      }
                    }}
                    onCreate={(name: string) => {
                      // Phase 2 hook
                      updateCompany("name", name);
                      toast({
                        title: "Not found",
                        description: `Create new shipper "${name}" (Phase 2).`,
                      });
                    }}
                  />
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
        ? ["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Nova Scotia","Ontario","Prince Edward Island","Quebec","Saskatchewan"]
            .map((prov) => <option key={prov} value={prov}>{prov}</option>)
        : ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"]
            .map((state) => <option key={state} value={state}>{state}</option>)}
    </select>
  </div>
</div>

                {/* ✅ FIX: email input now uses company.email (not address1) */}
                <div>
                  <label className="text-sm font-medium text-gray-700">Company Email</label>
                  <Input
                    placeholder="e.g., support@navinside.ai"
                    value={company.email}
                    onChange={(e) => updateCompany("email", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                {/* ✅ FIX: website input now uses company.website */}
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
                  <label className="text-sm font-medium text-gray-700">Postal Code / ZIP</label>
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
                  <label className="text-sm font-medium text-gray-700">A/R Contact Name</label>
                  <Input
                    value={company.arContactName}
                    onChange={(e) => updateCompany("arContactName", e.target.value)}
                    className={fieldControlClass}
                    placeholder="e.g., Sam Ouhsaine"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">A/R Email</label>
                  <Input
                    type="email"
                    placeholder="ar@company.com"
                    value={company.arEmail}
                    onChange={(e) => updateCompany("arEmail", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">A/R Phone</label>
                  <Input
                    placeholder="+1 (555) 555-5555"
                    value={company.arPhone}
                    onChange={(e) => updateCompany("arPhone", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Payment Terms</label>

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
                        const n = parseInt(company.paymentTerms.replace(/\D/g, ""), 10);
                        if (!n) return "Days";
                        return n === 1 ? "Day" : "Days";
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right: Rating */}
          <Card className="border-violet-100/60 bg-gradient-to-br from-white via-violet-50/40 to-sky-50/40 backdrop-blur shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-semibold flex items-center gap-2">Rating Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col items-center text-center">
                <div className="mb-2">


<StaticStars value={company.companyRating || 0} size={18} />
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

                <div className="text-xs text-gray-400">Rating syncs automatically once loads deliver.</div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm font-semibold text-gray-700">
                  <span>Recent feedback</span>
                  <span className="text-xs font-normal text-gray-500">{comments.length} reviews</span>
                </div>

                <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                  {comments.map((c) => (
                    <div key={c.id} className="rounded-xl border border-slate-100 bg-white/80 p-3 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between text-xs text-gray-500">
                        <span className="font-semibold text-gray-700">{c.company}</span>
                        <span>{c.author}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <StaticStars value={c.rating} size={14} />
                        <span className="text-[10px] text-gray-400">
                          {new Date(c.atISO).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-snug text-gray-800">{c.text}</p>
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
            <Button variant="outline" className="gap-2" onClick={addContact}>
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
                <div>
                  <label className="text-xs font-medium text-gray-600">Full Name</label>
                  <Input
                    placeholder="First & Last name"
                    value={contact.firstName || ""}
                    onChange={(e) => updateContact(idx, "firstName", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">Role</label>
                  <Input
                    placeholder="Logistics Director"
                    value={contact.lastName || ""}
                    onChange={(e) => updateContact(idx, "lastName", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">Email</label>
                  <Input
                    type="email"
                    placeholder="contact@company.com"
                    value={contact.email || ""}
                    onChange={(e) => updateContact(idx, "email", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">Phone</label>
                  <Input
                    type="tel"
                    inputMode="tel"
                    placeholder="+1 (438) 512-3245"
                    value={contact.phone || ""}
                    onChange={(e) => updateContact(idx, "phone", formatUsPhoneInput(e.target.value))}
                    className={fieldControlClass}
                  />
                </div>

                {/* Languages */}
                <div
                  className="relative"
                  ref={(el) => {
                    if (el) languageFieldRefs.current[contact.id] = el;
                    else delete languageFieldRefs.current[contact.id];
                  }}
                >
                  <label className="text-xs font-medium text-gray-600">Languages</label>
                  <button
                    type="button"
                    onClick={() => setActiveLanguageContact((prev) => (prev === contact.id ? null : contact.id))}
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
                                className="text-xs font-semibold px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-100/80 to-violet-100/80 text-sky-700 border border-sky-200/60 shadow-sm backdrop-blur-sm"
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
                        activeLanguageContact === contact.id ? "rotate-180" : ""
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
                          <label key={lang} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-sky-50">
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

                <div>
                  <label className="text-xs font-medium text-gray-600">Birthday</label>
                  <Input
                    type="date"
                    value={contact.birthday || ""}
                    onChange={(e) => updateContact(idx, "birthday", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-600">Rating</label>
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
                        onClick={() => updateContact(idx, "rating", star)}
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
                    <TableHead>Consignee</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockLoads.map((row) => {
                    const embedId = row.id.replace(/[^0-9]/g, "") || row.id;
                    const ConsigneeMeta = splitCompanyLocation(row.Consignee);
                    const ClientMeta = splitCompanyLocation(row.Client);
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
                            onMouseEnter={() => setHoverConsignee(row.id)}
                            onMouseLeave={() => setHoverConsignee(null)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
                          >
                            <MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />
                            <motion.span layout className="whitespace-nowrap">
                              <AnimatePresence initial={false} mode="popLayout">
                                <motion.span
                                  key={hoverConsignee === row.id ? "company" : "location"}
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
                                  className="inline-block"
                                >
                                  {hoverConsignee === row.id
                                    ? ConsigneeMeta.company ?? ConsigneeMeta.location ?? "—"
                                    : ConsigneeMeta.location ?? ConsigneeMeta.company ?? "—"}
                                </motion.span>
                              </AnimatePresence>
                            </motion.span>
                          </span>
                        </TableCell>

                        <TableCell>
                          <span
                            onMouseEnter={() => setHoverClient(row.id)}
                            onMouseLeave={() => setHoverClient(null)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
                          >
                            <MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />
                            <motion.span layout className="whitespace-nowrap">
                              <AnimatePresence initial={false} mode="popLayout">
                                <motion.span
                                  key={hoverClient === row.id ? "company" : "location"}
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
                                  className="inline-block"
                                >
                                  {hoverClient === row.id
                                    ? ClientMeta.company ?? ClientMeta.location ?? "—"
                                    : ClientMeta.location ?? ClientMeta.company ?? "—"}
                                </motion.span>
                              </AnimatePresence>
                            </motion.span>
                          </span>
                        </TableCell>

                        <TableCell className="text-right font-semibold">{dollars(row.profit)}</TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              className="gap-2 hover:bg-sky-50"
                              onClick={() => window.open(`/loads/update/${embedId}`, "_blank", "noopener,noreferrer")}
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </Button>

                            <Dialog open={false}>
                              <DialogTrigger asChild>
                                <Button variant="ghost" className="gap-2 hover:bg-violet-50">
                                  <FileText className="h-4 w-4" />
                                  Docs
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-lg">
                                <DialogHeader>
                                  <DialogTitle>Documents — {row.id}</DialogTitle>
                                  <DialogDescription>Invoice, POD, BOL, Confirmation</DialogDescription>
                                </DialogHeader>
                                <div className="grid grid-cols-2 gap-3">
                                  {mockDocs.map((d) => (
                                    <Button key={d} variant="outline" className="justify-start">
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
