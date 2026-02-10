import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLayoutEffect } from "react";
import api from "@/lib/axios";
import axios from "axios";
import { toast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetDescription } from "@/components/ui/sheet";
import AutocompleteInput from "@/components/common/AutoCompleteInput";
import { FileUpload } from "primereact/fileupload";
import ReactSelect from "react-select";
import {
  MapPin,
  CalendarClock,
  Trash2,
  Plus,
  ArrowLeftRight,
  ArrowLeft,
  ArrowRight,
  Send,
  FileText,
  FileDown, // ✅ added this
  ChevronLeft,
  ChevronRight,
  Search as SearchIcon,
  Star,
  Check,
  Loader2,
} from "lucide-react";
import mapLoadToForm from "@/components/utils/formMapper";

// shared “white by default, gradient on hover” button look for header CTAs
const btnGhostGrad =
  "h-8 rounded-lg border border-sky-200 bg-white text-sky-700 hover:text-white hover:bg-gradient-to-r hover:from-sky-600 hover:to-violet-600 transition-colors";
const AUTO_SAVE_DEBOUNCE_MS = 700;


/* ---------------------------------
   Helpers & constants
---------------------------------- */

const STATUS_CANONICAL = [
  "Quoting",
  "Confirmed",
  "PickedUp",
  "InTransit",
  "DELIVERED",
  "CANCELED",
  "LOST",
] as const;

type StatusValue = (typeof STATUS_CANONICAL)[number];

// ============================================
// 2. UPDATE NORMALIZE_STATUS (around line 78)
// ============================================
// REPLACE THIS:
const NORMALIZE_STATUS: Record<string, StatusValue> = {
  // quoting
  "quoting": "Quoting",

  // confirmed
  "confirmed": "Confirmed",

  // picked up
  "pickedup": "PickedUp",
  "picked up": "PickedUp",

  // in transit
  "intransit": "InTransit",
  "in transit": "InTransit",

  // delivered
  "delivered": "DELIVERED",

  // canceled
  "canceled": "CANCELED",
  "cancelled": "CANCELED",

  // lost
  "lost": "LOST",
};

// ============================================
// 3. UPDATE fixStatus FUNCTION (around line 100)
// ============================================
// REPLACE THIS:
const fixStatus = (s?: string): StatusValue => {
  if (!s) return "Quoting";

  const key = String(s).trim();

  // Check if already correct enum value
  if (STATUS_CANONICAL.includes(key as StatusValue)) {
    return key as StatusValue;
  }

  // Try to normalize
  const normalized = NORMALIZE_STATUS[key.toLowerCase()];
  return normalized ?? "Quoting";
};
const STATUS_LABELS: Record<StatusValue, string> = {
  "Quoting": "Quoting",
  "Confirmed": "Confirmed",
  "PickedUp": "Picked Up",
  "InTransit": "In Transit",
  "DELIVERED": "Delivered",
  "CANCELED": "Canceled",
  "LOST": "Lost",
};

const countryProvinceMap: Record<string, string[]> = {
  Canada: [
    "Ontario","Quebec","British Columbia","Alberta","Manitoba","New Brunswick",
    "Newfoundland and Labrador","Nova Scotia","Prince Edward Island","Saskatchewan",
  ],
  USA: [
    "Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia",
    "Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts",
    "Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey",
    "New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island",
    "South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia",
    "Wisconsin","Wyoming",
  ],
};

const toInputDate = (d?: Date | string | null) => {
  if (!d) return "";
  const dd = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dd.getTime())) return "";
  return dd.toISOString().slice(0, 10);
};

interface AdditionalChargeDTO {
  name: string;
  amount: number;
  type: "price" | "cost";
}

type AnyObj = Record<string, any>;

const normalizeCharges = (charges: AdditionalChargeDTO[]) =>
  charges
    .map((c) => ({ ...c, name: (c.name || "").trim() }))
    .filter((c) => c.name !== "" || (Number(c.amount) || 0) !== 0);

/* ---------------------------------
   FakeLoad type for navigation
---------------------------------- */
type FakeLoad = {
  id: number;
  clientCompany: string;
  contact: string;
  carrier: string;
  pickupNumber: string;
  dropoffNumber: string;
  status: StatusValue;
};

/* ---------------------------------
   Mock data (for search + tasks demo)
---------------------------------- */
type TaskPriority = "low" | "medium" | "high";
type Task = {
  id: number;
  name: string;
  assigneeId: number | null;
  priority: TaskPriority;
  due: string | null; // yyyy-mm-dd
  remindMode: "days" | "hours" | "on";
  remindAmount?: number;
  remindOnDate?: string;
  remindOnTime?: string;
};
type ApiUser = { id: number; username: string }; // adjust to your AppUserDTO fields
type ApiTask = {
  id: string; // controller uses String in path
  name: string;
  priority: "low" | "medium" | "high";
  dueDate: string | null;

  remindMode: "days" | "hours" | "on";
  remindAmount?: number | null;
  remindOnDate?: string | null;
  remindOnTime?: string | null;

  assignedTo?: string | null; // username or id string (depends on backend)
};


