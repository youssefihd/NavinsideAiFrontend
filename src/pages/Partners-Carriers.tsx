      // src/pages/Partners-Carriers.tsx
import api from "@/lib/axios";
import { feedbackApi, FeedbackDTO } from "@/lib/feedbackApi";
import AutocompleteInput from "@/components/common/AutocompleteInput";
      import React, { useCallback, useMemo, useRef, useState ,useEffect} from "react";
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
      import {
        Eye,
        FileText,
        MapPin,
        Plus,
        Star,
        Save,
        Search,
        Truck,
        Upload,
        Shield,
        ClipboardList,
        X,
      } from "lucide-react";
import { FEEDBACK_TARGETS } from "@/constants/feedback";

type CarrierContactDTO = {
  id?: number;
  fullName?: string;
  role?: string;
  email?: string;
  phone?: string;
  languages?: string[];
  birthday?: string; // "YYYY-MM-DD"
  rating?: number;
};

type CarrierDocDTO = {
  id: number;
  originalFileName: string;
  sizeBytes: number;
  uploadedAt: string; // ISO
};

type CarrierDTO = {
  id?: number;
  name?: string;
  mcNumber?: string;
  dotNumber?: string;
  usDOT?: string;
  postalCode?: string;
  address1?: string;
  email?: string;
  phone?: string;
  country?: string;
  province?: string;
  city?: string;
  rating?: number;

  insurer?: string;
  policyNumber?: string;
  policyExpiry?: string; // "YYYY-MM-DD"

  cargoLiabilityAmount?: number | null;
  cargoLiabilityCurrency?: "USD" | "CAD";

  website?: string | null;

  equipmentIds?: number[];
  equipmentTypes?: string[];

  arContactName?: string;
  arEmail?: string;
  arPhone?: string;
  paymentTerms?: string;

  contacts?: CarrierContactDTO[]; // ✅ LIST

  companyRating?: number;
  companyRatingComment?: string;
};



      type LoadRow = {
        id: string;
        shipper: string;
        consignee: string;
        profit: number;
        dateISO: string;
      };
type Contact = {
  id: string;
  firstName: string; // maps to DTO.fullName
  lastName: string;  // maps to DTO.role
  email: string;
  phone: string;
  languages: string[];
  birthday: string;
  rating: number;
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
consigneeCompanyName?: string | null;
  consigneeCountry?: string | null;
  // if you add it later in DTO:
 consigneeProvince?: string | null;
 clientCompanyprovince?: string | null;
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
  company: CarrierDTO; // (you can rename snapshot field too, but not required)
  contacts: Contact[];
  rating: number;
};

const buildDefaultCompany = (): CarrierDTO => ({
  name: "",
  phone: "",
  email: "",
  website: "",
  city: "",
  province: "",
  country: "Canada",
postalCode:"",
  arContactName: "",
  arEmail: "",
  arPhone: "",
  paymentTerms: "",
address1:"",
  insurer: "",
  policyNumber: "",
  policyExpiry: "",
  cargoLiabilityAmount: null,
  cargoLiabilityCurrency: "USD",
  mcNumber: "",
  dotNumber: "",
usDOT: "",
  equipmentIds: [],
  equipmentTypes: [],

  rating: 0,
  companyRating: 0,
  companyRatingComment: "",
});

