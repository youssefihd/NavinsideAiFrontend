import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/axios";
import { toast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Eye, Copy, Plus, Search, MapPin } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

/* -----------------------------
   Types
------------------------------ */
export interface LoadSummary {
  id: number;
  price?: number;
  cost?: number;
  totalPrice?: number;
  totalCost?: number;
  profit?: number;
  type?: string;
  status?: string | null;
  pickup?: { id: number; name?: string } | null;
  delivery?: { id: number; name?: string } | null;
  carrier?: { id: number; name?: string } | null;
}

/* -----------------------------
   Mock data (for visual QA)
   - pickup/delivery: "Company - City, ST"
   - carrier.name included for hover on Load ID
------------------------------ */
const MOCK_LOADS: LoadSummary[] = [
  {
    id: 10231,
    totalPrice: 3850,
    totalCost: 3125,
    profit: 725,
    type: "FTL",
    status: "Confirmed",
    pickup: { id: 1, name: "Aurora Produce Group - Toronto, ON" },
    delivery: { id: 2, name: "FreshMart DC - Montreal, QC" },
    carrier: { id: 11, name: "NorthStar Carrier Inc." },
  },
  {
    id: 10232,
    totalPrice: 1490,
    totalCost: 980,
    profit: 510,
    type: "LTL",
    status: "PickedUp",
    pickup: { id: 3, name: "Summit Cold Chain - Ottawa, ON" },
    delivery: { id: 4, name: "City Grocers - Kingston, ON" },
    carrier: { id: 12, name: "Maple Express Logistics" },
  },
  {
    id: 10233,
    totalPrice: 5200,
    totalCost: 4680,
    profit: 520,
    type: "Reefer",
    status: "In Transit",
    pickup: { id: 5, name: "Greenleaf Organics - Guelph, ON" },
    delivery: { id: 6, name: "Cost-Plus DC - Boston, MA" },
    carrier: { id: 13, name: "Polar Logistics LLC" },
  },
  {
    id: 10234,
    totalPrice: 2100,
    totalCost: 1600,
    profit: 500,
    type: "Dry Van",
    status: "Delivered",
    pickup: { id: 7, name: "Acme Foods - Chicago, IL" },
    delivery: { id: 8, name: "NorthStar Distribution - Toronto, ON" },
    carrier: { id: 14, name: "Lakeside Transport" },
  },
  {
    id: 10235,
    totalPrice: 0,
    totalCost: 0,
    profit: 0,
    type: "FTL",
    status: "Quoting",
    pickup: { id: 9, name: "Aurora Produce Group - Toronto, ON" },
    delivery: { id: 10, name: "Summit Cold Chain - Ottawa, ON" },
    carrier: { id: 15, name: "TBD Carrier" },
  },
  {
    id: 10236,
    totalPrice: 1750,
    totalCost: 900,
    profit: 850,
    type: "LTL",
    status: "Canceled",
    pickup: { id: 16, name: "Maple Packing - Montreal, QC" },
    delivery: { id: 17, name: "FreshMart DC - Toronto, ON" },
    carrier: { id: 18, name: "Cancelled Carrier Co." },
  },
];

/* -----------------------------
   UI Helpers (palette)
------------------------------ */
function StatusBadge({ status }: { status: string }) {
  // ✅ leave untouched (as requested)
  const map: Record<string, string> = {
    Confirmed: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
    PickedUp: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    "In Transit": "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
    Delivered: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    Quoting: "bg-slate-50 text-slate-700 ring-1 ring-slate-200",
    Cancelled: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    Canceled: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    Lost: "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
  };
  const cls = map[status] ?? "bg-gray-100 text-gray-700 ring-1 ring-gray-200";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}

function MoneyCell({ value }: { value?: number }) {
  if (value == null) return <span className="text-gray-400">-</span>;
  const display = new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(value);
  return <span className="tabular-nums">{display}</span>;
}

function RowIconButton({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-white text-gray-700 hover:bg-gray-50"
    >
      {children}
    </button>
  );
}

/* -----------------------------
   Segmented control (Partners.tsx style)
------------------------------ */
const STATUSES = ["All", "Confirmed", "PickedUp", "Quoting", "In Transit", "Delivered", "Canceled"] as const;
type StatusFilter = (typeof STATUSES)[number];

