// FILE: src/pages/Partners-Clients.tsx
// NOTE: This version matches a ConsigneeDTO that contains `contacts: ConsigneeContactDTO[]`
// and does NOT use single-contact fields like contactFullname/contactEmail at the top level.

import React, { useMemo, useState, useEffect } from "react";
import api from "@/lib/axios";
import { AnimatePresence, motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { FEEDBACK_TARGETS } from "@/constants/feedback";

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

/* ---------------------------------------------
   Types (MATCHES DTO)
----------------------------------------------*/

type SuggestionItem = { id: number | string; label: string };

type ConsigneeContactDTO = {
  id?: number | null;
  contactFullname: string;
  contactRole: string;
  contactEmail: string;
  contactPhone: string;
  contactLanguages: string[];
  contactBirthday: string | null; // YYYY-MM-DD or null
  contactRating: number;
};

type ConsigneeDTO = {
  id: number;
  consigneeCompanyName?: string;
  consigneeCompanyaddress?: string;
  consigneeCompanycity?: string;
  consigneeCompanystate?: string;
  consigneeCompanyprovince?: string;
  consigneeCompanycountry?: string;
  consigneeCompanyemail?: string;
  consigneeCompanynumber?: string;
  consigneeCompanypostalCode?: string;
  consigneeCompanywebsite?: string;

  arContactName?: string;
  arEmail?: string;
  arPhone?: string;
  paymentTerms?: string;

  contacts?: ConsigneeContactDTO[]; // ✅ list of contacts

  companyRating?: number;
  companyRatingComment?: string;
};

type CompanyForm = {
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

type LoadRow = {
  id: string;
  shipper: string;
  consignee: string;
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
consigneeAddress?: string | null;
  consigneeCompanyName?: string | null;
  // if you add it later in DTO:
consigneeCountry?: string | null;
 consigneeProvince?: string | null;
};
type FormSnapshot = {
  company: CompanyForm;
  contacts: ConsigneeContactDTO[];
  rating: number;
};

/* ---------------------------------------------
   Helpers
----------------------------------------------*/

const normalizeCountry = (raw?: string | null): "Canada" | "USA" | "" => {
  const v = (raw ?? "").trim().toUpperCase();
  if (["CANADA", "CA"].includes(v)) return "Canada";
  if (["USA", "US", "UNITED STATES", "UNITED STATES OF AMERICA"].includes(v)) return "USA";
  return "";
};

const normalizeProvince = (raw?: string | null) => (raw ?? "").trim();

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

const buildDefaultCompany = (): CompanyForm => ({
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
  roles: { shipper: false, consignee: true },
});

const buildBlankSearchCompany = (): CompanyForm => ({
  ...buildDefaultCompany(),
  country: "",
});

const buildContact = (): ConsigneeContactDTO => ({
  id: null,
  contactFullname: "",
  contactRole: "",
  contactEmail: "",
  contactPhone: "",
  contactLanguages: [],
  contactBirthday: null,
  contactRating: 0,
});

const cloneContact = (c: ConsigneeContactDTO): ConsigneeContactDTO => ({
  ...c,
  contactLanguages: [...(c.contactLanguages ?? [])],
});

const truckLoaderCSS = `
@keyframes roadSlide { to { transform: translateX(-40px); } }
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
`;


/* ---------------------------------------------
   Page
----------------------------------------------*/

export default function PartnersClients() {
  const companyId = localStorage.getItem("companyId") || "";

  const LANGUAGES = ["English", "Mandarin", "Spanish", "Arabic", "French", "Hindi"];
  const fieldControlClass =
    "h-11 w-full rounded-xl border border-slate-200/70 bg-white/95 px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-sky-100";
  const [loads, setLoads] = useState<LoadDTO[]>([]);
const [loadsLoading, setLoadsLoading] = useState(false);
const [loadsError, setLoadsError] = useState<string | null>(null);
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


  // Form
  const [company, setCompany] = useState<CompanyForm>(() => buildDefaultCompany());
  const [contacts, setContacts] = useState<ConsigneeContactDTO[]>(() => [buildContact()]);

  // Autocomplete
  const [consigneeQuery, setConsigneeQuery] = useState("");
  const [consigneeSuggestions, setConsigneeSuggestions] = useState<SuggestionItem[]>([]);
  const [selectedConsignee, setSelectedConsignee] = useState<SuggestionItem | null>(null);
  const [consigneeLoading, setConsigneeLoading] = useState(false);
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
useEffect(() => {
  setLoadsPage(1);
}, [selectedConsignee?.id]); // change this dependency per page (selectedClient?.id etc)

  useEffect(() => {
  const id = Number(selectedConsignee?.id);
  if (!id || Number.isNaN(id)) {
    setLoads([]);
    return;
  }

  fetchLoads({ partnerId: id, type: "CONSIGNEE" });
}, [selectedConsignee?.id]);

const userId = localStorage.getItem("userId") || undefined;
const [username, setUsername] = useState<string | null>(null);

const fetchUser = async () => {
  if (!userId) return null;

  try {
    const res = await api.get("/api/users/getuser", {
      params: { id: userId }
    });
setUsername(res.data);
    return res.data; // <-- username (String)
  } catch (err) {
    console.error("Error fetching username:", err);
    return null;
  }
};


React.useEffect(() => {
  fetchUser(); // get all on first mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [userId]);
  // Search mode
  const [searchMode, setSearchMode] = useState(false);
  const searchSnapshotRef = React.useRef<FormSnapshot | null>(null);

  // Languages dropdown UI
  const [activeLanguageContactKey, setActiveLanguageContactKey] = useState<string | null>(null);
  const languageFieldRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
type FeedbackDTO = {
  id: number;
  username: string;
  companyName: string;
  rating: number;
  comment: string;
  createdAt: string; // ISO
  targetId?: number;
};
  // Ratings/comments UI
   const [feedback, setFeedback] = useState<FeedbackDTO[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const FEEDBACK_TYPE: FeedbackTarget = FEEDBACK_TARGETS.CONSIGNEE;
  const hasSelectedCompany = !searchMode && Boolean(selectedConsignee?.id);
  const targetId = hasSelectedCompany ? Number(selectedConsignee?.id) : undefined;
  const selectedCompanyName = hasSelectedCompany
    ? (selectedConsignee?.label ?? company.name ?? "").trim()
    : "";
  const visibleFeedback =
    hasSelectedCompany && Number.isFinite(targetId)
      ? feedback.filter((f) => Number(f.targetId) === Number(targetId))
      : [];
  const averageFeedbackRating = useMemo(() => {
    if (!visibleFeedback.length) return 0;
    const sum = visibleFeedback.reduce((acc, f) => acc + (Number(f.rating) || 0), 0);
    return sum / visibleFeedback.length;
  }, [visibleFeedback]);
  
  const fetchFeedback = async (targetId: number) => {
    try {
      setFeedbackLoading(true);
      setFeedbackError(null);
  
      const res = await api.get<FeedbackDTO[]>("/api/feedback", {
        params: { targetType: FEEDBACK_TYPE, targetId },
      });
  
      setFeedback(res.data ?? []);
    } catch (e: any) {
      setFeedback([]);
      setFeedbackError(e?.response?.data?.message ?? e?.message ?? "Failed to load feedback");
    } finally {
      setFeedbackLoading(false);
    }
  };
  React.useEffect(() => {
    if (!hasSelectedCompany || !selectedCompanyName) {
      setFeedback([]);
      setFeedbackError(null);
      setFeedbackLoading(false);
      return;
    }

    fetchFeedback(targetId!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSelectedCompany, selectedCompanyName, targetId]);
  
  const submitComment = async () => {
    if (!hasSelectedCompany || !selectedCompanyName) {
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
      const res = await api.post<FeedbackDTO>(
        "/api/feedback",
        {
          targetType: FEEDBACK_TYPE,
          targetId,
          companyName: selectedCompanyName,
          rating,
          comment: text,
        },
        { params: { userId } }
      );
  
      setFeedback((prev) => [res.data, ...prev]);
      setDraftCompanyRatingComment("");
      toast({ title: "Posted", description: "Feedback saved." });
    } catch (e: any) {
      toast({ title: "Post failed", description: e?.response?.data?.message ?? e?.message ?? "Error" });
    }
  };
  const [draftCompanyRatingComment, setDraftCompanyRatingComment] = useState("");

  // Misc UI
  const [hoverShipper, setHoverShipper] = useState<string | null>(null);
  const [hoverConsignee, setHoverConsignee] = useState<string | null>(null);
  const [docsLoadId, setDocsLoadId] = useState<string | null>(null);

  // Role confirm dialog
  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<"shipper" | "consignee" | null>(null);

  /* ---------------------------------------------
     Effects
  ----------------------------------------------*/

  // Suggest consignees
  useEffect(() => {
    const q = consigneeQuery.trim();
    if (!companyId || q.length < 2) {
      setConsigneeSuggestions([]);
      return;
    }

    const t = setTimeout(async () => {
      try {
        setConsigneeLoading(true);
        const res = await api.get<ConsigneeDTO[]>("/api/consignees/suggest", {
          params: { companyId, q, limit: 10 },
        });

        setConsigneeSuggestions(
          (res.data ?? [])
            .filter((x) => x?.id != null)
            .map((c) => ({
              id: c.id,
              label: (c.consigneeCompanyName ?? "").trim(),
            }))
            .filter((x) => x.label.length > 0)
        );
      } catch {
        setConsigneeSuggestions([]);
      } finally {
        setConsigneeLoading(false);
      }
    }, 250);

    return () => clearTimeout(t);
  }, [consigneeQuery, companyId]);

  // Close language dropdown on outside click
  useEffect(() => {
    if (!activeLanguageContactKey) return;

    const closeOnClickOutside = (event: MouseEvent) => {
      const field = languageFieldRefs.current[activeLanguageContactKey];
      if (field && !field.contains(event.target as Node)) {
        setActiveLanguageContactKey(null);
      }
    };

    document.addEventListener("mousedown", closeOnClickOutside);
    return () => document.removeEventListener("mousedown", closeOnClickOutside);
  }, [activeLanguageContactKey]);

  /* ---------------------------------------------
     API: load details + autofill
  ----------------------------------------------*/
  const loadConsigneeDetailsAndAutofill = async (id: number) => {
    if (!companyId) return;

    const res = await api.get<ConsigneeDTO>(`/api/consignees/${id}`, {
      params: { companyId },
    });
    const dto = res.data;

    const normalizedCountry = normalizeCountry(dto.consigneeCompanycountry);
    const normalizedProvince = normalizeProvince(dto.consigneeCompanyprovince ?? dto.consigneeCompanystate);

    setCompany((c) => ({
      ...c,
      name: dto.consigneeCompanyName ?? c.name,
      email: dto.consigneeCompanyemail ?? c.email,
      phone: dto.consigneeCompanynumber ?? c.phone,
      website: dto.consigneeCompanywebsite ?? c.website,
      city: dto.consigneeCompanycity ?? c.city,
      address1: dto.consigneeCompanyaddress ?? c.address1,
      country: normalizedCountry || c.country,
      province: normalizedProvince || c.province,
      postalCode: dto.consigneeCompanypostalCode ?? c.postalCode,
      arContactName: dto.arContactName ?? c.arContactName,
      arEmail: dto.arEmail ?? c.arEmail,
      arPhone: dto.arPhone ?? c.arPhone,
      paymentTerms: dto.paymentTerms ?? c.paymentTerms,
      companyRating: dto.companyRating ?? c.companyRating,
      companyRatingComment: dto.companyRatingComment ?? c.companyRatingComment,
    }));

    if (dto.contacts?.length) {
      setContacts(
        dto.contacts.map((x) => ({
          id: x.id ?? null,
          contactFullname: x.contactFullname ?? "",
          contactRole: x.contactRole ?? "",
          contactEmail: x.contactEmail ?? "",
          contactPhone: x.contactPhone ?? "",
          contactLanguages: x.contactLanguages ?? [],
          contactBirthday: x.contactBirthday ?? null,
          contactRating: x.contactRating ?? 0,
        }))
      );
    } else {
      setContacts([buildContact()]);
    }

    if (dto.companyRatingComment) {
      setComments((prev) => [
        {
          id: uid("cm"),
          author: "System",
          company: dto.consigneeCompanyName ?? company.name ?? "Consignee",
          rating: dto.companyRating ?? 0,
          atISO: new Date().toISOString(),
          text: dto.companyRatingComment,
        },
        ...prev,
      ]);
    }
  };

  /* ---------------------------------------------
     Handlers
  ----------------------------------------------*/

  const updateCompany = <K extends keyof CompanyForm>(key: K, val: CompanyForm[K]) => {
    setCompany((c) => ({ ...c, [key]: val }));
  };

  const updateContact = <K extends keyof ConsigneeContactDTO>(
    index: number,
    key: K,
    val: ConsigneeContactDTO[K]
  ) => {
    setContacts((arr) => arr.map((c, i) => (i === index ? { ...c, [key]: val } : c)));
  };

  const addContact = () => setContacts((arr) => [...arr, buildContact()]);

  const removeContact = (index: number) => {
    setContacts((arr) => (arr.length === 1 ? arr : arr.filter((_, i) => i !== index)));
  };

  const toggleRole = (role: "shipper" | "consignee") => {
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

  

  const handleSaveConsignee = async () => {
    try {
      const payload = {
        consigneeCompanyName: company.name,
        consigneeCompanyaddress: company.address1,
        consigneeCompanycity: company.city,
        consigneeCompanystate: "",
        consigneeCompanyprovince: company.province,
        consigneeCompanycountry: company.country,
        consigneeCompanyemail: company.email,
        consigneeCompanynumber: company.phone,
        consigneeCompanypostalCode: company.postalCode,
        consigneeCompanywebsite: company.website,

        arContactName: company.arContactName,
        arEmail: company.arEmail,
        arPhone: company.arPhone,
        paymentTerms: company.paymentTerms,

        contacts: (contacts ?? []).map((c) => ({
          id: c.id ?? null,
          contactFullname: c.contactFullname,
          contactRole: c.contactRole,
          contactEmail: c.contactEmail,
          contactPhone: c.contactPhone,
          contactLanguages: c.contactLanguages ?? [],
          contactBirthday: c.contactBirthday ?? null,
          contactRating: c.contactRating ?? 0,
        })),

        companyRating: company.companyRating ?? 0,
        companyRatingComment: company.companyRatingComment ?? "",
      };

      const isUpdate = Boolean(selectedConsignee?.id);
      const res = isUpdate
        ? await api.put(`/api/consignees/${selectedConsignee!.id}`, payload, { params: { companyId } })
        : await api.post("/api/consignees", payload, { params: { companyId } });
      const savedId = Number(res.data?.id);
      if (Number.isFinite(savedId)) {
        setSelectedConsignee({ id: savedId, label: company.name || `Consignee ${savedId}` });
      }
      toast({ title: "Saved", description: `Consignee ID: ${res.data?.id ?? "OK"}` });
    } catch (e: any) {
      toast({ title: "Save failed", description: e?.response?.data?.message ?? e?.message ?? "Error" });
    }
  };

  /* ---------------------------------------------
     Search mode logic (optional)
  ----------------------------------------------*/

  const companyHasFilters = useMemo(
    () =>
      Object.values(company).some((value) =>
        typeof value === "string" ? value.trim().length > 0 : false
      ),
    [company]
  );

  const contactsHaveFilters = useMemo(
    () =>
      (contacts ?? []).some((c) => {
        const base = [
          c.contactFullname,
          c.contactRole,
          c.contactEmail,
          c.contactPhone,
          c.contactBirthday,
        ].some((v) => (v ?? "").toString().trim().length > 0);

        return base || (c.contactLanguages?.length ?? 0) > 0 || (c.contactRating ?? 0) > 0;
      }),
    [contacts]
  );

  const searchFiltersFilled = companyHasFilters || contactsHaveFilters || (company.companyRating ?? 0) > 0;
  const hasPendingSearch = searchMode && searchFiltersFilled;

  const handleSearchClick = () => {
    if (!searchMode) {
      searchSnapshotRef.current = {
        company: { ...company },
        contacts: (contacts ?? []).map(cloneContact),
        rating: company.companyRating,
      };
      setCompany(buildBlankSearchCompany());
      setContacts([buildContact()]);
      setActiveLanguageContactKey(null);
      setSearchMode(true);
      toast({ title: "Search mode activated", description: "Fill any fields then press Submit." });
      return;
    }

    if (!searchFiltersFilled) {
      toast({ title: "Add filters", description: "Enter at least one field before submitting." });
      return;
    }

    // Wire later
    console.log("Submitting consignee search...", { company, contacts });
    toast({ title: "Search submitted", description: "Wire backend search later." });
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
    setActiveLanguageContactKey(null);
    searchSnapshotRef.current = null;
    toast({ title: "Search cleared", description: "Back to edit mode." });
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

  /* ---------------------------------------------
     Render
  ----------------------------------------------*/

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
                  {pendingRole === "shipper" ? "Shipper" : pendingRole === "consignee" ? "Consignee" : ""}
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
          {/* Left: Company */}
          <Card className="md:col-span-2 border-sky-100/60 bg-white/90 backdrop-blur">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-lg font-semibold">Consignee Details</CardTitle>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => toggleRole("shipper")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      company.roles.shipper ? "bg-emerald-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Shipper
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleRole("consignee")}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      company.roles.consignee ? "bg-emerald-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Consignee
                  </button>
                </div>

                {/* <Button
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
                )} */}

                <Button
                  className="gap-2 rounded-lg bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110"
                  onClick={handleSaveConsignee}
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

                  <AutocompleteInput
                    className={fieldControlClass}
                    value={
                      selectedConsignee
                        ? { id: selectedConsignee.id, label: selectedConsignee.label }
                        : { id: "", label: company.name }
                    }
                    suggestions={consigneeSuggestions}
                    placeholder={consigneeLoading ? "Searching..." : "Start typing consignee name..."}
                    onInputChange={(text: string) => {
                      setConsigneeQuery(text);
                      setSelectedConsignee(null);
                      updateCompany("name", text);
                    }}
                    onChange={async (item: SuggestionItem) => {
                      const id = Number(item.id);
                      setSelectedConsignee({ id, label: item.label });
                      updateCompany("name", item.label);
                      try {
                        await loadConsigneeDetailsAndAutofill(id);
                        toast({ title: "Loaded", description: "Autofilled from existing consignee." });
                      } catch (e: any) {
                        toast({ title: "Could not load", description: e?.message ?? "Try again." });
                      }
                    }}
                    onCreate={(name: string) => {
                      updateCompany("name", name);
                      toast({ title: "Not found", description: `Create new consignee "${name}" (Phase 2).` });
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
                  <div>
                    <label className="text-sm font-medium text-gray-700">City</label>
                    <Input
                      placeholder="e.g., Toronto"
                      value={company.city}
                      onChange={(e) => updateCompany("city", e.target.value)}
                      className={fieldControlClass}
                    />
                  </div>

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
                    placeholder="e.g., billing@company.com"
                    value={company.email}
                    onChange={(e) => updateCompany("email", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Website</label>
                  <Input
                    placeholder="e.g., https://company.com"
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

              {/* A/R */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-gray-700">A/R Contact Name</label>
                  <Input
                    value={company.arContactName}
                    onChange={(e) => updateCompany("arContactName", e.target.value)}
                    className={fieldControlClass}
                    placeholder="e.g., Sam"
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
            {contacts.map((contact, idx) => {
              const key = `${contact.id ?? "new"}_${idx}`;

              return (
                <div
                  key={key}
                  className="grid md:grid-cols-8 gap-3 items-start border border-sky-100/60 rounded-xl p-3 bg-white/80 shadow-sm"
                >
                  <div className="md:col-span-2">
                    <label className="text-xs font-medium text-gray-600">Full Name</label>
                    <Input
                      value={contact.contactFullname || ""}
                      onChange={(e) => updateContact(idx, "contactFullname", e.target.value)}
                      className={fieldControlClass}
                      placeholder="First & Last name"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-gray-600">Role</label>
                    <Input
                      value={contact.contactRole || ""}
                      onChange={(e) => updateContact(idx, "contactRole", e.target.value)}
                      className={fieldControlClass}
                      placeholder="Receiver / Manager"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-gray-600">Email</label>
                    <Input
                      type="email"
                      value={contact.contactEmail || ""}
                      onChange={(e) => updateContact(idx, "contactEmail", e.target.value)}
                      className={fieldControlClass}
                      placeholder="contact@company.com"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-gray-600">Phone</label>
                    <Input
                      type="tel"
                      inputMode="tel"
                      value={contact.contactPhone || ""}
                      onChange={(e) => updateContact(idx, "contactPhone", formatUsPhoneInput(e.target.value))}
                      className={fieldControlClass}
                      placeholder="+1 (438) 512-3245"
                    />
                  </div>

                  {/* Languages */}
                  <div
                    className="relative"
                    ref={(el) => {
                      if (el) languageFieldRefs.current[key] = el;
                      else delete languageFieldRefs.current[key];
                    }}
                  >
                    <label className="text-xs font-medium text-gray-600">Languages</label>

                    <button
                      type="button"
                      onClick={() => setActiveLanguageContactKey((prev) => (prev === key ? null : key))}
                      className={`w-full flex items-center gap-2 ${fieldControlClass}`}
                    >
                      <div className="flex-1 max-h-[28px] overflow-y-auto pr-1 text-left">
                        {!contact.contactLanguages?.length ? (
                          <span className="text-gray-400 text-xs">Choose...</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {contact.contactLanguages.map((lang) => {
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
                          activeLanguageContactKey === key ? "rotate-180" : ""
                        }`}
                      >
                        ▼
                      </span>
                    </button>

                    {activeLanguageContactKey === key && (
                      <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-gray-200 bg-white/95 backdrop-blur-lg shadow-2xl max-h-48 overflow-y-auto">
                        {LANGUAGES.map((lang) => {
                          const isSelected = (contact.contactLanguages ?? []).includes(lang);

                          return (
                            <label key={lang} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-sky-50">
                              <input
                                type="checkbox"
                                className="accent-sky-500"
                                checked={isSelected}
                                onChange={() => {
                                  const next = isSelected
                                    ? (contact.contactLanguages ?? []).filter((l) => l !== lang)
                                    : [...(contact.contactLanguages ?? []), lang];
                                  updateContact(idx, "contactLanguages", next);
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
                    <label className="text-xs font-medium text-gray-600">Birthday</label>
                    <Input
                      type="date"
                      value={contact.contactBirthday || ""}
                      onChange={(e) => updateContact(idx, "contactBirthday", e.target.value || null)}
                      className={fieldControlClass}
                    />
                  </div>

                  {/* Rating + remove */}
                  <div className="flex flex-col gap-2">
                    <div>
                      <label className="text-xs font-medium text-gray-600">Rating</label>
                      <div className="flex h-11 items-center justify-center gap-1 rounded-xl border border-slate-200/70 bg-white/95 px-3 shadow-sm">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={18}
                            className={`cursor-pointer transition-colors ${
                              star <= (contact.contactRating || 0)
                                ? "fill-yellow-400 text-yellow-400"
                                : "text-gray-300 hover:text-yellow-300"
                            }`}
                            onClick={() => updateContact(idx, "contactRating", star)}
                          />
                        ))}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => removeContact(idx)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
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
                 {loads.map((l) => {
  const loadLabel = l.loadNumber ?? (l.id ? `NI-${l.id}` : "—");

const shipperCompany = l.shipperCompanyName ?? "—";
const shipperLocation = `${l.shipperCity ?? "—"}, ${l.shipperProvince ?? "—"}`;

const clientCompany = l.consigneeCompanyName ?? "—";
// Client city is NOT in your payload -> show dash unless backend sends it 
const clientLocation = `${l.consigneeProvince?? "—"}, ${l.consigneeCountry ?? "—"}`;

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
    onMouseEnter={() => setHoverConsignee(embedId)}
    onMouseLeave={() => setHoverConsignee(null)}
    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
  >
    <MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />
    <motion.span layout className="whitespace-nowrap">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={hoverConsignee === embedId ? "location" : "company"}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
          className="inline-block"
        >
          {hoverConsignee === embedId ? clientLocation : clientCompany}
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
