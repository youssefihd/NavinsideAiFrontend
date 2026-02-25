// FILE: src/pages/Partners-Shippers.tsx
// Phase 1: Shipper suggest + select -> autofill + create/update (single-contact DTO compatible)
import { feedbackApi, FeedbackDTO } from "@/lib/feedbackApi";
import React, { useMemo, useState,useEffect } from "react";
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
import { Eye, FileText, MapPin, Plus, Save, Search, Star } from "lucide-react";

import AutocompleteInput from "@/components/common/AutoCompleteInput";
import { LocalStorage } from "@azure/msal-browser";
import { FEEDBACK_TARGETS } from "@/constants/feedback";

/* -----------------------------
  Types
------------------------------*/

type Contact = {
  id: string;
  fullName: string;
  role: string;
  email: string;
  phone: string;
  languages: string[];
  birthday: string; // yyyy-mm-dd
  rating: number;
};

type ShipperContactDTO = {
  id?: number; // optional (backend may generate)
  contactFullname?: string;
  contactRole?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactLanguages?: string[]; // or "contactLanguage" if your entity uses single string
  contactBirthday?: string | null; // ISO yyyy-mm-dd
  contactRating?: number;
};
type ShipperCompanyForm = {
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
};

type LoadRow = {
  id: string;
  shipper: string;
  client: string;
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

// Backend DTO (matches your current Shipper entity/DTO with single-contact fields)

type ShipperDTO = {
  id?: number;
  companyShipperName: string;
  companyShipperAddress?: string;
  companyShipperCity?: string;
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

  contacts: ShipperContactDTO[]; // ✅ LIST
  companyRating?: number;
  companyRatingComment?: string;
};

type SuggestionItem = { id: number | string; label: string };

/* -----------------------------
  Builders
------------------------------*/

const buildDefaultCompany = (): ShipperCompanyForm => ({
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
});

const buildBlankSearchCompany = (): ShipperCompanyForm => ({
  ...buildDefaultCompany(),
  country: "",
});

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const buildContact = (): Contact => ({
  id: uid("c"),
  fullName: "",
  role: "",
  email: "",
  phone: "",
  languages: [],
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

const normalizeCountry = (raw?: string | null): "Canada" | "USA" | "" => {
  const v = (raw ?? "").trim().toUpperCase();
  if (["CANADA", "CA"].includes(v)) return "Canada";
  if (["USA", "US", "UNITED STATES", "UNITED STATES OF AMERICA"].includes(v)) return "USA";
  return "";
};

const normalizeProvince = (raw?: string | null) => (raw ?? "").trim();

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
type LoadDTO = {
  id: number; // or string
  loadNumber?: string; // if you have NI-10293 etc
  pickupNumber?: string;
  shipperName?: string;
  clientName?: string;
  profit?: number;
  deliveryDate?: string; // ISO
  createdAt?: string;    // ISO
  shipperId?: number;
   shipperCompanyName?: string | null;
  shipperCity?: string | null;
  shipperProvince?: string | null;
clientAddress?: string | null;
  clientCompanyName?: string | null;
  // if you add it later in DTO:
 clientCompanycity?: string | null;
 clientCompanyprovince?: string | null;
};

/* -----------------------------
  Component
------------------------------*/

export default function PartnersShippers() {
  const [loads, setLoads] = useState<LoadDTO[]>([]);
const [loadsLoading, setLoadsLoading] = useState(false);
const [loadsError, setLoadsError] = useState<string | null>(null);
const [username, setUsername] = useState<string | null>(null);

 const companyId = localStorage.getItem("companyId") || undefined;
const fetchLoads = async (opts?: { partnerId?: number; type?: "CLIENT" | "CARRIER" | "SHIPPER" | "CONSIGNEE" }) => {
  try {
    if (!opts?.partnerId || !opts?.type) {
      setLoads([]);
      return;
    }

    setLoadsLoading(true);
    setLoadsError(null);

    const res = await api.get<LoadDTO[]>("/api/loads/by-partner", {
      params: {
        companyId,
        partnerId: opts.partnerId,
        type: opts.type, // must match backend enum EXACTLY
      },
    });

    setLoads(res.data ?? []);
    setLoadsPage(1);
  } catch (e: any) {
    setLoads([]);
    setLoadsError(
      e?.response?.data?.message ??
      e?.message ??
      "Failed to load loads"
    );
  } finally {
    setLoadsLoading(false);
  }
};

const userId = localStorage.getItem("userId") || undefined;

const PAGE_SIZE = 5;

const [loadsPage, setLoadsPage] = useState(1);

const totalPages = useMemo(
  () => Math.max(1, Math.ceil(loads.length / PAGE_SIZE)),
  [loads.length]
);

const pagedLoads = useMemo(() => {
  const start = (loadsPage - 1) * PAGE_SIZE;
  return loads.slice(start, start + PAGE_SIZE);
}, [loads, loadsPage]);



  const fieldControlClass =
    "h-11 w-full rounded-xl border border-slate-200/70 bg-white/95 px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-sky-100";

  const LANGUAGES = ["English", "Mandarin", "Spanish", "Arabic", "French", "Hindi"];

  // tenant/companyId
  // Form state
  const [company, setCompany] = useState<ShipperCompanyForm>(() => buildDefaultCompany());
  const [contacts, setContacts] = useState<Contact[]>(() => [buildContact()]);

  // Autocomplete state
  const [shipperQuery, setShipperQuery] = useState("");
  const [shipperSuggestions, setShipperSuggestions] = useState<SuggestionItem[]>([]);
  const [selectedShipper, setSelectedShipper] = useState<SuggestionItem | null>(null);
  const [shipperLoading, setShipperLoading] = useState(false);
  useEffect(() => {
  setLoadsPage(1);
}, [selectedShipper?.id]); // change this dependency per page (selectedClient?.id etc)

  useEffect(() => {
  const id = Number(selectedShipper?.id);
  if (!id || Number.isNaN(id)) {
    setLoads([]);
    return;
  }

  fetchLoads({ partnerId: id, type: "SHIPPER" });
}, [selectedShipper?.id]);

type FeedbackDTO = {
  id: number;
  username: string;
  companyName: string;
  rating: number;
  comment: string;
  createdAt: string; // ISO
  targetId?: number;
};
  // Rating/comments feed (UI only; you can wire later)
const [feedback, setFeedback] = useState<FeedbackDTO[]>([]);
const [feedbackLoading, setFeedbackLoading] = useState(false);
const [feedbackError, setFeedbackError] = useState<string | null>(null);
const [loading, setLoading] = useState(false);
const FEEDBACK_TYPE = "SHIPPER" as const;
const hasSelectedCompany = Boolean(selectedShipper?.id);
const targetId = hasSelectedCompany ? Number(selectedShipper?.id) : undefined;
const selectedCompanyName = hasSelectedCompany
  ? (selectedShipper?.label ?? company.name ?? "").trim()
  : "";
const visibleFeedback = feedback; // already scoped by targetType + targetId
const averageFeedbackRating = useMemo(() => {
  if (!visibleFeedback.length) return 0;
  const sum = visibleFeedback.reduce((acc, f) => acc + (Number(f.rating) || 0), 0);
  return sum / visibleFeedback.length;
}, [visibleFeedback]);



const fetchFeedback = async (targetType: "SHIPPER"|"CLIENT"|"CARRIER"|"CONSIGNEE", targetId: number) => {
  const res = await api.get<FeedbackDTO[]>("/api/feedback", {
    params: { targetType, targetId },
  });
  return res.data ?? [];
};

const postFeedback = async (
  userId: string | undefined,
  targetType: "SHIPPER"|"CLIENT"|"CARRIER"|"CONSIGNEE",
  targetId: number,
  rating: number,
  comment: string
) => {
  const res = await api.post<FeedbackDTO>(
    "/api/feedback",
    { targetType, targetId, rating, comment },
    { params: { userId } }
  );
  return res.data;
};
useEffect(() => {
  if (!targetId) {
    setFeedback([]);
    setFeedbackError(null);
    setFeedbackLoading(false);
    return;
  }

  const run = async () => {
    try {
      setFeedbackLoading(true);
      setFeedbackError(null);
      const list = await fetchFeedback(FEEDBACK_TYPE, targetId);
      setFeedback(list);
    } catch (e: any) {
      setFeedback([]);
      setFeedbackError(e?.response?.data?.message ?? e?.message ?? "Failed to load feedback");
    } finally {
      setFeedbackLoading(false);
    }
  };

  run();
}, [targetId, FEEDBACK_TYPE]);
const submitComment = async () => {
  if (!targetId) {
    toast({ title: "Select a company", description: "Choose a company before adding feedback." });
    return;
  }

  const text = draftCompanyRatingComment.trim();
  const rating = company.companyRating ?? 0;

  if (!text || rating <= 0) {
    toast({ title: "Missing info", description: "Add a rating (1-5) and a comment." });
    return;
  }

  try {
    const saved = await postFeedback(userId, FEEDBACK_TYPE, targetId, rating, text);
    setFeedback((prev) => [saved, ...prev]);
    setDraftCompanyRatingComment("");
    toast({ title: "Posted", description: "Feedback saved." });
  } catch (e: any) {
    toast({ title: "Post failed", description: e?.response?.data?.message ?? e?.message ?? "Error" });
  }
};
async function fetchShipperFeedback(shipperId: number) {
  setLoading(true);
  try {
    const list = await feedbackApi.getShipper(shipperId);
    setFeedback(list);
  } finally {
    setLoading(false);
  }
}

async function submitShipperFeedback(shipperId: number, rating: number, comment: string) {
  const saved = await feedbackApi.postShipper(userId, shipperId, rating, comment);
  setFeedback((prev) => [saved, ...prev]); // prepend
}
  const [draftCompanyRatingComment, setDraftCompanyRatingComment] = useState("");

  // Search mode snapshot
  const [searchMode, setSearchMode] = useState(false);
  const searchSnapshotRef = React.useRef<{ company: ShipperCompanyForm; contacts: Contact[]; rating: number } | null>(null);

  // Contacts language dropdown tracking
  const [activeLanguageContact, setActiveLanguageContact] = useState<string | null>(null);
  const languageFieldRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  // History hover
  const [hoverShipper, setHoverShipper] = useState<string | null>(null);
  const [hoverClient, setHoverClient] = useState<string | null>(null);

  // Close language dropdown on outside click
  React.useEffect(() => {
    if (!activeLanguageContact) return;
    const closeOnClickOutside = (event: MouseEvent) => {
      const field = languageFieldRefs.current[activeLanguageContact];
      if (field && !field.contains(event.target as Node)) setActiveLanguageContact(null);
    };
    document.addEventListener("mousedown", closeOnClickOutside);
    return () => document.removeEventListener("mousedown", closeOnClickOutside);
  }, [activeLanguageContact]);

  // Suggest effect
  React.useEffect(() => {
    const q = shipperQuery.trim();
    if (q.length < 2) {
      setShipperSuggestions([]);
      return;
    }

    const t = setTimeout(async () => {
      try {
        setShipperLoading(true);
        const res = await api.get<ShipperDTO[]>("/api/shippers/suggest", {
          params: { companyId, q, limit: 10 },
        });

        setShipperSuggestions(
          (res.data ?? []).map((s) => ({
            id: s.id,
            label: s.companyShipperName || `Shipper #${s.id}`,
          }))
        );
      } catch (e) {
        console.error("Shipper suggest failed:", e);
        setShipperSuggestions([]);
      } finally {
        setShipperLoading(false);
      }
    }, 250);

    return () => clearTimeout(t);
  }, [shipperQuery, companyId]);

  /* ---------------------------------
    Mutators
  ---------------------------------- */

  const updateCompany = <K extends keyof ShipperCompanyForm>(key: K, val: ShipperCompanyForm[K]) => {
    setCompany((c) => ({ ...c, [key]: val }));
  };

  const updateContact = <K extends keyof Contact>(index: number, key: K, val: Contact[K]) => {
    setContacts((arr) => arr.map((c, i) => (i === index ? { ...c, [key]: val } : c)));
  };

  const addContact = () => setContacts((arr) => [...arr, buildContact()]);
  const removeContact = (id: string) => setContacts((arr) => (arr.length === 1 ? arr : arr.filter((c) => c.id !== id)));


  /* ---------------------------------
    API: Load details + autofill
  ---------------------------------- */

// ✅ Also update your autofill code to read dto.contacts instead of single fields:

const loadShipperDetailsAndAutofill = async (id: number) => {
  const res = await api.get<ShipperDTO>(`/api/shippers/${id}`, { params: { companyId } });
  const dto = res.data;

  setCompany((c) => ({
    ...c,
    name: dto.companyShipperName ?? c.name,
    phone: dto.companyShipperNumber ?? c.phone,
    email: dto.companyShipperEmail ?? c.email,
    website: dto.companyShipperWebsite ?? c.website,
    city: dto.companyShipperCity ?? c.city,

    address1: dto.companyShipperAddress ?? c.address1,
    province: dto.companyShipperProvince ?? c.province,
    postalCode: dto.companyShipperPostalCode ?? c.postalCode,
    country: dto.companyShipperCountry ?? c.country,

    arContactName: dto.arContactName ?? c.arContactName,
    arEmail: dto.arEmail ?? c.arEmail,
    arPhone: dto.arPhone ?? c.arPhone,
    paymentTerms: dto.paymentTerms ?? c.paymentTerms,

    companyRating: dto.companyRating ?? c.companyRating,
    companyRatingComment: dto.companyRatingComment ?? c.companyRatingComment,
  }));

  // ✅ map dto.contacts -> UI contacts
  const mappedContacts: Contact[] =
    (dto.contacts ?? []).length > 0
      ? dto.contacts.map((ct, idx) => ({
          id: `c_${id}_${idx}_${Math.random().toString(36).slice(2, 8)}`,
          fullName: (ct as any).contactFullname ?? "",
          role: (ct as any).contactRole ?? "",
          email: (ct as any).contactEmail ?? "",
          phone: (ct as any).contactPhone ?? "",
          languages: (ct as any).contactLanguages ?? [],
          birthday: (ct as any).contactBirthday ?? "",
          rating: (ct as any).contactRating ?? 0,
        }))
      : [buildContact()];

  setContacts(mappedContacts);
};

  /* ---------------------------------
    API: Save
  ---------------------------------- */

 const buildShipperDtoFromForm = (): Partial<ShipperDTO> => {
  // ✅ map UI contacts[] -> DTO contacts[]
  const contactsDto: ShipperContactDTO[] = (contacts ?? [])
    .filter((c) => {
      // keep only contacts that have at least one meaningful field
      const hasAny =
        (c.fullName ?? "").trim() ||
        (c.role ?? "").trim() ||
        (c.email ?? "").trim() ||
        (c.phone ?? "").trim() ||
        (c.birthday ?? "").trim() ||
        (c.languages?.length ?? 0) > 0 ||
        (c.rating ?? 0) > 0;

      return Boolean(hasAny);
    })
    .map((c) => ({
      contactFullname: (c.fullName ?? "").trim() || undefined,
      contactRole: (c.role ?? "").trim() || undefined,
      contactEmail: (c.email ?? "").trim() || undefined,
      contactPhone: (c.phone ?? "").trim() || undefined,
      contactLanguages: c.languages ?? [], // ✅ list
      contactBirthday: (c.birthday ?? "").trim() ? c.birthday : null,
      contactRating: c.rating ?? 0,
    }));

  return {
    companyShipperName: company.name,
    companyShipperAddress: company.address1,
    companyShipperCity: company.city,
    companyShipperNumber: company.phone,
    companyShipperContact: "", // keep if you don't have UI for it yet
    companyShipperEmail: company.email,
    companyShipperWebsite: company.website,
    companyShipperPostalCode: company.postalCode,
    companyShipperProvince: company.province,
    companyShipperCountry: company.country,

    arContactName: company.arContactName,
    arEmail: company.arEmail,
    arPhone: company.arPhone,
    paymentTerms: company.paymentTerms,

    contacts: contactsDto, // ✅ THIS is the important change

    companyRating: company.companyRating ?? 0,
    companyRatingComment: company.companyRatingComment ?? "",
  };
};
  const handleSaveShipper = async () => {
    try {
      const dto = buildShipperDtoFromForm();
      const isUpdate = Boolean(selectedShipper?.id);
      const res = isUpdate
        ? await api.put(`/api/shippers/${selectedShipper!.id}`, dto, { params: { companyId } })
        : await api.post("/api/shippers", dto, { params: { companyId } });
      const savedId = Number(res.data?.id);
      if (Number.isFinite(savedId)) {
        setSelectedShipper({ id: savedId, label: company.name || `Shipper ${savedId}` });
      }
      toast({ title: "Saved", description: `Shipper ID: ${res.data?.id ?? "created"}` });
    } catch (e: any) {
      toast({ title: "Save failed", description: e?.response?.data?.message ?? e?.message ?? "Error" });
    }
  };

  /* ---------------------------------
    Search mode
  ---------------------------------- */

  const companyHasFilters = useMemo(() => {
    const baseHas = Object.values(company).some((value) => (typeof value === "string" ? value.trim() : false));
    const ratingHas = (company.companyRating ?? 0) > 0;
    return baseHas || ratingHas;
  }, [company]);

  const contactsHaveFilters = useMemo(() => {
    return contacts.some((c) => {
      const baseFields = [c.fullName, c.role, c.email, c.phone, c.birthday].some((v) => (v ?? "").trim().length > 0);
      return baseFields || c.languages.length > 0 || (c.rating ?? 0) > 0;
    });
  }, [contacts]);

  const searchFiltersFilled = companyHasFilters || contactsHaveFilters;

  const handleSearchClick = () => {
    if (!searchMode) {
      searchSnapshotRef.current = {
        company: { ...company },
        contacts: contacts.map(cloneContact),
        rating: company.companyRating,
      };
      setCompany(buildBlankSearchCompany());
      setContacts([buildContact()]);
      setSelectedShipper(null);
      setShipperQuery("");
      setShipperSuggestions([]);
      setActiveLanguageContact(null);
      setSearchMode(true);
      toast({ title: "Search mode activated", description: "Fill any fields to filter, then press Submit to run the lookup." });
      return;
    }

    if (!searchFiltersFilled) {
      toast({ title: "Add filters", description: "Enter at least one field before submitting your search." });
      return;
    }

    // You can wire this to your backend later
    console.log("Submitting shipper search...", { company, contacts });
    toast({ title: "Search submitted", description: "Filters logged (wire backend retrieval later)." });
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
    setSelectedShipper(null);
    setShipperQuery("");
    setShipperSuggestions([]);
    searchSnapshotRef.current = null;
    toast({ title: "Search cleared", description: "Returned to full edit mode." });
  };

  /* ---------------------------------
    UI helpers
  ---------------------------------- */

  const StaticStars = ({ value, size = 14 }: { value: number; size?: number }) => (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((idx) => (
        <Star key={idx} size={size} aria-hidden className={idx <= value ? "fill-yellow-400 text-yellow-400" : "text-gray-300"} />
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
        {/* Company + Rating */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Left: Company form */}
          <Card className="md:col-span-2 border-sky-100/60 bg-white/90 backdrop-blur">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-lg font-semibold">Shipper Details</CardTitle>

              <div className="flex flex-wrap items-center gap-2">
                {/* <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSearchClick}
                  disabled={searchMode && !searchFiltersFilled}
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
                  <Button type="button" size="sm" variant="ghost" onClick={handleClearSearch} className="text-xs font-semibold text-amber-700 hover:text-amber-900">
                    Clear
                  </Button>
                )} */}

                <Button className="gap-2 rounded-lg bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110" onClick={handleSaveShipper}>
                  <Save className="h-4 w-4" />
                  Save
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                {/* Company name autocomplete */}
                <div>
                  <AutocompleteInput
                    label="Company name"
                    value={selectedShipper ? { id: selectedShipper.id, label: selectedShipper.label } : { id: "", label: company.name }}
                    suggestions={shipperSuggestions}
                    placeholder={shipperLoading ? "Searching..." : "Start typing shipper name..."}
                    onInputChange={(text: string) => {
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
                        toast({ title: "Shipper loaded", description: "Autofilled from existing shipper." });
                      } catch (e: any) {
                        toast({ title: "Could not load shipper", description: e?.message ?? "Try again." });
                      }
                    }}
                    onCreate={(name: string) => {
                      updateCompany("name", name);
                      toast({ title: "Not found", description: `Create new shipper "${name}" (Phase 2).` });
                    }}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Company phone</label>
                  <Input
                    placeholder="+1 (555) 555-5555"
                    value={company.phone}
                    onChange={(e) => updateCompany("phone", formatUsPhoneInput(e.target.value))}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Address</label>
                  <Input placeholder="Street address" value={company.address1} onChange={(e) => updateCompany("address1", e.target.value)} className={fieldControlClass} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">City</label>
                    <Input placeholder="e.g., Montreal" value={company.city} onChange={(e) => updateCompany("city", e.target.value)} className={fieldControlClass} />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-700">Province / State</label>
                    <select value={company.province} onChange={(e) => updateCompany("province", e.target.value)} className={`${fieldControlClass} appearance-none`}>
                      <option value="">Select...</option>
                      {company.country === "Canada"
                        ? ["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Nova Scotia","Ontario","Prince Edward Island","Quebec","Saskatchewan"].map((prov) => (
                            <option key={prov} value={prov}>{prov}</option>
                          ))
                        : ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"].map((state) => (
                            <option key={state} value={state}>{state}</option>
                          ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Company Email</label>
                  <Input placeholder="e.g., support@navinside.ai" value={company.email} onChange={(e) => updateCompany("email", e.target.value)} className={fieldControlClass} />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Website</label>
                  <Input placeholder="e.g., https://navinside.ai" value={company.website} onChange={(e) => updateCompany("website", e.target.value)} className={fieldControlClass} />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Postal Code / ZIP</label>
                  <Input placeholder="e.g., M5V 2T6" value={company.postalCode} onChange={(e) => updateCompany("postalCode", e.target.value)} className={fieldControlClass} />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Country</label>
                  <select value={company.country} onChange={(e) => updateCompany("country", e.target.value)} className={`${fieldControlClass} appearance-none`}>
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
                  <Input value={company.arContactName} onChange={(e) => updateCompany("arContactName", e.target.value)} className={fieldControlClass} placeholder="e.g., Sam Ouhsaine" />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">A/R Email</label>
                  <Input type="email" placeholder="ar@company.com" value={company.arEmail} onChange={(e) => updateCompany("arEmail", e.target.value)} className={fieldControlClass} />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">A/R Phone</label>
                  <Input placeholder="+1 (555) 555-5555" value={company.arPhone} onChange={(e) => updateCompany("arPhone", formatUsPhoneInput(e.target.value))} className={fieldControlClass} />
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

        <Card className="border-violet-100/60 bg-gradient-to-br from-white via-violet-50/40 to-sky-50/40 backdrop-blur shadow-sm">
  <CardHeader>
    <CardTitle className="text-lg font-semibold flex items-center gap-2">
      Rating Summary
    </CardTitle>
  </CardHeader>

  <CardContent className="space-y-4">
    {/* Rating display */}
    {/* Rating display */}
<div className="flex flex-col items-center text-center gap-1">
  {visibleFeedback.length > 0 ? (
    <>
      {/* Average rating as stars */}
      <StaticStars value={Math.round(averageFeedbackRating)} size={18} />

      <div className="text-sm text-gray-700 font-semibold">
        {averageFeedbackRating.toFixed(1)} / 5
      </div>

      <div className="text-xs text-gray-500">
        {visibleFeedback.length} review{visibleFeedback.length === 1 ? "" : "s"}
      </div>
    </>
  ) : company.companyRating > 0 ? (
    <>
      {/* Manual rating as stars */}
      <StaticStars value={company.companyRating} size={18} />
      <div className="text-sm text-gray-700 font-semibold">
        {company.companyRating} / 5
      </div>
    </>
  ) : (
    // No rating: show nothing or a subtle dash
    <div className="text-xs text-gray-400">—</div>
  )}
</div>


    <div className="flex items-center justify-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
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

    {/* Feedback feed */}
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-semibold text-gray-700">
        <span>Recent feedback</span>
        <span className="text-xs font-normal text-gray-500">
          {hasSelectedCompany ? visibleFeedback.length : 0} reviews
        </span>
      </div>

      <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
        {!hasSelectedCompany && (
          <div className="text-sm text-gray-500">Select a company to view feedback.</div>
        )}

        {hasSelectedCompany && feedbackLoading && (
          <div className="text-sm text-gray-500">Loading feedback...</div>
        )}

        {hasSelectedCompany && !feedbackLoading && feedbackError && (
          <div className="text-sm text-red-600">{feedbackError}</div>
        )}

        {hasSelectedCompany && !feedbackLoading && !feedbackError && visibleFeedback.length === 0 && (
          <div className="text-sm text-gray-500">No feedback yet.</div>
        )}

        {hasSelectedCompany &&
          visibleFeedback.map((f) => (
          <div key={f.id} className="rounded-xl border border-slate-100 bg-white/80 p-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between text-xs text-gray-500">
              <span className="font-semibold text-gray-700">{f.companyName}</span>
              <span>{f.username}</span>
            </div>

            <div className="mt-1 flex items-center gap-2">
              <StaticStars value={f.rating} size={14} />
              <span className="text-[10px] text-gray-400">
                {new Date(f.createdAt).toLocaleDateString()}
              </span>
            </div>

            <p className="mt-1 text-sm leading-snug text-gray-800">{f.comment}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700">Add comment</label>

        <Input
          value={draftCompanyRatingComment}
          onChange={(e) => setDraftCompanyRatingComment(e.target.value)}
          placeholder={hasSelectedCompany ? "Company rating comment..." : "Select a company to add feedback"}
          className={fieldControlClass}
          disabled={!hasSelectedCompany}
        />

        <Button variant="outline" onClick={submitComment} disabled={!hasSelectedCompany}>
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
                className="grid grid-cols-1 md:grid-cols-7 gap-3 items-start border border-sky-100/60 rounded-xl p-3 bg-white/80 shadow-sm"
              >
                <div>
                  <label className="text-xs font-medium text-gray-600">Full Name</label>
                  <Input value={contact.fullName} onChange={(e) => updateContact(idx, "fullName", e.target.value)} className={fieldControlClass} placeholder="First & Last name" />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">Role</label>
                  <Input value={contact.role} onChange={(e) => updateContact(idx, "role", e.target.value)} className={fieldControlClass} placeholder="Logistics Director" />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">Email</label>
                  <Input type="email" value={contact.email} onChange={(e) => updateContact(idx, "email", e.target.value)} className={fieldControlClass} placeholder="contact@company.com" />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-600">Phone</label>
                  <Input type="tel" inputMode="tel" value={contact.phone} onChange={(e) => updateContact(idx, "phone", formatUsPhoneInput(e.target.value))} className={fieldControlClass} placeholder="+1 (438) 512-3245" />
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
                    <span className={`ml-auto text-gray-400 text-xs transition-transform ${activeLanguageContact === contact.id ? "rotate-180" : ""}`}>▼</span>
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
                                const newLangs = isSelected ? contact.languages.filter((l) => l !== lang) : [...contact.languages, lang];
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
                  <Input type="date" value={contact.birthday} onChange={(e) => updateContact(idx, "birthday", e.target.value)} className={fieldControlClass} />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-600">Rating</label>
                  <div className="flex h-11 items-center justify-center gap-1 rounded-xl border border-slate-200/70 bg-white/95 px-3 shadow-sm">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={18}
                        className={`cursor-pointer transition-colors ${star <= (contact.rating || 0) ? "fill-yellow-400 text-yellow-400" : "text-gray-300 hover:text-yellow-300"}`}
                        onClick={() => updateContact(idx, "rating", star)}
                      />
                    ))}
                  </div>
                </div>

              </div>
            ))}
          </CardContent>
        </Card>

        {/* History Table (UI-only) */}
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
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                 {pagedLoads.map((l) => {
                  const loadLabel = l.loadNumber ?? (l.id ? `NI-${l.id}` : "—");
 const shipperCompany = l.shipperCompanyName ?? "—";
const shipperLocation = `${l.shipperCity ?? "—"}, ${l.shipperProvince ?? "—"}`;

const clientCompany = l.clientCompanyName ?? "—";
const clientLocation = `${l.clientAddress ?? "—"}, ${l.clientCompanyprovince ?? "—"}`;

const profit = Number(l.profit ?? 0);
const dateISO = l.deliveryDate ?? l.createdAt ?? new Date().toISOString();
const embedId = String(l.id);


  return (
    <TableRow key={embedId}>
      <TableCell className="font-medium">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{loadLabel}</Badge>
          <span className="text-xs text-gray-500">{new Date(dateISO).toLocaleDateString()}</span>
        </div>
      </TableCell>

     <TableCell>
  <span
    onMouseEnter={() => setHoverShipper(embedId)}
    onMouseLeave={() => setHoverShipper(null)}
    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
  >
    <MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />
    <motion.span layout className="whitespace-nowrap">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={hoverShipper === embedId ? "location" : "company"}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
          className="inline-block"
        >
          {hoverShipper === embedId ? shipperLocation : shipperCompany}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  </span>
</TableCell>


     <TableCell>
  <span
    onMouseEnter={() => setHoverClient(embedId)}
    onMouseLeave={() => setHoverClient(null)}
    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
  >
    <MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />
    <motion.span layout className="whitespace-nowrap">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={hoverClient === embedId ? "location" : "company"}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
          className="inline-block"
        >
          {hoverClient === embedId ? clientLocation : clientCompany}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  </span>
</TableCell>

      <TableCell className="text-right font-semibold">{dollars(profit)}</TableCell>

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

          {/* if you don't have docs from backend yet, remove this button entirely */}
        </div>
      </TableCell>
    </TableRow>
    
  );
})}
<div className="flex items-center justify-between mt-3">
  <div className="text-xs text-gray-500">
    Page <span className="font-semibold text-gray-800">{loadsPage}</span> of{" "}
    <span className="font-semibold text-gray-800">{totalPages}</span>
  </div>

  <div className="flex items-center gap-1">
    <Button
      variant="outline"
      size="sm"
      className="h-8 px-2"
      onClick={() => setLoadsPage(1)}
      disabled={loadsPage === 1}
    >
      {"<<"}
    </Button>

    <Button
      variant="outline"
      size="sm"
      className="h-8 px-2"
      onClick={() => setLoadsPage((p) => Math.max(1, p - 1))}
      disabled={loadsPage === 1}
    >
      {"<"}
    </Button>

    <Button
      variant="outline"
      size="sm"
      className="h-8 px-2"
      onClick={() => setLoadsPage((p) => Math.min(totalPages, p + 1))}
      disabled={loadsPage === totalPages}
    >
      {">"}
    </Button>

    <Button
      variant="outline"
      size="sm"
      className="h-8 px-2"
      onClick={() => setLoadsPage(totalPages)}
      disabled={loadsPage === totalPages}
    >
      {">>"}
    </Button>
  </div>
</div>

                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
