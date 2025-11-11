// FILE: src/pages/Partners.tsx
// PURPOSE: Partners layout with segmented control loading each type dynamically.
// FIXED: Lazy imports now live outside the component to avoid re-instantiation errors.

import React, {
  useEffect,
  useMemo,
  useRef,
  useId,
  useLayoutEffect,
  useState,
  KeyboardEvent,
  Suspense,
} from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

/* ---------------------------------
   Types & constants
---------------------------------- */
export type PartnerType = "clients" | "carriers" | "consignees" | "shippers";
const ALLOWED: readonly PartnerType[] = ["clients", "carriers", "consignees", "shippers"] as const;
const DEFAULT_TYPE: PartnerType = "clients";

/* ---------------------------------
   Lazy imports (✅ moved OUTSIDE the component)
---------------------------------- */
const PartnersClients = React.lazy(() => import("./Partners-Clients"));
const PartnersCarriers = React.lazy(() => import("./Partners-Carriers"));
const PartnersConsignees = React.lazy(() => import("./Partners-Consignees"));
const PartnersShippers = React.lazy(() => import("./Partners-Shippers"));

/* ---------------------------------
   Visual components
---------------------------------- */
const Aura: React.FC = () => (
  <div
    aria-hidden
    className="pointer-events-none absolute inset-0 -z-10"
    style={{
      background:
        "radial-gradient(900px 500px at -10% -10%, rgba(56,189,248,0.12), transparent 50%)," +
        "radial-gradient(900px 500px at 110% -10%, rgba(192,132,252,0.12), transparent 55%)," +
        "radial-gradient(700px 400px at 50% 120%, rgba(244,63,94,0.10), transparent 60%)",
    }}
  />
);

const SectionCard: React.FC<
  React.PropsWithChildren<{ title?: React.ReactNode; cta?: React.ReactNode }>
> = ({ title, cta, children }) => (
  <section className="relative rounded-2xl border border-sky-100/60 bg-gradient-to-br from-white via-sky-50/40 to-violet-50/40 p-5 md:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
    <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden">
      <span
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(120% 60% at 50% -20%, rgba(255,255,255,.65), transparent 55%),
            linear-gradient(to bottom, rgba(59,130,246,0.18), transparent 60%)
          `,
          mixBlendMode: "screen",
        }}
      />
      <span
        className="absolute inset-y-[-160%] inset-x-0 transition-opacity opacity-0 md:opacity-60"
        style={{
          background:
            "linear-gradient(115deg, rgba(255,255,255,0) 45%, rgba(255,255,255,.7) 50%, rgba(255,255,255,0) 55%)",
          animation: "task-sheen 3.2s ease-in-out infinite",
        }}
      />
    </span>

    {(title || cta) && (
      <div className="relative mb-4 flex items-center justify-between gap-4">
        {title ? <h2 className="text-base md:text-lg font-semibold text-gray-900">{title}</h2> : <span />}
        {cta}
      </div>
    )}
    <div className="relative">{children}</div>
  </section>
);

/* ---------------------------------
   Main Page Component
---------------------------------- */
export default function Partners() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { type } = useParams<{ type?: string }>();

  const current: PartnerType = useMemo(() => {
    return (ALLOWED as readonly string[]).includes(type ?? "") ? (type as PartnerType) : DEFAULT_TYPE;
  }, [type]);

  useEffect(() => {
    if (!type || !(ALLOWED as readonly string[]).includes(type)) {
      navigate(DEFAULT_TYPE, { replace: true });
    }
  }, [type, navigate]);

  const items = useMemo(
    () =>
      [
        { key: "clients", label: t("clients") || "Clients" },
        { key: "carriers", label: t("carriers") || "Carriers" },
        { key: "consignees", label: t("consignees") || "Consignees" },
        { key: "shippers", label: t("shippers") || "Shippers" },
      ] as const,
    [t]
  );

  const tabRefs = useRef<Record<PartnerType, HTMLAnchorElement | null>>({
    clients: null,
    carriers: null,
    consignees: null,
    shippers: null,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  const focusTab = (k: PartnerType) => tabRefs.current[k]?.focus();

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = ALLOWED.indexOf(current);
    const go = (k: PartnerType) => {
      navigate(k);
      requestAnimationFrame(() => focusTab(k));
    };
    switch (e.key) {
      case "ArrowRight":
        go(ALLOWED[(idx + 1) % ALLOWED.length]);
        e.preventDefault();
        break;
      case "ArrowLeft":
        go(ALLOWED[(idx - 1 + ALLOWED.length) % ALLOWED.length]);
        e.preventDefault();
        break;
      case "Home":
        go(ALLOWED[0]);
        e.preventDefault();
        break;
      case "End":
        go(ALLOWED[ALLOWED.length - 1]);
        e.preventDefault();
        break;
    }
  };

  const [indicator, setIndicator] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  const measure = () => {
    const c = containerRef.current;
    const tab = tabRefs.current[current];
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
    const active = tabRefs.current[current];
    if (active) ro.observe(active);
    window.addEventListener("resize", measure);
    const id = setTimeout(measure, 0);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      clearTimeout(id);
    };
  }, [current, items]);

  const tablistId = useId();

  return (
    <div className="relative space-y-8" data-testid="partners-page">
      <Aura />

      {/* Tabs */}
      <div className="relative inline-flex rounded-2xl p-[2px] bg-gradient-to-r from-sky-500/20 via-violet-500/15 to-sky-500/20 shadow-sm ring-1 ring-sky-200/40">
        <div
          ref={containerRef}
          role="tablist"
          aria-label={t("partners_types") || "Partner types"}
          onKeyDown={onKeyDown}
          className="relative inline-flex max-w-full items-center gap-1 rounded-[1rem] bg-white/90 p-1 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/70 overflow-x-auto"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute top-1 bottom-1 rounded-xl bg-gradient-to-r from-sky-500 to-violet-500 shadow-lg shadow-violet-400/30 transition-[left,width] duration-300 ease-out will-change-[left,width]"
            style={{ left: indicator.left, width: indicator.width }}
          />

          {items.map((item) => {
            const key = item.key as PartnerType;
            const isActive = current === key;
            return (
              <NavLink
                end
                key={key}
                to={key}
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                ref={(el) => (tabRefs.current[key] = el)}
                className={({ isActive }) =>
                  [
                    "relative z-10 rounded-xl px-4 py-2 text-sm font-semibold transition-all",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                    "hover:-translate-y-0.5 active:scale-[0.98]",
                    isActive ? "text-white" : "text-gray-700 hover:text-gray-900",
                  ].join(" ")
                }
              >
                <span className="absolute inset-0 -z-10 rounded-xl opacity-0 transition-opacity duration-300 hover:opacity-30 bg-sky-500/10" />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <SectionCard>
        <Suspense
          fallback={<div className="h-28 w-full animate-pulse rounded-xl border border-sky-100/60 bg-white/80" />}
        >
          {current === "clients" && <PartnersClients />}
          {current === "carriers" && <PartnersCarriers />}
          {current === "consignees" && <PartnersConsignees />}
          {current === "shippers" && <PartnersShippers />}
        </Suspense>
      </SectionCard>
    </div>
  );
}