/* ---------------------------------
   UI shells
---------------------------------- */
function SectionCard({
  title,
  cta,
  children,
  className = "",
}: {
  title?: string;
  cta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-sky-100/60 bg-white/90 p-4 shadow-sm ${className}`}>
      {(title || cta) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          {cta}
        </div>
      )}
      {children}
    </section>
  );
}
type DocItem = {
  name: string;
  blobName: string;
  url: string;
};
/* ---------------------------------
   Page Header (Search + Task + Docs + Save)
---------------------------------- */
function PageHeader({
  id,
  nextId,
  status,
  loadIdValue,
  onLoadIdChange,
  onStatusChange,
  onSave,
  autoSaveActive,
  onDownloadLC,
  onDownloadBOL,
  onOpenPodManager,
  onDownloadAllPod,
  onOpenTaskSheet,
  onClickSearch,
  onCancelSearch,
  searchMode,
  hasPendingSearch,
  goPrev,
  goNext,
  isPopupMode,
  isCreateMode,
   onInvoice,
  onSendInvoice,
  canSendInvoice,
  // Pagination props
  currentPage,
  totalPages,
  totalLoads,
  isLoadingLoads,
  onPreviousPage,
  onNextPage,
   onOpenCarrierInvoiceManager,
    carrierInvoiceCount,
  carrierInvoiceFiles,
  carrierInvoiceLoading,
  refreshCarrierInvoices,
  uploadCarrierInvoiceFiles,
  downloadOneCarrierInvoice,
}: {
  id?: string;
  nextId?: number | null;
  status: string;
  loadIdValue: string;
  onLoadIdChange: (value: string) => void;
  onStatusChange: (v: string) => void;
  onSave: () => void;
  autoSaveActive: boolean;
  onDownloadLC: () => void;
  onDownloadBOL: () => void;
  onInvoice: () => void;
  onOpenPodManager: () => void;
  onDownloadAllPod: () => void;
  onOpenTaskSheet: () => void;
  onClickSearch: () => void;
  onCancelSearch: () => void;
  searchMode: boolean;
  hasPendingSearch: boolean;
  goPrev: () => void;
  goNext: () => void;
  isCreateMode: boolean;
  isPopupMode: boolean,
   onSendInvoice: () => void;
  canSendInvoice: boolean;
  // Pagination types
  currentPage: number;
  totalPages: number;
  totalLoads: number;
  isLoadingLoads: boolean;
  onPreviousPage: () => void;
  onOpenCarrierInvoiceManager: () => void;
  carrierInvoiceCount: number;
  carrierInvoiceFiles: DocItem[];
  carrierInvoiceLoading: boolean;
  refreshCarrierInvoices: () => void;
  uploadCarrierInvoiceFiles: (files: File[]) => Promise<void>;
  downloadOneCarrierInvoice: (file: DocItem) => Promise<void>;
  onNextPage: () => void;
}) {
  const [openDocs, setOpenDocs] = useState(false);
  const [saving, setSaving] = useState(false);
const navigate = useNavigate();
const [openCarrierInvoiceSheet, setOpenCarrierInvoiceSheet] = useState(false);

  useEffect(() => {
    if (openDocs) refreshCarrierInvoices();
  }, [openDocs, refreshCarrierInvoices]);
  const handleSaveClick = async () => {
    setSaving(true);
    try {
      await onSave();
       navigate("/loads"); 
      setTimeout(() => setSaving(false), 1000);
    } catch {
      setSaving(false);
    }
  };

  return (
    <div className="sticky top-0 z-20 rounded-2xl border border-sky-100/60 bg-gradient-to-br from-white via-sky-50/40 to-violet-50/40 p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* left: ID + Status */}
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[11px] uppercase text-gray-500">Load ID</div>
            {searchMode ? (
              <Input
                value={loadIdValue}
                onChange={(e) => onLoadIdChange(e.target.value)}
                placeholder="Type load ID"
                className="h-8 w-36 text-xs"
              />
            ) : (
              <div className="font-semibold text-gray-900">{id ?? nextId ?? "New Load"}</div>
            )}
          </div>
          <div className="h-6 w-px bg-sky-100" />
          <div>
            <div className="text-[11px] uppercase text-gray-500">Status</div>
           <Select value={status} onValueChange={onStatusChange}>
  <SelectTrigger className="h-8 w-44 text-xs">
    <SelectValue placeholder="Select status" />
  </SelectTrigger>
  <SelectContent>
    {searchMode && (
      <SelectItem value={SEARCH_STATUS_ANY}>
        Any status
      </SelectItem>
    )}
    {STATUS_CANONICAL.map((s) => (
      <SelectItem key={s} value={s}>
        {STATUS_LABELS[s]}  {/* ✅ Use display label */}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
          </div>
        </div>

        {/* center arrows with pagination */}
        <div className="flex flex-col items-center justify-center gap-1 mx-auto">
          {/* Load navigation arrows */}
          <div className="flex items-center gap-3">
            <button
              onClick={goPrev}
              className="flex items-center justify-center rounded-full border border-sky-200 bg-white p-2 hover:bg-sky-50 hover:text-sky-700"
              title="Previous Load"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={goNext}
              className="flex items-center justify-center rounded-full border border-sky-200 bg-white p-2 hover:bg-sky-50 hover:text-sky-700"
              title="Next Load"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Pagination controls */}
          <div className="flex items-center gap-2 text-[11px] text-gray-600">
            <button
              onClick={onPreviousPage}
              disabled={currentPage <= 1 || isLoadingLoads}
              className="flex items-center justify-center rounded border border-sky-200 bg-white px-2 py-0.5 hover:bg-sky-50 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Previous Page"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
            <span className="min-w-[80px] text-center">
              {isLoadingLoads ? (
                <Loader2 className="h-3 w-3 animate-spin inline" />
              ) : (
                `Page ${currentPage} / ${totalPages}`
              )}
            </span>
            <button
              onClick={onNextPage}
              disabled={currentPage >= totalPages || isLoadingLoads}
              className="flex items-center justify-center rounded border border-sky-200 bg-white px-2 py-0.5 hover:bg-sky-50 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Next Page"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {!isLoadingLoads && totalLoads > 0 && (
            <span className="text-[10px] text-gray-400">{totalLoads} loads total</span>
          )}
        </div>

        {/* right: Search / Add Task / Documents / Save */}
          {/* Search (hidden in popup mode) */}
          {!isPopupMode && (
            <>
              <button
                type="button"
                onClick={onClickSearch}
                disabled={searchMode && !hasPendingSearch}
                className={`flex items-center gap-1 rounded-md border border-sky-200 px-2.5 py-1.5 text-[13px] font-medium transition-all duration-500 disabled:cursor-not-allowed disabled:opacity-70 ${
                  searchMode
                    ? "bg-gradient-to-r from-yellow-300/80 to-amber-200/70 text-amber-900 shadow-sm"
                    : "bg-white text-sky-700 hover:bg-sky-50"
                }`}
              >
                <SearchIcon className="h-4 w-4" />
                {searchMode ? "Submit" : "Search"}
              </button>

              {searchMode && (
                <button
                  type="button"
                  onClick={onCancelSearch}
                  className="text-xs font-semibold text-amber-800 hover:text-amber-900"
                >
                  Clear
                </button>
              )}
            </>
          )}


          {/* Add Task */}
          <button
            className="flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-[13px] text-sky-700 hover:bg-sky-50"
            onClick={onOpenTaskSheet}
          >
            <Plus className="h-4 w-4" /> Add Task
          </button>

          
<Sheet open={openDocs} onOpenChange={setOpenDocs}>
  <SheetTrigger asChild>
    <button className="flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-[13px] text-sky-700 hover:bg-sky-50">
      <FileText className="h-4 w-4" /> Documents
    </button>
  </SheetTrigger>

  <SheetContent side="right" className="w-[420px] sm:w-[520px]">
    <SheetHeader>
      <SheetTitle>Documents</SheetTitle>
    </SheetHeader>

    <div className="mt-4 space-y-5">
      {/* Load Confirmation */}
      <div className="rounded-2xl border p-3">
        <div className="mb-2 text-sm font-semibold">Load Confirmation</div>
        <Button variant="outline" onClick={onDownloadLC}>
          <FileDown className="h-4 w-4 mr-2" /> Download
        </Button>
      </div>

      {/* Bill of Lading */}
      <div className="rounded-2xl border p-3">
        <div className="mb-2 text-sm font-semibold">Bill of Lading</div>
        <Button variant="outline" onClick={onDownloadBOL}>
          <FileDown className="h-4 w-4 mr-2" /> Download
        </Button>
      </div>

      {/* Invoice */}
      <div className="rounded-2xl border p-3">
        <div className="mb-2 text-sm font-semibold">Invoice</div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onInvoice}>
            <FileText className="h-4 w-4 mr-2" /> View
          </Button>
        </div>
      </div>

      {/* POD */}
      <div className="rounded-2xl border p-3">
        <div className="mb-2 text-sm font-semibold">Proof of Delivery</div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onOpenPodManager}>
            Upload
          </Button>
          <Button variant="outline" onClick={onDownloadAllPod}>
            <FileDown className="h-4 w-4 mr-2" /> Download
          </Button>
        </div>
      </div>
{/* ✅ Carrier Invoice (same behavior as POD) */}
<div className="rounded-2xl border p-3">
  <div className="mb-2 text-sm font-semibold">
    Carrier Invoice
  </div>

  <div className="flex gap-2">
    <Button
      variant="outline"
      onClick={async () => {
        await refreshCarrierInvoices();
        onOpenCarrierInvoiceManager(); // ✅ open manager sheet
      }}
      disabled={carrierInvoiceLoading}
    >
      Upload
    </Button>

    <Button
      variant="outline"
      size="sm"
      onClick={refreshCarrierInvoices}
      disabled={carrierInvoiceLoading}
    >
      {carrierInvoiceLoading ? "Refreshing..." : "Refresh"}
    </Button>
  </div>

  <div className="mt-2 text-xs text-gray-500">
    Files: {carrierInvoiceCount}
  </div>
</div>
</div>
  </SheetContent>
</Sheet>


          {autoSaveActive && (
            <div className="flex items-center gap-1 rounded-md bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
              Auto-saving
            </div>
          )}

          {/* Save */}
    {isCreateMode && (
  <button
    onClick={handleSaveClick}
    disabled={saving}
    className={`flex items-center gap-1 rounded-md px-4 py-1.5 text-sm font-medium text-white transition-all duration-300 ${
      saving
        ? "bg-green-600"
        : "bg-gradient-to-r from-sky-600 to-violet-600 hover:brightness-110"
    }`}
  >
    {saving ? (
      <>
        <Check className="h-4 w-4" /> Saved
      </>
    ) : (
      <>Save</>
    )}
  </button>
)}

        </div>
      </div>
  );
}

/* ---------------------------------
   Collapsible update message
---------------------------------- */
function UpdateMessage({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const COLLAPSE_LIMIT = 180;
  const isLong = (text?.length ?? 0) > COLLAPSE_LIMIT;
  const displayText = expanded ? text : (text || "").slice(0, COLLAPSE_LIMIT);

  return (
    <div className="bg-gray-100 p-2 rounded">
      <p className="whitespace-pre-wrap break-words">
        {displayText}
        {!expanded && isLong ? "…" : ""}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs text-blue-600 hover:underline"
        >
          {expanded ? "View less" : "View more"}
        </button>
      )}
    </div>
  );
}

/* ---------------------------------
   Main component
---------------------------------- */

const INITIAL_FORM: AnyObj = {
  status: "Quoting",
  delivered: false,
  trackingNumber: "",
  purchaseOrder: "",
  clientId: null,
clientName:"",
  // Shipper
  carrierContactName: "",
  shipperId: null,
  shipperCompanyName: "",
  shipperContact: "",
  shipperEmail: "",
  shipperPhoneNumber: "",
  shipperAddress: "",
  shipperCity: "",
  shipperPostalCode: "",
  shipperProvince: "",
  shipperCountry: "",

  // Consignee
  consigneeId: null,
  consigneeCompanyName: "",
  consigneeContact: "",
  consigneeEmail: "",
  consigneePhoneNumber: "",
  consigneeAddress: "",
  consigneeCity: "",
  consigneePostalCode: "",
  consigneeProvince: "",
  consigneeCountry: "",

  // Equipment
  equipmentIds: [] as number[],

  // Load meta
  type: "",
  loadType: "",
  dimensions: "",
  quantity: "",
  weight: "",

  // Dates/Times
  pickupDate: null as Date | null,
  deliveryDate: null as Date | null,
  shippingHours: "",
  receivingHours: "",
  startShippingHours: "",
  endShippingHours: "",
  startReceivingHours: "",
  endReceivingHours: "",

  // Money
  price: "0",
  cost: "0",
  costAdditionalCharges: "0",
  priceAdditionalCharges: "0",
  totalCost: "0",
  totalPrice: "0",
  profit: "0",
  profitPourcentage: "0",

  // Carrier (normalized names)
  carrierId: null,
  carrierCompanyName: "",
  carrierDispatcher: "",
  carrierEmail: "",
  carrierAddress: "",
  carrierCompanyNumber: "",

  // NEW: assignments
  dispatcherId: null,
  accountManagerId: null,

  // Other
  appointment: "",
  codType: "COLLECT",
  additionalInformation: "",
  additionalShipper: "",
  rating: 0,

  // Generated numbers
  pickupNumber: "",
  dropoffNumber: "",

  // Freight items
  freightItems: [] as Array<{
    id: string;
    equipmentId?: number | null;
    kind: string;
    length: string;
    width: string;
    height: string;
    dimUnit: "in" | "cm";
    weightPerUnit: string;
    weightUnit: "lb" | "kg";
    quantity: string;
  }>,
};

const SEARCH_STATUS_ANY = "__ANY__";
const PRESERVED_SEARCH_FIELDS = ["additionalInformation"] as const;
const buildBlankSearchForm = (source: AnyObj) => {
  const blank = { ...INITIAL_FORM };
  blank.status = "";
  blank.pickupNumber = "";
  blank.dropoffNumber = "";
  blank.trackingNumber = "";
  PRESERVED_SEARCH_FIELDS.forEach((field) => {
    blank[field] = source?.[field];
  });
  return blank;
};

export default
function CreateLoad() {
  const { id: paramId } = useParams();
  const id = paramId;
  const isCreateMode = !id; // create page has no id

  const navigate = useNavigate();
 const [searchMode, setSearchMode] = useState(false);
  const [searchResults, setSearchResults] = useState<FakeLoad[]>([]);

  // Pagination state for loads navigation
  const [allLoads, setAllLoads] = useState<FakeLoad[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLoads, setTotalLoads] = useState(0);
  const [isLoadingLoads, setIsLoadingLoads] = useState(false);
  const PAGE_SIZE = 10;

  // POPUP MODE
  const [searchParams] = useSearchParams();
  const isPopupMode = searchParams.get("popup") === "true";

  useLayoutEffect(() => {
    if (isPopupMode) document.body.setAttribute("data-hide-chrome", "true");
    else document.body.removeAttribute("data-hide-chrome");
    return () => document.body.removeAttribute("data-hide-chrome");
  }, [isPopupMode]);

  // Core state
  const [load, setLoad] = useState<any | null>(null);
  const [invoiceSent, setInvoiceSent] = useState(false);
  const [message, setMessage] = useState("");

  const [clients, setClients] = useState<any[]>([]);
  const [carriers, setCarriers] = useState<any[]>([]);
  const [shippers, setShippers] = useState<any[]>([]);
  const [consignees, setConsignees] = useState<any[]>([]);
  const [equipments, setEquipments] = useState<any[]>([]);
 const [updates, setUpdates] = useState<any[]>([]);

  const [newUpdate, setNewUpdate] = useState("");

  const [status, setStatus] = useState<StatusValue>("Quoting");


  const [showCharges, setShowCharges] = useState(false);
  const [pendingChargesClose, setPendingChargesClose] = useState(false);
  const [chargeType, setChargeType] = useState<"price" | "cost">("price");
const [priceCharges, setPriceCharges] = useState<AdditionalChargeDTO[]>([]);
const [costCharges, setCostCharges] = useState<AdditionalChargeDTO[]>([]);
const allCharges = useMemo(
  () => [...priceCharges, ...costCharges],
  [priceCharges, costCharges]
);

  const [nextId, setNextId] = useState<number | null>(null);
  const [showCarrierDetails, setShowCarrierDetails] = useState(false);
  const [showAppointmentSheet, setShowAppointmentSheet] = useState(false);
  const [showFreightSheet, setShowFreightSheet] = useState(false);

  // Assignments lists
  const [dispatchers, setDispatchers] = useState<any[]>([]);
  const [accountManagers, setAccountManagers] = useState<any[]>([]);

  // Customs
  const [showCustomsSheet, setShowCustomsSheet] = useState(false);
  const [mirrorFlip, setMirrorFlip] = useState(false);
  const [customs, setCustoms] = useState<{
    brokerCompany: string;
    brokerEmail: string;
    brokerPhone: string;
    papsPars: string;
    entryNumber: string;
    invoiceUrl?: string;
  }>({
    brokerCompany: "",
    brokerEmail: "",
    brokerPhone: "",
    papsPars: "",
    entryNumber: "",
    invoiceUrl: undefined,
  });

  // POD manager
  const [showPodSheet, setShowPodSheet] = useState(false);
  const [podFiles, setPodFiles] = useState<Array<{ name: string; url?: string }>>([]);

  // Carrier overall rating (read-only view)
  const [carrierRating, setCarrierRating] = useState<number>(0);

  // Form
  const [form, setForm] = useState<AnyObj>({ ...INITIAL_FORM });
  const preSearchFormRef = useRef<AnyObj | null>(null);
  const preSearchLoadIdRef = useRef<string | null>(null);
  const [searchSubmitted, setSearchSubmitted] = useState(false);
  const [searchStatus, setSearchStatus] = useState<string>("");
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSaveCancelRef = useRef<ReturnType<typeof axios.CancelToken.source> | null>(null);
  const autoSaveIdRef = useRef<string | null>(id ?? null);
  const latestFormRef = useRef<AnyObj>({ ...INITIAL_FORM });
  const latestChargesRef = useRef<AdditionalChargeDTO[]>([]);
  const latestCarrierRatingRef = useRef<number>(0);
  const hasUnsavedChangesRef = useRef(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [hasPendingAutoSave, setHasPendingAutoSave] = useState(false);

  // TASK SHEET state (list + draft)
  const [openTask, setOpenTask] = useState(false);
  const [companyUsers, setCompanyUsers] = useState<ApiUser[]>([]);
const [tasks, setTasks] = useState<ApiTask[]>([]);
const [isLoadingTasks, setIsLoadingTasks] = useState(false);
const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  const [taskEditingId, setTaskEditingId] = useState<number | null>(null);
  const [taskName, setTaskName] = useState("");
const [taskAssigneeId, setTaskAssigneeId] = useState<string | null>(null);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskDue, setTaskDue] = useState<string>("");
  const [taskMode, setTaskMode] = useState<"days" | "hours" | "on">("days");
  const [taskAmount, setTaskAmount] = useState<number>(0);
  const [taskOnDate, setTaskOnDate] = useState<string>("");
  const [taskOnTime, setTaskOnTime] = useState<string>("09:00");





  const resetTaskDraft = () => {
    setTaskEditingId(null);
    setTaskName("");
    setTaskAssigneeId(null);
    setTaskPriority("medium");
    setTaskDue("");
    setTaskMode("days");
    setTaskAmount(0);
    setTaskOnDate("");
    setTaskOnTime("09:00");
  };

  // --- money helpers & derived totals ---
  const fin = useMemo(() => {
    const priceBase = Number(form.price) || 0;
    const priceAdd  = Number(form.priceAdditionalCharges) || 0;
    const priceTot  = priceBase + priceAdd;

    const costBase  = Number(form.cost) || 0;
    const costAdd   = Number(form.costAdditionalCharges) || 0;
    const costTot   = costBase + costAdd;

    const profit    = priceTot - costTot;
    const profitPct = priceTot > 0 ? (profit / priceTot) * 100 : 0;

    return { priceBase, priceAdd, priceTot, costBase, costAdd, costTot, profit, profitPct };
  }, [form.price, form.priceAdditionalCharges, form.cost, form.costAdditionalCharges]);

  useEffect(() => {
    setForm((prev: AnyObj) => {
      const next = {
        ...prev,
        totalPrice: String(fin.priceTot.toFixed(2)),
        totalCost: String(fin.costTot.toFixed(2)),
        profit: String(fin.profit.toFixed(2)),
        profitPourcentage: String(fin.profitPct.toFixed(2)),
      };
      const changed =
        next.totalPrice !== prev.totalPrice ||
        next.totalCost !== prev.totalCost ||
        next.profit !== prev.profit ||
        next.profitPourcentage !== prev.profitPourcentage;
      return changed ? next : prev;
    });
  }, [fin.priceTot, fin.costTot, fin.profit, fin.profitPct]);

  useEffect(() => {
    latestFormRef.current = form;
  }, [form]);

useEffect(() => {
  latestChargesRef.current = allCharges;
}, [allCharges]);


  useEffect(() => {
    latestCarrierRatingRef.current = carrierRating;
  }, [carrierRating]);

  useEffect(() => {
    autoSaveIdRef.current = id ?? null;
  }, [id]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (autoSaveCancelRef.current) {
        autoSaveCancelRef.current.cancel("Auto-save canceled on unmount.");
      }
    };
  }, []);

  useEffect(() => {
  const priceAdd = normalizeCharges(priceCharges).reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const costAdd  = normalizeCharges(costCharges).reduce((s, c) => s + (Number(c.amount) || 0), 0);

  setForm((prev: AnyObj) => ({
    ...prev,
    priceAdditionalCharges: String(priceAdd),
    costAdditionalCharges: String(costAdd),
  }));
}, [priceCharges, costCharges]);


  const [nextIdAlloc, setNextIdAlloc] = useState<number | null>(null);

   /* ---------------------------------
    Search arrows helpers
  ---------------------------------- */


    function idsByStatus(all: FakeLoad[], s: StatusValue): number[] {
    return all.filter(r => r.status === s).map(r => r.id).sort((a,b) => a - b);
  }

  /* ---------------------------------
     Freight helpers
  ---------------------------------- */
  const KG_TO_LB = 2.20462;
  function toNumber(n: any) {
    const x = Number(n);
    return Number.isFinite(x) ? x : 0;
  }
  function computeFreightTotals(items: AnyObj[]) {
    let totalQty = 0;
    let totalWeightLb = 0;
    const parts: string[] = [];
    for (const it of items) {
      const qty = toNumber(it.quantity);
      const wPer = toNumber(it.weightPerUnit);
      const w = it.weightUnit === "kg" ? wPer * KG_TO_LB : wPer;
      totalQty += qty;
      totalWeightLb += w * qty;
      const unit = it.dimUnit || "in";
      const label = it.kind || "Item";
      if (qty && it.length && it.width && it.height) {
        parts.push(`${qty}× ${it.length}×${it.width}×${it.height}${unit} (${label})`);
      }
    }
    return {
      totalQty,
      totalWeightLb: Math.round(totalWeightLb * 100) / 100,
      dimsString: parts.join("; "),
    };
  }

  /* ---------------------------------
     Fetch & Effects
  ---------------------------------- */
 const fetchLoad = useCallback(
  async (theId: string | number) => {
   
    try {
      const companyId = localStorage.getItem("companyId");

      
      
      const res = await api.get(`/api/loads/${theId}`, {
        params: { companyId }
      });
      
      const data = res.data;
      setLoad(data);
      
      // ✅ FIX: Map the backend data to the form
      const mappedForm = mapLoadToForm(data);
      mappedForm.delivered = Boolean(data.delivered);
      
      setForm(mappedForm);
      setStatus(fixStatus(data.status));
      
   if (Array.isArray(data.additionalCharges)) {
  setPriceCharges(data.additionalCharges.filter((c: any) => c.type === "price"));
  setCostCharges(data.additionalCharges.filter((c: any) => c.type === "cost"));
}

      
      // ✅ Map carrier rating
      if (data.carrier?.rating) {
        setCarrierRating(data.carrier.rating);
      }
      
      
    } catch (err: any) {
      
      toast({
        title: "Error loading data",
        description: err.response?.data?.message || "Failed to fetch load",
        variant: "destructive"
      });
    }
  },
  [] // ✅ Add mapLoadToForm to dependencies if it uses external variables
);
// ✅ Add this useEffect to fetch load data when id changes
useEffect(() => {
  if (id) {
  
    fetchLoad(id);
  } else {
    // Reset form for new load
    setForm({ ...INITIAL_FORM });
    setLoad(null);
   setPriceCharges([]);
setCostCharges([]);

    setCarrierRating(0);
  }
}, [id, fetchLoad]);

  // Fetch paginated loads for navigation
  const fetchPaginatedLoads = useCallback(async (page: number) => {
    const companyId = localStorage.getItem("companyId");
    if (!companyId) return;

    setIsLoadingLoads(true);
    try {
      const res = await api.get<{ content: any[]; totalElements: number; totalPages: number }>("/api/loads", {
        params: {
          companyId,
          page: page - 1, // Backend uses 0-based index
          size: PAGE_SIZE,
        }
      });

      // Map to FakeLoad format for navigation
      const loads: FakeLoad[] = (res.data.content || res.data || []).map((l: any) => ({
        id: l.id,
        clientCompany: l.clientCompanyName || "",
        contact: l.shipperContact || "",
        carrier: l.carrierCompanyName || "",
        pickupNumber: l.pickupNumber || "",
        dropoffNumber: l.dropoffNumber || "",
        status: fixStatus(l.status),
      }));

      setAllLoads(loads);
      setCurrentPage(page);
      setTotalPages(res.data.totalPages || Math.ceil((res.data.totalElements || loads.length) / PAGE_SIZE));
      setTotalLoads(res.data.totalElements || loads.length);
    } catch (err) {
      console.error("Failed to fetch loads for navigation", err);
    } finally {
      setIsLoadingLoads(false);
    }
  }, []);

  // Fetch loads on mount
  useEffect(() => {
    fetchPaginatedLoads(1);
  }, [fetchPaginatedLoads]);

  useEffect(() => {
    if (!id) {
      api.get("/loads/next-id").then((res) => setNextId(res.data)).catch((err) => console.error("Failed to fetch next load ID", err));
    }
  }, [id]);


const [clientSearchTerm, setClientSearchTerm] = useState("");
const [isLoadingClients, setIsLoadingClients] = useState(false);
useEffect(() => {
  const companyId = localStorage.getItem("companyId");
  if (!companyId) return;

  api.get(`/api/clients`, { params: { companyId } })
    .then((res) => setClients(res.data || []))
    .catch((err) => console.error("Failed to fetch clients", err));
}, []);
useEffect(() => {
  const companyId = localStorage.getItem("companyId");
  if (!companyId) return;

  const fetchClients = async () => {
    setIsLoadingClients(true);
    try {
      const res = await api.get(`/api/clients/suggest`, {
        params: {
          q: clientSearchTerm.trim() || "",
          search: clientSearchTerm.trim() || undefined,
        },
      });
      setClients(res.data || []);
    } catch (err) {
      console.error("Failed to fetch clients", err);
      setClients([]);
    } finally {
      setIsLoadingClients(false);
    }
  };

  const t = setTimeout(fetchClients, 300);
  return () => clearTimeout(t);
}, [clientSearchTerm]);

  /* ---------------------------------
     Handlers
  ---------------------------------- */
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === "pickupDate" || name === "deliveryDate") {
      updateForm((prev) => ({ ...prev, [name]: value ? new Date(value) : null }));
    } else {
      updateForm((prev) => ({ ...prev, [name]: value }));
    }
  };
const handleStatusChange = (newStatus: StatusValue) => {
  const s = fixStatus(newStatus);
  setStatus(s);
  updateForm((prev) => ({ ...prev, status: s }));
};

const handleHeaderStatusChange = (value: string) => {
  
  if (searchMode) {
    if (value === SEARCH_STATUS_ANY) {
      setSearchStatus("");
      updateForm((prev: AnyObj) => ({ ...prev, status: "" }));
    } else {
      setSearchStatus(value);
      updateForm((prev: AnyObj) => ({ ...prev, status: value }));
    }
    return;
  }
  
  const fixedStatus = fixStatus(value);
if (fixedStatus === "DELIVERED" && !Boolean(form.delivered)) {
  pendingStatusRef.current = fixedStatus;
  setShowDeliveredModal(true);
  return; // stop here
}

setStatus(fixedStatus);
updateForm((prev) => ({ ...prev, status: fixedStatus }));
  
};
const confirmDeliveredYes = async () => {
  const s = pendingStatusRef.current ?? "DELIVERED";

  // ✅ update UI + autosave payload
  updateForm((p: AnyObj) => ({
    ...p,
    status: s,
    delivered: true,
  }));
  setStatus(s);

  // optional: force save now
  await flushAutoSave({ force: true });

  setShowDeliveredModal(false);
  pendingStatusRef.current = null;
};
const confirmDeliveredNo = () => {
  setShowDeliveredModal(false);
  pendingStatusRef.current = null;
};

const chargesForDrawer = chargeType === "price" ? priceCharges : costCharges;
const setChargesForDrawer = chargeType === "price" ? setPriceCharges : setCostCharges;



const updateCharge = (index: number, field: "name" | "amount", value: string) => {
  setChargesForDrawer((prev) => {
    const updated = [...prev];
    updated[index] = {
      ...updated[index],
      [field]: field === "amount" ? parseFloat(value || "0") : value,
      type: chargeType,
    };
    return updated;
  });
};

const addNewCharge = () => {
  setChargesForDrawer((prev) => [...prev, { name: "", amount: 0, type: chargeType }]);
};

  

const saveCharges = async () => {
  const loadId = autoSaveIdRef.current ?? id;
  if (!loadId) {
    toast({ title: "Create the load first", description: "Save the load before adding charges." });
    return;
  }

  const rows = normalizeCharges(chargesForDrawer).map(c => ({
    name: c.name,
    amount: Number(c.amount) || 0,
    type: chargeType, // ✅ IMPORTANT (backend filters by this)
  }));

  await api.put(`/api/loads/${loadId}/additional-charges`, rows);

  // keep local state clean
  if (chargeType === "price") setPriceCharges(rows);
  else setCostCharges(rows);

  setShowCharges(false);
  toast({ title: "Saved", description: "Additional services saved." });
};
const openCharges = async (type: "price" | "cost") => {
  setChargeType(type);
  setShowCharges(true);

  const loadId = autoSaveIdRef.current ?? id;
  if (!loadId) return;

  const res = await api.get(`/api/loads/${loadId}/additional-charges`, {
    params: { type },
  });

  const rows = Array.isArray(res.data) ? res.data : [];
  if (type === "price") setPriceCharges(rows);
  else setCostCharges(rows);
};
const fetchUpdates = useCallback(async () => {
  if (!id) return;
  const companyId = localStorage.getItem("companyId");
  if (!companyId) return;

  try {
    const res = await api.get(`/loads/${id}/updates`, {
      params: { companyId },
    });

     setUpdates(Array.isArray(res.data) ? res.data : []);
  } catch (e) {
    console.error("Failed to fetch updates", e);
    setUpdates([]);
  }
}, [id]);

const postUpdate = async () => {
  if (!id || !newUpdate.trim()) return;

  const companyId = localStorage.getItem("companyId");
  if (!companyId) return;

  try {
    await api.post(
      `/loads/${id}/updates`,
      { message: newUpdate.trim() },
      { params: { companyId } }
    );

    setNewUpdate("");
    await fetchUpdates(); // ✅ always refresh from DB
  } catch (e) {
    toast({ title: "Error", description: "Submission failed." });
  }
};


useEffect(() => {
  if (!id) return;
  fetchUpdates();
}, [id, fetchUpdates]);


 const downloadPdf = () => {
  if (!id) return;
  window.open(`/print/load-confirmation/${id}`, "_blank", "noopener,noreferrer");
};


const pendingDeliveredStatusRef = useRef<StatusValue | null>(null);

  const downloadBillOfLading = async () => {
    if (!id) return;
  window.open(`/billoflading/${id}`, "_blank", "noopener,noreferrer");
  };
const sendInvoice = async () => {
   const companyId = localStorage.getItem("companyId");
  if (!id) return;

  // ✅ Only allow on DELIVERED in UI (backend also checks)
  if (fixStatus(status) !== "DELIVERED") {
    toast({
      title: "Not allowed",
      description: "Load must be DELIVERED before sending invoice.",
      variant: "destructive",
    });
    return;
  }

  try {
    setInvoiceSent(false); // optional
    await api.post(
    `/pdf/invoice/send/${id}`,
    null, // 👈 no body
    {
      params: { companyId }, // 👈 query params go here
    }
  );

    setInvoiceSent(true);

    toast({
      title: "Invoice sent",
      description: "Sent to client A/P + CC you + company accounting.",
    });
  } catch (e: any) {
    toast({
      title: "Error",
      description: e?.response?.data?.message || "Failed to send invoice.",
      variant: "destructive",
    });
  }
};
const handleGetInvoice = () => {
  if (!id) return; // id = load id
  navigate(`/invoice/${id}`);
};
 const viewInvoice = async () => {
  if (!id) return;

  const companyId = localStorage.getItem("companyId");
  if (!companyId) {
    toast({ title: "Error", description: "Company not found." });
    return;
  }

  try {
    const response = await api.get(`/pdf/invoice/${id}`, {
      params: { companyId },      // ✅ inject companyId
      responseType: "blob",
    });

    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `INVOICE_${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
  } catch {
    toast({ title: "Error", description: "Failed to open invoice." });
  }
};
type DocItem = {
  name: string;
  blobName: string;
  url: string;
};

const getCarrierInvoiceFiles = async (loadId: number) => {
  const companyId = localStorage.getItem("companyId") || undefined;
  const res = await api.get<DocItem[]>(`/pdf/${loadId}/carrier-documents`, {
    params: { companyId },
  });
  return res.data ?? [];
};

const downloadCarrierInvoice = async (loadId: number, blobName: string) => {
  const companyId = localStorage.getItem("companyId") || undefined;
  const res = await api.get(`/pdf/${loadId}/download-carrier-document`, {
    params: { blob: blobName, companyId },
    responseType: "blob",
  });
  return res.data as Blob;
};

const uploadCarrierInvoice = async (loadId: number, files: File[]) => {
  const companyId = localStorage.getItem("companyId") || undefined;
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));

  const res = await api.post(`/pdf/${loadId}/upload-carrier-documents`, fd, {
    params: { companyId },
    headers: { "Content-Type": "multipart/form-data" },
  });

  return res.data;
};
// Carrier Invoice manager
const [showCarrierInvoiceSheet, setShowCarrierInvoiceSheet] = useState(false);
const [carrierInvoiceFiles, setCarrierInvoiceFiles] = useState<DocItem[]>([]);
const [carrierInvoiceLoading, setCarrierInvoiceLoading] = useState(false);
const refreshCarrierInvoices = useCallback(async () => {
  if (!id) return;
  try {
    setCarrierInvoiceLoading(true);
    const items = await getCarrierInvoiceFiles(Number(id));
    setCarrierInvoiceFiles(items);
  } catch (e) {
    console.error(e);
    setCarrierInvoiceFiles([]);
  } finally {
    setCarrierInvoiceLoading(false);
  }
}, [id]);

