import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/axios";
import { InvoiceSummary } from "@/types";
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
   Tiny table primitives
----------------------------------------------*/

type SimpleCol = {
  accessorKey: string;
  header: string;
  cell?: (arg: any) => React.ReactNode;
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

const CAD = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA") : "-");

function daysPastDue(due?: string | null) {
  if (!due) return null;
  const d = new Date(due);
  const today = new Date();
  const diff = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

/* ---------------------------------------------
   Mock data (deterministic)
----------------------------------------------*/

const DEV_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_ACCOUNTING_MOCK !== "false";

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

function generateMockInvoices(n = 36): InvoiceSummary[] {
  const rng = createRng(4229);
  const companies = [
    "FreshProduce Inc.","DairyDirect Ltd.","Maple Snacks Co.","Nordic Foods","St-Laurent Grocers",
    "Capitale Foods","Green Leaf Import","Sunrise Market","Aurora Foods","BlueSky Wholesale",
  ];
  const carriers = ["TransCan Logistics","BlueNorth Freight","Arrowline","RapidHaul","Polar Express"];

  const clientStatuses = ["Submitted","Paid","Overdue","Pending Documents","Pending Delivery"] as const;
  const carrierStatuses = ["Submitted","Paid","Overdue","Pending Delivery"] as const;

  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth() + 1;

  const rows: InvoiceSummary[] = [];
  for (let i = 0; i < n; i++) {
    const invNum = 10000 + i;
    const invDate = new Date(today.getTime() - Math.floor(rng() * 90) * 86400000);
    const dueDate = new Date(invDate.getTime() + (7 + Math.floor(rng() * 30)) * 86400000);
    const carDate = new Date(invDate.getTime() + (2 + Math.floor(rng() * 20)) * 86400000);

    const company = companies[Math.floor(rng() * companies.length)];
    const carrier = carriers[Math.floor(rng() * carriers.length)];

    const base = Math.round((500 + rng() * 9000) * 100) / 100;
    const add = Math.round(rng() * 300 * 100) / 100;
    const amount = Math.round((base + add) * 100) / 100;

    const cost = Math.round((base * (0.5 + rng() * 0.35)) * 100) / 100;
    const costAdd = Math.round(rng() * 200 * 100) / 100;
    const costTotal = Math.round((cost + costAdd) * 100) / 100;

    const clientStatus = clientStatuses[Math.floor(rng() * clientStatuses.length)];
    const carStatus = carrierStatuses[Math.floor(rng() * carrierStatuses.length)];

    rows.push({
      loadId: invNum,
      id: invNum,
      invoiceNumber: `INV-${invNum}`,
      purchaseOrder: `PO-${y}${pad2(m)}-${pad2(i + 1)}`,
      clientName: company,
      clientCompanyNumber: ["Costco","Loblaw","Metro","Sobeys"][Math.floor(rng() * 4)],
      invoiceDate: toIsoDate(invDate.getFullYear(), invDate.getMonth() + 1, invDate.getDate()),
      dueDate: toIsoDate(dueDate.getFullYear(), dueDate.getMonth() + 1, dueDate.getDate()),
      price: base,
      additionalCharges: add,
      amount,
      clientStatus,
      carrierName: carrier,
      cost,
      costAdditionalcharges: costAdd,
      costTotal,
      carrierDate: toIsoDate(carDate.getFullYear(), carDate.getMonth() + 1, carDate.getDate()),
      carrierStatus: carStatus,
      netProfit: Math.round((amount - costTotal) * 100) / 100,
    } as unknown as InvoiceSummary);
  }

  return rows;
}

/* ---------------------------------------------
   Status pill theming
----------------------------------------------*/

const STATUS_THEME = {
  AR: {
    Paid: { bg: "from-emerald-500/90 to-emerald-600/90", ring: "ring-emerald-300/70", text: "text-white" },
    Submitted: { bg: "from-amber-400/90 to-orange-500/90", ring: "ring-amber-300/70", text: "text-white" },
    Overdue: { bg: "from-rose-400/90 to-rose-600/90", ring: "ring-rose-300/70", text: "text-white" },
    "Pending Documents": { bg: "from-sky-400/90 to-sky-600/90", ring: "ring-sky-300/70", text: "text-white" },
    "Pending Delivery": { bg: "from-purple-400/90 to-purple-600/90", ring: "ring-purple-300/70", text: "text-white" },
  },
  AP: {
    Paid: { bg: "from-emerald-500/90 to-emerald-600/90", ring: "ring-emerald-300/70", text: "text-white" },
    Submitted: { bg: "from-amber-400/90 to-orange-500/90", ring: "ring-amber-300/70", text: "text-white" },
    Overdue: { bg: "from-rose-400/90 to-rose-600/90", ring: "ring-rose-300/70", text: "text-white" },
    "Pending Delivery": { bg: "from-purple-400/90 to-purple-600/90", ring: "ring-purple-300/70", text: "text-white" },
    "Pending Documents": { bg: "from-sky-400/90 to-sky-600/90", ring: "ring-sky-300/70", text: "text-white" },
  },
} as const;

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

function normalizeARStatus(s?: string): keyof typeof STATUS_THEME.AR {
  if (!s) return "Submitted";
  const t = s.toLowerCase();
  if (t === "sent" || t === "submitted") return "Submitted";
  if (t === "pending approval" || t === "pending documents") return "Pending Documents";
  if (t === "pending delivery") return "Pending Delivery";
  if (t === "paid") return "Paid";
  if (t === "overdue") return "Overdue";
  return "Submitted";
}

function normalizeAPStatus(s?: string): keyof typeof STATUS_THEME.AP {
  if (!s) return "Submitted";
  const t = s.toLowerCase();
  if (t.includes("paid")) return "Paid";
  if (t.includes("overdue")) return "Overdue";
  if (t.includes("submitted") || t === "sent") return "Submitted";
  if (t.includes("pending delivery")) return "Pending Delivery";
  if (t.includes("pending documents")) return "Pending Documents";
  return "Submitted";
}

function StatusPill({
  ledger,
  status,
  onInspect,
}: {
  ledger: "AR" | "AP";
  status: string;
  onInspect?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const key = (ledger === "AR" ? normalizeARStatus(status) : normalizeAPStatus(status)) as keyof typeof SOFT_THEME.AR;
  const theme = (SOFT_THEME as any)[ledger][key] ?? SOFT_THEME.AR.Submitted;
  const needsMarquee = String(key).length > 12;
  const baseClasses = `relative inline-flex h-7 w-28 items-center justify-center overflow-hidden rounded-md px-3 text-xs font-semibold ring-1 ${theme.bg} ${theme.text} ${theme.ring}`;

  const renderText = (extra?: string) => {
    if (!needsMarquee) {
      return (
        <span className={`w-full overflow-hidden text-ellipsis whitespace-nowrap text-center ${extra ?? ""}`}>
          {key}
        </span>
      );
    }
    return (
      <span className={`relative z-10 w-full ${extra ?? ""}`}>
        <span className="marquee-track flex w-max gap-6">
          <span className="shrink-0">{key}</span>
          <span className="shrink-0">{key}</span>
        </span>
      </span>
    );
  };

  if (!onInspect) return <span className={baseClasses}>{renderText()}</span>;

  return (
    <button
      type="button"
      onClick={(e) => onInspect?.(e)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onInspect?.(e as any); } }}
      className={`${baseClasses} group transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 focus-visible:ring-offset-2`}
      title="View load details"
      aria-label="View load details"
    >
      {renderText("transition-opacity duration-150 group-hover:opacity-0")}
      <Eye className="pointer-events-none absolute h-4 w-4 opacity-0 transition-opacity duration-150 group-hover:opacity-100" aria-hidden="true" />
      <span className="sr-only">View load details</span>
    </button>
  );
}

/* ---------------------------------------------
   Paged table (9 rows per page)
----------------------------------------------*/

function PagedTable<T>({ title, columns, rows }: { title: string; columns: SimpleCol[]; rows: T[] }) {
  const PER_PAGE = 9;
  const [page, setPage] = useState(1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState("");

  const filteredRows = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return (rows as any[]).filter((r) => Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(q)));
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
          <Button variant="outline" size="sm" onClick={goPrev} disabled={!canPrev} className="h-8 px-2">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs text-gray-600 tabular-nums">
            {page} / {totalPages}
          </span>
          <Button variant="outline" size="sm" onClick={goNext} disabled={!canNext} className="h-8 px-2">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <div className="ml-3 flex items-center gap-2">
            <motion.input
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: showSearch ? 180 : 0, opacity: showSearch ? 1 : 0 }}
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
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18.5a7.5 7.5 0 006.15-3.85z" />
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
   Aging Heatmap helpers (module scope)
