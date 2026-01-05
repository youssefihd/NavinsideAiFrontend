      // src/pages/Partners-Carriers.tsx

      import React, { useCallback, useMemo, useRef, useState } from "react";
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

      type CarrierDoc = {
        id: string;
        name: string;
        type: string;
        size: number;
        uploadedAtISO: string;
      };

      type Company = {
        name: string;
        phone: string;
        address1: string;
        address2?: string;
        province: string;
        postalCode: string;
        country: string;
        arContactName: string;
        arEmail: string;
        arPhone: string;
        paymentTerms: string;

        // Insurance
        insurer: string;
        policyNumber: string;
        policyExpiry: string; // YYYY-MM-DD
        cargoLiabilityAmount: string; // keep as string for now (formatting later)

        // Carrier identifiers
        mcNumber: string;
        USDOT: string;
        equipmentTypes: string[]; // multi-select

        // Docs
        carrierDocs: CarrierDoc[];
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

      type ClientFormSnapshot = {
        company: Company;
        contacts: Contact[];
        rating: number;
      };

      const buildDefaultCompany = (): Company => ({
        name: "",
        phone: "",
        address1: "",
        address2: "",
        province: "",
        postalCode: "",
        country: "Canada",
        arContactName: "",
        arEmail: "",
        arPhone: "",
        paymentTerms: "",

        insurer: "",
        policyNumber: "",
        policyExpiry: "",
        cargoLiabilityAmount: "",

        mcNumber: "",
        USDOT: "",
        equipmentTypes: [],

        carrierDocs: [],
      });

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

      export default function PartnersCarriers() {
        /* ---------------------------------
          Company + A/R state
        ---------------------------------- */
        const [company, setCompany] = useState<Company>(() => buildDefaultCompany());

        /* ---------------------------------
          Contacts (dynamic list)
        ---------------------------------- */
        const LANGUAGES = ["English", "Mandarin", "Spanish", "Arabic", "French", "Hindi"];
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

        // Docs sidebar
        const [docsSidebarOpen, setDocsSidebarOpen] = useState(false);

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
        const [rating, setRating] = useState<number>(0);
        const [newComment, setNewComment] = useState<string>("");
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
        const updateCompany = <K extends keyof Company>(key: K, val: Company[K]) => {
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

        const submitComment = () => {
          const text = newComment.trim();
          if (!text) return;
          setComments((arr) => [
            {
              id: uid("cm"),
              author: "You",
              company: company.name || "Navinside Carrier",
              rating: rating || 0,
              atISO: new Date().toISOString(),
              text,
            },
            ...arr,
          ]);
          setNewComment("");
        };

        const handleSave = () => {
          if (searchMode) {
            toast({
              title: "Search mode active",
              description: "Submit or clear your search filters before saving carrier data.",
            });
            return;
          }
          console.log("Saving carrier...", { company, contacts, rating, comments });
          toast({
            title: "Draft saved",
            description: "Carrier details stored locally (wire API next).",
          });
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

        const searchFiltersFilled = companyHasFilters || contactsHaveFilters || rating > 0;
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
            setRating(snapshot.rating);
          } else {
            setCompany(buildDefaultCompany());
            setContacts([buildContact()]);
            setRating(0);
          }
          setSearchMode(false);
          setActiveLanguageContact(null);
          searchSnapshotRef.current = null;
          toast({
            title: "Search cleared",
            description: "Returned to full edit mode.",
          });
        };

        const onUploadCarrierDocs = (files: FileList | null) => {
          if (!files || files.length === 0) return;
          const incoming: CarrierDoc[] = Array.from(files).map((f) => ({
            id: uid("doc"),
            name: f.name,
            type: f.type || "file",
            size: f.size,
            uploadedAtISO: new Date().toISOString(),
          }));
          setCompany((c) => ({ ...c, carrierDocs: [...c.carrierDocs, ...incoming] }));
          toast({ title: "Uploaded", description: `${incoming.length} document(s) added.` });
        };

        const removeCarrierDoc = (docId: string) => {
          setCompany((c) => ({ ...c, carrierDocs: c.carrierDocs.filter((d) => d.id !== docId) }));
        };

        const toggleEquipment = (eq: string) => {
          setCompany((c) => {
            const exists = c.equipmentTypes.includes(eq);
            return {
              ...c,
              equipmentTypes: exists ? c.equipmentTypes.filter((x) => x !== eq) : [...c.equipmentTypes, eq],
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
                      {!company.carrierDocs.length ? (
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-600">
                          No documents uploaded yet.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {company.carrierDocs.map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3 shadow-sm"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-slate-800">{d.name}</div>
                                <div className="text-xs text-slate-500">
                                  {formatBytes(d.size)} • {new Date(d.uploadedAtISO).toLocaleDateString()}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => toast({ title: "Open", description: "Wire to backend file URL later." })}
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
                        onClick={handleSave}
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
                  <Input
                    placeholder="e.g., NorthStar Distribution Inc."
                    value={company.name}
                    onChange={(e) => updateCompany("name", e.target.value)}
                    className={fieldControlClass}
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

                  <div>
                  <label className="text-sm font-medium text-gray-700">Company Email</label>
                  <Input
                    placeholder="e.g., support@navinside.ai"
                    value={company.address1}
                    onChange={(e) => updateCompany("address1", e.target.value)}
                    className={fieldControlClass}
                  />
                </div>

                          <div>
                  <label className="text-sm font-medium text-gray-700">Website</label>
                  <Input
                    placeholder="e.g., https://navinside.ai"
                    value={company.address1}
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
              <div className="flex flex-col items-center text-center">
                <div className="mb-2">
                  <StaticStars value={rating || 0} size={18} />
                </div>
                <div className="text-sm text-gray-600">{rating ? `${rating}/5 stars` : "No rating yet"}</div>
                <div className="text-xs text-gray-400">Rating syncs automatically once loads deliver.</div>
              </div>

              <Separator />

              {/* Comment feed */}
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
                        <span className="text-[10px] text-gray-400">{new Date(c.atISO).toLocaleDateString()}</span>
                      </div>
                      <p className="mt-1 text-sm leading-snug text-gray-800">{c.text}</p>
                    </div>
                  ))}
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
                disabled={!company.carrierDocs.length}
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
                <div className="text-xs text-slate-500">{company.carrierDocs.length} total</div>
              </div>

              {!company.carrierDocs.length ? (
                <div className="mt-2 text-sm text-slate-600">No uploads yet.</div>
              ) : (
                <div className="mt-2 space-y-2">
                  {company.carrierDocs.slice(0, 3).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3 rounded-lg bg-white p-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-800">{d.name}</div>
                        <div className="text-xs text-slate-500">{formatBytes(d.size)}</div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeCarrierDoc(d.id)}>
                        Remove
                      </Button>
                    </div>
                  ))}

                  {company.carrierDocs.length > 3 && (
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
                          value={company.USDOT}
                          onChange={(e) => updateCompany("USDOT", e.target.value)}
                          className={fieldControlClass}
                          placeholder="e.g., 987654"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Equipment Types</label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {EQUIPMENT_OPTIONS.map((eq) => {
                          const active = company.equipmentTypes.includes(eq);
                          return (
                            <button
                              key={eq}
                              type="button"
                              onClick={() => toggleEquipment(eq)}
                              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                active
                                  ? "border-emerald-200 bg-emerald-600 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {eq}
                            </button>
                          );
                        })}
                      </div>

                      {!company.equipmentTypes.length && (
                        <div className="mt-2 text-xs text-slate-500">Select at least one equipment type.</div>
                      )}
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

                      {contacts.length > 1 && (
                        <div className="md:col-span-7 flex justify-end">
                          <Button variant="ghost" size="sm" onClick={() => removeContact(contact.id)}>
                            Remove contact
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* History Table (kept same) */}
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
                          const embedId = row.id.replace(/[^0-9]/g, "") || row.id;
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
                                  <MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />
                                  <motion.span layout className="whitespace-nowrap">
                                    <AnimatePresence initial={false} mode="popLayout">
                                      <motion.span
                                        key={hoverShipper === row.id ? "company" : "location"}
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -4 }}
                                        transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
                                        className="inline-block"
                                      >
                                        {hoverShipper === row.id
                                          ? shipperMeta.company ?? shipperMeta.location ?? "—"
                                          : shipperMeta.location ?? shipperMeta.company ?? "—"}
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
                                          ? consigneeMeta.company ?? consigneeMeta.location ?? "—"
                                          : consigneeMeta.location ?? consigneeMeta.company ?? "—"}
                                      </motion.span>
                                    </AnimatePresence>
                                  </motion.span>
                                </span>
                              </TableCell>

                              <TableCell className="text-right font-semibold">{dollars(row.profit)}</TableCell>

                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <Dialog
                                    open={viewLoadId === row.id}
                                    onOpenChange={(open) => {
                                      if (open) {
                                        setLoadFrameLoaded(false);
                                        setViewLoadId(row.id);
                                        return;
                                      }
                                      setLoadFrameLoaded(false);
                                      setViewLoadId(null);
                                      const toFocus = lastFocusedRef.current;
                                      lastFocusedRef.current = null;
                                      setTimeout(() => toFocus?.focus(), 0);
                                    }}
                                  >
                                    <DialogTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        className="gap-2 hover:bg-sky-50"
                                        onClick={(evt) => {
                                          if (evt.currentTarget instanceof HTMLElement) {
                                            lastFocusedRef.current = evt.currentTarget;
                                          }
                                          setLoadFrameLoaded(false);
                                        }}
                                      >
                                        <Eye className="h-4 w-4" />
                                        View
                                      </Button>
                                    </DialogTrigger>

                                    <DialogContent className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-[1400px] border-0 bg-transparent p-0 shadow-none outline-none">
                                      <motion.div
                                        initial={{ opacity: 0, y: 24, scale: 0.985 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 12, scale: 0.99 }}
                                        transition={{ duration: 0.2, ease: [0.22, 0.61, 0.36, 1] }}
                                        className="flex h-[86vh] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_24px_54px_-20px_rgba(15,23,42,0.40)] will-change-transform"
                                      >
                                        <DialogHeader className="flex flex-row items-start justify-between gap-3 border-b border-slate-200/60 px-6 py-4">
                                          <DialogTitle ref={dialogTitleRef} tabIndex={-1} className="sr-only">
                                            Load details
                                          </DialogTitle>
                                          <DialogDescription className="sr-only">
                                            Embedded preview of the selected load.
                                          </DialogDescription>

                                          {viewLoadId === row.id ? (
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="sm"
                                              className="shrink-0"
                                              onClick={() =>
                                                window.open(`/loads/update/${embedId}`, "_blank", "noopener,noreferrer")
                                              }
                                            >
                                              Open in new tab
                                            </Button>
                                          ) : (
                                            <div aria-hidden className="h-9" />
                                          )}
                                        </DialogHeader>

                                        <div className="relative flex-1 bg-slate-50/40">
                                          {!loadFrameLoaded && (
                                            // Fully opaque overlay so the iframe (and sidebar) can't "bleed through" while loading.
                                            <div className="absolute inset-0 z-10 grid place-items-center bg-white">
                                              <div className="flex flex-col items-center gap-3">
                                                <div className="truck-bob">
                                                  <Truck className="h-8 w-8 text-emerald-600" aria-hidden />
                                                </div>
                                                <div className="truck-road" />
                                              </div>
                                            </div>
                                          )}

                                          {viewLoadId === row.id ? (
                                            <iframe
                                              ref={loadFrameRef}
                                              title={`Load ${row.id}`}
                                              src={`/loads/update/${embedId}?popup=true`}
                                              className={[
                                                "h-full w-full border-0 bg-white transition-opacity duration-10",
                                                loadFrameLoaded ? "opacity-100" : "opacity-0",
                                              ].join(" ")}
                                              loading="eager"
                                              referrerPolicy="no-referrer"
                                              onLoad={() => {
                                                try {
                                                  // Inject immediately on load, then reinforce a few times to catch late UI mounts.
                                                  injectLoadEmbedCSS();
                                                  setTimeout(injectLoadEmbedCSS, 50);
                                                  setTimeout(injectLoadEmbedCSS, 250);
                                                  setTimeout(injectLoadEmbedCSS, 900);
                                                  setTimeout(injectLoadEmbedCSS, 1800);
                                                } finally {
                                                  // Only reveal iframe AFTER we've applied the embed CSS at least once.
                                                  setLoadFrameLoaded(true);
                                                }
                                              }}
                                            />
                                          ) : (
                                            <div className="flex h-full items-center justify-center p-6">
                                              <div className="text-sm text-slate-500">Select a load to preview.</div>
                                            </div>
                                          )}
                                        </div>
                                      </motion.div>
                                    </DialogContent>
                                  </Dialog>

                                  <Dialog
                                    open={docsLoadId === row.id}
                                    onOpenChange={(o) => setDocsLoadId(o ? row.id : null)}
                                  >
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
