import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/axios";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  DollarSign,
  Truck,
  Scale as ScaleIcon,
  AlarmClock,
  TrendingUp,
} from "lucide-react";

/* ---------------------------------------------
   Table primitives
----------------------------------------------*/

type SimpleCol = {
  accessorKey: string;
  header: string;
  cell?: (arg: any) => React.ReactNode;
};

type AccountingRow = {
  loadId: number;

  pickupCompanyName: string;
  pickupAddress: string;
  pickupCity: string;
  pickupProvince: string;
  pickupCountry: string;

  equipment: string;

  carrierName: string;
  clientName: string;

  deliveryCompanyName: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryProvince: string;
  deliveryCountry: string;

  deliveryDate?: string | null;
pickupDate?: string | null;
  totalPrice: number;
  additionalChargesTotalPrice: number;

  totalCost: number;
  additionalChargesTotalCost: number;

  arStatus: "SUBMITTED" | "OVERDUE" | "PAID" | string;
  arDueDate?: string | null;
  arDaysOutstanding?: number | null;

  apStatus: "SUBMITTED" | "OVERDUE" | "PAID" | string;
  apDueDate?: string | null;
  apDaysOutstanding?: number | null;
};

function SimpleTable<T>({ columns, data }: { columns: SimpleCol[]; data: T[] }) {
  return (
    <table className="w-full border-separate border-spacing-0">
      <thead className="sticky top-0 z-[1] bg-white/70 backdrop-blur">
        <tr>
          {columns.map((c) => (
            <th
              key={c.accessorKey}
              className="border-b border-slate-200 px-3 py-2.5 text-left text-sm font-semibold tracking-wide text-slate-700"
            >
              {c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row: any, idx: number) => (
          <tr key={idx} className="odd:bg-white/80 even:bg-white/60">
            {columns.map((c) => {
              const content =
                typeof c.cell === "function"
                  ? c.cell({ row: { original: row } })
                  : (row as any)?.[c.accessorKey] ?? "-";
              return (
                <td
                  key={c.accessorKey}
                  className="border-b border-slate-100 px-3 py-3 align-middle text-[13px] text-slate-800"
                >
                  {content}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------------------------------------------
   Helpers
----------------------------------------------*/

const CAD = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-CA") : "-";

const DAY_MS = 24 * 60 * 60 * 1000;

/* ---------------------------------------------
   Mock data (optional)
----------------------------------------------*/

const DEV_MOCK = import.meta.env.VITE_USE_ACCOUNTING_MOCK === "true";

function createRng(seed = 12345678) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 0x100000000);
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toIsoDate(y: number, m: number, d: number) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function generateMockInvoices(n = 36): AccountingRow[] {
  const rng = createRng(4229);
  const companies = [
    "FreshProduce Inc.",
    "DairyDirect Ltd.",
    "Maple Snacks Co.",
    "Nordic Foods",
    "St-Laurent Grocers",
    "Capitale Foods",
    "Green Leaf Import",
    "Sunrise Market",
    "Aurora Foods",
    "BlueSky Wholesale",
  ];
  const carriers = ["TransCan Logistics", "BlueNorth Freight", "Arrowline", "RapidHaul", "Polar Express"];

  const arStatuses = ["Submitted", "Paid", "Overdue", "Pending Documents", "Pending Delivery"] as const;
  const apStatuses = ["Submitted", "Paid", "Overdue", "Pending Delivery"] as const;

  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth() + 1;

  const rows: AccountingRow[] = [];
  for (let i = 0; i < n; i++) {
    const id = 10000 + i;

    const pickup = new Date(today.getTime() - Math.floor(rng() * 90) * 86400000);
    const delivery = new Date(pickup.getTime() + (1 + Math.floor(rng() * 10)) * 86400000);

    const company = companies[Math.floor(rng() * companies.length)];
    const carrier = carriers[Math.floor(rng() * carriers.length)];

    const price = Math.round((500 + rng() * 9000) * 100) / 100;
    const addPrice = Math.round(rng() * 300 * 100) / 100;
    const total = Math.round((price + addPrice) * 100) / 100;

    const cost = Math.round((price * (0.5 + rng() * 0.35)) * 100) / 100;
    const addCost = Math.round(rng() * 200 * 100) / 100;
    const costTotal = Math.round((cost + addCost) * 100) / 100;

    const arStatus = arStatuses[Math.floor(rng() * arStatuses.length)];
    const apStatus = apStatuses[Math.floor(rng() * apStatuses.length)];

    rows.push({
      id,
      invoiceNumber: `LOAD-${id}`,
      purchaseOrder: `PU-${y}${pad2(m)}-${pad2(i + 1)}`,
      clientName: company,
      carrierName: carrier,
      pickupDate: toIsoDate(pickup.getFullYear(), pickup.getMonth() + 1, pickup.getDate()),
      deliveryDate: toIsoDate(delivery.getFullYear(), delivery.getMonth() + 1, delivery.getDate()),
      price,
      additionalCharges: addPrice,
      total,
      arStatus,
      cost,
      costAdditionalcharges: addCost,
      costTotal,
      apDue: toIsoDate(delivery.getFullYear(), delivery.getMonth() + 1, delivery.getDate()),
      apStatus,
      netProfit: Math.round((total - costTotal) * 100) / 100,
    });
  }

  return rows;
}

/* ---------------------------------------------
   Status pill theming
----------------------------------------------*/

const SOFT_THEME = {
  AR: {
    Paid: { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200" },
    Submitted: { bg: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-200" },
    Overdue: { bg: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-200" },
    "Pending Documents": { bg: "bg-sky-50", text: "text-sky-700", ring: "ring-sky-200" },
    "Pending Delivery": { bg: "bg-purple-50", text: "text-purple-700", ring: "ring-purple-200" },
  },
  AP: {
    Paid: { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200" },
    Submitted: { bg: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-200" },
    Overdue: { bg: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-200" },
    "Pending Delivery": { bg: "bg-purple-50", text: "text-purple-700", ring: "ring-purple-200" },
    "Pending Documents": { bg: "bg-sky-50", text: "text-sky-700", ring: "ring-sky-200" },
  },
} as const;

function normalizeARStatus(s?: string): keyof typeof SOFT_THEME.AR {
  if (!s) return "Submitted";
  const t = s.toLowerCase();
  if (t === "sent" || t === "submitted") return "Submitted";
  if (t.includes("pending") && t.includes("document")) return "Pending Documents";
  if (t.includes("pending") && t.includes("delivery")) return "Pending Delivery";
  if (t === "paid" || t.includes("paid")) return "Paid";
  if (t === "overdue" || t.includes("overdue")) return "Overdue";
  return "Submitted";
}

function normalizeAPStatus(s?: string): keyof typeof SOFT_THEME.AP {
  if (!s) return "Submitted";
  const t = s.toLowerCase();
  if (t.includes("paid")) return "Paid";
  if (t.includes("overdue")) return "Overdue";
  if (t.includes("submitted") || t === "sent") return "Submitted";
  if (t.includes("pending delivery")) return "Pending Delivery";
  if (t.includes("pending documents")) return "Pending Documents";
  return "Submitted";
}

function ensureStatusMarqueeCSS() {
  if (typeof document === "undefined") return;
  if (document.getElementById("status-pill-marquee-css")) return;

  const style = document.createElement("style");
  style.id = "status-pill-marquee-css";
  style.textContent = `
    @keyframes statusMarqueeLTR {
      0%   { transform: translateX(-120%); }
      100% { transform: translateX(120%); }
    }

    @media (prefers-reduced-motion: reduce) {
      .status-marquee {
        animation: none !important;
        transform: none !important;
      }
    }
  `;
  document.head.appendChild(style);
}

function StatusPill({
  ledger,
  status,
  onToggleStatus,
  onInspect,
}: {
  ledger: "AR" | "AP";
  status: string;
  onToggleStatus?: () => void;
  onInspect?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  useEffect(() => {
    ensureStatusMarqueeCSS();
  }, []);

  const key =
    ledger === "AR" ? normalizeARStatus(status) : normalizeAPStatus(status);

  const theme = (SOFT_THEME as any)[ledger][key] ?? SOFT_THEME.AR.Submitted;

  const shouldMarquee = String(key).length > 12;

  return (
    <div className="relative inline-flex items-center group">
      {/* Click pill => toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleStatus?.();
        }}
        className={`relative inline-flex h-7 w-28 items-center justify-center overflow-hidden rounded-md px-3 text-xs font-semibold ring-1 ${theme.bg} ${theme.text} ${theme.ring}`}
        title="Click to change status"
      >
        {!shouldMarquee ? (
          <span className="truncate">{key}</span>
        ) : (
          <span className="relative block w-full overflow-hidden whitespace-nowrap">
            <span
              className="status-marquee inline-block"
              style={{
                animation: "statusMarqueeLTR 3.2s linear infinite",
                willChange: "transform",
              }}
            >
              {key}
            </span>
          </span>
        )}
      </button>

      {/* Hover => show eye (your onInspect already opens new tab) */}
      {onInspect ? (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onInspect(e);
          }}
          className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity rounded p-1 hover:bg-black/5"
          title="Open in new tab"
          aria-label="Open in new tab"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}



/* ---------------------------------------------
   Paged table
----------------------------------------------*/

function PagedTable<T>({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: SimpleCol[];
  rows: T[];
}) {
  const PER_PAGE = 9;
  const [page, setPage] = useState(1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState("");

  const filteredRows = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return (rows as any[]).filter((r) =>
      Object.values(r).some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      )
    );
  }, [rows, query]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PER_PAGE));
  const pageRows = useMemo(() => {
    const start = (page - 1) * PER_PAGE;
    return filteredRows.slice(start, start + PER_PAGE);
  }, [filteredRows, page]);

  useEffect(() => {
    setPage((prev) => {
      if (prev < 1) return 1;
      if (prev <= totalPages) return prev;
      setDir(-1);
      return totalPages;
    });
  }, [totalPages]);

  const canPrev = page > 1;
  const canNext = page < totalPages;

  const goPrev = () => {
    if (canPrev) {
      setDir(-1);
      setPage((p) => Math.max(1, p - 1));
    }
  };
  const goNext = () => {
    if (canNext) {
      setDir(1);
      setPage((p) => Math.min(totalPages, p + 1));
    }
  };

  return (
    <section
      className="
        relative rounded-2xl border border-emerald-100/60
        bg-gradient-to-br from-white via-emerald-50/40 to-sky-50/30
        p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:p-4
      "
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">{title}</h3>

        <div className="inline-flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goPrev}
            disabled={!canPrev}
            className="h-8 px-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <span className="text-xs text-gray-600 tabular-nums">
            {page} / {totalPages}
          </span>

          <Button
            variant="outline"
            size="sm"
            onClick={goNext}
            disabled={!canNext}
            className="h-8 px-2"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>

          <div className="ml-3 flex items-center gap-2">
            <motion.input
              initial={{ width: 0, opacity: 0 }}
              animate={{
                width: showSearch ? 180 : 0,
                opacity: showSearch ? 1 : 0,
              }}
              transition={{ type: "spring", stiffness: 260, damping: 25 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="overflow-hidden rounded-md border bg-white px-2 py-1 text-xs shadow-sm focus:outline-none"
              style={{ pointerEvents: showSearch ? "auto" : "none" }}
            />

            <button
              type="button"
              onClick={() => setShowSearch((p) => !p)}
              className="rounded-md border border-emerald-200 p-1.5 transition hover:bg-emerald-50"
              aria-label="Toggle search"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 text-emerald-700"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18.5a7.5 7.5 0 006.15-3.85z"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="relative">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={page}
            custom={dir}
            initial={{ x: dir > 0 ? 40 : -40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: dir > 0 ? -40 : 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
          >
            <ScrollArea className="h-[520px] pr-2">
              <SimpleTable columns={columns} data={pageRows} />
            </ScrollArea>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

/* ---------------------------------------------
   Aging Heatmap
----------------------------------------------*/

type AgingMode = "count" | "amount";

const BUCKETS = [
  { label: "0–30", test: (d: number) => d <= 30 },
  { label: "31–60", test: (d: number) => d >= 31 && d <= 60 },
  { label: "61–90", test: (d: number) => d >= 61 && d <= 90 },
  { label: "90+", test: (d: number) => d >= 91 },
] as const;

type BucketLabel = (typeof BUCKETS)[number]["label"];

const BUCKET_SOLID_RGB: Record<BucketLabel, [number, number, number]> = {
  "0–30": [187, 247, 208],
  "31–60": [253, 230, 138],
  "61–90": [254, 240, 138],
  "90+": [252, 165, 165],
};

const apTotal = (r: AccountingRow) =>
  (r.totalCost ?? 0) + (r.additionalChargesTotalCost ?? 0);

function daysSinceInvoice(r: AccountingRow) {
const base = r.deliveryDate;
  if (!base) return 0;
  const t = new Date(base).getTime();
  const diff = Math.floor((Date.now() - t) / DAY_MS);
  return diff < 0 ? 0 : diff;
}

function buildAgingVector(rows: AccountingRow[], ledger: "AR" | "AP", mode: AgingMode) {
  const vec = new Array(BUCKETS.length).fill(0) as number[];
  for (const r of rows) {
    const d = daysSinceInvoice(r);
    const idx = BUCKETS.findIndex((b) => b.test(d));
    if (idx < 0) continue;
    const v = mode === "count" ? 1 : ledger === "AR" ? (r.total ?? 0) : apTotal(r);
    vec[idx] += v;
  }
  return vec;
}

function useAging(rows: AccountingRow[], mode: AgingMode) {
  const ar = useMemo(() => buildAgingVector(rows, "AR", mode), [rows, mode]);
  const ap = useMemo(() => buildAgingVector(rows, "AP", mode), [rows, mode]);
  const max = Math.max(1, ...ar, ...ap);
  return { ar, ap, max };
}

function cellStyle(bucketLabel: BucketLabel, value: number, max: number) {
  const t = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const [r, g, b] = BUCKET_SOLID_RGB[bucketLabel];
  const background = `rgb(${r}, ${g}, ${b})`;
  const ringR = Math.max(0, r - 30);
  const ringG = Math.max(0, g - 30);
  const ringB = Math.max(0, b - 30);
  const boxShadow = `
    0 0 0 1px rgba(${ringR}, ${ringG}, ${ringB}, 0.45) inset,
    0 2px 6px rgba(${r}, ${g}, ${b}, ${0.20 + 0.20 * t}),
    0 10px 24px rgba(${r}, ${g}, ${b}, ${0.14 + 0.26 * t})
  `;
  return { background, boxShadow };
}

function AgingHeatmapCard({ rows }: { rows: AccountingRow[] }) {
  const [mode, setMode] = useState<AgingMode>("count");

  const count = useAging(rows, "count");
  const amount = useAging(rows, "amount");
  const active = mode === "count" ? count : amount;

  const labels = BUCKETS.map((b) => b.label as BucketLabel);

  const fmtShortMoney = (n: number) => {
    if (n < 1000) return CAD.format(n);
    if (n < 1_000_000) return `$${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`;
    return `$${(n / 1_000_000).toFixed(1)}M`;
  };

  const renderRow = (ledger: "AR" | "AP") => {
    const vec = ledger === "AR" ? active.ar : active.ap;
    const labelBox =
      ledger === "AR"
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
        : "bg-violet-50 text-violet-700 ring-violet-200";

    return (
      <>
        <div
          className={`flex h-12 items-center justify-center rounded-md px-3 text-sm font-bold uppercase tracking-wide ring-1 ${labelBox}`}
        >
          {ledger === "AR" ? "A/R" : "A/P"}
        </div>

        {vec.map((v, i) => {
          const st = cellStyle(labels[i], v, active.max);
          return (
            <div
              key={`${ledger}-${i}`}
              className="flex h-12 items-center justify-center rounded-md text-[11px] font-semibold text-slate-800 ring-1 ring-black/5 transition-shadow duration-200"
              style={{ background: st.background, boxShadow: st.boxShadow }}
              title={`${ledger} • ${labels[i]} • ${
                mode === "count" ? v : CAD.format(v)
              }`}
            >
              {mode === "count" ? v : fmtShortMoney(v)}
            </div>
          );
        })}
      </>
    );
  };

  return (
    <div className="glow-border rounded-2xl">
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-semibold tracking-wide text-slate-600">
            Aging buckets{" "}
            <span className="font-normal text-slate-500">
              (by days since pickup date)
            </span>
          </div>

          <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("count")}
              className={`px-2 py-1 rounded ${
                mode === "count"
                  ? "bg-white shadow ring-1 ring-slate-200 font-semibold"
                  : "text-slate-600"
              }`}
            >
              Count
            </button>

            <button
              type="button"
              onClick={() => setMode("amount")}
              className={`px-2 py-1 rounded ${
                mode === "amount"
                  ? "bg-white shadow ring-1 ring-slate-200 font-semibold"
                  : "text-slate-600"
              }`}
            >
              $ Amount
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 items-center gap-2">
          <div />
          {labels.map((l) => (
            <div key={l} className="text-center text-[11px] font-medium text-slate-500">
              {l}
            </div>
          ))}
          {renderRow("AR")}
          {renderRow("AP")}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------
   Manage Terms Dialog
----------------------------------------------*/

function ManageTermsDialog({
  open,
  onOpenChange,
  companies,
  defaultTerms,
  onChangeDefault,
  values,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  companies: string[];
  defaultTerms: number;
  onChangeDefault: (v: number) => void;
  values: Record<string, number>;
  onSave: (v: Record<string, number>) => void;
}) {
  const [local, setLocal] = useState<Record<string, number>>({});

  useEffect(() => {
    setLocal(values);
  }, [open, values]);

  const update = (name: string, v: string) => {
    const n = Math.max(0, Number(v) || 0);
    setLocal((prev) => ({ ...prev, [name]: n }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Payment terms by company</DialogTitle>
          <DialogDescription>
            Used to determine <strong>Overdue</strong> as (pickup date + terms).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="number"
              className="w-28 rounded border px-2 py-1"
              value={defaultTerms}
              min={0}
              onChange={(e) =>
                onChangeDefault(Math.max(0, Number(e.target.value) || 0))
              }
            />
          </div>

          <div className="rounded-md border border-slate-200">
            <div className="grid grid-cols-5 gap-2 border-b bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              <div className="col-span-3">Company</div>
              <div className="col-span-2 text-right">Terms (days)</div>
            </div>
            <div className="max-h-[40vh] overflow-auto">
              {companies.map((name) => (
                <div
                  key={name}
                  className="grid grid-cols-5 items-center gap-2 px-3 py-2 border-b last:border-b-0"
                >
                  <div className="col-span-3 text-sm text-slate-800">{name}</div>
                  <div className="col-span-2 flex items-center justify-end">
                    <input
                      type="number"
                      min={0}
                      className="w-24 rounded border px-2 py-1 text-right"
                      value={local[name] ?? values[name] ?? ""}
                      placeholder={`${defaultTerms}`}
                      onChange={(e) => update(name, e.target.value)}
                    />
                  </div>
                </div>
              ))}

              {companies.length === 0 && (
                <div className="px-3 py-6 text-sm text-slate-500">
                  No companies in the current date window.
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                onSave(local);
                onOpenChange(false);
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------
   Page
----------------------------------------------*/

export default function AccountingOverview() {
  const [rows, setRows] = useState<AccountingRow[]>([]);
  const [confirmPaidOpen, setConfirmPaidOpen] = useState(false);
const [pendingPaid, setPendingPaid] = useState<{
  ledger: "AR" | "AP";
  loadId: number;
  next: "Paid";
} | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [minAmt, setMinAmt] = useState("");
  const [maxAmt, setMaxAmt] = useState("");

  // Terms state
  const [defaultTerms, setDefaultTerms] = useState<number>(30);
  const [termsByCompany, setTermsByCompany] = useState<Record<string, number>>({});
  const [termsOpen, setTermsOpen] = useState(false);

  const [selectedLoad, setSelectedLoad] = useState<{ id: number | null } | null>(null);
  const [loadModalOpen, setLoadModalOpen] = useState(false);

  const [frameLoaded, setFrameLoaded] = useState(false);

  const dialogTitleRef = useRef<HTMLHeadingElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const navigate = useNavigate();

  const companyTermsFor = useCallback(
    (name?: string | null) => {
      const key = (name ?? "").trim();
      const v = key && termsByCompany[key] != null ? termsByCompany[key] : defaultTerms;
      return Math.max(0, Number(v) || 0);
    },
    [termsByCompany, defaultTerms]
  );


const updateLedgerStatus = useCallback(
  async (id: number, ledger: "AR" | "AP", nextStatus: "Submitted" | "Overdue" | "Paid") => {
    const companyId = localStorage.getItem("companyId");
    if (!companyId) return;

    // If already Paid => do nothing (lock)
    const row = rows.find(r => r.loadId === id);
    const current =
      ledger === "AR"
        ? (normalizeARStatus(row?.arStatus) as any)
        : (normalizeAPStatus(row?.apStatus) as any);

    if (current === "Paid") return;

    // optimistic UI
    setRows(prev =>
      prev.map(r =>
        r.loadId !== id
          ? r
          : ledger === "AR"
            ? { ...r, arStatus: nextStatus }
            : { ...r, apStatus: nextStatus }
      )
    );

    try {
      // ✅ ONLY "Paid" needs backend persistence via timestamps
      if (nextStatus === "Paid") {
        if (ledger === "AR") {
          await api.post(`/api/loads/${id}/ar/mark-paid`, null, { params: { companyId } });
        } else {
          await api.post(`/api/loads/${id}/ap/mark-paid`, null, { params: { companyId } });
        }
        return;
      }

      // Optional: if you want "Submitted" to mean "invoice sent" then call send-invoice:
      // if (ledger === "AR" && nextStatus === "Submitted") {
      //   await api.post(`/api/loads/${id}/ar/send-invoice`, null, { params: { companyId } });
      // }

      // Otherwise: for Submitted/Overdue you can just let backend compute automatically.
      // So no API call is necessary here.

    } catch (e) {
      console.error("Failed to update accounting status", e);
    }
  },
  [rows]
);
const nextTriStatus = (current: "Submitted" | "Overdue" | "Paid") => {
  if (current === "Submitted") return "Overdue";
  if (current === "Overdue") return "Paid";
  return "Paid"; // ✅ Paid stays Paid (no going back)
};

const requestToggle = useCallback((r: AccountingRow, ledger: "AR" | "AP") => {
  const current =
    ledger === "AR"
      ? (normalizeARStatus(r.arStatus) as "Submitted" | "Overdue" | "Paid")
      : (normalizeAPStatus(r.apStatus) as "Submitted" | "Overdue" | "Paid");

  if (current === "Paid") return; // ✅ lock

  const next = nextTriStatus(current);

  if (next === "Paid") {
    setPendingPaid({ ledger, loadId: r.loadId, next: "Paid" });
    setConfirmPaidOpen(true);
    return;
  }

  updateLedgerStatus(r.loadId, ledger, next);
}, [updateLedgerStatus]);

const arTotal = (r: AccountingRow) =>
  (r.totalPrice ?? 0) + (r.additionalChargesTotalPrice ?? 0);

const apTotal = (r: AccountingRow) =>
  (r.totalCost ?? 0) + (r.additionalChargesTotalCost ?? 0);


  const computedDueFromTerms = useCallback(
    (r: AccountingRow) => {
      if (!r.pickupDate) return null;
      const term = companyTermsFor(r.clientName);
      const inv = new Date(r.pickupDate);
      return new Date(inv.getTime() + term * DAY_MS);
    },
    [companyTermsFor]
  );

  const isOverdueByTerms = useCallback(
    (r: AccountingRow) => {
      const due = computedDueFromTerms(r);
      if (!due) return false;
      if (normalizeARStatus(r.arStatus) === "Paid") return false;
      return Date.now() > due.getTime();
    },
    [computedDueFromTerms]
  );

  // Inject CSS into iframe
  const injectEmbedCSS = useCallback(() => {
    const node = iframeRef.current;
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

  useEffect(() => {
    if (loadModalOpen) {
      const timer = setTimeout(() => dialogTitleRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }
  }, [loadModalOpen]);

  // ✅ Fetch rows from /api/loads
  useEffect(() => {
    if (DEV_MOCK) {
      setRows(generateMockInvoices(36));
      return;
    }

    const companyId = localStorage.getItem("companyId");
    if (!companyId) return;

    const params: any = { companyId };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

api.get("/api/accounting", { params })
  .then((res) => {
    const data = Array.isArray(res.data) ? res.data : [];

    const mapped: AccountingRow[] = data.map((r: any) => ({
      loadId: r.loadId,

      pickupCompanyName: String(r.pickupCompanyName ?? ""),
      pickupAddress: String(r.pickupAddress ?? ""),
      pickupCity: String(r.pickupCity ?? ""),
      pickupProvince: String(r.pickupProvince ?? ""),
      pickupCountry: String(r.pickupCountry ?? ""),

      equipment: String(r.equipment ?? ""),

      carrierName: String(r.carrierName ?? ""),
      clientName: String(r.clientName ?? ""),

      deliveryCompanyName: String(r.deliveryCompanyName ?? ""),
      deliveryAddress: String(r.deliveryAddress ?? ""),
      deliveryCity: String(r.deliveryCity ?? ""),
      deliveryProvince: String(r.deliveryProvince ?? ""),
      deliveryCountry: String(r.deliveryCountry ?? ""),

      deliveryDate: r.deliveryDate ?? null,

      totalPrice: Number(r.totalPrice ?? 0),
      additionalChargesTotalPrice: Number(r.additionalChargesTotalPrice ?? 0),

      totalCost: Number(r.totalCost ?? 0),
      additionalChargesTotalCost: Number(r.additionalChargesTotalCost ?? 0),

      arStatus: String(r.arStatus ?? "SUBMITTED"),
      arDueDate: r.arDueDate ?? null,
      arDaysOutstanding: r.arDaysOutstanding ?? null,

      apStatus: String(r.apStatus ?? "SUBMITTED"),
      apDueDate: r.apDueDate ?? null,
      apDaysOutstanding: r.apDaysOutstanding ?? null,
    }));

    setRows(mapped);
  })
  .catch((err) => {
    console.error("GET /api/accounting failed", err);
    setRows([]);
  });

  }, [startDate, endDate]);

  const applyDateWindow = useCallback(
    (all: AccountingRow[]) => {
      if (!startDate && !endDate) return all;
      const s = startDate ? new Date(startDate) : null;
      const e = endDate ? new Date(endDate) : null;

      return all.filter((r) => {
        const pickup = r.pickupDate ? new Date(r.pickupDate) : null;
        const delivery = r.deliveryDate ? new Date(r.deliveryDate) : null;

        if (s && pickup && pickup < s) return false;
        if (e && delivery && delivery > e) return false;
        return true;
      });
    },
    [startDate, endDate]
  );

  const prefilter = useCallback(
    (all: AccountingRow[]) => {
      let r = applyDateWindow(all);

   if (clientQuery.trim()) {
  const q = clientQuery.toLowerCase();

  r = r.filter((row) =>
    [
      row.clientName,
      row.carrierName,
      String(row.loadId ?? ""),

      // ✅ pickup
      row.pickupCompanyName,
      row.pickupCity,
      row.pickupProvince,
      row.pickupCountry,
      row.pickupAddress,

      // ✅ delivery
      row.deliveryCompanyName,
      row.deliveryCity,
      row.deliveryProvince,
      row.deliveryCountry,
      row.deliveryAddress,
    ]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  );
}


      const min = minAmt ? Number(minAmt) : null;
      const max = maxAmt ? Number(maxAmt) : null;

    if (min != null) r = r.filter((row) => arTotal(row) >= min);
if (max != null) r = r.filter((row) => arTotal(row) <= max);


      return r;
    },
    [applyDateWindow, clientQuery, minAmt, maxAmt]
  );

  const AR_ALLOWED = ["Submitted", "Paid", "Overdue", "Pending Documents", "Pending Delivery"];
  const AP_ALLOWED = ["Submitted", "Paid", "Overdue", "Pending Delivery"];

  const { dataAR, dataAP, unionRows } = useMemo(() => {
    const base = prefilter(rows);

    const existsInAR = statusFilter
      ? AR_ALLOWED.map((s) => s.toLowerCase()).includes(statusFilter.trim().toLowerCase())
      : false;

    const existsInAP = statusFilter
      ? AP_ALLOWED.map((s) => s.toLowerCase()).includes(statusFilter.trim().toLowerCase())
      : false;

    let ar = base;
    if (existsInAR) {
      const target = statusFilter.trim().toLowerCase();
      ar = base.filter((row) => normalizeARStatus(row.arStatus).toLowerCase() === target);
    }

    let ap = base;
    if (existsInAP) {
      const target = statusFilter.trim().toLowerCase();
      ap = base.filter((row) => normalizeAPStatus(row.apStatus).toLowerCase() === target);
    }

const keyOf = (r) => String(r.loadId ?? "");
    const set = new Set<string>();
    [...ar, ...ap].forEach((r) => set.add(keyOf(r)));
    const union = base.filter((r) => set.has(keyOf(r)));

    return { dataAR: ar, dataAP: ap, unionRows: union };
  }, [rows, prefilter, statusFilter]);

  const kpiRows = useMemo(() => applyDateWindow(rows), [applyDateWindow, rows]);

  const kpis = useMemo(() => {
   const ar = kpiRows.reduce((acc, x) => acc + arTotal(x), 0);
const ap = kpiRows.reduce((acc, x) => acc + apTotal(x), 0);
const totalProfit = kpiRows.reduce((acc, x) => acc + (arTotal(x) - apTotal(x)), 0);


    const overdueCount = kpiRows.filter((x) => isOverdueByTerms(x)).length;

const avgMargin = ar ? (totalProfit / ar) * 100 : 0;

    return { ar, ap, net: ar - ap, overdueCount, avgMargin };
  }, [kpiRows, isOverdueByTerms]);

  const setPreset = (preset: "MTD" | "LastMonth" | "YTD" | "L12M") => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();

    if (preset === "MTD") {
      setStartDate(new Date(y, m, 1).toISOString().slice(0, 10));
      setEndDate(new Date().toISOString().slice(0, 10));
    }
    if (preset === "LastMonth") {
      const first = new Date(y, m - 1, 1);
      const last = new Date(y, m, 0);
      setStartDate(first.toISOString().slice(0, 10));
      setEndDate(last.toISOString().slice(0, 10));
    }
    if (preset === "YTD") {
      setStartDate(new Date(y, 0, 1).toISOString().slice(0, 10));
      setEndDate(new Date().toISOString().slice(0, 10));
    }
    if (preset === "L12M") {
      const from = new Date(y, m - 11, 1);
      setStartDate(from.toISOString().slice(0, 10));
      setEndDate(new Date().toISOString().slice(0, 10));
    }
  };

  // ✅ Export CSV from backend (header already included)
  const exportCsv = async () => {
    const companyId = localStorage.getItem("companyId");
    if (!companyId) return;

    const params: any = { companyId };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    const res = await api.get('/api/loads/accounting-export.csv', {
      params,
      responseType: "blob",
    });

    const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download =
      startDate || endDate
        ? `loads_${companyId}_${startDate || "ALL"}_${endDate || "ALL"}.csv`
        : `loads_${companyId}_ALL.csv`;

    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };


  // Open modal / inspect load
  const handleInspectLoad = useCallback(
    (row: AccountingRow, evt?: React.MouseEvent) => {
     const id = row.loadId;

      const recordFocus = () => {
        if (evt?.currentTarget instanceof HTMLElement) {
          lastFocusedRef.current = evt.currentTarget;
          return;
        }
        const active = document.activeElement;
        lastFocusedRef.current = active instanceof HTMLElement ? active : null;
      };

      if (evt?.metaKey || evt?.ctrlKey) {
        evt.preventDefault?.();
        evt.stopPropagation?.();
        window.open(`/loads/update/${id}`, "_blank", "noopener,noreferrer");
        return;
      }

      evt?.preventDefault?.();
      evt?.stopPropagation?.();
      recordFocus();

      setFrameLoaded(false);
      setSelectedLoad({ id });
      setLoadModalOpen(true);
    },
    []
  );


const pickupLabel = (r: AccountingRow) => {
  const company = (r.pickupCompanyName ?? "").trim();
  const city = (r.pickupCity ?? "").trim();
  const prov = (r.pickupProvince ?? "").trim();

  if (company && (city || prov)) return `${company} — ${city}${prov ? `, ${prov}` : ""}`;
  if (company) return company;
  if (city || prov) return `${city}${prov ? `, ${prov}` : ""}`;
  return "-";
};

const deliveryLabel = (r: AccountingRow) => {
  const company = (r.deliveryCompanyName ?? "").trim();
  const city = (r.deliveryCity ?? "").trim();
  const prov = (r.deliveryProvince ?? "").trim();

  if (company && (city || prov)) return `${company} — ${city}${prov ? `, ${prov}` : ""}`;
  if (company) return company;
  if (city || prov) return `${city}${prov ? `, ${prov}` : ""}`;
  return "-";
};
  const asRow = (arg: any): AccountingRow => arg?.row?.original ?? arg;

 const columnsAR: SimpleCol[] = [
  {
    accessorKey: "loadId",
    header: "Load",
    cell: (arg: any) => `#${asRow(arg).loadId ?? "-"}`,
  },
  { accessorKey: "clientName", header: "Client" },
  {
    accessorKey: "pickupCompanyName",
    header: "Pickup",
    cell: (arg: any) => pickupLabel(asRow(arg)),
  },
  {
    accessorKey: "totalPrice",
    header: "Total",
    cell: (arg: any) => CAD.format(arTotal(asRow(arg))),
  },
  {
    accessorKey: "arStatus",
    header: "Status",
    cell: (arg: any) => {
      const r = asRow(arg);
      return (
        <StatusPill
          ledger="AR"
          status={r.arStatus || "SUBMITTED"}
         onToggleStatus={() => requestToggle(r, "AR")}
          onInspect={(e) => {
            e?.preventDefault();
            e?.stopPropagation();
            window.open(`/loads/update/${r.loadId}`, "_blank", "noopener,noreferrer");
          }}
        />
      );
    },
  },
];

const columnsAP: SimpleCol[] = [
  {
    accessorKey: "loadId",
    header: "Load",
    cell: (arg: any) => `#${asRow(arg).loadId ?? "-"}`,
  },
  { accessorKey: "carrierName", header: "Carrier" },
  {
    accessorKey: "deliveryCompanyName",
    header: "Delivery",
    cell: (arg: any) => deliveryLabel(asRow(arg)),
  },
  {
    accessorKey: "totalCost",
    header: "Cost",
    cell: (arg: any) => CAD.format(apTotal(asRow(arg))),
  },
  {
    accessorKey: "apStatus",
    header: "Status",
    cell: (arg: any) => {
      const r = asRow(arg);
      return (
        <StatusPill
          ledger="AP"
          status={r.apStatus || "SUBMITTED"}
          onToggleStatus={() => requestToggle(r, "AP")}
          onInspect={(e) => {
            e?.preventDefault();
            e?.stopPropagation();
            window.open(`/loads/update/${r.loadId}`, "_blank", "noopener,noreferrer");
          }}
        />
      );
    },
  },
];
  const companies = useMemo(
    () => Array.from(new Set(kpiRows.map((r) => r.clientName).filter(Boolean))) as string[],
    [kpiRows]
  );

  return (
    <div className="space-y-6 p-6">
      <style>{`
        /* Truck loader */
        @keyframes roadSlide { to { transform: translateX(-40px); } }
        @keyframes suspension { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
        .truck-road {
          width: 260px; height: 6px; border-radius: 9999px;
          background: #e2e8f0; position: relative; overflow: hidden;
          box-shadow: inset 0 1px 2px rgba(2,6,23,0.08);
        }
        .truck-road::after {
          content:""; position:absolute; inset:0;
          background: repeating-linear-gradient(90deg, transparent 0 28px, #ffffff 28px 38px);
          opacity: .9; animation: roadSlide .15s linear infinite;
        }
        .truck-bob { animation: suspension 0.6s ease-in-out infinite; }

        /* Animated gradient glow border */
        @keyframes glowMove { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
        .glow-border {
          padding: 1px; border-radius: 16px;
          background: linear-gradient(90deg,#10b981,#38bdf8,#8b5cf6,#10b981);
          background-size: 200% 100%;
          animation: glowMove 6s linear infinite;
          filter: drop-shadow(0 8px 22px rgba(99,102,241,.18));
        }
      `}</style>

      {/* Filters */}
      <div className="sticky top-0 z-10 -mx-6 border-b bg-white/80 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded border px-2 py-1" />
            <span className="text-slate-500">to</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded border px-2 py-1" />
          </div>

          {/* <div className="flex items-center gap-2">
            <button onClick={() => setPreset("MTD")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">MTD</button>
            <button onClick={() => setPreset("LastMonth")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">Last month</button>
            <button onClick={() => setPreset("YTD")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">YTD</button>
            <button onClick={() => setPreset("L12M")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">Last 12m</button>
          </div> */}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
              placeholder="Search client / PO / load / carrier"
              className="w-[260px] rounded border px-3 py-1"
            />

            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded border px-2 py-1">
              <option value="">All statuses</option>
              <option value="Submitted">Submitted</option>
              {/* <option value="Pending Documents">Pending Documents</option>
              <option value="Pending Delivery">Pending Delivery</option> */}
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
            </select>

            <input type="number" inputMode="decimal" placeholder="Min $" value={minAmt} onChange={(e) => setMinAmt(e.target.value)} className="w-24 rounded border px-2 py-1" />
            <input type="number" inputMode="decimal" placeholder="Max $" value={maxAmt} onChange={(e) => setMaxAmt(e.target.value)} className="w-24 rounded border px-2 py-1" />
          </div>

          {/* <div className="ms-auto flex items-center gap-2">

            <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
          </div> */}
        </div>
      </div>

      {/* KPIs */}
      {/* <KpiSummaryBar>
        <KpiCard icon={DollarSign} label="A/R" value={CAD.format(kpis.ar)} accent="neutral" />
        <KpiCard icon={Truck} label="A/P" value={CAD.format(kpis.ap)} accent="neutral" />
        <KpiCard icon={ScaleIcon} label="Net" value={CAD.format(kpis.net)} accent={kpis.net >= 0 ? "ok" : "bad"} />
        <KpiCard icon={AlarmClock} label="Overdue count" value={String(kpis.overdueCount)} accent={kpis.overdueCount > 0 ? "warn" : "ok"} />
        <KpiCard icon={TrendingUp} label="Avg margin %" value={`${kpis.avgMargin.toFixed(1)}%`} accent="neutral" />
      </KpiSummaryBar>

      <AgingHeatmapCard rows={kpiRows} /> */}

      {/* Tables */}
      <div
        className="
          rounded-2xl border border-sky-100/60
          bg-gradient-to-br from-white via-sky-50/40 to-violet-50/40
          p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:p-6
        "
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-gray-900 md:text-lg">Overview</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <PagedTable<AccountingRow> title="A/R - Customers" columns={columnsAR} rows={dataAR} />
          <PagedTable<AccountingRow> title="A/P - Carriers" columns={columnsAP} rows={dataAP} />
        </div>
      </div>

      {/* Terms dialog */}
      <ManageTermsDialog
        open={termsOpen}
        onOpenChange={setTermsOpen}
        companies={companies}
        defaultTerms={defaultTerms}
        onChangeDefault={setDefaultTerms}
        values={termsByCompany}
        onSave={(v) => setTermsByCompany(v)}
      />

      {/* Modal */}
      <Dialog
        open={loadModalOpen}
        onOpenChange={(open) => {
          setLoadModalOpen(open);
          if (!open) {
            setSelectedLoad(null);
            setFrameLoaded(false);
            const toFocus = lastFocusedRef.current;
            lastFocusedRef.current = null;
            setTimeout(() => toFocus?.focus(), 0);
          }
        }}
      >
        <DialogContent className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-[1400px] border-0 bg-transparent p-0 shadow-none outline-none">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.22, 0.61, 0.36, 1] }}
            className="flex h-[86vh] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_24px_54px_-20px_rgba(15,23,42,0.40)] will-change-transform"
          >
            <DialogHeader className="flex flex-row items-start justify-between gap-3 border-b border-slate-200/60 px-6 py-4">
              <DialogTitle ref={dialogTitleRef} tabIndex={-1} className="sr-only">Load details</DialogTitle>
              <DialogDescription className="sr-only">Embedded preview of the selected load.</DialogDescription>

              {selectedLoad?.id ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => window.open(`/loads/update/${selectedLoad.id}`, "_blank", "noopener,noreferrer")}
                >
                  Open in new tab
                </Button>
              ) : <div aria-hidden className="h-9" />}
            </DialogHeader>

            <div className="relative flex-1 bg-slate-50/40">
              {!frameLoaded && (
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

              {selectedLoad?.id ? (
                <iframe
                  ref={iframeRef}
                  title={`Load ${selectedLoad.id}`}
                  src={`/loads/update/${selectedLoad.id}?popup=true`}
                  // Keep iframe invisible until our embed CSS is injected, then fade in.
                  className={[
                    "h-full w-full border-0 bg-white transition-opacity duration-10",
                    frameLoaded ? "opacity-100" : "opacity-0",
                  ].join(" ")}
                  loading="eager"
                  referrerPolicy="no-referrer"
                  onLoad={() => {
                    try {
                      // Inject immediately on load, then reinforce a few times to catch late UI mounts.
                      injectEmbedCSS();
                      setTimeout(injectEmbedCSS, 50);
                      setTimeout(injectEmbedCSS, 250);
                      setTimeout(injectEmbedCSS, 900);
                      setTimeout(injectEmbedCSS, 1800);
                    } finally {
                      // Only reveal iframe AFTER we've applied the embed CSS at least once.
                      setFrameLoaded(true);
                    }
                  }}
                />
              ) : (

                <div className="flex h-full items-center justify-center p-6">
                  <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
                    <span>Unable to determine the load.</span>
                  </div>
                </div>
              )}
            </div>
            
          </motion.div>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmPaidOpen} onOpenChange={setConfirmPaidOpen}>
  <DialogContent className="max-w-md">
    <DialogHeader>
      <DialogTitle>Mark as Paid?</DialogTitle>
      <DialogDescription>
        Are you sure you want to set this as paid?
      </DialogDescription>
    </DialogHeader>

    <div className="flex justify-end gap-2">
      <Button
        variant="outline"
        onClick={() => {
          setConfirmPaidOpen(false);
          setPendingPaid(null);
        }}
      >
        Cancel
      </Button>

      <Button
        onClick={() => {
          if (pendingPaid) {
            updateLedgerStatus(pendingPaid.loadId, pendingPaid.ledger, "Paid");
          }
          setConfirmPaidOpen(false);
          setPendingPaid(null);
        }}
      >
        Yes, set as Paid
      </Button>
    </div>
  </DialogContent>
</Dialog>

    </div>
  );
}

/* ---------------------------------------------
   KPI components
----------------------------------------------*/

function KpiSummaryBar({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="
        rounded-2xl border border-slate-200/60
        bg-gradient-to-br from-white/70 to-white/40
        backdrop-blur supports-[backdrop-filter]:bg-white/50
        p-3 md:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]
      "
    >
      <div className="flex flex-wrap lg:flex-nowrap items-stretch justify-between gap-3">
        {children}
      </div>
    </div>
  );
}

type Accent = "ok" | "warn" | "bad" | "neutral";

function KpiCard({
  icon: Icon,
  label,
  value,
  subtitle,
  accent = "neutral",
}: {
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  subtitle?: string;
  accent?: Accent;
}) {
  const theme: Record<Accent, string> = {
    ok: "from-emerald-50/80 to-emerald-100/40 ring-emerald-200/70 text-emerald-800",
    warn: "from-amber-50/80 to-amber-100/40 ring-amber-200/70 text-amber-800",
    bad: "from-rose-50/80 to-rose-100/40 ring-rose-200/70 text-rose-800",
    neutral: "from-slate-50/80 to-slate-100/40 ring-slate-200/70 text-slate-800",
  };

  return (
    <div
      className={`
        group flex flex-1 min-w-[220px] items-center justify-between gap-3
        rounded-xl bg-gradient-to-br ${theme[accent]}
        ring-1 px-3.5 py-3 sm:py-3.5 shadow-sm
        transition-transform duration-150 hover:-translate-y-0.5 hover:shadow
      `}
      role="status"
      aria-label={label}
    >
      <div className="flex items-center gap-2.5">
        {Icon ? (
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/60 ring-1 ring-white/70">
            <Icon className="h-4 w-4 opacity-80" aria-hidden="true" />
          </span>
        ) : null}

        <div className="flex flex-col">
          <span className="text-[11px] sm:text-xs uppercase tracking-wide text-slate-500">{label}</span>
          {subtitle ? <span className="text-[10px] sm:text-[11px] text-slate-500/80">{subtitle}</span> : null}
        </div>
      </div>

      <div className="text-right">
        <div className="font-semibold tabular-nums text-base sm:text-lg md:text-xl leading-none">
          {value}
        </div>
      </div>
      
    </div>
  );
}