----------------------------------------------*/

type AgingMode = "count" | "amount";

const DAY_MS = 24 * 60 * 60 * 1000;

const BUCKETS = [
  { label: "0–30",  test: (d: number) => d <= 30 },
  { label: "31–60", test: (d: number) => d >= 31 && d <= 60 },
  { label: "61–90", test: (d: number) => d >= 61 && d <= 90 },
  { label: "90+",   test: (d: number) => d >= 91 },
] as const;

type BucketLabel = (typeof BUCKETS)[number]["label"];

/** solid pastel fills + glow intensifying with magnitude */
const BUCKET_SOLID_RGB: Record<BucketLabel, [number, number, number]> = {
  "0–30":  [187, 247, 208], // green (emerald-200)
  "31–60": [253, 230, 138], // amber-200
  "61–90": [254, 240, 138], // yellow-200
  "90+":   [252, 165, 165], // red/rose-300
};

function apTotal(r: InvoiceSummary) {
  return r.costTotal ?? ((r.cost ?? 0) + (r.costAdditionalcharges ?? 0));
}

function daysSinceInvoice(r: InvoiceSummary) {
  if (!r.invoiceDate) return 0;
  const inv = new Date(r.invoiceDate).getTime();
  const diff = Math.floor((Date.now() - inv) / DAY_MS);
  return diff < 0 ? 0 : diff;
}