function StatusSegmented({
  value,
  onChange,
  labels,
}: {
  value: StatusFilter;
  onChange: (v: StatusFilter) => void;
  labels: Record<StatusFilter, string>;
}) {
  const btnRefs = useRef<Record<StatusFilter, HTMLButtonElement | null>>({
    All: null,
    Confirmed: null,
    PickedUp: null,
    Quoting: null,
    "In Transit": null,
    Delivered: null,
    Canceled: null,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  const measure = () => {
    const c = containerRef.current;
    const tab = btnRefs.current[value];
    if (!c || !tab) return;
    const cb = c.getBoundingClientRect();
    const tb = tab.getBoundingClientRect();
    setIndicator({
      left: tb.left - cb.left + (c.scrollLeft ?? 0),
      width: tb.width,
    });
  };

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    const active = btnRefs.current[value];
    if (active) ro.observe(active);
    window.addEventListener("resize", measure);
    const id = setTimeout(measure, 0);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      clearTimeout(id);
    };
  }, [value]);

  return (
    <div className="relative inline-flex rounded-2xl p-[2px] bg-gradient-to-r from-sky-500/20 via-violet-500/15 to-sky-500/20 shadow-sm ring-1 ring-sky-200/40">
      <div
        ref={containerRef}
        className="relative inline-flex max-w-full items-center gap-1 rounded-[1rem] bg-white/90 p-1 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/70 overflow-x-auto"
        role="tablist"
        aria-label="Status filter"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 bottom-1 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 shadow-lg shadow-violet-400/30 transition-[left,width] duration-300 ease-out will-change-[left,width]"
          style={{ left: indicator.left, width: indicator.width }}
        />
        {STATUSES.map((s) => {
          const active = value === s;
          return (
            <button
              key={s}
              ref={(el) => {
                btnRefs.current[s] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(s)}
              className={[
                "relative z-10 rounded-xl px-3 py-2 text-sm font-semibold transition-all whitespace-nowrap",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                "hover:-translate-y-0.5 active:scale-[0.98]",
                active ? "text-white" : "text-gray-700 hover:text-gray-900",
              ].join(" ")}
            >
              <span className="absolute inset-0 -z-10 rounded-xl opacity-0 transition-opacity duration-300 hover:opacity-30 bg-sky-500/10" />
              {labels[s]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -----------------------------
   Search pill (icon slides, input expands)
   - top only
------------------------------ */
function SearchPill({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <div
      className={[
        "relative h-10 overflow-hidden rounded-xl border border-sky-200 bg-white/90 shadow-sm backdrop-blur",
        "transition-[width] duration-300 ease-out",
        open ? "w-[320px]" : "w-10",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="absolute inset-y-0 left-0 z-10 flex w-10 items-center justify-center text-sky-700 hover:bg-sky-50 transition-colors"
        aria-label="Search"
        title="Search"
      >
        <Search className="h-4 w-4" />
      </button>

      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={[
          "h-full w-full bg-transparent pr-3 text-sm outline-none",
          "transition-[padding,opacity] duration-300 ease-out",
          open ? "pl-12 opacity-100" : "pl-12 opacity-0 pointer-events-none",
        ].join(" ")}
      />
    </div>
  );
}

/* -----------------------------
   Hover toggle (company <-> location)
   - Default shows COMPANY
   - Hover shows CITY/LOCATION
   - same animation style as your snippet
------------------------------ */
function splitCompanyLocation(value?: string) {
  if (!value) return { company: "—", location: "—" };
  const [company, location] = value.split(" - ");
  return {
    company: (company || value).trim(),
    location: (location || "").trim(),
  };
}

function HoverCompanyLocationPill({
  rowId,
  value,
  hoveredRowId,
  setHoveredRowId,
  icon,
}: {
  rowId: number;
  value?: string | null;
  hoveredRowId: number | null;
  setHoveredRowId: (id: number | null) => void;
  icon: React.ReactNode;
}) {
  const meta = splitCompanyLocation(value ?? undefined);

  return (
    <span
      onMouseEnter={() => setHoveredRowId(rowId)}
      onMouseLeave={() => setHoveredRowId(null)}
      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm"
    >
      {icon}
      <motion.span layout className="whitespace-nowrap">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={hoveredRowId === rowId ? "location" : "company"}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
            className="inline-block"
          >
            {/* ✅ default: company | hover: location */}
            {hoveredRowId === rowId ? meta.location ?? meta.company ?? "—" : meta.company ?? meta.location ?? "—"}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </span>
  );
}

/* -----------------------------
   Load ID hover:
   - Default shows "#ID"
   - Hover shows CARRIER NAME (mimic data)
------------------------------ */
function HoverLoadIdPill({
  rowId,
  carrierName,
  hoveredRowId,
  setHoveredRowId,
}: {
  rowId: number;
  carrierName?: string | null;
  hoveredRowId: number | null;
  setHoveredRowId: (id: number | null) => void;
}) {
  return (
    <span
      onMouseEnter={() => setHoveredRowId(rowId)}
      onMouseLeave={() => setHoveredRowId(null)}
      className="inline-flex items-center justify-center rounded-full border border-sky-200/70 bg-gradient-to-r from-sky-50/80 to-violet-50/70 px-2.5 py-0.5 text-xs font-semibold text-sky-800 shadow-sm"
      title={carrierName ?? ""}
    >
      <motion.span layout className="whitespace-nowrap">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={hoveredRowId === rowId ? "carrier" : "id"}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
            className="inline-block"
          >
            {hoveredRowId === rowId ? carrierName || "—" : `#${rowId}`}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </span>
  );
}

/* -----------------------------
   Fit-to-width grid "table"
   - no horizontal scroll
   - everything centered
   - StatusBadge untouched
------------------------------ */
function GridTable({
  rows,
  onView,
  onDuplicate,
}: {
  rows: LoadSummary[];
  onView: (r: LoadSummary) => void;
  onDuplicate: (r: LoadSummary) => void;
}) {
  // Adjust these to your layout width; designed to fit without sideways scroll.
  const gridCols =
    "grid-cols-[1.05fr_1.65fr_1.65fr_1fr_0.9fr_0.9fr_0.9fr]";

  const [hoverPickup, setHoverPickup] = useState<number | null>(null);
  const [hoverDelivery, setHoverDelivery] = useState<number | null>(null);
  const [hoverLoad, setHoverLoad] = useState<number | null>(null);

  const HeadCell = ({ children }: { children: React.ReactNode }) => (
    <div className="px-3 py-3 text-xs font-semibold text-slate-600 text-center">{children}</div>
  );

  const Cell = ({ children }: { children: React.ReactNode }) => (
    <div className="h-[56px] px-3 flex items-center justify-center text-sm text-slate-800 text-center">
      {children}
    </div>
  );

  return (
    <div className="rounded-xl border bg-white/80 overflow-hidden">
      {/* Header */}
      <div className={`grid ${gridCols} border-b border-slate-200/60 bg-white/70`}>
        <HeadCell>Load</HeadCell>
        <HeadCell>Pickup</HeadCell>
        <HeadCell>Delivery</HeadCell>
        <HeadCell>Status</HeadCell>
        <HeadCell>Price</HeadCell>
        <HeadCell>Cost</HeadCell>
        <HeadCell>Actions</HeadCell>
      </div>

      {/* Body */}
      <div className="divide-y divide-slate-100">
        {rows.map((l) => (
          <div key={l.id} className={`grid ${gridCols} hover:bg-slate-50/60 transition-colors`}>
            {/* Load (hover shows carrier name) */}
            <Cell>
              <HoverLoadIdPill
                rowId={l.id}
                carrierName={l.carrier?.name ?? "—"}
                hoveredRowId={hoverLoad}
                setHoveredRowId={setHoverLoad}
              />
            </Cell>

            {/* Pickup: default company, hover city */}
            <Cell>
              <HoverCompanyLocationPill
                rowId={l.id}
                value={l.pickup?.name ?? "—"}
                hoveredRowId={hoverPickup}
                setHoveredRowId={setHoverPickup}
                icon={<MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />}
              />
            </Cell>

            {/* Delivery: default company, hover city */}
            <Cell>
              <HoverCompanyLocationPill
                rowId={l.id}
                value={l.delivery?.name ?? "—"}
                hoveredRowId={hoverDelivery}
                setHoveredRowId={setHoverDelivery}
                icon={<MapPin className="h-3 w-3 text-sky-500" aria-hidden="true" />}
              />
            </Cell>

            {/* Status untouched */}
            <Cell>
              <StatusBadge status={l.status ?? "Quoting"} />
            </Cell>

            <Cell>
              <MoneyCell value={l.totalPrice ?? l.price} />
            </Cell>

            <Cell>
              <MoneyCell value={l.totalCost ?? l.cost} />
            </Cell>

            {/* Actions: view + duplicate */}
            <Cell>
              <div className="flex items-center justify-center gap-2">
                <RowIconButton title="View" onClick={() => onView(l)}>
                  <Eye className="h-4 w-4" />
                </RowIconButton>
                <RowIconButton title="Duplicate" onClick={() => onDuplicate(l)}>
                  <Copy className="h-4 w-4" />
                </RowIconButton>
              </div>
            </Cell>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -----------------------------
   Main Component
------------------------------ */
export default function Loads() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [search, setSearch] = useState("");

  const labels = useMemo(
    () =>
      ({
        All: t("all") || "All",
        Confirmed: t("Confirmed") || "Confirmed",
        PickedUp: t("pickedup") || "PickedUp",
        Quoting: t("quoting") || "Quoting",
        "In Transit": t("In Transit") || "In Transit",
        Delivered: t("delivered") || "Delivered",
        Canceled: t("Canceled") || "Canceled",
      }) as Record<StatusFilter, string>,
    [t]
  );

  const { data: loads = [], isLoading, refetch, error } = useQuery({
    queryKey: ["loads", statusFilter],
    queryFn: async () => {
      try {
        const companyId = localStorage.getItem("companyId") || undefined;

        const url =
          statusFilter !== "All"
            ? `/api/loads/status/${encodeURIComponent(statusFilter)}`
            : "/api/loads";

        const res = await api.get(url, { params: { companyId } });

        let data = res.data;

        if (typeof data === "string") {
          try {
            data = JSON.parse(data);
          } catch {
            return MOCK_LOADS;
          }
        }

        if (!Array.isArray(data)) return MOCK_LOADS;
        return data as LoadSummary[];
      } catch {
        return MOCK_LOADS;
      }
    },
  });

  useEffect(() => {
    if (error) {
      toast({
        title: "Error loading loads",
        description: "Please try again",
        variant: "destructive",
      });
    }
  }, [error]);

  useEffect(() => {
    refetch();
  }, [statusFilter, refetch]);

  const filteredLoads = useMemo(() => {
    const base = Array.isArray(loads) ? loads : [];
    const q = search.trim().toLowerCase();
    if (!q) return base;

    return base.filter((l) => {
      const hay = [
        String(l.id ?? ""),
        l.type ?? "",
        l.status ?? "",
        l.pickup?.name ?? "",
        l.delivery?.name ?? "",
        l.carrier?.name ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [loads, search]);

  const totalCount = filteredLoads.length;

  const handleAddLoad = () => navigate("/loads/create");

  const handleDuplicate = async (row: LoadSummary) => {
    toast({
      title: "Duplicated",
      description: `Load #${row.id} duplicated (stub). Wire API next.`,
    });
    // navigate(`/loads/create?duplicateOf=${row.id}`);
  };

  return (
    <div className="space-y-6 w-full px-2 md:px-6">
      {/* Top bar: Search pill + Add */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{t("loads")}</h2>
          <div className="mt-1 flex items-center gap-2 text-sm text-gray-500">
            <span>{t("loads_list") || "Loads list"}:</span>
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">{totalCount}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchPill
            value={search}
            onChange={setSearch}
            placeholder={(t("What would you like to find ?") as string) || "Search load, pickup, delivery, carrier…"}
          />

          <Button
            onClick={handleAddLoad}
            className="gap-2 rounded-lg bg-gradient-to-r from-sky-600 to-violet-600 text-white hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            {t("add") || "Add"}
          </Button>
        </div>
      </div>

      {/* Status segmented (kept) */}
      <StatusSegmented value={statusFilter} onChange={setStatusFilter} labels={labels} />

      {/* Table card */}
      <section className="relative rounded-2xl border border-sky-100/60 bg-gradient-to-br from-white via-sky-50/40 to-violet-50/40 p-4 md:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-slate-800">{t("loads_list") || "Loads list"}</h3>
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">{totalCount}</span>
        </div>

        {totalCount === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 p-6 text-sm text-slate-500">
            {isLoading ? "Loading…" : "No loads to display."}
          </div>
        ) : (
          <GridTable
            rows={filteredLoads}
            onView={(r) => navigate(`/loads/update/${r.id}`)}
            onDuplicate={handleDuplicate}
          />
        )}
      </section>
    </div>
  );
}