const openCarrierInvoiceManager = useCallback(async () => {
  if (!id) return;
  await refreshCarrierInvoices();
  setShowCarrierInvoiceSheet(true);
}, [id, refreshCarrierInvoices]);

const downloadOneCarrierInvoice = useCallback(
  async (file: DocItem) => {
    if (!id) return;
    try {
      const blob = await downloadCarrierInvoice(Number(id), file.blobName);

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name || "carrier-invoice";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast({
        title: "Error",
        description: "Failed to download Carrier Invoice.",
        variant: "destructive",
      });
    }
  },
  [id]
);
useEffect(() => {
  if (id) refreshCarrierInvoices();
}, [id, refreshCarrierInvoices]);

 const openPodManager = async () => {
  if (!id) return;
  try {
    const res = await api.get(`/pdf/${id}/pod-files`);
    setPodFiles(Array.isArray(res?.data) ? res.data : []);
  } catch {
    setPodFiles([]);
  }
  setShowPodSheet(true);
};

const downloadAllPod = async () => {
  if (!id) return;
  const response = await api.get(`/pdf/${id}/download-all-pod`, { responseType: "blob" });
  const blob = new Blob([response.data], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `POD_${id}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const normalizeLocalDate = (value?: string | Date | null) => {
  if (!value) return null;

  // already correct (YYYY-MM-DD)
  if (typeof value === "string") return value.split("T")[0];

  // Date object → YYYY-MM-DD (local, no timezone)
  return value.toISOString().split("T")[0];
};

  // Convert form to payload
  const formToPayload = (f: AnyObj) => {
    const totals = computeFreightTotals(f.freightItems || []);
  

    return {
      ...f,
      id: id ? parseInt(id) : undefined,
     pickupDate: normalizeLocalDate(f.pickupDate),
deliveryDate: normalizeLocalDate(f.deliveryDate),

      price: Number(f.price) || 0,
      cost: Number(f.cost) || 0,
additionalCharges: normalizeCharges(allCharges),

totalPrice: (Number(f.price) || 0) + normalizeCharges(priceCharges).reduce((s, c) => s + (Number(c.amount) || 0), 0),

totalCost: (Number(f.cost) || 0) + normalizeCharges(costCharges).reduce((s, c) => s + (Number(c.amount) || 0), 0),

profit:
  ((Number(f.price) || 0) + normalizeCharges(priceCharges).reduce((s, c) => s + (Number(c.amount) || 0), 0)) -
  ((Number(f.cost) || 0) + normalizeCharges(costCharges).reduce((s, c) => s + (Number(c.amount) || 0), 0)),
 // ← use the REAL state
      profitPourcentage: String(f.profitPourcentage ?? "0"),
      clientId: f.clientId ? Number(f.clientId) : null,
      pickUpId: f.shipperId ? Number(f.shipperId) : null,
      deliveryId: f.consigneeId ? Number(f.consigneeId) : null,
      equipementIds: (f.equipmentIds ?? []).map((x: any) => Number(x)),
      type: f.type,
      dimensions: totals.dimsString,
      weight: String(totals.totalWeightLb),
      quantity: String(totals.totalQty),
      carrier: { id: f.carrierId ?? null, rating: Number(carrierRating) || 0 }, // keep value, read-only view
      dispatcherId: f.dispatcherId ?? null,
      accountManagerId: f.accountManagerId ?? null,
      status: fixStatus(f.status),
    };
  };
  const createDraftLoad = useCallback(async () => {
  const companyId = localStorage.getItem("companyId");
  if (!companyId) throw new Error("Missing companyId");

  // create minimal payload (let backend generate PU/DO)
  const payload = buildPayload({ ...INITIAL_FORM }, { id: null, charges: [], carrierRating: 0 });

  // IMPORTANT: don’t send empty pickup/dropoff, or you might overwrite backend generation
  delete (payload as any).pickupNumber;
  delete (payload as any).dropoffNumber;

  // also: local-date fields (backend expects LocalDate)
  payload.pickupDate = null;
  payload.deliveryDate = null;

  const res = await api.post("/api/loads", payload, { params: { companyId } });
  return res.data; // should contain id, pickupNumber, dropoffNumber
}, []);

useEffect(() => {
  if (id) {
    fetchLoad(id);
    return;
  }

  // ✅ we are on /loads/create
  setForm({ ...INITIAL_FORM });
  setLoad(null);
  setPriceCharges([]);
  setCostCharges([]);
  setCarrierRating(0);

  // create once (avoid double-call in React 18 strict mode)
  let cancelled = false;

  (async () => {
    try {
      const draft = await createDraftLoad();
      if (cancelled) return;

      // store id for autosave
      autoSaveIdRef.current = String(draft.id);

      // ✅ now move to edit route so everything works normally

      // optional: if you don’t want to rely on navigation triggering fetch:
      // setLoad(draft);
      // setForm(mapLoadToForm(draft));
      // setStatus(fixStatus(draft.status));
    } catch (e: any) {
      console.error(e);
      toast({
        title: "Error",
        description: e?.response?.data?.message || "Failed to create draft load",
        variant: "destructive",
      });
    }
  })();

  return () => {
    cancelled = true;
  };
}, [id, fetchLoad, createDraftLoad, navigate]);

 const buildPayload = (
  f: AnyObj,
  opts?: {
    id?: string | number | null;
    charges?: AdditionalChargeDTO[];
    carrierRating?: number;
    
  }
) => {
  const totals = computeFreightTotals(f.freightItems || []);
const cleanedCharges = normalizeCharges(opts?.charges ?? allCharges);
  
  const priceAdd = cleanedCharges
    .filter((c) => c.type === "price")
    .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  
  const costAdd = cleanedCharges
    .filter((c) => c.type === "cost")
    .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  
  const payloadId = opts?.id ?? id;
const cleanStr = (v: any) => {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s || s === "false" || s === "null" || s === "undefined") return null;
  return s;
};

const pn = cleanStr(f.pickupNumber);
const dn = cleanStr(f.dropoffNumber);

return {
    // ✅ Only include ID for updates
    ...(payloadId && { id: Number(payloadId) }),
    
    // Basic fields
    status: fixStatus(f.status),
    delivered: Boolean(f.delivered),
   pickupDate: normalizeLocalDate(f.pickupDate),
deliveryDate: normalizeLocalDate(f.deliveryDate),
    price: Number(f.price) || 0,
    cost: Number(f.cost) || 0,
    type: f.type,
    dimensions: totals.dimsString,
    weight: String(totals.totalWeightLb),
    quantity: String(totals.totalQty),
    shippingHours: f.shippingHours,
    receivingHours: f.receivingHours,
    codType: f.codType,
    additionalInformation: f.additionalInformation,
   ...(pn ? { pickupNumber: pn } : {}),
...(dn ? { dropoffNumber: dn } : {}),
    purchaseOrder: f.purchaseOrder,
    trackingNumber: f.trackingNumber,
    
    // Calculated fields
    additionalCharges: cleanedCharges,
    totalPrice: (Number(f.price) || 0) + priceAdd,
    totalCost: (Number(f.cost) || 0) + costAdd,
    profit: (Number(f.price) || 0) + priceAdd - ((Number(f.cost) || 0) + costAdd),
    profitPourcentage: String(f.profitPourcentage ?? "0"),
    
    // ✅ Client - send ID or full object
    ...(f.clientId && {
      clientId: Number(f.clientId),
      clientCompanyName: f.clientCompanyName,
      clientContact: f.clientContact,
      clientEmail: f.clientEmail,
      clientPhone: f.clientPhone,
      clientAddress: f.clientAddress,
    }),
    
    // ✅ Shipper - send ID or full object
    ...(f.shipperId || f.shipperCompanyName) && {
      shipperId: f.shipperId ? Number(f.shipperId) : null,
      shipperCompanyName: f.shipperCompanyName,
      shipperContact: f.shipperContact,
      shipperEmail: f.shipperEmail,
      shipperPhoneNumber: f.shipperPhoneNumber,
      shipperAddress: f.shipperAddress,
      shipperCity: f.shipperCity,
      shipperPostalCode: f.shipperPostalCode,
      shipperProvince: f.shipperProvince,
      shipperCountry: f.shipperCountry,
    },
    
    // ✅ Consignee - send ID or full object
    ...(f.consigneeId || f.consigneeCompanyName) && {
      consigneeId: f.consigneeId ? Number(f.consigneeId) : null,
      consigneeCompanyName: f.consigneeCompanyName,
      consigneeContact: f.consigneeContact,
      consigneeEmail: f.consigneeEmail,
      consigneePhoneNumber: f.consigneePhoneNumber,
      consigneeAddress: f.consigneeAddress,
      consigneeCity: f.consigneeCity,
      consigneePostalCode: f.consigneePostalCode,
      consigneeProvince: f.consigneeProvince,
      consigneeCountry: f.consigneeCountry,
    },
    
    // ✅ Carrier - send ID or full object
    ...(f.carrierId || f.carrierCompanyName) && {
      carrierId: f.carrierId ? Number(f.carrierId) : null,
      carrierCompanyName: f.carrierCompanyName,
      carrierEmail: f.carrierEmail,
      carrierCompanyNumber: f.carrierCompanyNumber,
      carrierRating: Number(opts?.carrierRating ?? carrierRating) || 0,
    },
    
    // Equipment IDs
    equipmentIds: (f.equipmentIds ?? []).map((x: any) => Number(x)),
    
    // Dispatcher & Account Manager
    dispatcherId: f.dispatcherId ?? null,
    accountManagerId: f.accountManagerId ?? null,
  };
};

  const saveLoad = useCallback(
  async (opts?: { showToast?: boolean; force?: boolean }) => {
    if (searchMode) return false;
    
    const force = opts?.force ?? false;
    if (!force && !hasUnsavedChangesRef.current && !autoSaveTimerRef.current) {
      return true;
    }

    const payload = buildPayload(latestFormRef.current, {
      id: autoSaveIdRef.current,
      charges: latestChargesRef.current,
      carrierRating: latestCarrierRatingRef.current,
      
    });

    if (autoSaveCancelRef.current) {
      autoSaveCancelRef.current.cancel("Superseded by newer save.");
    }
    delete (payload as any).pickupNumber;
delete (payload as any).dropoffNumber;
    const source = axios.CancelToken.source();
    autoSaveCancelRef.current = source;
    setIsAutoSaving(true);
    setHasPendingAutoSave(false);

    try {
      const companyId = localStorage.getItem("companyId");
      let updatedLoadId: string | number | null = autoSaveIdRef.current;

      // ✅ KEY CHANGE: Use POST for create, PATCH for update
      if (updatedLoadId) {
        // UPDATE - Use PATCH
        const res = await api.patch(`/api/loads/${updatedLoadId}`, payload, {
          params: { companyId },
          cancelToken: source.token,
        });
        updatedLoadId = res.data?.id ?? updatedLoadId;
        if (opts?.showToast) toast({ title: "Updated successfully." });
      } else {
        // CREATE - Use POST
        const res = await api.post("/api/loads", payload, {
          params: { companyId },
          cancelToken: source.token,
        });
        updatedLoadId = res.data?.id ?? null;
        
        // ✅ After creating, navigate to the edit page
      
        if (opts?.showToast) toast({ title: "Saved successfully." });
      }

      // Update the ref with the load ID
      if (updatedLoadId && String(updatedLoadId) !== autoSaveIdRef.current) {
        autoSaveIdRef.current = String(updatedLoadId);
      }

      hasUnsavedChangesRef.current = false;
      return true;
    } catch (error) {
      if (axios.isCancel(error)) return false;
      console.error("Save failed:", error);
      if (opts?.showToast) {
        toast({ 
          title: "Error", 
          description: error.response?.data?.message || "Submission failed.",
          variant: "destructive"
        });
      }
      return false;
    } finally {
      if (autoSaveCancelRef.current === source) {
        autoSaveCancelRef.current = null;
        setIsAutoSaving(false);
      }
    }
  },
  [buildPayload, navigate, searchMode]
);
  const queueAutoSave = useCallback(
    (nextForm?: AnyObj) => {
      if (searchMode) return;
      if (nextForm) latestFormRef.current = nextForm;
      hasUnsavedChangesRef.current = true;
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      setHasPendingAutoSave(true);
      autoSaveTimerRef.current = setTimeout(() => {
        autoSaveTimerRef.current = null;
        void saveLoad();
      }, AUTO_SAVE_DEBOUNCE_MS);
    },
    [saveLoad, searchMode]
  );

  const flushAutoSave = useCallback(
    async (opts?: { showToast?: boolean; force?: boolean }) => {
      if (searchMode) return true;
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      setHasPendingAutoSave(false);
      return saveLoad(opts);
    },
    [saveLoad, searchMode]
  );

  const updateForm = useCallback(
    (updater: AnyObj | ((prev: AnyObj) => AnyObj)) => {
      setForm((prev) => {
        const next = typeof updater === "function" ? (updater as (p: AnyObj) => AnyObj)(prev) : updater;
        latestFormRef.current = next;
        queueAutoSave(next);
        return next;
      });
    },
    [queueAutoSave]
  );

  const updateAdditionalCharges = useCallback(
    (updater: AdditionalChargeDTO[] | ((prev: AdditionalChargeDTO[]) => AdditionalChargeDTO[])) => {
      setAdditionalCharges((prev) => {
        const next = typeof updater === "function"
          ? (updater as (p: AdditionalChargeDTO[]) => AdditionalChargeDTO[])(prev)
          : updater;
        latestChargesRef.current = next;
        queueAutoSave();
        return next;
      });
    },
    [queueAutoSave]
  );

  useEffect(() => {
}, [taskAssigneeId]);
  const handleChargesOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        setShowCharges(true);
        return;
      }
      if (pendingChargesClose) return;
      setPendingChargesClose(true);
      void flushAutoSave().then((ok) => {
        if (ok) setShowCharges(false);
        setPendingChargesClose(false);
      });
    },
    [flushAutoSave, pendingChargesClose]
  );

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const ok = await flushAutoSave({ showToast: true, force: true });
    if (!ok) throw new Error("Manual save failed.");
  };
const [showDeliveredModal, setShowDeliveredModal] = useState(false);
const pendingStatusRef = useRef<StatusValue | null>(null);


   /* ---------------------------------
     Search helpers (new inline mode)
  ---------------------------------- */

  // When user clicks Search, wipe the form & enter search mode

  useEffect(() => {
    if (!searchMode) {
      setSearchStatus("");
      return;
    }
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setHasPendingAutoSave(false);
  }, [searchMode]);

  const searchDraft = useMemo(() => {
    const normalize = (value?: string) => (value ?? "").trim().toLowerCase();
    return {
      loadId: (form.trackingNumber ?? "").trim(),
      company: normalize(form.shipperCompanyName),
      contact: normalize(form.shipperContact),
      carrier: normalize(form.carrierCompanyName),
      pickupNumber: normalize(form.pickupNumber),
      dropoffNumber: normalize(form.dropoffNumber),
      status: searchMode ? (searchStatus || "").toLowerCase() : "",
    };
  }, [
    form.trackingNumber,
    form.shipperCompanyName,
    form.shipperContact,
    form.carrierCompanyName,
    form.pickupNumber,
    form.dropoffNumber,
    searchMode,
    searchStatus,
  ]);

  const searchFiltersFilled = useMemo(
    () => Object.values(searchDraft).some((value) => value.length > 0),
    [searchDraft]
  );

  const hasPendingSearch = searchMode && searchFiltersFilled;

  const runInlineSearch = useCallback(() => {
    const { loadId, company, contact, carrier, pickupNumber, dropoffNumber, status } = searchDraft;
    const results = allLoads.filter((load) => {
      if (loadId) return String(load.id) === loadId;
      if (company && !load.clientCompany.toLowerCase().includes(company)) return false;
      if (contact && !load.contact.toLowerCase().includes(contact)) return false;
      if (carrier && !load.carrier.toLowerCase().includes(carrier)) return false;
      if (pickupNumber && !String(load.pickupNumber ?? "").toLowerCase().includes(pickupNumber)) return false;
      if (dropoffNumber && !String(load.dropoffNumber ?? "").toLowerCase().includes(dropoffNumber)) return false;
      if (status && load.status.toLowerCase() !== status) return false;
      return true;
    });
    setSearchResults(results);
    setSearchSubmitted(true);
    return results;
  }, [searchDraft, allLoads]);

  const handleSearchClick = async () => {
    if (!searchMode) {
      const ok = await flushAutoSave();
      if (!ok) return;
      preSearchFormRef.current = { ...form };
      preSearchLoadIdRef.current = id ?? null;
      setForm(buildBlankSearchForm(form));
      setSearchResults([]);
      setSearchMode(true);
      setSearchStatus("");
      setSearchSubmitted(false);
      toast({
        title: "Search mode activated",
        description: "Fill out the fields you want to filter by, then press Submit.",
      });
      return;
    }

    if (!searchFiltersFilled) {
      toast({
        title: "Nothing to submit",
        description: "Enter at least one filter before submitting your search.",
      });
      return;
    }

    const results = runInlineSearch();
    toast({
      title: "Search submitted",
      description: `✅ Found ${results.length} load${results.length === 1 ? "" : "s"} matching your search.`,
    });
  };
const handleFormBlur = useCallback(() => {
  if (openTask || showCharges || showCarrierDetails || showAppointmentSheet || showFreightSheet || showCustomsSheet || showPodSheet) {
    return;
  }
  void flushAutoSave();
}, [flushAutoSave, openTask, showCharges, showCarrierDetails, showAppointmentSheet, showFreightSheet, showCustomsSheet, showPodSheet]);

  const handleClearSearch = () => {
    if (!searchMode) return;
    const originForm = preSearchFormRef.current;
    const originLoadId = preSearchLoadIdRef.current;
    const currentLoadKey = id ?? "__new__";
    const originLoadKey = originLoadId ?? "__new__";
    const stayedOnOrigin = currentLoadKey === originLoadKey;
    const shouldRestoreOrigin = originForm && (!searchSubmitted || stayedOnOrigin);

    if (shouldRestoreOrigin && originForm) {
      setForm(originForm);
    }

    setSearchMode(false);
    setSearchResults([]);
    setSearchSubmitted(false);
    setSearchStatus("");

    if (!searchSubmitted && originLoadId && originLoadId !== id) {
      navigate(`/loads/${originLoadId}`);
    }

    preSearchFormRef.current = null;
    preSearchLoadIdRef.current = null;

    toast({
      title: "Search cleared",
      description: "Returned to normal form mode.",
    });
  };

  /* ---------------------------------
     Map & customs helpers
  ---------------------------------- */
  const mapsUrl =
    `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(form.shipperPostalCode || "")}` +
    `&destination=${encodeURIComponent(form.consigneePostalCode || "")}`;

  const shipC = (form.shipperCountry || "").toUpperCase();
  const consC  = (form.consigneeCountry || "").toUpperCase();
  const isCAorUS = (c: string) => c === "CANADA" || c === "USA";
  const isCrossBorder = shipC && consC && shipC !== consC && isCAorUS(shipC) && isCAorUS(consC);
  const customsDirection = isCrossBorder ? (consC === "USA" ? "US Import (CAN → USA)" : "Canada Import (USA → CAN)") : "";
  const papsParsLabel = !isCrossBorder ? "PAPS / PARS" : (consC === "USA" ? "PAPS" : "PARS");

  /* ---------------------------------
     Navigation arrows (left/right center)
  ---------------------------------- */
  const goPrev = () => {
    const currentId = id ? Number(id) : null;
    if (!currentId) return;
    // choose the pool: if search mode active and has results, limit to those,
    // otherwise use allLoads from pagination
    const pool = searchMode && searchResults.length ? searchResults : allLoads;
    const sameStatusIds = idsByStatus(pool, status);
    const idx = sameStatusIds.indexOf(currentId);

    if (idx > 0) {
      // Navigate to previous load in current page
      void flushAutoSave().then((ok) => {
        if (ok) navigate(`/loads/${sameStatusIds[idx - 1]}`);
      });
    } else if (currentPage > 1) {
      // Load previous page and navigate to last item
      void flushAutoSave().then(async (ok) => {
        if (ok) {
          await fetchPaginatedLoads(currentPage - 1);
        }
      });
    }
  };

  const goNext = () => {
    const currentId = id ? Number(id) : null;
    if (!currentId) return;
    const pool = searchMode && searchResults.length ? searchResults : allLoads;
    const sameStatusIds = idsByStatus(pool, status);
    const idx = sameStatusIds.indexOf(currentId);

    if (idx >= 0 && idx < sameStatusIds.length - 1) {
      // Navigate to next load in current page
      void flushAutoSave().then((ok) => {
        if (ok) navigate(`/loads/${sameStatusIds[idx + 1]}`);
      });
    } else if (currentPage < totalPages) {
      // Load next page
      void flushAutoSave().then(async (ok) => {
        if (ok) {
          await fetchPaginatedLoads(currentPage + 1);
        }
      });
    }
  };

  // Pagination navigation functions
  const goToPreviousPage = () => {
    if (currentPage > 1) {
      fetchPaginatedLoads(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      fetchPaginatedLoads(currentPage + 1);
    }
  };
const [carrierSearchTerm, setCarrierSearchTerm] = useState("");
const [isLoadingCarriers, setIsLoadingCarriers] = useState(false);
const [shipperSearchTerm, setShipperSearchTerm] = useState("");
const [isLoadingShipper, setIsLoadingShipper] = useState(false);
useEffect(() => {
  const companyId = localStorage.getItem("companyId");
  if (!companyId) return;
  
  const fetchCarriers = async () => {
    setIsLoadingCarriers(true);
    try {
      const res = await api.get(`/api/carriers/suggest`, {
        params: { 
          companyId,
          q: carrierSearchTerm.trim() || undefined
        }
      });
      setCarriers(res.data || []);
    } catch (err) {
      console.error("Failed to fetch carriers", err);
      setCarriers([]);
    } finally {
      setIsLoadingCarriers(false);
    }
  };
  // Debounce search
  const timeoutId = setTimeout(fetchCarriers, 300);
  return () => clearTimeout(timeoutId);
}, [carrierSearchTerm]);

// Initial load
useEffect(() => {
  const companyId = localStorage.getItem("companyId");
  if (!companyId) return;
  
  api.get(`/api/carriers`, { params: { companyId } })
    .then((res) => setCarriers(res.data || []))
    .catch((err) => console.error("Failed to fetch carriers", err));
}, []);
  const companyId = localStorage.getItem("companyId");
useEffect(() => {
  if (!companyId) return;
  fetchShippers("");
}, [companyId]);
useEffect(() => {
  if (!companyId) return;

  const handler = setTimeout(() => {
    fetchShippers(shipperSearchTerm);
  }, 300); // debounce

  return () => clearTimeout(handler);
}, [shipperSearchTerm, companyId]);

const fetchShippers = async (q?: string) => {
  if (!companyId) return;

  setIsLoadingShipper(true);
  try {
    const res = await api.get("/api/shippers/suggest", {
      params: {
        companyId,
        q: q?.trim() || "",   // must match backend @RequestParam q
        limit: 10,
      },
    });

    setShippers(res.data ?? []);
  } catch (err) {
    console.error("Failed to fetch shippers", err);
    setShippers([]);
  } finally {
    setIsLoadingShipper(false);
  }
};
const [consigneeQuery, setConsigneeQuery] = useState("");
const [isLoadingConsignee, setIsLoadingConsignee] = useState(false);
useEffect(() => {
  if (!companyId) return;

  // optional: don’t query on empty / 1-char
  if (!consigneeQuery || consigneeQuery.trim().length < 2) {
    setConsignees([]);
    return;
  }

  const t = setTimeout(() => {
    fetchConsignees(consigneeQuery);
  }, 300);

  return () => clearTimeout(t);
}, [consigneeQuery, companyId]);

const fetchCompanyUsers = useCallback(async () => {
  if (!companyId) return;
  setIsLoadingUsers(true);
  try {
    const res = await api.get("/api/users", { params: { companyId } });
    setCompanyUsers(Array.isArray(res.data) ? res.data : []);
  } finally {
    setIsLoadingUsers(false);
  }
}, [companyId]);

const fetchTasks = useCallback(async () => {
  if (!companyId) return;

  const loadId = autoSaveIdRef.current ?? id;
  if (!loadId) {
    setTasks([]);
    return;
  }

  setIsLoadingTasks(true);
  try {
    const res = await api.get(`/api/tasks/load/${loadId}`, {
      params: { companyId },
    });
    setTasks(Array.isArray(res.data) ? res.data : []);
  } finally {
    setIsLoadingTasks(false);
  }
}, [companyId, id]);


const fetchConsignees = async (q?: string) => {
  if (!companyId) return;

  setIsLoadingConsignee(true);
  try {
    const res = await api.get("/api/consignees/suggest", {
      params: {
        companyId,
        q: q?.trim() || "",   // must match backend @RequestParam q
        limit: 10,
      },
    });

    setConsignees(res.data ?? []);
  } catch (err) {
    console.error("Failed to fetch consignees", err);
    setConsignees([]);
  } finally {
    setIsLoadingConsignee(false);
  }
};
useEffect(() => {


  const companyId = localStorage.getItem("companyId");
  const token = localStorage.getItem("accessToken");


  if (!companyId) return console.warn("No companyId -> not calling equipments");
  if (!token) return console.warn("No token -> not calling equipments");

  (async () => {
    try {
      const res = await api.get("/api/equipments", { params: { companyId } });
      setEquipments(res.data ?? []);
    } catch (e: any) {
      console.error("equipments failed:", e?.response?.status, e?.response?.data);
    }
  })();
}, []);


  /* ---------------------------------
     Derived memo for react-select
  ---------------------------------- */
// 1) options
const equipmentOptions = useMemo(
  () => equipments.map((e) => ({ value: e.id, label: e.type })),
  [equipments]
);

// 2) selected values (from form.equipmentIds)
const equipmentValue = useMemo(
  () => equipmentOptions.filter((o) => (form.equipmentIds ?? []).includes(o.value)),
  [equipmentOptions, form.equipmentIds]
);

const saveTaskToApi = async () => {
  if (!companyId) {
    toast({ title: "Missing companyId", variant: "destructive" });
    return;
  }

  const loadId = autoSaveIdRef.current ?? id;
  if (!loadId) {
    toast({ title: "Create the load first", description: "Save the load before adding tasks.", variant: "destructive" });
    return;
  }

  if (!taskName.trim()) {
    toast({ title: "Task name required", description: "Please enter a name", variant: "destructive" });
    return;
  }

  const payload = {
    name: taskName.trim(),
    priority: taskPriority,
    dueDate: taskDue || null,
    remindMode: taskMode,
    remindAmount: taskMode !== "on" ? Number(taskAmount || 0) : null,
    remindOnDate: taskMode === "on" ? (taskOnDate || null) : null,
    remindOnTime: taskMode === "on" ? (taskOnTime || "09:00") : null,
    assignedTo: taskAssigneeId ?? null, // keep as string if your backend expects username/id string
  };

  try {
    if (taskEditingId) {
      await api.put(`/api/tasks/${taskEditingId}`, payload, {
        params: { companyId, loadId },
      });
      toast({ title: "Updated", description: "Task updated." });
    } else {
      await api.post(`/api/tasks`, payload, {
        params: { companyId, loadId },
      });
      toast({ title: "Saved", description: "Task created." });
    }

    resetTaskDraft();
    await fetchTasks();
  } catch (e: any) {
    toast({
      title: "Error",
      description: e?.response?.data?.message || "Failed to save task",
      variant: "destructive",
    });
  }
};

const deleteTask = async (taskId: string) => {
  if (!companyId) return;

  try {
    await api.delete(`/api/tasks/${taskId}`, { params: { companyId } });
    toast({ title: "Deleted", description: "Task removed." });
    await fetchTasks();
  } catch (e: any) {
    toast({
      title: "Error",
      description: e?.response?.data?.message || "Failed to delete task",
      variant: "destructive",
    });
  }
};

  /* ---------------------------------
     Selected consignee
  ---------------------------------- */
  const selectedConsignee = consignees.find((c) => c.id === form.consigneeId);
  const headerStatusValue = searchMode ? (searchStatus || SEARCH_STATUS_ANY) : status;
  const autoSaveActive = isAutoSaving || hasPendingAutoSave;
  

  /* ---------------------------------
     Render
  ---------------------------------- */
  return (
    <div
      className={`max-w-[1400px] mx-auto mt-4 p-2 space-y-4 ${isPopupMode ? "!max-w-none" : ""}`}
      onBlur={handleFormBlur}
    >
      {isPopupMode && (
        <style id="__popup_chrome_hide">{`
          body[data-hide-chrome="true"] [data-app-chrome="topbar"],
          body[data-hide-chrome="true"] [data-app-chrome="sidebar"],
          body[data-hide-chrome="true"] .app-topbar,
          body[data-hide-chrome="true"] .app-sidebar,
          body[data-hide-chrome="true"] header,
          body[data-hide-chrome="true"] nav,
          body[data-hide-chrome="true"] aside { display: none !important; }
          body[data-hide-chrome="true"] main,
          body[data-hide-chrome="true"] #root,
          body[data-hide-chrome="true"] .content,
          body[data-hide-chrome="true"] [data-app-content] {
            margin: 0 !important; padding: 0 !important; max-width: 100% !important; width: 100% !important;
          }
          body[data-hide-chrome="true"] { background: white !important; overflow: auto !important; }
        `}</style>
      )}



      {/* Header */}
<PageHeader
  id={id}
  nextId={nextId}
  status={headerStatusValue}
  loadIdValue={form.trackingNumber || ""}
  onLoadIdChange={(value) =>
    updateForm((prev: AnyObj) => ({
      ...prev,
      trackingNumber: value,
    }))
  }
  onStatusChange={handleHeaderStatusChange}
  onSave={handleSubmit}
  autoSaveActive={autoSaveActive}
  onDownloadLC={downloadPdf}
  onDownloadBOL={downloadBillOfLading}
  onInvoice={handleGetInvoice}
  onOpenPodManager={openPodManager}
  onDownloadAllPod={downloadAllPod}
  onOpenTaskSheet={async () => {
  setOpenTask(true);
  await Promise.all([fetchCompanyUsers(), fetchTasks()]);
  
}}

  searchMode={searchMode}
  onClickSearch={handleSearchClick}
  onCancelSearch={handleClearSearch}
  hasPendingSearch={hasPendingSearch}
  goPrev={goPrev}
  goNext={goNext}
  isPopupMode={isPopupMode}
  isCreateMode={isCreateMode}
  onSendInvoice={sendInvoice}
  canSendInvoice={!searchMode && fixStatus(status) === "DELIVERED" && !!id}
  // Pagination props
  currentPage={currentPage}
  totalPages={totalPages}
  totalLoads={totalLoads}
  isLoadingLoads={isLoadingLoads}
  onPreviousPage={goToPreviousPage}
  onNextPage={goToNextPage}
  onOpenCarrierInvoiceManager={openCarrierInvoiceManager}
  carrierInvoiceCount={carrierInvoiceFiles.length}
  carrierInvoiceFiles={carrierInvoiceFiles}
  carrierInvoiceLoading={carrierInvoiceLoading}
  refreshCarrierInvoices={refreshCarrierInvoices}
  uploadCarrierInvoiceFiles={async (files) => {
    if (!id) return;
    await uploadCarrierInvoice(Number(id), files);
  }}
  downloadOneCarrierInvoice={async (file) => {
    await downloadOneCarrierInvoice(file);
  }}
/>

<AlertDialog open={showDeliveredModal} onOpenChange={setShowDeliveredModal}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Mark as Delivered?</AlertDialogTitle>
      <AlertDialogDescription>
        Are you sure this load is Delivered.
      </AlertDialogDescription>
    </AlertDialogHeader>

    <AlertDialogFooter>
      <AlertDialogCancel
        onClick={() => {
          pendingDeliveredStatusRef.current = null;
          setShowDeliveredModal(false);
        }}
      >
        No
      </AlertDialogCancel>

      <AlertDialogAction
        onClick={() => {
          // ✅ user confirmed YES
          const fixed = pendingDeliveredStatusRef.current ?? "DELIVERED";

          setStatus(fixed);
          updateForm((p) => ({
            ...p,
            status: fixed,
            delivered: true,
          }));

          pendingDeliveredStatusRef.current = null;
          setShowDeliveredModal(false);
        }}
      >
        Yes
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>

      {/* Top row: General */}
      <SectionCard title="General" className="basis-[70%]">
        {/* Row 1: Equipment - Client - COD Type - Type */}
        <div className="grid gap-3 md:grid-cols-4">
           <div>
      <label className="block text-xs font-medium mb-1">Equipment</label>
     <ReactSelect
  isMulti
  options={equipmentOptions}
  value={equipmentValue}
  onChange={(selected: any) =>
    updateForm((p: AnyObj) => ({
      ...p,
      equipmentIds: (selected ?? []).map((o: any) => o.value),
    }))
  }
/>

    </div>

          {/* Client */}
          <div>
          
<AutocompleteInput
  label="Client"
  suggestions={clients.map((c) => ({ id: c.id, label: c.clientCompanyName }))}

  value={
  form.clientId
    ? {
        id: form.clientId,
        label: clients.find((c) => c.id === form.clientId)?.clientCompanyName || form.clientName,
      }
    : form.clientName
    ? { id: null, label: form.clientName }
    : null
}

  onInputChange={(text) => {
     

    setClientSearchTerm(text);
    updateForm((p: AnyObj) => ({
      ...p,
      clientId: null,
      clientName: text,
    }));
  }}
  onChange={(val) => {
  const selected = clients.find((c) => c.id === val?.id);
  updateForm((p: AnyObj) => ({
    ...p,
    clientId: selected?.id ?? null,
    clientName: selected?.clientCompanyName ?? (val?.label ?? p.clientName),
  }));
}}

/>

          </div>

          {/* COD Type */}
          <div>
            <label className="block text-xs font-medium mb-1">COD Type</label>
            <Select
              value={form.codType}
              onValueChange={(val) => updateForm((p: AnyObj) => ({ ...p, codType: val }))}
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="COLLECT">Collect</SelectItem>
                <SelectItem value="COD">COD</SelectItem>
                <SelectItem value="PREPAID">Prepaid</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Type */}
          <div>
            <label className="block text-xs font-medium mb-1">Type</label>
            <Select
              value={form.type}
              onValueChange={(val) => updateForm((p: AnyObj) => ({ ...p, type: val }))}
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LTL">LTL</SelectItem>
                <SelectItem value="FTL">FTL</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

       {/* Row 2: Pickup - Dropoff - Tracking Number - Purchase Order */}
<div className="mt-3 grid gap-3 md:grid-cols-4">
  <div>
    <label className="block text-xs font-medium mb-1">Pickup Number</label>
    <Input
      name="pickupNumber"
      value={form.pickupNumber || ""}
      onChange={handleChange}
      readOnly={!searchMode}
      className={`h-9 ${searchMode ? "" : "bg-gray-100"}`}
      placeholder={searchMode ? "Enter pickup number" : undefined}
    />
  </div>

  <div>
    <label className="block text-xs font-medium mb-1">Dropoff Number</label>
    <Input
      name="dropoffNumber"
      value={form.dropoffNumber || ""}
      onChange={handleChange}
      readOnly={!searchMode}
      className={`h-9 ${searchMode ? "" : "bg-gray-100"}`}
      placeholder={searchMode ? "Enter dropoff number" : undefined}
    />
  </div>

  {/* ✅ NEW FIELD */}
  <div>
    <label className="block text-xs font-medium mb-1">Tracking Number</label>
    <Input
      name="trackingNumber"
      value={form.trackingNumber || ""}
      onChange={handleChange}
      className="h-9"
      placeholder="e.g. 1Z999AA10123456784"
    />
  </div>

  <div>
    <label className="block text-xs font-medium mb-1">Purchase Order</label>
    <Input
      name="purchaseOrder"
      value={form.purchaseOrder || ""}
      onChange={handleChange}
      className="h-9"
    />
  </div>
</div>

      </SectionCard>

      {/* Carrier details popup (sheet) — rating is READ-ONLY view */}
      <Sheet open={showCarrierDetails} onOpenChange={setShowCarrierDetails}>
    <SheetContent
  side="right"
  className="w-[420px] sm:w-[520px]"
  onBlurCapture={(e) => e.stopPropagation()}     // ✅ important
  onMouseDownCapture={(e) => e.stopPropagation()} // ✅ helps native <select> on some browsers
>

          <SheetHeader>
            <SheetTitle>Carrier — Details</SheetTitle>
            <SheetDescription className="sr-only">View carrier contact information and rating.</SheetDescription>
          </SheetHeader>

          <div className="mt-4 grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Contact</label>
                <Input
  name="carrierContactPerson"
  value={form.carrierContactPerson || ""}
  onChange={handleChange}
  className="h-9"
/>

              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Company Number</label>
                <Input
                  name="carrierCompanyNumber"
                  value={form.carrierCompanyNumber || ""}
                  onChange={handleChange}
                  className="h-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Address</label>
              <Input
                name="carrierAddress"
                value={form.carrierAddress || ""}
                onChange={handleChange}
                className="h-9"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <Input
                name="carrierEmail"
                value={form.carrierEmail || ""}
                onChange={handleChange}
                className="h-9"
              />
            </div>

            {/* Overall rating (read-only stars) */}
            <div className="pt-2">
              <div className="text-xs font-medium mb-1">Overall Rating</div>
              <div aria-label="Overall rating" className="text-2xl leading-none select-none">
                {[1,2,3,4,5].map((s) => (
                  <span key={s} className={s <= carrierRating ? "text-yellow-500" : "text-gray-300"}>★</span>
                ))}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Appointment side panel */}
      <Sheet open={showAppointmentSheet} onOpenChange={setShowAppointmentSheet}>
        <SheetContent side="right" className="w-[420px] sm:w-[520px]">
          <SheetHeader>
            <SheetTitle>Appointments</SheetTitle>
            <SheetDescription className="sr-only">Manage pickup and delivery appointment date and time.</SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-5">
            {/* Pickup appointment */}
            <div className="rounded-2xl border p-3">
              <div className="text-sm font-medium mb-2">Pick-up appointment</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Pickup Date</label>
                  <Input
                    name="pickupDate"
                    type="date"
                    value={toInputDate(form.pickupDate)}
                    onChange={handleChange}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Time</label>
                  <Input
                    type="time"
                    value={form.startShippingHours || ""}
                    onChange={(e) =>
                      updateForm((p: AnyObj) => ({
                        ...p,
                        startShippingHours: e.target.value,
                        appointment: "yes",
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Delivery appointment */}
            <div className="rounded-2xl border p-3">
              <div className="text-sm font-medium mb-2">Delivery appointment</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Delivery Date</label>
                  <Input
                    name="deliveryDate"
                    type="date"
                    value={toInputDate(form.deliveryDate)}
                    onChange={handleChange}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Time</label>
                  <Input
                    type="time"
                    value={form.startReceivingHours || ""}
                    onChange={(e) =>
                      updateForm((p: AnyObj) => ({
                        ...p,
                        startReceivingHours: e.target.value,
                        appointment: "yes",
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Freight lines side panel */}
      <Sheet open={showFreightSheet} onOpenChange={setShowFreightSheet}>
        <SheetContent side="right" className="w-[720px] sm:w-[820px] max-w-[95vw]">
          <SheetHeader>
            <SheetTitle>Freight Dimensions</SheetTitle>
            <SheetDescription className="sr-only">Add pallets or pieces.</SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-3">
            {(form.freightItems || []).map((it: AnyObj, idx: number) => (
              <div key={it.id} className="rounded-xl border p-3 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-gray-600">Line {idx + 1}</div>
                  <div className="flex items-center gap-2">
                    <div className="w-[90px]">
                      <label className="block text-[11px] font-medium mb-1">Qty</label>
                      <Input
                        value={it.quantity || "1"}
                        onChange={(e) =>
                          updateForm((p: AnyObj) => {
                            const items = [...(p.freightItems || [])];
                            items[idx] = { ...items[idx], quantity: e.target.value };
                            return { ...p, freightItems: items };
                          })
                        }
                        className="h-9 text-right"
                        placeholder="1"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        updateForm((p: AnyObj) => ({
                          ...p,
                          freightItems: (p.freightItems || []).filter((x: AnyObj) => x.id !== it.id),
                        }))
                      }
                      aria-label="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Commodity */}
                <div>
                  <label className="block text-xs font-medium mb-1">Commodity</label>
                  <Input
                    value={it.kind || ""}
                    onChange={(e) =>
                      updateForm((p: AnyObj) => {
                        const items = [...(p.freightItems || [])];
                        items[idx] = { ...items[idx], kind: e.target.value };
                        return { ...p, freightItems: items };
                      })
                    }
                    placeholder="e.g. Pallet / Cartons"
                    className="h-9"
                  />
                </div>

                {/* Dimensions */}
                <div>
                  <label className="block text-xs font-medium mb-1">Dimensions (L × W × H)</label>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      placeholder="L"
                      value={it.length || ""}
                      onChange={(e) =>
                        updateForm((p: AnyObj) => {
                          const items = [...(p.freightItems || [])];
                          items[idx] = { ...items[idx], length: e.target.value };
                          return { ...p, freightItems: items };
                        })
                      }
                      className="h-9"
                    />
                    <Input
                      placeholder="W"
                      value={it.width || ""}
                      onChange={(e) =>
                        updateForm((p: AnyObj) => {
                          const items = [...(p.freightItems || [])];
                          items[idx] = { ...items[idx], width: e.target.value };
                          return { ...p, freightItems: items };
                        })
                      }
                      className="h-9"
                    />
                    <Input
                      placeholder="H"
                      value={it.height || ""}
                      onChange={(e) =>
                        updateForm((p: AnyObj) => {
                          const items = [...(p.freightItems || [])];
                          items[idx] = { ...items[idx], height: e.target.value };
                          return { ...p, freightItems: items };
                        })
                      }
                      className="h-9"
                    />
                  </div>
                </div>

                {/* Weight */}
                <div>
                  <label className="block text-xs font-medium mb-1">Weight</label>
                  <div className="grid grid-cols-[1fr_120px] gap-2">
                    <Input
                      placeholder="e.g. 500"
                      value={it.weightPerUnit || ""}
                      onChange={(e) =>
                        updateForm((p: AnyObj) => {
                          const items = [...(p.freightItems || [])];
                          items[idx] = { ...items[idx], weightPerUnit: e.target.value };
                          return { ...p, freightItems: items };
                        })
                      }
                      className="h-9"
                    />
                    <Select
                      value={it.weightUnit || "lb"}
                      onValueChange={(val) =>
                        updateForm((p: AnyObj) => {
                          const items = [...(p.freightItems || [])];
                          items[idx] = { ...items[idx], weightUnit: val as "lb" | "kg" };
                          return { ...p, freightItems: items };
                        })
                      }
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="lb">lb</SelectItem>
                        <SelectItem value="kg">kg</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            ))}

            {/* Add line */}
            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  updateForm((p: AnyObj) => {
                    const current = Array.isArray(p.freightItems) ? p.freightItems : [];
                    const next = [
                      ...current,
                      {
                        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                        equipmentId: null,
                        kind: "Pallet",
                        length: "",
                        width: "",
                        height: "",
                        dimUnit: "in",
                        weightPerUnit: "",
                        weightUnit: "lb",
                        quantity: "1",
                      },
                    ];
                    return { ...p, freightItems: next };
                  });
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" /> Add line
              </Button>
            </div>

            {/* Totals preview */}
            <div className="mt-4 rounded-xl border p-3 bg-gray-50">
              {(() => {
                const { totalQty, totalWeightLb, dimsString } = computeFreightTotals(form.freightItems || []);
                return (
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Dimensions</span>
                      <span className="truncate max-w-[60%] text-right">{dimsString || "—"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Weight</span>
                      <span>{totalWeightLb || 0} lb</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Quantity</span>
                      <span>{totalQty || 0}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Customs */}
      <Sheet open={showCustomsSheet} onOpenChange={setShowCustomsSheet}>
        <SheetContent side="right" className="w-[520px] sm:w-[600px]">
          <SheetHeader>
            <SheetTitle>Customs — {isCrossBorder ? customsDirection : "Cross-Border"}</SheetTitle>
            <SheetDescription className="sr-only">Broker details</SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-4">
            {/* Broker */}
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Broker Company</label>
                <Input
                  value={customs.brokerCompany}
                  onChange={(e) => setCustoms((c) => ({ ...c, brokerCompany: e.target.value }))}
                  placeholder="e.g., Livingston"
                  className="h-9"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Broker Email</label>
                  <Input
                    type="email"
                    value={customs.brokerEmail}
                    onChange={(e) => setCustoms((c) => ({ ...c, brokerEmail: e.target.value }))}
                    placeholder="broker@company.com"
                    className="h-9"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Broker Phone</label>
                  <Input
                    value={customs.brokerPhone}
                    onChange={(e) => setCustoms((c) => ({ ...c, brokerPhone: e.target.value }))}
                    placeholder="+1 (555) 555-5555"
                    className="h-9"
                  />
                </div>
              </div>
            </div>

            {/* Clearance refs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{papsParsLabel}</label>
                <Input
                  value={customs.papsPars}
                  onChange={(e) => setCustoms((c) => ({ ...c, papsPars: e.target.value }))}
                  placeholder={papsParsLabel}
                  className="h-9"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Entry Number</label>
                <Input
                  value={customs.entryNumber}
                  onChange={(e) => setCustoms((c) => ({ ...c, entryNumber: e.target.value }))}
                  placeholder="e.g., 123-4567890-1"
                  className="h-9"
                />
              </div>
            </div>

            {/* Commercial Invoice upload */}
            <div className="rounded-2xl border p-3">
              <div className="text-sm font-semibold mb-2">Commercial Invoice</div>
              {!customs.invoiceUrl ? (
                <>
                  <label
                    htmlFor="ci-upload"
                    className="block w-full cursor-pointer rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 to-violet-50 px-4 py-8 text-center text-sm text-sky-700 hover:from-sky-100 hover:to-violet-100"
                  >
                    Click to choose a file (PDF or image)
                    <div className="mt-1 text-[11px] text-gray-500">Max 10 MB</div>
                  </label>
                  <input
                    id="ci-upload"
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.currentTarget.files?.[0];
                      if (!file || !id) return;
                      const fd = new FormData();
                      fd.append("file", file);
                      try {
                        const res = await api.post(`/loads/${id}/customs-invoice`, fd, { headers: { "Content-Type": "multipart/form-data" } });
                        const url = res?.data?.url || res?.data?.downloadUrl;
                        setCustoms((c) => ({ ...c, invoiceUrl: url }));
                        toast({ title: "Uploaded", description: "Commercial invoice uploaded." });
                      } catch (err) {
                        console.error(err);
                        toast({ title: "Upload Failed", description: "Could not upload the invoice." });
                      } finally { e.currentTarget.value = ""; }
                    }}
                  />
                </>
              ) : (
                <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
                  <span className="text-sm truncate max-w-[70%]">
                    {customs.invoiceUrl.split("/").pop() || "commercial-invoice"}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => window.open(customs.invoiceUrl!, "_blank")}>
                      Download
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="hover:bg-red-50"
                      onClick={async () => {
                        if (!id) return;
                        try { await api.delete(`/loads/${id}/customs-invoice`); } catch {}
                        setCustoms((c) => ({ ...c, invoiceUrl: undefined }));
                        toast({ title: "Removed", description: "Commercial invoice removed." });
                      }}
                      aria-label="Delete invoice"
                      title="Delete invoice"
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  if (id && customs.invoiceUrl) {
                    try { await api.delete(`/loads/${id}/customs-invoice`); } catch {}
                  }
                  setCustoms({
                    brokerCompany: "",
                    brokerEmail: "",
                    brokerPhone: "",
                    papsPars: "",
                    entryNumber: "",
                    invoiceUrl: undefined,
                  });
                  toast({ title: "Cleared", description: "Customs fields cleared." });
                  setShowCustomsSheet(false);
                }}
              >
                Clear Customs
              </Button>

              <Button
                className="bg-gradient-to-r from-emerald-600 to-sky-600 text-white"
                onClick={async () => {
                  try {
                    if (!id) {
                      toast({ title: "Draft Saved", description: "Customs will be saved after load is created." });
                      setShowCustomsSheet(false);
                      return;
                    }
                    await api.put(`/loads/${id}/customs`, {
                      brokerCompany: customs.brokerCompany,
                      brokerEmail: customs.brokerEmail,
                      brokerPhone: customs.brokerPhone,
                      papsPars: customs.papsPars,
                      entryNumber: customs.entryNumber,
                      direction: customsDirection,
                    });
                    toast({ title: "Saved", description: "Customs broker details saved." });
                    setShowCustomsSheet(false);
                  } catch (err) {
                    console.error(err);
                    toast({ title: "Error", description: "Failed to save customs details." });
                  }
                }}
              >
                Save Customs
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main grid: Form left, side panel right */}
      <div className="grid grid-cols-1 lg:grid-cols-[7fr_3fr] gap-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Shipper & Consignee + controls */}
          <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] items-stretch">
            {/* SHIPPER */}
            <SectionCard title="Shipper">
              <AutocompleteInput
                label="Company Name"
       value={
  form.shipperId
    ? {
        id: form.shipperId,
        label:
          shippers.find((s) => s.id === form.shipperId)?.companyShipperName ||
          form.shipperCompanyName ||
          "",
      }
    : { id: null, label: form.shipperCompanyName || "" }
}

suggestions={shippers.map((s) => ({ id: s.id, label: s.companyShipperName }))}
                onInputChange={(text) => {
                  if (text.trim() === "") {
                    updateForm((p: AnyObj) => ({
                      ...p,
                      shipperId: null,
                      shipperCompanyName: "",
                      shipperContact: "",
                      shipperPhoneNumber: "",
                      shipperEmail: "",
                      shipperAddress: "",
                      shipperCity: "",
                      shipperPostalCode: "",
                      shipperProvince: "",
                      shipperCountry: "",
                      shippingHours: "",
                    }));
                  } else {
                    updateForm((p: AnyObj) => ({ ...p, shipperCompanyName: text, shipperId: null }));
                  }
                }}
               onChange={(val) => {
  setShipperSearchTerm(val?.label ?? "");

  const selected = shippers.find((s) => s.id === val?.id);
  if (selected) {
    updateForm((p: AnyObj) => ({
      ...p,
      shipperId: selected.id,
      shipperCompanyName: selected.companyShipperName ?? "",
      shipperContact: selected.companyShipperContact ?? "",
      shipperPhoneNumber: selected.companyShipperNumber ?? "",
      shipperEmail: selected.companyShipperEmail ?? "",
      shipperAddress: selected.companyShipperAddress ?? "",
      shipperCity: selected.companyShipperCity ?? "",
      shipperPostalCode: selected.companyShipperPostalCode ?? "",
      shipperProvince: selected.companyShipperProvince ?? "",
      shipperCountry: selected.companyShipperCountry ?? "",
      shippingHours: p.shippingHours || "",
    }));
  }
}}

              />
              {/* Row 1: Pick-Up Date - Shipping Hours */}
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Pickup Date</label>
                  <Input
                    name="pickupDate"
                    type="date"
                    value={toInputDate(form.pickupDate)}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Shipping Hours</label>
                  <Input
                    name="shippingHours"
                    value={form.shippingHours || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                    placeholder="e.g. 8:00–16:00"
                  />
                </div>
              </div>

              {/* Row 2: Contact - Email - Phone */}
             

              <div className="grid grid-cols-3 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Address</label>
                  <Input name="shipperAddress" value={form.shipperAddress || ""} onChange={handleChange} className="px-2 py-1 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">City</label>
                  <Input name="shipperCity" value={form.shipperCity || ""} onChange={handleChange} className="px-2 py-1 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Postal Code</label>
                  <Input name="shipperPostalCode" value={form.shipperPostalCode || ""} onChange={handleChange} className="px-2 py-1 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Country</label>
                  <Select
                    value={form.shipperCountry || ""}
                    onValueChange={(value) => updateForm((p: AnyObj) => ({ ...p, shipperCountry: value, shipperProvince: "" }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select Country" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Canada">Canada</SelectItem>
                      <SelectItem value="USA">USA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Province/State</label>
                  <Select
                    value={form.shipperProvince || ""}
                    onValueChange={(value) => updateForm((p: AnyObj) => ({ ...p, shipperProvince: value }))}
                    disabled={!form.shipperCountry}
                  >
                    <SelectTrigger><SelectValue placeholder="Select Province/State" /></SelectTrigger>
                    <SelectContent>
                      {(countryProvinceMap[form.shipperCountry] || []).map((prov) => (
                        <SelectItem key={prov} value={prov}>{prov}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
               <div className="grid grid-cols-3 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Contact</label>
                  <Input
                    name="shipperContact"
                    value={form.shipperContact || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Email</label>
                  <Input
                    name="shipperEmail"
                    type="email"
                    value={form.shipperEmail || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Phone</label>
                  <Input
                    name="shipperPhoneNumber"
                    value={form.shipperPhoneNumber || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
              </div>
            </SectionCard>

            {/* Middle controls */}
            <div className="self-stretch">
              <div className="flex h-full flex-col items-center justify-center gap-3 py-2">
                <button
                  type="button"
                  onClick={() => window.open(mapsUrl, "_blank")}
                  className="h-10 w-10 rounded-full border border-sky-300 bg-white text-sky-700 shadow-sm hover:bg-sky-50 flex items-center justify-center"
                  title="Open route in Google Maps"
                >
                  <MapPin className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAppointmentSheet(true)}
                  className="h-10 w-10 rounded-full border border-violet-300 bg-white text-violet-700 shadow-sm hover:bg-violet-50 flex items-center justify-center"
                  title="Appointments"
                  aria-label="Open appointment settings"
                >
                  <CalendarClock className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowFreightSheet(true)}
                  className="h-10 w-10 rounded-full border border-amber-300 bg-white text-amber-700 shadow-sm hover:bg-amber-50 flex items-center justify-center"
                  title="Freight Dimensions"
                  aria-label="Open freight lines"
                >
                  <Plus className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isCrossBorder) return;
                    setMirrorFlip((m) => !m);
                    setShowCustomsSheet(true);
                  }}
                  disabled={!isCrossBorder}
                  className={[
                    "h-10 w-10 rounded-full border bg-white shadow-sm flex items-center justify-center transition-transform duration-300",
                    isCrossBorder ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50" : "border-gray-200 text-gray-300 cursor-not-allowed",
                    mirrorFlip ? "-scale-x-100" : "scale-x-100",
                  ].join(" ")}
                  title={isCrossBorder ? `Cross-Border — ${customsDirection}` : "Cross-Border (Canada ↔ USA only)"}
                  aria-label="Open customs broker"
                >
                  <ArrowLeftRight className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* CONSIGNEE */}
            <SectionCard title="Consignee">
              <AutocompleteInput
                label="Company Name"
suggestions={consignees.map((c) => ({ id: c.id, label: c.consigneeCompanyName }))}
                onInputChange={(text) => {
                   setConsigneeQuery(text); // ✅ THIS triggers the useEffect
                  if (text.trim() === "") {
                    updateForm((p: AnyObj) => ({
                      ...p,
                      consigneeId: null,
                      consigneeCompanyName: "",
                      consigneeContact: "",
                      consigneePhoneNumber: "",
                      consigneeEmail: "",
                      consigneeAddress: "",
                      consigneeCity: "",
                      consigneePostalCode: "",
                      consigneeProvince: "",
                      consigneeCountry: "",
                      receivingHours: "",
                    }));
                  } else {
                    updateForm((p: AnyObj) => ({ ...p, consigneeCompanyName: text, consigneeId: null }));
                  }
                }}
value={
  form.consigneeId
    ? {
        id: form.consigneeId,
        label:
          selectedConsignee?.consigneeCompanyName ||
          form.consigneeCompanyName ||
          "",
      }
    : (form.consigneeCompanyName ? { id: null, label: form.consigneeCompanyName } : null)
}
           onChange={(val) => {
  const c = consignees.find((x) => x.id === val?.id);
  if (c) {
    updateForm((p: AnyObj) => ({
      ...p,
      consigneeId: c.id,
      consigneeCompanyName: c.consigneeCompanyName ?? "",
      consigneeEmail: c.consigneeCompanyemail ?? "",
      consigneePhoneNumber: c.consigneeCompanynumber ?? "",
      consigneeAddress: c.consigneeCompanyaddress ?? "",
      consigneeCity: c.consigneeCompanycity ?? "",
      consigneePostalCode: c.consigneeCompanypostalCode ?? "",
      consigneeProvince: c.consigneeCompanyprovince ?? "",
      consigneeCountry: c.consigneeCompanycountry ?? "",
      // If you want a "contact" in the form, pick one:
      consigneeContact: c.contactFullname ?? "",
      receivingHours: p.receivingHours || "",
    }));
  }
}}

              />
              {/* Row 1: Delivery Date - Receiving Hours */}
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Delivery Date</label>
                  <Input
                    name="deliveryDate"
                    type="date"
                    value={toInputDate(form.deliveryDate)}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Receiving Hours</label>
                  <Input
                    name="receivingHours"
                    value={form.receivingHours || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                    placeholder="e.g. 9:00–17:00"
                  />
                </div>
              </div>

              {/* Row 2: Contact - Email - Phone */}
             

              <div className="grid grid-cols-3 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Address</label>
                  <Input name="consigneeAddress" value={form.consigneeAddress || ""} onChange={handleChange} className="px-2 py-1 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">City</label>
                  <Input name="consigneeCity" value={form.consigneeCity || ""} onChange={handleChange} className="px-2 py-1 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Postal Code</label>
                  <Input name="consigneePostalCode" value={form.consigneePostalCode || ""} onChange={handleChange} className="px-2 py-1 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Country</label>
                  <Select
                    value={form.consigneeCountry || ""}
                    onValueChange={(value) => updateForm((p: AnyObj) => ({ ...p, consigneeCountry: value, consigneeProvince: "" }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select Country" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Canada">Canada</SelectItem>
                      <SelectItem value="USA">USA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Province/State</label>
                  <Select
                    value={form.consigneeProvince || ""}
                    onValueChange={(value) => updateForm((p: AnyObj) => ({ ...p, consigneeProvince: value }))}
                    disabled={!form.consigneeCountry}
                  >
                    <SelectTrigger><SelectValue placeholder="Select Province/State" /></SelectTrigger>
                    <SelectContent>
                      {(countryProvinceMap[form.consigneeCountry] || []).map((prov) => (
                        <SelectItem key={prov} value={prov}>{prov}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
               <div className="grid grid-cols-3 gap-3 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-0.5">Contact</label>
                  <Input
                    name="consigneeContact"
                    value={form.consigneeContact || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Email</label>
                  <Input
                    name="consigneeEmail"
                    type="email"
                    value={form.consigneeEmail || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-0.5">Phone</label>
                  <Input
                    name="consigneePhoneNumber"
                    value={form.consigneePhoneNumber || ""}
                    onChange={handleChange}
                    className="px-2 py-1 text-sm"
                  />
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Financials */}
          <SectionCard title="Financials">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Left: Sale / Price */}
              <div className="rounded-xl border p-3">
                <div className="mb-2 text-sm font-semibold text-gray-900">Sale (Price)</div>
                <label className="block text-xs font-medium mb-1">Base</label>
                <div className="relative mb-3">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
                  <Input
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    className="w-full pl-6 pr-2 py-1 text-sm text-right"
                    inputMode="decimal"
                  />
                </div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs text-gray-500">Additional Services</div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-200">
                      {`$${(Number(form.priceAdditionalCharges)||0).toFixed(2)}`}
                    </span>
                    <Button type="button" size="sm" variant="outline" onClick={() => openCharges("price")}>
                      Edit
                    </Button>
                  </div>
                </div>
                <div className="h-px w-full bg-gray-100 my-2" />
                <div className="flex items-end justify-between">
                  <div className="text-xs text-gray-500">Total Price</div>
                  <div className="text-lg font-semibold">{`$${(Number(form.totalPrice)||0).toFixed(2)}`}</div>
                </div>
              </div>

              {/* Right: Carrier Cost */}
              <div className="rounded-xl border p-3">
                <div className="mb-2 text-sm font-semibold text-gray-900">Carrier Cost</div>
                <label className="block text-xs font-medium mb-1">Base</label>
                <div className="relative mb-3">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
                  <Input
                    name="cost"
                    value={form.cost}
                    onChange={handleChange}
                    className="w-full pl-6 pr-2 py-1 text-sm text-right"
                    inputMode="decimal"
                  />
                </div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs text-gray-500">Additional Services</div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
                      {`$${(Number(form.costAdditionalCharges)||0).toFixed(2)}`}
                    </span>
                    <Button type="button" size="sm" variant="outline" onClick={() => openCharges("cost")}>
                      Edit
                    </Button>
                  </div>
                </div>
                <div className="h-px w-full bg-gray-100 my-2" />
                <div className="flex items-end justify-between">
                  <div className="text-xs text-gray-500">Total Cost</div>
                  <div className="text-lg font-semibold">{`$${(Number(form.totalCost)||0).toFixed(2)}`}</div>
                </div>
              </div>
            </div>

            {/* Profit bar */}
            <div className="mt-4 rounded-xl border p-3 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Profit</div>
                <div className="flex items-center gap-3">
                  <span className={`text-lg font-semibold ${Number(form.profit) < 0 ? "text-red-600" : "text-emerald-700"}`}>
                    {`$${(Number(form.profit)||0).toFixed(2)}`}
                  </span>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1
                    ${Number(form.profit) < 0 ? "bg-red-50 text-red-700 ring-red-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200"}`}>
                    {(Number(form.profitPourcentage)||0).toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Notes */}
          <SectionCard title="Notes">
            <div className="rounded-2xl border bg-white p-3 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-semibold">Additional Information</div>
                <div className="text-[11px] text-gray-500">
                  {(form.additionalInformation || "").length}/2000
                </div>
              </div>
              <textarea
                name="additionalInformation"
                value={form.additionalInformation || ""}
                onChange={handleChange}
                maxLength={2000}
                rows={6}
                className="w-full rounded-xl border px-3 py-2 text-sm leading-5 min-h-[140px] max-h-[320px] resize-y focus:outline-none focus:ring-2 focus:ring-sky-200"
                placeholder="Notes & instructions for this load…"
              />
              <div className="mt-1 text-[11px] text-gray-500">
                Keep it concise and actionable.
              </div>
            </div>
          </SectionCard>

          {/* IMPORTANT: bottom Create/Update button REMOVED as requested */}
        </form>

        {/* Right Panel */}
        <div className="flex flex-col gap-4 text-sm">
        

          {/* Updates */}
          <SectionCard
            title="Load Updates"
            cta={<Button size="sm" variant="outline" onClick={postUpdate}>Add</Button>}
            className="shrink-0"
          >
            <textarea
              value={newUpdate}
              onChange={(e) => setNewUpdate(e.target.value)}
              placeholder="Write an update..."
              rows={3}
              className="w-full border rounded px-2 py-1 mb-2 text-sm resize-y overflow-x-hidden"
            />
            {/* Slide down if many long updates */}
            <div className="max-h-64 overflow-y-auto overflow-x-hidden pr-2 space-y-2">
              {updates.length > 0 ? (
                updates.map((u, i) => (
                  <div key={i} className="rounded">
                    <p className="text-xs text-blue-600 font-medium">
                      {u.user?.username} — {new Date(u.timestamp).toLocaleString()}
                    </p>
                    <UpdateMessage text={u.message || ""} />
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground italic">No updates yet.</p>
              )}
            </div>
          </SectionCard>

          {/* Carrier (contact near email + overall rating display; confirm removed) */}
         {/* Carrier (contact near email + overall rating display; confirm removed) */}
<SectionCard
  title="Carrier"
  className="shrink-0"
  cta={
    <button
      type="button"
      className="text-xs text-blue-600 hover:underline"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => setShowCarrierDetails(true)}
      aria-label="View carrier details"
    >
      View details
    </button>
  }
>
  <div className="grid gap-4 md:grid-cols-2">
    {/* Company Name with Smart Search */}
    <div className="md:col-span-2">
      <label className="block text-xs font-medium mb-1">
        Search Carrier (Name, Email, Phone, Contact)
      </label>
      <AutocompleteInput
        suggestions={carriers.map((c) => ({
          id: c.id,
          label: [
            c.companyName || c.name,
            c.email && `📧 ${c.email}`,
            c.phone && `📞 ${c.phone}`,
              c.contactFullname && `👤 ${c.contactFullname}`,
          ]
            .filter(Boolean)
            .join(' • ')
        }))}
        value={
          form.carrierId && carriers.find((c) => c.id === form.carrierId)
            ? {
                id: form.carrierId,
                label: carriers.find((c) => c.id === form.carrierId)?.companyName ||
                       carriers.find((c) => c.id === form.carrierId)?.name ||
                       ""
              }
            : form.carrierCompanyName
            ? { id: null, label: form.carrierCompanyName }
            : null
        }
        onInputChange={(text) => {
          setCarrierSearchTerm(text);
          // If user is manually typing (no selection), clear carrier ID
          if (!carriers.find(c => 
            c.companyName === text || 
            c.name === text ||
            c.email === text ||
            c.phone === text
          )) {
            updateForm((p: AnyObj) => ({
              ...p,
              carrierId: null,
              carrierCompanyName: text,
            }));
          }
        }}
        onChange={(val) => {
          const carrier = carriers.find((c) => c.id === val?.id);
          if (carrier) {
            // User selected from dropdown - populate all fields
        setCarrierRating(carrier.rating ?? 0);

updateForm((p) => ({
  ...p,
  carrierId: carrier.id,
  carrierCompanyName: carrier.name ?? carrier.companyName ?? "",
  carrierEmail: carrier.email ?? "",
  carrierCompanyNumber: carrier.phone ?? "",
  carrierRating: carrier.rating ?? 0,   // ✅ persist in form state too
carrierContactPerson: carrier?.contacts?.[0]?.fullName ?? "",
   carrierAddress: carrier.address1 ?? "",  // ✅ correct // UI-only unless backend supports it
}));


          } else {
            // User cleared selection
            updateForm((p: AnyObj) => ({
              ...p,
              carrierId: null,
              carrierCompanyName: "",
             carrierContactPerson: "", 
              carrierEmail: "",
              carrierAddress: "",
              carrierCompanyNumber: "",
             carrierCompanyRating: null,
            }));
          
          }
        }}
      />
      {isLoadingCarriers && (
        <div className="text-xs text-gray-500 mt-1">Searching carriers...</div>
      )}
    </div>

    {/* Company Number */}
    <div>
      <label className="block text-xs font-medium mb-1">Company Number</label>
      <Input
        name="carrierCompanyNumber"
        value={form.carrierCompanyNumber || ""}
        onChange={handleChange}
        className="h-9"
        placeholder="e.g. +1 (555) 123-4567"
      />
    </div>

    {/* Email */}
    <div>
      <label className="block text-xs font-medium mb-1">Email</label>
      <Input
        name="carrierEmail"
        type="email"
        value={form.carrierEmail || ""}
        onChange={handleChange}
        className="h-9"
        placeholder="e.g. carrier@example.com"
      />
    </div>

    {/* Contact Person */}
    <div>
      <label className="block text-xs font-medium mb-1">Contact Person</label>
    <Input
  name="carrierContactPerson"
  value={form.carrierContactPerson || ""}
  onChange={handleChange}
/>

    </div>

    {/* Overall rating (read-only) */}
    <div className="md:col-span-2">
      <div className="text-xs font-medium mb-1">Overall Rating</div>
      <div aria-label="Overall rating" className="text-2xl leading-none select-none">
        {[1, 2, 3, 4, 5].map((s) => (
          <span
            key={s}
            className={s <= carrierRating ? "text-yellow-500" : "text-gray-300"}
          >
            ★
          </span>
        ))}
      </div>
    </div>
  </div>
</SectionCard>
        </div>
      </div>

      {/* Charges drawer */}
      <Sheet open={showCharges} onOpenChange={handleChargesOpenChange}>
        <SheetContent
  side="right"
  className="w-[420px] sm:w-[520px]"
  onInteractOutside={(e) => e.preventDefault()}  // 🟢 FIX
>

          <SheetHeader>
            <SheetTitle>
              {chargeType === "price" ? "Price Additional Services" : "Cost Additional Services"}
            </SheetTitle>
            <SheetDescription className="sr-only">Edit Additional Services.</SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-2">
           {chargesForDrawer.length === 0 ? (
  <div className="text-xs text-gray-500">No Additional Services.</div>
) : (
  chargesForDrawer.map((charge, index) => (
    <div key={index} className="grid grid-cols-[2fr_1fr_auto] items-center gap-2">
      <Input
        value={charge.name}
        onChange={(e) => updateCharge(index, "name", e.target.value)}
        placeholder="Name"
      />
      <Input
        type="number"
        value={String(charge.amount)}
        onChange={(e) => updateCharge(index, "amount", e.target.value)}
        placeholder="Amount"
        inputMode="decimal"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setChargesForDrawer(prev => prev.filter((_, i) => i !== index))}
        className="hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4 text-red-600" />
      </Button>
    </div>
  ))
)}

   <div className="flex items-center gap-2 pt-1">
  <Button variant="outline" onClick={addNewCharge}>+ Add line</Button>

  {chargesForDrawer.length > 0 && (
    <Button
      variant="ghost"
      onClick={() => setChargesForDrawer([])}
    >
      Clear all
    </Button>
  )}