function buildAgingVector(rows: InvoiceSummary[], ledger: "AR" | "AP", mode: AgingMode) {
  const vec = new Array(BUCKETS.length).fill(0) as number[];
  for (const r of rows) {
    const d = daysSinceInvoice(r);
    const idx = BUCKETS.findIndex((b) => b.test(d));
    if (idx < 0) continue;
    const v = mode === "count" ? 1 : (ledger === "AR" ? (r.amount ?? 0) : apTotal(r));
    vec[idx] += v;
  }
  return vec;
}

function useAging(rows: InvoiceSummary[], mode: AgingMode) {
  const ar = useMemo(() => buildAgingVector(rows, "AR", mode), [rows, mode]);
  const ap = useMemo(() => buildAgingVector(rows, "AP", mode), [rows, mode]);
  const max = Math.max(1, ...ar, ...ap);
  return { ar, ap, max };
}

// Solid background + glow that intensifies with value; no transparent fill
function cellStyle(bucketLabel: BucketLabel, value: number, max: number) {
  const t = Math.max(0, Math.min(1, value / Math.max(1, max))); // 0..1 intensity
  const [r, g, b] = BUCKET_SOLID_RGB[bucketLabel];

  // Solid pastel base
  const background = `rgb(${r}, ${g}, ${b})`;

  // Gentle ring + outer glow that scales with t (alpha only in shadow)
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

/* ---------------------------------------------
   Aging Heatmap Card (component)
----------------------------------------------*/

function AgingHeatmapCard({ rows }: { rows: InvoiceSummary[] }) {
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
        <div className={`flex h-12 items-center justify-center rounded-md px-3 text-sm font-bold uppercase tracking-wide ring-1 ${labelBox}`}>
          {ledger === "AR" ? "A/R" : "A/P"}
        </div>
        {vec.map((v, i) => {
          const st = cellStyle(labels[i], v, active.max);
          return (
            <div
              key={`${ledger}-${i}`}
              className="flex h-12 items-center justify-center rounded-md text-[11px] font-semibold text-slate-800 ring-1 ring-black/5 transition-shadow duration-200"
              style={{ background: st.background, boxShadow: st.boxShadow }}
              title={`${ledger === "AR" ? "A/R" : "A/P"} • ${labels[i]} • ${mode === "count" ? v : CAD.format(v)}`}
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
            Aging buckets <span className="font-normal text-slate-500">(by days since invoice date)</span>
          </div>
          <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("count")}
              className={`px-2 py-1 rounded ${mode === "count" ? "bg-white shadow ring-1 ring-slate-200 font-semibold" : "text-slate-600"}`}
            >
              Count
            </button>
            <button
              type="button"
              onClick={() => setMode("amount")}
              className={`px-2 py-1 rounded ${mode === "amount" ? "bg-white shadow ring-1 ring-slate-200 font-semibold" : "text-slate-600"}`}
            >
              $ Amount
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 items-center gap-2">
          {/* header row */}
          <div />
          {labels.map((l) => (
            <div key={l} className="text-center text-[11px] font-medium text-slate-500">
              {l}
            </div>
          ))}

          {/* AR row */}
          {renderRow("AR")}

          {/* AP row */}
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
          <DialogDescription>Used to determine <strong>Overdue</strong> as (invoice date + terms).</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-sm text-slate-600 w-40">Default terms (days)</label>
            <input
              type="number"
              className="w-28 rounded border px-2 py-1"
              value={defaultTerms}
              min={0}
              onChange={(e) => onChangeDefault(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>

          <div className="rounded-md border border-slate-200">
            <div className="grid grid-cols-5 gap-2 border-b bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              <div className="col-span-3">Company</div>
              <div className="col-span-2 text-right">Terms (days)</div>
            </div>
            <div className="max-h-[40vh] overflow-auto">
              {companies.map((name) => (
                <div key={name} className="grid grid-cols-5 items-center gap-2 px-3 py-2 border-b last:border-b-0">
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
                <div className="px-3 py-6 text-sm text-slate-500">No companies in the current date window.</div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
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
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [minAmt, setMinAmt] = useState("");
  const [maxAmt, setMaxAmt] = useState("");

  // Terms state (for overdue definition)
  const [defaultTerms, setDefaultTerms] = useState<number>(30);
  const [termsByCompany, setTermsByCompany] = useState<Record<string, number>>({});
  const [termsOpen, setTermsOpen] = useState(false);

  const [selectedLoad, setSelectedLoad] = useState<{ id: number | null; reference: string | null } | null>(null);
  const [loadModalOpen, setLoadModalOpen] = useState(false);

  // truck loader state
  const [frameLoaded, setFrameLoaded] = useState(false);

  const dialogTitleRef = useRef<HTMLHeadingElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const companyTermsFor = useCallback(
    (name?: string | null) => {
      const key = (name ?? "").trim();
      const v = (key && termsByCompany[key] != null) ? termsByCompany[key] : defaultTerms;
      return Math.max(0, Number(v) || 0);
    },
    [termsByCompany, defaultTerms]
  );

  const computedDueFromTerms = useCallback(
    (r: InvoiceSummary) => {
      if (!r.invoiceDate) return null;
      const term = companyTermsFor(r.clientName);
      const inv = new Date(r.invoiceDate);
      const t = new Date(inv.getTime() + term * DAY_MS);
      return t;
    },
    [companyTermsFor]
  );

  const isOverdueByTerms = useCallback(
    (r: InvoiceSummary) => {
      const due = computedDueFromTerms(r);
      if (!due) return false;
      if (normalizeARStatus(r.clientStatus) === "Paid") return false;
      return Date.now() > due.getTime();
    },
    [computedDueFromTerms]
  );

  // Inject CSS into the embedded app to hide chrome AND remove reserved sidebar space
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

        html[data-embed] body > * { margin-left: 0 !important; padding-left: 0 !important; }
        html[data-embed] [class*="ml-"], html[data-embed] [class*="pl-"],
        html[data-embed] [style*="margin-left"], html[data-embed] [style*="padding-left"] {
          margin-left: 0 !important; padding-left: 0 !important;
        }

        html[data-embed] .app-layout, html[data-embed] [data-app-layout],
        html[data-embed] body > div:has([data-app-chrome="sidebar"]), html[data-embed] body > div:has(nav) {
          display: block !important; grid-template-columns: 1fr !important;
        }

        :root { --sidebar-width: 0px !important; }
      `;
      doc.head.appendChild(style);
    }
  }, []);

  const navigate = useNavigate();

  useEffect(() => {
    if (loadModalOpen) {
      const timer = setTimeout(() => dialogTitleRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }
  }, [loadModalOpen]);

  useEffect(() => {
    if (DEV_MOCK) {
      setInvoices(generateMockInvoices(36));
      return;
    }

    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (statusFilter) params.status = statusFilter;

    api
      .get("/api/invoices/overview", { params })
      .then((res) => {
        const incoming = Array.isArray(res.data?.invoices) ? (res.data.invoices as InvoiceSummary[]) : [];
        setInvoices(incoming);
      })
      .catch(() => {
        setInvoices(generateMockInvoices(36));
      });
  }, [startDate, endDate, statusFilter]);

  // Allowed statuses per ledger
  const AR_ALLOWED = ["Submitted", "Paid", "Overdue", "Pending Documents", "Pending Delivery"];
  const AP_ALLOWED = ["Submitted", "Paid", "Overdue", "Pending Delivery"];

  const applyDateWindow = useCallback(
    (rows: InvoiceSummary[]) => {
      if (!startDate && !endDate) return rows;
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(endDate) : null;
      return rows.filter((r) => {
        const d = r.invoiceDate ? new Date(r.invoiceDate) : null;
        if (!d) return false;
        if (start && d < start) return false;
        if (end && d > end) return false;
        return true;
      });
    },
    [startDate, endDate]
  );

  const prefilter = useCallback(
    (rows: InvoiceSummary[]) => {
      let r = applyDateWindow(rows);

      if (clientQuery.trim()) {
        const q = clientQuery.toLowerCase();
        r = r.filter((row) =>
          [row.clientName, row.clientCompanyNumber, row.invoiceNumber, row.purchaseOrder]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        );
      }

      const min = minAmt ? Number(minAmt) : null;
      const max = maxAmt ? Number(maxAmt) : null;
      if (min != null) r = r.filter((row) => (row.amount ?? 0) >= min);
      if (max != null) r = r.filter((row) => (row.amount ?? 0) <= max);

      return r;
    },
    [applyDateWindow, clientQuery, minAmt, maxAmt]
  );

  const { dataAR, dataAP, unionRows } = useMemo(() => {
    const existsInAR = statusFilter
      ? AR_ALLOWED.map((s) => s.toLowerCase()).includes(statusFilter.trim().toLowerCase())
      : false;
    const existsInAP = statusFilter
      ? AP_ALLOWED.map((s) => s.toLowerCase()).includes(statusFilter.trim().toLowerCase())
      : false;

    const base = prefilter(invoices);

    let ar = base;
    if (existsInAR) {
      const target = statusFilter.trim().toLowerCase();
      ar = base.filter((row) => (normalizeARStatus(row.clientStatus) || "Submitted").toLowerCase() === target);
    }

    let ap = base;
    if (existsInAP) {
      const target = statusFilter.trim().toLowerCase();
      ap = base.filter((row) => (normalizeAPStatus(row.carrierStatus) || "Submitted").toLowerCase() === target);
    }

    const keyOf = (r: InvoiceSummary) => String(r.invoiceNumber ?? r.id ?? "");
    const set = new Set<string>();
    [...ar, ...ap].forEach((r) => set.add(keyOf(r)));
    const union = base.filter((r) => set.has(keyOf(r)));

    return { dataAR: ar, dataAP: ap, unionRows: union };
  }, [invoices, prefilter, statusFilter]);

  // Rows used for KPIs (date window only)
  const kpiRows = useMemo(() => applyDateWindow(invoices), [applyDateWindow, invoices]);

  // KPIs
  const kpis = useMemo(() => {
    const rows = kpiRows;

    const rowsForAR = rows.filter((r) => {
      const s = normalizeARStatus(r.clientStatus);
      return s !== "Pending Documents" && s !== "Pending Delivery";
    });
    const rowsForAP = rows.filter((r) => {
      const s = normalizeAPStatus(r.carrierStatus);
      return s !== "Pending Documents" && s !== "Pending Delivery";
    });

    const ar = rowsForAR.reduce((acc, r) => acc + (r.amount ?? 0), 0);
    const ap = rowsForAP.reduce(
      (acc, r) => acc + (r.costTotal ?? (r.cost ?? 0) + (r.costAdditionalcharges ?? 0)),
      0
    );

    // Overdue uses company-specific terms: invoiceDate + termsByCompany[clientName] (fallback defaultTerms)
    const overdueCount = rowsForAR.filter((r) => isOverdueByTerms(r)).length;

    const totalAmount = rows.reduce((acc, r) => acc + (r.amount ?? 0), 0);
    const totalProfit = rows.reduce((acc, r) => acc + (r.netProfit ?? 0), 0);
    const avgMargin = totalAmount ? (totalProfit / totalAmount) * 100 : 0;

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

  const exportCsv = () => {
    const header = [
      "Invoice #","PO","Client","Order By","Invoice Date","Due Date","Amount","Add. Charges","Total",
      "Client Status","Carrier","Cost","Cost Add.","Cost Total","Carrier Due","Carrier Status","House Profit","Days Past Due",
    ];
    const lines = unionRows.map((r) => [
      r.invoiceNumber,r.purchaseOrder,r.clientName,r.clientCompanyNumber,fmtDate(r.invoiceDate),fmtDate(r.dueDate),
      r.price ?? "",r.additionalCharges ?? "",r.amount ?? "",normalizeARStatus(r.clientStatus),r.carrierName ?? "",
      r.cost ?? "",r.costAdditionalcharges ?? "",(r.cost ?? 0) + (r.costAdditionalcharges ?? 0),
      fmtDate(r.carrierDate),normalizeAPStatus(r.carrierStatus),r.netProfit ?? "",daysPastDue(r.dueDate) ?? "",
    ]);
    const csv = [header, ...lines].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInspectLoad = useCallback(
    (row: InvoiceSummary, evt?: React.MouseEvent) => {
      const tryGet = (...vals: Array<unknown>) =>
        vals.find((v) => typeof v === "number" && Number.isFinite(v) && (v as number) > 0) as number | undefined;

      const nestedLoadId =
        tryGet((row as any).loadId, (row as any).load_id, (row as any).relatedLoadId, (row as any).load?.id) ??
        tryGet((row as any).id) ??
        (() => {
          const digits = row.invoiceNumber ? Number(String(row.invoiceNumber).replace(/\D/g, "")) : NaN;
          return Number.isFinite(digits) && digits > 0 ? (digits as number) : undefined;
        })();

      const reference = row.invoiceNumber ?? row.purchaseOrder ?? (nestedLoadId ? `#${nestedLoadId}` : null);

      const recordFocus = () => {
        if (evt?.currentTarget instanceof HTMLElement) {
          lastFocusedRef.current = evt.currentTarget;
          return;
        }
        const active = document.activeElement;
        lastFocusedRef.current = active instanceof HTMLElement ? active : null;
      };

      if (nestedLoadId) {
        const url = `/loads/update/${nestedLoadId}?popup=true`;

        const link = document.createElement("link");
        link.rel = "prefetch";
        link.href = url;
        document.head.appendChild(link);

        if (evt?.metaKey || evt?.ctrlKey) {
          evt.preventDefault?.();
          evt.stopPropagation?.();
          window.open(`/loads/update/${nestedLoadId}`, "_blank", "noopener,noreferrer");
          requestAnimationFrame(() => link.remove());
          return;
        }
        evt?.preventDefault?.();
        evt?.stopPropagation?.();
        recordFocus();
        setFrameLoaded(false);
        setSelectedLoad({ id: nestedLoadId, reference: reference ?? null });
        setLoadModalOpen(true);
        setTimeout(() => link.remove(), 1200);
        return;
      }

      evt?.preventDefault?.();
      evt?.stopPropagation?.();
      recordFocus();
      setFrameLoaded(false);
      setSelectedLoad({ id: nestedLoadId ?? null, reference: reference ?? null });
      setLoadModalOpen(true);
    },
    []
  );

  const asRow = (arg: any): InvoiceSummary => arg?.row?.original ?? arg;

  const columnsAR: SimpleCol[] = [
    { accessorKey: "invoiceNumber", header: "Invoice" },
    { accessorKey: "clientName", header: "Company" },
    {
      accessorKey: "dueDate",
      header: "Due",
      cell: (arg: any) => {
        const r = asRow(arg);
        return r.dueDate ? new Date(r.dueDate).toLocaleDateString("en-CA") : "-";
      },
    },
    {
      accessorKey: "amount",
      header: "Total",
      cell: (arg: any) => {
        const r = asRow(arg);
        return typeof r.amount === "number"
          ? r.amount.toLocaleString("en-CA", { style: "currency", currency: "CAD" })
          : "-";
      },
    },
    {
      accessorKey: "clientStatus",
      header: "Status",
      cell: (arg: any) => {
        const r = asRow(arg);
        return <StatusPill ledger="AR" status={r.clientStatus || "Submitted"} onInspect={(e) => handleInspectLoad(r, e)} />;
      },
    },
  ];

  const columnsAP: SimpleCol[] = [
    { accessorKey: "invoiceNumber", header: "Load" },
    { accessorKey: "carrierName", header: "Carrier" },
    {
      accessorKey: "carrierDate",
      header: "Due Date",
      cell: (arg: any) => {
        const r = asRow(arg);
        return r.carrierDate ? new Date(r.carrierDate).toLocaleDateString("en-CA") : "-";
      },
    },
    {
      accessorKey: "costTotal",
      header: "Cost",
      cell: (arg: any) => {
        const r = asRow(arg);
        const total =
          (typeof r.cost === "number" ? r.cost : 0) + (typeof r.costAdditionalcharges === "number" ? r.costAdditionalcharges : 0);
        return total ? total.toLocaleString("en-CA", { style: "currency", currency: "CAD" }) : "-";
      },
    },
    {
      accessorKey: "carrierStatus",
      header: "Status",
      cell: (arg: any) => {
        const r = asRow(arg);
        return <StatusPill ledger="AP" status={r.carrierStatus || "Submitted"} onInspect={(e) => handleInspectLoad(r, e)} />;
      },
    },
  ];

  // Unique companies in current window (for the Terms dialog)
  const companies = useMemo(
    () => Array.from(new Set(kpiRows.map((r) => r.clientName).filter(Boolean))) as string[],
    [kpiRows]
  );

  return (
    <div className="space-y-6 p-6">
      <style>{`
        @keyframes status-marquee-loop { 0% { transform: translateX(0%); } 100% { transform: translateX(-50%); } }
        .marquee-track { animation: status-marquee-loop 8s linear infinite; }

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

      {/* Top filters */}
      <div className="sticky top-0 z-10 -mx-6 border-b bg-white/80 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded border px-2 py-1" />
            <span className="text-slate-500">to</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded border px-2 py-1" />
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => setPreset("MTD")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">MTD</button>
            <button onClick={() => setPreset("LastMonth")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">Last month</button>
            <button onClick={() => setPreset("YTD")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">YTD</button>
            <button onClick={() => setPreset("L12M")} className="rounded-full border px-3 py-1 text-xs hover:bg-slate-50">Last 12m</button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
              placeholder="Search client / PO / invoice #"
              className="w-[260px] rounded border px-3 py-1"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded border px-2 py-1">
              <option value="">All statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Pending Documents">Pending Documents</option>
              <option value="Pending Delivery">Pending Delivery</option>
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
            </select>
            <input type="number" inputMode="decimal" placeholder="Min $" value={minAmt} onChange={(e) => setMinAmt(e.target.value)} className="w-24 rounded border px-2 py-1" />
            <input type="number" inputMode="decimal" placeholder="Max $" value={maxAmt} onChange={(e) => setMaxAmt(e.target.value)} className="w-24 rounded border px-2 py-1" />
          </div>

          <div className="ms-auto flex items-center gap-2">
            {/* Terms control */}
            <span className="text-xs text-slate-600">Default terms: <span className="font-semibold">{defaultTerms}d</span></span>
            <Button variant="outline" size="sm" onClick={() => setTermsOpen(true)}>Terms</Button>

            <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
          </div>
        </div>
      </div>

      {/* === KPIs === */}
      <KpiSummaryBar>
        <KpiCard icon={DollarSign} label="A/R" value={CAD.format(kpis.ar)} accent="neutral" />
        <KpiCard icon={Truck} label="A/P" value={CAD.format(kpis.ap)} accent="neutral" />
        <KpiCard icon={ScaleIcon} label="Net" value={CAD.format(kpis.net)} accent={kpis.net >= 0 ? "ok" : "bad"} />
        <KpiCard icon={AlarmClock} label="Overdue count" value={String(kpis.overdueCount)} accent={kpis.overdueCount > 0 ? "warn" : "ok"} />
        <KpiCard icon={TrendingUp} label="Avg margin %" value={`${kpis.avgMargin.toFixed(1)}%`} accent="neutral" />
      </KpiSummaryBar>

      {/* === Aging Heatmap (days since invoice date) === */}
      <AgingHeatmapCard rows={kpiRows} />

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
          <PagedTable<InvoiceSummary> title="A/R - Customers" columns={columnsAR} rows={dataAR} />
          <PagedTable<InvoiceSummary> title="A/P - Carriers" columns={columnsAP} rows={dataAP} />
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
              <DialogDescription id="load-dialog-desc" className="sr-only">Embedded preview of the selected load.</DialogDescription>
              {selectedLoad?.id ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => window.open(`/loads/update/${selectedLoad.id}`, "_blank", "noopener,noreferrer")}
                  aria-label={`Open load ${selectedLoad.id} in a new tab`}
                >
                  Open in new tab
                </Button>
              ) : <div aria-hidden className="h-9" />}
              <div aria-hidden className="ms-auto" />
            </DialogHeader>

            <div className="relative flex-1 bg-slate-50/40">
              {selectedLoad?.id && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 animate-pulse bg-gradient-to-r from-emerald-400 via-sky-400 to-violet-400" />
              )}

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
                    <span>Unable to determine the load associated with this invoice.</span>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------------------------------------
   KPI summary bar + tiles (original)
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
          {subtitle ? (
            <span className="text-[10px] sm:text-[11px] text-slate-500/80">{subtitle}</span>
          ) : null}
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