const buildBlankSearchCompany = (): CarrierDTO => ({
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

    
      export default function PartnersCarriers() {
        /* ---------------------------------
          Company + A/R state
        ---------------------------------- */
        const [company, setCompany] = useState<CarrierDTO>(() => buildDefaultCompany());


        /* ---------------------------------
          Contacts (dynamic list)
        ---------------------------------- */
        const LANGUAGES = ["English", "Mandarin", "Spanish", "Arabic", "French", "Hindi"];
        type EquipmentOption = { id: number; type: string };

const [equipmentOptions, setEquipmentOptions] = useState<EquipmentOption[]>([]);
useEffect(() => {
  (async () => {
    const res = await api.get("/api/equipments"); // <-- your endpoint
    setEquipmentOptions(res.data); // expected: [{id:1,type:"Dry Van"}, ...]
  })();
}, []);

        const EQUIPMENT_OPTIONS = [
          "Dry Van",
          "Reefer",
          "Flatbed",
          "Step Deck",
          "RGN",
          "Conestoga",
          "Power Only",
          "Box Truck",
          "Sprinter",
          "Tanker",
        ];

        const fieldControlClass =
          "h-11 w-full rounded-xl border border-slate-200/70 bg-white/95 px-3 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-sky-100";

        const [contacts, setContacts] = useState<Contact[]>(() => [buildContact()]);
        const [searchMode, setSearchMode] = useState(false);
        const searchSnapshotRef = React.useRef<ClientFormSnapshot | null>(null);
        const [activeLanguageContact, setActiveLanguageContact] = useState<string | null>(null);
        const languageFieldRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
        const [hoverShipper, setHoverShipper] = useState<string | null>(null);
        const [hoverConsignee, setHoverConsignee] = useState<string | null>(null);
const companyId = localStorage.getItem("companyId") || "";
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






        // Docs sidebar
        const [docsSidebarOpen, setDocsSidebarOpen] = useState(false);
const fetchCarriers = async (search?: string) => {
  const res = await api.get("/api/carriers/search", {
    params: { companyId, search: search?.trim() || "" },
  });
  return res.data; // CarrierDTO[]
};
const suggestCarriers = async (q: string) => {
  const res = await api.get("/api/carriers/suggest", {
    params: { companyId, q, limit: 10 },
  });
  return res.data; // CarrierDTO[]
};
type SuggestionItem = { id: string | number; label: string };

const [selectedCarrier, setSelectedCarrier] = useState<SuggestionItem | null>(null);
const [carrierQuery, setCarrierQuery] = useState("");
const [carrierSuggestions, setCarrierSuggestions] = useState<SuggestionItem[]>([]);
const [carrierLoading, setCarrierLoading] = useState(false);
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
}, [selectedCarrier?.id]); // change this dependency per page (selectedClient?.id etc)

useEffect(() => {
  const id = Number(selectedCarrier?.id);
  if (!id || Number.isNaN(id)) {
    setLoads([]);
    return;
  }

  fetchLoads({ partnerId: id, type: "CARRIER" });
}, [selectedCarrier?.id]);
useEffect(() => {
  const q = carrierQuery.trim();
  if (!q) {
    setCarrierSuggestions([]);
    setCarrierLoading(false);
    return;
  }

  const t = setTimeout(async () => {
    try {
      setCarrierLoading(true);
      const list = await suggestCarriers(q); // <-- your function
      setCarrierSuggestions(
        (list || []).map((c: any) => ({ id: c.id, label: c.name }))
      );
    } finally {
      setCarrierLoading(false);
    }
  }, 250);

  return () => clearTimeout(t);
}, [carrierQuery]);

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
const FEEDBACK_TYPE: "CARRIER" | "CLIENT" | "SHIPPER" | "CONSIGNEE" = "CARRIER"; const hasSelectedCompany = Boolean(selectedCarrier?.id);
const targetId = hasSelectedCompany ? Number(selectedCarrier?.id) : undefined;
const selectedCompanyName = hasSelectedCompany
  ? (selectedCarrier?.label ?? company.name ?? "").trim()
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

        /* ---------------------------------
          Load dialogs (Accounting-style)
        ---------------------------------- */
        const [viewLoadId, setViewLoadId] = useState<string | null>(null);
        const [docsLoadId, setDocsLoadId] = useState<string | null>(null);

        const [loadFrameLoaded, setLoadFrameLoaded] = useState(false);

        const loadFrameRef = useRef<HTMLIFrameElement | null>(null);
        const dialogTitleRef = useRef<HTMLHeadingElement | null>(null);
        const lastFocusedRef = useRef<HTMLElement | null>(null);

        // Inject CSS into iframe (same pattern as Accounting)
        const injectLoadEmbedCSS = useCallback(() => {
          const node = loadFrameRef.current;
          const doc = node?.contentDocument || node?.contentWindow?.document;
          if (!doc) return;

          doc.documentElement.setAttribute("data-embed", "1");

          if (!doc.getElementById("embed-hide-chrome")) {
            const style = doc.createElement("style");
            style.id = "embed-hide-chrome";
            style.textContent = `
              html[data-embed] header, html[data-embed] nav, html[data-embed] aside,
              html[data-embed] [data-app-chrome="topbar"], html[data-embed] [data-app-chrome="sidebar"],
              html[data-embed] .app-topbar, html[data-embed] .app-sidebar { display: none !important; }

              html[data-embed] main, html[data-embed] #root, html[data-embed] .content,
              html[data-embed] [data-app-content], html[data-embed] body {
                margin: 0 !important; padding: 0 !important; max-width: 100% !important; width: 100% !important;
                background: #fff !important; overflow: auto !important;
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
      const updateCompany = <K extends keyof CarrierDTO>(key: K, val: CarrierDTO[K]) => {
  setCompany((c) => ({ ...c, [key]: val }));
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

       
const handleSaveCarrier = async () => {
  try {
    const dto: CarrierDTO = {
      id: carrierId ?? undefined,

      name: company.name,
      mcNumber: company.mcNumber,
      dotNumber: company.dotNumber,
      usDOT: company.usDOT,

      email: company.email,
      phone: company.phone,
      address1: company.address1,
      postalCode: company.postalCode,

      country: company.country || null,
      province: company.province || null,
      city: company.city || null,

      rating: company.rating ?? 0,
      website: company.website || null,

      insurer: company.insurer,
      policyNumber: company.policyNumber,
      policyExpiry: company.policyExpiry || null,

      cargoLiabilityAmount:
        company.cargoLiabilityAmount == null ? null : Number(company.cargoLiabilityAmount),
      cargoLiabilityCurrency: company.cargoLiabilityCurrency,

      equipmentIds: company.equipmentIds ?? [],
      equipmentTypes: company.equipmentTypes ?? [],

      arContactName: company.arContactName,
      arEmail: company.arEmail,
      arPhone: company.arPhone,
      paymentTerms: company.paymentTerms,

      // ✅ NEW: contacts list
      contacts: contacts.map((c) => ({
        fullName: c.firstName,
        role: c.lastName,
        email: c.email,
        phone: c.phone,
        languages: c.languages ?? [],
        birthday: c.birthday || null,
        rating: c.rating ?? 0,
      })),

      companyRating: company.companyRating ?? 0,
      companyRatingComment: company.companyRatingComment ?? "",
    };

    const isUpdate = Number.isFinite(carrierId);
    const res = isUpdate
      ? await api.put(`/api/carriers/${carrierId}`, dto, { params: { companyId } })
      : await api.post("/api/carriers", dto, { params: { companyId } });

    const savedId = Number(res.data?.id ?? carrierId);
    if (Number.isFinite(savedId)) {
      setCarrierId(savedId);
      setSelectedCarrier({ id: savedId, label: company.name || `Carrier ${savedId}` });

      // refresh docs
      try {
        const docs = await listCarrierDocs(savedId);
        setCarrierDocs(docs);
      } catch {}
    }

    toast({ title: "Saved", description: `Carrier ID: ${res.data.id}` });
  } catch (e: any) {
    toast({
      title: "Save failed",
      description: e?.response?.data?.message ?? e?.message ?? "Error",
    });
  }
};
 type FeedbackDTO = {
  id: number;
  username: string;
  companyName: string;
  rating: number;
  comment: string;
  createdAt: string;
};


const loadCarrierDetailsAndAutofill = async (id: number) => {
  const res = await api.get<CarrierDTO>(`/api/carriers/${id}`, {
    params: { companyId },
  });

  const dto = res.data;
  setCarrierId(id);

  setCompany((c) => ({
    ...c,
    name: dto.name ?? c.name,
    mcNumber: dto.mcNumber ?? c.mcNumber,
    dotNumber: dto.dotNumber ?? c.dotNumber,
    usDOT: dto.usDOT ?? c.usDOT,

    email: dto.email ?? c.email,
    phone: dto.phone ?? c.phone,
    website: dto.website ?? c.website,

    address1: dto.address1 ?? c.address1,
    postalCode: dto.postalCode ?? c.postalCode,

    country: (dto.country ?? "") as any,
    province: (dto.province ?? "") as any,
    city: dto.city ?? c.city,

    insurer: dto.insurer ?? c.insurer,
    policyNumber: dto.policyNumber ?? c.policyNumber,
    policyExpiry: dto.policyExpiry ?? c.policyExpiry,

    cargoLiabilityAmount: (dto.cargoLiabilityAmount as any) ?? c.cargoLiabilityAmount,
    cargoLiabilityCurrency: (dto.cargoLiabilityCurrency as any) ?? c.cargoLiabilityCurrency,

    equipmentIds: dto.equipmentIds ?? [],
    equipmentTypes: dto.equipmentTypes ?? [],

    rating: dto.rating ?? c.rating,
    arContactName: dto.arContactName ?? c.arContactName,
    arEmail: dto.arEmail ?? c.arEmail,
    arPhone: dto.arPhone ?? c.arPhone,
    paymentTerms: dto.paymentTerms ?? c.paymentTerms,

    companyRating: dto.companyRating ?? c.companyRating,
    companyRatingComment: dto.companyRatingComment ?? c.companyRatingComment,
  }));

  // ✅ contacts list
  if (dto.contacts?.length) {
    setContacts(
      dto.contacts.map((cc) => ({
        id: uid("c"),
        firstName: cc.fullName ?? "",
        lastName: cc.role ?? "",
        email: cc.email ?? "",
        phone: cc.phone ?? "",
        languages: cc.languages ?? [],
        birthday: cc.birthday ?? "",
        rating: cc.rating ?? 0,
      }))
    );
  } else {
    setContacts([buildContact()]);
  }

  // ✅ load docs
  try {
    const docs = await listCarrierDocs(id);
    setCarrierDocs(docs);
  } catch {
    setCarrierDocs([]);
  }

  if (typeof dto.rating === "number") updateCompany("rating", Math.round(dto.rating));
};

const removeCarrierDoc = (docId: number) => {
  // If you later add DELETE endpoint, call it here.
  setCarrierDocs((arr) => arr.filter((d) => d.id !== docId));
};

        const companyHasFilters = useMemo(
          () =>
            Object.values(company).some((value) =>
              typeof value === "string" ? value.trim().length > 0 : false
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

          console.log("Submitting carrier search...", { company, contacts, rating });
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
const [carrierId, setCarrierId] = useState<number | null>(null);
const [carrierDocs, setCarrierDocs] = useState<CarrierDocDTO[]>([]);

     const listCarrierDocs = async (carrierId: number) => {
  const res = await api.get(`/api/carriers/${carrierId}/documents`, { params: { companyId } });
  return res.data as CarrierDocDTO[];
};

const uploadCarrierDocs = async (carrierId: number, files: FileList) => {
  const fd = new FormData();
  Array.from(files).forEach((f) => fd.append("files", f));

  const res = await api.post(`/api/carriers/${carrierId}/documents`, fd, {
    params: { companyId },
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data; // backend returns list of saved docs or metadata
};

const downloadCarrierDocUrl = (carrierId: number, docId: number) => {
  // if your axios baseURL is set, you can use it; otherwise open relative URL:
  const base = (api.defaults.baseURL || "").replace(/\/$/, "");
  return `${base}/api/carriers/${carrierId}/documents/${docId}/download?companyId=${encodeURIComponent(companyId)}`;
};

const onUploadCarrierDocs = async (files: FileList | null) => {
  if (!files || files.length === 0) return;

  if (!carrierId) {
    toast({
      title: "Save carrier first",
      description: "You need a carrier ID before uploading documents.",
    });
    return;
  }

  try {
    await uploadCarrierDocs(carrierId, files);
    const refreshed = await listCarrierDocs(carrierId);
    setCarrierDocs(refreshed);
    toast({ title: "Uploaded", description: `${files.length} file(s) uploaded.` });
  } catch (e: any) {
    toast({
      title: "Upload failed",
      description: e?.response?.data?.message ?? e?.message ?? "Error",
    });
  }
};

const toggleEquipment = (eq: { id: number; type: string }) => {
  setCompany((c) => {
    const ids = c.equipmentIds ?? [];
    const types = c.equipmentTypes ?? [];
    const hasId = ids.includes(eq.id);

    return {
      ...c,
      equipmentIds: hasId ? ids.filter((id) => id !== eq.id) : [...ids, eq.id],
      equipmentTypes: hasId ? types.filter((t) => t !== eq.type) : [...types, eq.type],
    };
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

        const formatBytes = (bytes: number) => {
          if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
          const units = ["B", "KB", "MB", "GB"];
          let i = 0;
          let n = bytes;
          while (n >= 1024 && i < units.length - 1) {
            n /= 1024;
            i += 1;
          }
          return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
        };


        /* ---------------------------------
          Render
        ---------------------------------- */
        return (
          <>
            <style>{truckLoaderCSS}</style>

            {/* Docs Sidebar */}
            <AnimatePresence>
              {docsSidebarOpen && (
                <>
                  <motion.div
                    className="fixed inset-0 z-40 bg-black/30"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setDocsSidebarOpen(false)}
                  />
                  <motion.aside
                    className="fixed right-0 top-0 z-50 h-full w-full max-w-md border-l border-slate-200 bg-white shadow-2xl"
                    initial={{ x: 420 }}
                    animate={{ x: 0 }}
                    exit={{ x: 420 }}
                    transition={{ type: "spring", stiffness: 280, damping: 28 }}
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-slate-600" />
                        <span className="text-sm font-semibold text-slate-800">Carrier Documents</span>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setDocsSidebarOpen(false)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="p-4 space-y-3">
                   {!carrierDocs?.length ? (
  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-600">
    No documents uploaded yet.
  </div>
) : (
  <div className="space-y-2">
    {carrierDocs.map((d) => (
      <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-800">{d.originalFileName}</div>
          <div className="text-xs text-slate-500">
            {formatBytes(d.sizeBytes)} • {new Date(d.uploadedAt).toLocaleDateString()}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!carrierId) return;
              window.open(downloadCarrierDocUrl(carrierId, d.id), "_blank", "noopener,noreferrer");
            }}
          >
            Open
          </Button>
          <Button variant="ghost" size="sm" onClick={() => removeCarrierDoc(d.id)}>
            Remove
          </Button>
        </div>
      </div>
    ))}
  </div>
)}

                    </div>
                  </motion.aside>
                </>
              )}
            </AnimatePresence>

            <div className="space-y-8 w-full px-2 md:px-6">
              {/* Company Info + Rating Side-by-Side */}
              <div className="grid md:grid-cols-3 gap-6">
                {/* Left: Company Info */}
                <Card className="md:col-span-2 border-sky-100/60 bg-white/90 backdrop-blur">
                  <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <CardTitle className="text-lg font-semibold">Company Details</CardTitle>
                    <div className="flex flex-wrap items-center gap-2">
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
                        onClick={handleSaveCarrier}
                      >
                        <Save className="h-4 w-4" />
                        Save
                      </Button>
                    </div>
                  </CardHeader>

            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Company name</label>
                  <div>
  <AutocompleteInput
    value={
      selectedCarrier
        ? { id: selectedCarrier.id, label: selectedCarrier.label }
        : { id: "", label: company.name }
    }
    suggestions={carrierSuggestions}
    placeholder={carrierLoading ? "Searching..." : "Start typing carrier name..."}
    onInputChange={(text: string) => {
      setCarrierQuery(text);
      setSelectedCarrier(null);
      updateCompany("name", text);
    }}
   onChange={async (item: SuggestionItem) => {
  const id = Number(item.id);
  setSelectedCarrier({ id, label: item.label });
  updateCompany("name", item.label);

  try {
    await loadCarrierDetailsAndAutofill(id);
    toast({ title: "Carrier loaded", description: "Autofilled from existing carrier." });
  } catch (e: any) {
    toast({
      title: "Could not load carrier",
      description: e?.response?.data?.message ?? e?.message ?? "Try again.",
    });
  }
}}

    onCreate={(name: string) => {
      updateCompany("name", name);
      toast({
        title: "Not found",
        description: `Create new carrier "${name}" (Phase 2).`,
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
      placeholder="e.g., Toronto"
      value={company.city || ""}
      onChange={(e) => updateCompany("city", e.target.value)}
      className={fieldControlClass}
    />
  </div>

  {/* Province / State */}
  <div>
    <label className="text-sm font-medium text-gray-700">Province / State</label>
    <select
      value={company.province || ""}
      onChange={(e) => updateCompany("province", e.target.value)}
      className={`${fieldControlClass} appearance-none`}
    >
      <option value="">Select...</option>
      {company.country === "Canada"
        ? ["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Nova Scotia","Ontario","Prince Edward Island","Quebec","Saskatchewan"]
            .map((prov) => (
              <option key={prov} value={prov}>{prov}</option>
            ))
        : ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"]
            .map((state) => (
              <option key={state} value={state}>{state}</option>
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

          {/* Right: Rating & Quick Reviews */}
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

      {/* ===================== NEW SECTION (between Company Details and Contacts) ===================== */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Insurance + Documents */}
        <Card className="border-emerald-100/60 bg-white/90 backdrop-blur">
          <CardHeader className="flex items-center justify-between gap-3 md:flex-row">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5 text-emerald-600" />
              Insurance & Documents
            </CardTitle>

            <div className="flex items-center gap-2">
              {/* Upload from PC */}
              <input
                id="carrier-doc-upload"
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  onUploadCarrierDocs(e.target.files);
                  e.currentTarget.value = ""; // allow re-uploading same file
                }}
              />

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => document.getElementById("carrier-doc-upload")?.click()}
              >
                <Upload className="h-4 w-4" />
                Upload
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setDocsSidebarOpen(true)}
                disabled={!carrierDocs?.length}
              >
                <FileText className="h-4 w-4" />
                View Docs
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Insurer</label>
                <Input
                  value={company.insurer}
                  onChange={(e) => updateCompany("insurer", e.target.value)}
                  className={fieldControlClass}
                  placeholder="e.g., Great West"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Policy Number</label>
                <Input
                  value={company.policyNumber}
                  onChange={(e) => updateCompany("policyNumber", e.target.value)}
                  className={fieldControlClass}
                  placeholder="e.g., POL-123456"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Policy Expiry Date</label>
                <Input
                  type="date"
                  value={company.policyExpiry}
                  onChange={(e) => updateCompany("policyExpiry", e.target.value)}
                  className={fieldControlClass}
                />
              </div>

              {/* Cargo Liability Amount + Currency */}
              <div className="md:col-span-1">
                <label className="text-sm font-medium text-gray-700">Cargo Liability Amount</label>
                <div className="relative">
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    placeholder="e.g., 250000"
                    value={company.cargoLiabilityAmount ?? ""}
                    onChange={(e) =>
                      updateCompany(
                        "cargoLiabilityAmount",
                        e.target.value === "" ? "" : Number(e.target.value)
                      )
                    }
                    className={`${fieldControlClass} pr-20`}
                  />
                  <select
                    value={company.cargoLiabilityCurrency || "USD"}
                    onChange={(e) =>
                      updateCompany("cargoLiabilityCurrency", e.target.value as "USD" | "CAD")
                    }
                    className="absolute inset-y-0 right-2 my-2 rounded-lg border border-slate-200 bg-white/95 px-2 text-xs font-semibold text-slate-700"
                  >
                    <option value="USD">USD</option>
                    <option value="CAD">CAD</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
  <div className="flex items-center justify-between">
    <div className="text-sm font-semibold text-slate-800">Uploaded files</div>
    <div className="text-xs text-slate-500">{carrierDocs.length} total</div>
  </div>

  {!carrierDocs.length ? (
    <div className="mt-2 text-sm text-slate-600">No uploads yet.</div>
  ) : (
    <div className="mt-2 space-y-2">
      {carrierDocs.slice(0, 3).map((d) => (
        <div
          key={d.id}
          className="flex items-center justify-between gap-3 rounded-lg bg-white p-2"
        >
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-800">{d.originalFileName}</div>
            <div className="text-xs text-slate-500">
              {formatBytes(d.sizeBytes)} • {new Date(d.uploadedAt).toLocaleDateString()}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!carrierId) return;
                window.open(downloadCarrierDocUrl(carrierId, d.id), "_blank", "noopener,noreferrer");
              }}
            >
              Open
            </Button>

            <Button variant="ghost" size="sm" onClick={() => removeCarrierDoc(d.id)}>
              Remove
            </Button>
          </div>
        </div>
      ))}

      {carrierDocs.length > 3 && (
        <Button variant="outline" size="sm" onClick={() => setDocsSidebarOpen(true)}>
          View all
        </Button>
      )}
    </div>
  )}
</div>

          </CardContent>
        </Card>



                {/* Equipment + MC/USDOT*/}
                <Card className="border-sky-100/60 bg-white/90 backdrop-blur">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-sky-600" />
                      Equipment & Authority
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">MC Number</label>
                        <Input
                          value={company.mcNumber}
                          onChange={(e) => updateCompany("mcNumber", e.target.value)}
                          className={fieldControlClass}
                          placeholder="e.g., MC123456"
                        />
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">USDOT</label>
                        <Input
                          value={company.usDOT}
                          onChange={(e) => updateCompany("usDOT", e.target.value)}
                          className={fieldControlClass}
                          placeholder="e.g., 987654"
                        />
                      </div>
                    </div>

                 <div>
  <label className="text-sm font-medium text-gray-700">Equipment Types</label>

  <div className="mt-2 flex flex-wrap gap-2">
    {equipmentOptions.map((eq) => {
const active = (company.equipmentIds ?? []).includes(eq.id);

      return (
        <button
          key={eq.id}
          type="button"
          onClick={() => toggleEquipment(eq)}  // pass object
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
            active
              ? "border-emerald-200 bg-emerald-600 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {eq.type}
        </button>
      );
    })}
  </div>
</div>
                  </CardContent>
                </Card>
              </div>
              {/* ===================== END NEW SECTION ===================== */}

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
                          placeholder="Head of Dispatch"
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
                        <label className="text-xs font-medium text-gray-600">Languages</label>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveLanguageContact((prev) => (prev === contact.id ? null : contact.id))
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
                     <TableHead>Shipper</TableHead>
                     <TableHead>Consignee</TableHead>
                     <TableHead className="text-right">Profit</TableHead>
                     <TableHead className="text-right">Actions</TableHead>
                   </TableRow>
                 </TableHeader>
                 <TableBody>
                  {pagedLoads.map((l) => {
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
 