</div>

{(() => {
  const cleaned = normalizeCharges(chargesForDrawer);
  const subtotal = cleaned.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  return (
    <div className="flex justify-between pt-2 border-t">
      <span className="text-xs text-gray-500">Subtotal</span>
      <span className="font-semibold">${subtotal.toFixed(2)}</span>
    </div>
  );
})()}


            <Button className="bg-gradient-to-r from-sky-600 to-violet-600 text-white" onMouseDown={(e) => e.preventDefault()} 
  onClick={async () => {
    await saveCharges();   // runs fully
  }}>
              Save
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* POD Manager */}
      <Sheet open={showPodSheet} onOpenChange={setShowPodSheet}>
        <SheetContent side="right" className="w-[520px] sm:w-[600px]">
          <SheetHeader>
            <SheetTitle>Proof of Delivery</SheetTitle>
            <SheetDescription className="sr-only">Upload multiple POD files and download them.</SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-4">
            {/* Multi upload */}
            <div className="rounded-2xl border p-3">
              <div className="text-sm font-semibold mb-2">Upload Files</div>
              <FileUpload
                name="files"
                multiple
                accept="application/pdf,image/*"
                maxFileSize={20_000_000}
                customUpload
                  auto 
                uploadHandler={async (event: any) => {
                  if (!id) return;
                  const files: File[] = event.files || [];
                  if (!files.length) return;
                  const fd = new FormData();
                  files.forEach((f) => fd.append("files", f));
                  try {
                    await api.post(`/pdf/${id}/upload-proof`, fd, { headers: { "Content-Type": "multipart/form-data" } });
                    toast({ title: "Uploaded", description: "POD files uploaded." });
                    const res = await api.get(`/loads/${id}/pod-files`);
                    setPodFiles(Array.isArray(res?.data) ? res.data : []);
                  } catch (err) {
                    toast({ title: "Error", description: "Failed to upload POD files." });
                  }
                }}
                chooseLabel="Upload POD Files"
                className="w-full"
              />
            </div>

            {/* List + download */}
            <div className="rounded-2xl border p-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Files</div>
                <Button variant="outline" size="sm" onClick={downloadAllPod} className="gap-2">
                  <FileDown className="h-4 w-4" /> Download All
                </Button>
              </div>
              <div className="mt-2 max-h-[300px] overflow-y-auto space-y-2">
                {podFiles.length ? (
                  podFiles.map((f, i) => (
                    <div key={i} className="flex items-center justify-between rounded-md border px-3 py-2">
                      <span className="truncate max-w-[70%] text-sm">{f.name}</span>
                      {f.url ? (
                        <Button variant="outline" size="sm" onClick={() => window.open(f.url!, "_blank")}>Download</Button>
                      ) : (
                        <span className="text-[11px] text-gray-500">Available via bulk download</span>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-gray-500">No POD files yet.</div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setShowPodSheet(false)}>Close</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
{/* ✅ Carrier Invoice Manager (POD-style) */}
<Sheet open={showCarrierInvoiceSheet} onOpenChange={setShowCarrierInvoiceSheet}>
  <SheetContent side="right" className="w-[520px] sm:w-[600px]">
    <SheetHeader>
      <SheetTitle>Carrier Invoice</SheetTitle>
      <SheetDescription className="sr-only">
        Upload and download carrier invoice files.
      </SheetDescription>
    </SheetHeader>

    <div className="mt-4 space-y-4">
      {/* Upload */}
      <div className="rounded-2xl border p-3">
        <div className="text-sm font-semibold mb-2">Upload Files</div>

        <FileUpload
          name="files"
          multiple
          accept="application/pdf,image/*"
          maxFileSize={20_000_000}
          customUpload
          auto
          uploadHandler={async (event: any) => {
            const files: File[] = event.files || [];
            if (!files.length || !id) return;

            try {
              await uploadCarrierInvoice(Number(id), files);
              toast({ title: "Uploaded", description: "Carrier invoice files uploaded." });
              await refreshCarrierInvoices();
            } catch {
              toast({
                title: "Error",
                description: "Failed to upload Carrier Invoice files.",
                variant: "destructive",
              });
            }
          }}
          chooseLabel="Upload Carrier Invoice"
          className="w-full"
        />
      </div>

      {/* List */}
      <div className="rounded-2xl border p-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">Files ({carrierInvoiceFiles.length})</div>

          <Button
            variant="outline"
            size="sm"
            onClick={refreshCarrierInvoices}
            disabled={carrierInvoiceLoading}
          >
            {carrierInvoiceLoading ? "Refreshing..." : "Refresh"}
          </Button>
        </div>

        <div className="mt-2 max-h-[300px] overflow-y-auto space-y-2">
          {carrierInvoiceFiles.length ? (
            carrierInvoiceFiles.map((f) => (
              <div
                key={f.blobName}
                className="flex items-center justify-between rounded-md border px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{f.name}</div>
                  <div className="truncate text-[11px] text-gray-500">{f.blobName}</div>
                </div>

                <div className="flex items-center gap-2">
                  {!!f.url && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(f.url, "_blank", "noopener,noreferrer")}
                    >
                      View
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadOneCarrierInvoice(f)}
                  >
                    <FileDown className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-xs text-gray-500">No Carrier Invoice files yet.</div>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={() => setShowCarrierInvoiceSheet(false)}>
          Close
        </Button>
      </div>
    </div>
  </SheetContent>
</Sheet>

{/* TASKS SHEET: shows existing tasks + add new */}
<Sheet
  open={openTask}
  onOpenChange={(o) => {
    setOpenTask(o);
    if (!o) resetTaskDraft();
    if (o) Promise.all([fetchCompanyUsers(), fetchTasks()]);
  }}
>

 <SheetContent
  side="right"
  className="w-[420px] sm:w-[520px]"
  onBlurCapture={(e) => e.stopPropagation()}     // ✅ important
  onMouseDownCapture={(e) => e.stopPropagation()} // ✅ helps native <select> on some browsers
>
    <SheetHeader><SheetTitle>Tasks</SheetTitle></SheetHeader>

    {/* Existing tasks list */}
    <div className="mt-3">
      <div className="text-xs text-gray-600 mb-1">Existing</div>
      {tasks.length === 0 ? (
        <div className="text-xs text-gray-500">No tasks yet.</div>
      ) : (
        (() => {
          const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
          const sortedTasks = [...tasks].sort((a, b) => {
            const rankDiff = priorityRank[a.priority] - priorityRank[b.priority];
            if (rankDiff !== 0) return rankDiff;
            if (a.due && b.due) return new Date(a.due).getTime() - new Date(b.due).getTime();
            if (a.due && !b.due) return -1;
            if (!a.due && b.due) return 1;
            return 0;
          });

          return (
            <ul className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {sortedTasks.map((tk) => (
                <li
                  key={tk.id}
                  className={`rounded-lg border p-3 transition-all duration-300 ${
                    tk.priority === "high"
                      ? "bg-rose-50/80 border-rose-200"
                      : tk.priority === "medium"
                      ? "bg-sky-50/80 border-sky-200"
                      : "bg-emerald-50/80 border-emerald-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-gray-900">{tk.name}</div>
  <button
    onClick={() => {
      setTaskEditingId(tk.id);
      setTaskName(tk.name);
      setTaskAssigneeId(tk.assignedTo ?? null);
      setTaskPriority(tk.priority);
      setTaskDue(tk.dueDate ?? "");
      setTaskMode(tk.remindMode);
      setTaskAmount(tk.remindAmount || 0);
      setTaskOnDate(tk.remindOnDate || "");
      setTaskOnTime(tk.remindOnTime || "09:00");
    }}
    className="text-xs text-blue-600 hover:underline"
  >
    Edit
  </button>

  <button
    onClick={() => deleteTask(tk.id)}
    className="text-xs text-red-600 hover:underline"
  >
    Delete
  </button>
</div>

                  <div className="mt-1 text-xs text-gray-700 flex items-center gap-2 flex-wrap">
                    <span>{tk.due ? `Due: ${tk.due}` : "No due date"}</span>
                    <span>•</span>
                    <span
                      className={[
                        "inline-flex items-center rounded-full px-2 py-0.5 font-semibold ring-1",
                        tk.priority === "low"
                          ? "bg-emerald-100 text-emerald-700 ring-emerald-300"
                          : tk.priority === "medium"
                          ? "bg-sky-100 text-sky-700 ring-sky-300"
                          : "bg-rose-100 text-rose-700 ring-rose-300",
                      ].join(" ")}
                    >
                      {tk.priority[0].toUpperCase() + tk.priority.slice(1)}
                    </span>
                    <span>•</span>
                    <span>
                  {tk.assignedTo ? tk.assignedTo : "Unassigned"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          );
        })()
      )}
    </div>

    {/* Add / Edit form */}
    <div className="mt-4 space-y-4 text-sm">
      <div>
        <label className="text-xs text-gray-600">Task name</label>
        <input
          value={taskName}
          onChange={(e) => setTaskName(e.target.value)}
          placeholder="e.g., Book appointment for delivery"
          className="mt-1 w-full rounded-md border px-3 py-2"
        />
      </div>

      {/* Assignee */}
      <div>
        <label className="text-xs text-gray-600 mb-1">Assigned to</label>
      <select
  value={taskAssigneeId ?? ""}
  onChange={(e) => setTaskAssigneeId(e.target.value ?e.target.value : null)}

className="w-full rounded-md border px-3 py-2"
>
  <option value="">Unassigned</option>

  {isLoadingUsers ? (
    <option disabled>Loading users...</option>
  ) : (
    companyUsers.map((u) => (
      <option key={u.id} value={u.id}>
        {u.username}
      </option>
    ))
  )}
</select>

      </div>

      <div>
        <div className="text-xs text-gray-600 mb-1">Priority</div>
        <div className="inline-flex rounded-lg border bg-white p-1 relative overflow-hidden">
          {(["low", "medium", "high"] as TaskPriority[]).map((p) => {
            const active = taskPriority === p;
            const colors = {
              low: { tint: "rgba(16,185,129,0.35)", base: "bg-emerald-600", text: "text-white" },
              medium: { tint: "rgba(59,130,246,0.35)", base: "bg-sky-600", text: "text-white" },
              high: { tint: "rgba(244,63,94,0.35)", base: "bg-rose-600", text: "text-white" },
            }[p];

            return (
              <button
                key={p}
                type="button"
                onClick={() => setTaskPriority(p)}
                className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-all duration-300
                  ${active ? `${colors.base} ${colors.text} shadow-md` : "text-gray-700 hover:bg-gray-50"}
                `}
              >
                {active && (
                  <span
                    className="absolute inset-0 rounded-md pointer-events-none animate-[pulse_3.5s_ease-in-out_infinite]"
                    style={{
                      background: `
                        radial-gradient(120% 60% at 50% -20%, rgba(255,255,255,0.6), transparent 55%),
                        linear-gradient(to bottom, ${colors.tint}, transparent 60%)
                      `,
                      mixBlendMode: "screen",
                    }}
                  />
                )}
                <span className="relative z-[1]">{p[0].toUpperCase() + p.slice(1)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="text-xs text-gray-600">Due date</label>
        <input
          type="date"
          value={taskDue}
          onChange={(e) => setTaskDue(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2"
        />
      </div>

      <div className="space-y-2">
        <div className="text-xs text-gray-600">Remind</div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-white p-1">
            <button
              onClick={() => setTaskMode("days")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                taskMode === "days"
                  ? "bg-sky-600 text-white"
                  : "text-gray-700 hover:bg-sky-50"
              }`}
            >
              Days
            </button>
            <button
              onClick={() => setTaskMode("hours")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                taskMode === "hours"
                  ? "bg-sky-600 text-white"
                  : "text-gray-700 hover:bg-sky-50"
              }`}
            >
              Hours
            </button>
            <button
              onClick={() => setTaskMode("on")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                taskMode === "on"
                  ? "bg-sky-600 text-white"
                  : "text-gray-700 hover:bg-sky-50"
              }`}
            >
              On
            </button>
          </div>
          {taskMode !== "on" ? (
            <input
              type="number"
              min={0}
              value={taskAmount}
              onChange={(e) =>
                setTaskAmount(parseInt(e.target.value || "0", 10))
              }
              className="w-24 rounded-md border px-2 py-1.5 text-sm"
              placeholder="0"
            />
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={taskOnDate}
                onChange={(e) => setTaskOnDate(e.target.value)}
                className="rounded-md border px-2 py-1.5 text-sm"
              />
              <input
                type="time"
                value={taskOnTime}
                onChange={(e) => setTaskOnTime(e.target.value)}
                className="rounded-md border px-2 py-1.5 text-sm"
              />
            </div>
          )}
        </div>
        <p className="text-[11px] text-gray-500">
          {taskMode === "on"
            ? taskOnDate ? (
                <>You’ll be reminded on <time>{taskOnDate}</time> at {taskOnTime || "09:00"}.</>
              ) : (
                "Pick a date & time."
              )
            : <>You’ll be reminded in {taskAmount || 0} {taskMode}.</>}
        </p>
      </div>

      <div className="pt-2">
  
        <Button
  onClick={saveTaskToApi}
  className="rounded-md bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110"
>
  {taskEditingId ? "Save Changes" : "Save Task"}
</Button>

      </div>
    </div>
  </SheetContent>
</Sheet>


      {/* SEARCH SHEET: multi-field filtering using allLoads */}
      
    </div>
  );
}
