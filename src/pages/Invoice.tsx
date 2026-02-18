import React, { useEffect, useMemo, useState } from "react";
import axios from "@/lib/axios";
import { useParams } from "react-router-dom";

type ChargeType = "price" | "cost";

type AdditionalCharge = {
  id: number;
  name: string;
  amount: number;
  type: ChargeType;
};

type LoadData = {
  id: number;

  trackingNumber: string | null;
  purchaseOrder: string | null;

  pickupDate: string | null;
  deliveryDate: string | null;

  price: number;
  cost: number;

  status: string;
  type: string;

  dimensions: string | null;
  weight: string | null;
  quantity: string | null;

  shippingHours: string | null;
  receivingHours: string | null;
  codType: string | null;
  additionalInformation: string | null;

  pickupNumber: string | null;
  dropoffNumber: string | null;

  clientId?: number | null;
  clientCompanyName: string | null;
  clientContact: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientAddress: string | null;

  carrierId?: number | null;
  carrierCompanyName: string | null;
  carrierDispatcher: string | null;
  carrierEmail: string | null;
  carrierAddress: string | null;
  carrierCompanyNumber: string | null;
  carrierRating: number;

  shipperId?: number | null;
  shipperCompanyName: string | null;
  shipperContact: string | null;
  shipperEmail: string | null;
  shipperPhoneNumber: string | null;
  shipperAddress: string | null;
  shipperCity: string | null;
  shipperPostalCode: string | null;
  shipperProvince: string | null;
  shipperCountry: string | null;

  consigneeId?: number | null;
  consigneeCompanyName: string | null;
  consigneeContact: string | null;
  consigneeEmail: string | null;
  consigneePhoneNumber: string | null;
  consigneeAddress: string | null;
  consigneeCity: string | null;
  consigneePostalCode: string | null;
  consigneeProvince: string | null;
  consigneeCountry: string | null;

  dispatcherId?: number | null;
  accountManagerId?: number | null;

  equipmentIds: number[];
  equipmentTypes: string[];
  additionalCharges: AdditionalCharge[];

  totalPrice: number;
  totalCost: number;
  profit: number;
  profitPourcentage: string;
  companyLogoUrl?: string | null;
companyName?: string | null;
companyAddress?:string | null;
receivableTerms?: number | null;
companyPhone?: string | null;

};

type InvoiceViewModel = {
  invoiceNumber: string;
  invoiceDate: string; // display-ready
  dueDate: string; // display-ready
  purchaseOrder: string;

  clientName: string;
  contact: string;

  pickup: string;
  delivery: string;
  loadType: string;
  equipment: string;

  basePrice: number;
  priceCharges: AdditionalCharge[];
  totalPrice: number;
logoSrc:string;
  orderedBy: string;
  payTo: string;
companyName:string;
  issuer: {
    name: string;
    logoSrc: string;
    addressLines: string[];
    phone: string;
    taxLines: string[];
    termsLine: string;
  };
};

function safe(v: string | null | undefined) {
  const t = (v ?? "").trim();
  return t ? t : "—";
}

function formatMoney(n: number | null | undefined) {
  const num = Number(n ?? 0);
  return `$${num.toFixed(2)}`;
}

function toDisplayDate(d: string | null | undefined) {
  const raw = (d ?? "").trim();
  if (!raw) return "—";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw; // already display-ish
  return dt.toLocaleDateString();
}

function addDaysDisplay(base: string | null | undefined, days: number) {
  const raw = (base ?? "").trim();
  const dt = raw ? new Date(raw) : new Date();
  if (Number.isNaN(dt.getTime())) return "—";
  dt.setDate(dt.getDate() + days);
  return dt.toLocaleDateString();
}

function joinAddress(parts: Array<string | null | undefined>) {
  const cleaned = parts.map((p) => (p ?? "").trim()).filter(Boolean);
  return cleaned.length ? cleaned.join(", ") : "—";
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="lc-label">{label}</div>
      <div className="lc-value">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="lc-section">
      <div className="lc-section-title">{title}</div>
      <div className="lc-section-body">{children}</div>
    </div>
  );
}

/** Mock load so Invoice preview always works (even without backend). */
const MOCK_LOAD: LoadData = {
  id: 1287,

  trackingNumber: "TRK-992184",
  purchaseOrder: "PO-77421",

  pickupDate: "2026-02-02",
  deliveryDate: "2026-02-05",

  price: 2450,
  cost: 1850,

  status: "In Transit",
  type: "FTL",

  dimensions: "48x40x60 in",
  weight: "18,500 lb",
  quantity: "24 pallets",

  shippingHours: "08:00 - 12:00",
  receivingHours: "09:00 - 15:00",
  codType: null,
  additionalInformation: "Driver must check in at Gate B. Call 30 mins prior to arrival.",

  pickupNumber: "PU-55109",
  dropoffNumber: "DO-22018",

  clientId: 44,
  clientCompanyName: "Acme Foods Inc.",
  clientContact: "Jordan Lee",
  clientEmail: "jordan.lee@acmefoods.com",
  clientPhone: "+1 (514) 555-0199",
  clientAddress: "1200 Rue Peel, Montreal, QC H3B 2T8",

  carrierId: 77,
  carrierCompanyName: "NorthStar Transport",
  carrierDispatcher: "Mina Patel",
  carrierEmail: "dispatch@northstar-transport.com",
  carrierAddress: "500 Industrial Ave, Laval, QC",
  carrierCompanyNumber: "+1 (514) 555-0101",
  carrierRating: 4.7,

  shipperId: 11,
  shipperCompanyName: "Acme Foods Warehouse",
  shipperContact: "Samir Haddad",
  shipperEmail: "samir@acmefoods.com",
  shipperPhoneNumber: "+1 (514) 555-0110",
  shipperAddress: "3500 Rue Notre-Dame O",
  shipperCity: "Montreal",
  shipperPostalCode: "H4C 1P7",
  shipperProvince: "QC",
  shipperCountry: "Canada",

  consigneeId: 12,
  consigneeCompanyName: "Metro DC",
  consigneeContact: "Ashley Nguyen",
  consigneeEmail: "receiving@metrodcs.com",
  consigneePhoneNumber: "+1 (613) 555-0123",
  consigneeAddress: "100 Logistics Blvd",
  consigneeCity: "Ottawa",
  consigneePostalCode: "K1G 3N4",
  consigneeProvince: "ON",
  consigneeCountry: "Canada",

  dispatcherId: 3,
  accountManagerId: 9,

  equipmentIds: [3, 7],

  additionalCharges: [
    { id: 2, name: "Additional Charges Amount", amount: 90, type: "price" },
    { id: 3, name: "Tolls", amount: 35, type: "cost" }, // should NOT show on invoice (price-only)
  ],

  totalPrice: 2715,
  totalCost: 1975,
  profit: 740,
  profitPourcentage: "27.3%",
};
function buildLogoSrc(raw?: string | null) {
  if (!raw) return null;

  const s = String(raw).trim();

  // If backend already sends a full data URL, use it
  if (s.startsWith("data:image/")) return s;

  // Remove ALL whitespace/newlines from base64
  const cleaned = s.replace(/\s+/g, "");

  // Default to png (you can store mime separately if you want)
   if (cleaned.startsWith("/9j/")) {
    return `data:image/jpeg;base64,${cleaned}`; // JPG
  }

  if (cleaned.startsWith("iVBORw0KGgo")) {
    return `data:image/png;base64,${cleaned}`; // PNG
  }

  if (cleaned.startsWith("R0lGOD")) {
    return `data:image/gif;base64,${cleaned}`; // GIF
  }

  // fallback
  return `data:image/png;base64,${cleaned}`;
}

function buildInvoice(load: LoadData | null): InvoiceViewModel {
  const src = load ?? MOCK_LOAD;
 const issuer = {
    name: src.companyName ?? "—",
    logoSrc: buildLogoSrc(src.companyLogoUrl) ?? "",
    addressLines: src.companyAddress
      ? src.companyAddress.split(",").map((s) => s.trim())
      : ["—"],
    phone: src.companyPhone ?? "—",
    taxLines: [],
    termsLine: src.receivableTerms != null ? `${src.receivableTerms} Days` : "—",
  };
  const priceCharges = (src.additionalCharges ?? []).filter((c) => c.type === "price");
  const priceChargesTotal = priceCharges.reduce((s, c) => s + Number(c.amount ?? 0), 0);

  const basePrice = Number(src.price ?? 0);
  const totalPrice =
    Number(src.totalPrice ?? 0) > 0 ? Number(src.totalPrice) : Number((basePrice + priceChargesTotal).toFixed(2));

  const pickup = joinAddress([
    src.shipperCompanyName,
    src.shipperAddress,
    src.shipperCity,
    src.shipperProvince,
    src.shipperPostalCode,
    src.shipperCountry,
  ]);

  const delivery = joinAddress([
    src.consigneeCompanyName,
    src.consigneeAddress,
    src.consigneeCity,
    src.consigneeProvince,
    src.consigneePostalCode,
    src.consigneeCountry,
  ]);

  const equipment = src.equipmentTypes?.length ? `${src.equipmentTypes.join(", ")}` : "—";
const logoSrc = buildLogoSrc(src.companyLogoUrl);
const companyName = src.companyName;
  const invoiceDate = toDisplayDate(src.pickupDate); // matches old template behavior
  const dueDate = addDaysDisplay(src.pickupDate, 25);

  return {
    invoiceNumber: `INV-${src.id}`,
    companyName,
    invoiceDate,
    dueDate,
    purchaseOrder: safe(src.purchaseOrder),

    clientName: safe(src.clientCompanyName),
    contact: safe(src.clientContact),
logoSrc,
    pickup,
    delivery,
    loadType: safe(src.type),
    equipment,

    basePrice,
    priceCharges,
    totalPrice,

    orderedBy: "Navinside AI Operations",
    payTo: issuer.name,

    issuer,
  };
}

export default function Invoice() {
  const { id } = useParams<{ id: string }>();
  const loadId = Number(id);

  const [load, setLoad] = useState<LoadData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch real data if URL has a valid id; otherwise we’ll render MOCK_LOAD.
  useEffect(() => {
    if (!id) return; // no id => mock preview

    if (!loadId || Number.isNaN(loadId)) {
      setError("Invalid load id in URL");
      return;
    }

    const companyId = localStorage.getItem("companyId");
    if (!companyId) {
      setError("Missing companyId");
      return;
    }

    let alive = true;

    (async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await axios.get<LoadData>(`/api/loads/${loadId}`, {
          params: { companyId },
        });

        if (!alive) return;
        setLoad(res.data);
      } catch (e: any) {
        if (!alive) return;
        setError(e?.response?.data?.message ?? e?.message ?? "Failed to load Invoice data (showing mock preview).");
        setLoad(null);
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [id, loadId]);

  const ui = useMemo(() => buildInvoice(load), [load]);

  const usingMock = !id || !load || !!error;

  return (
    <div className="lc-page">
      <div className="lc-actions print-hide" style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="lc-btn lc-btn-outline" onClick={() => window.print()}>
          Print / Save PDF
        </button>

        {loading && <div style={{ opacity: 0.7 }}>Loading…</div>}

        {usingMock && (
          <div
            style={{
              marginLeft: "auto",
              fontSize: 12,
              opacity: 0.85,
              padding: "6px 10px",
              borderRadius: 999,
              border: "1px solid rgba(0,0,0,0.12)",
            }}
            title={error ?? "Mock preview"}
          >
            Preview mode
          </div>
        )}
      </div>

      <div className="lc-doc" id="invoice-print-root">
        {/* Header (same vibe as BOL/LC) */}
        <div className="lc-header">
          <div style={{ flex: "1 1 0%", display: "flex", alignItems: "center", justifyContent: "flex-start" }}>
            <div className="lc-brand-name" style={{ marginLeft: 0 }}>
              {ui.issuer.name}
            </div>
          </div>

          <div style={{ flex: "1 1 0%", display: "flex", alignItems: "center", justifyContent: "center" }}>
           {ui.logoSrc ? <img src={ui.logoSrc} alt="Company logo" className="lc-logo" /> : null}
             <span className="lc-pill">{ui.companyName}</span>
          </div>

          <div
            className="lc-header-title"
            style={{ flex: "1 1 0%", display: "flex", flexDirection: "column", alignItems: "flex-end" }}
          >
            <div className="lc-title">INVOICE</div>
            <div className="lc-subtitle" style={{ marginTop: 6 }}>
              <span className="lc-pill">{ui.invoiceNumber}</span>
            </div>
          </div>
        </div>

        <div className="lc-grid">
          {/* Invoice Details */}
          <Section title="Invoice Details">
            <div className="lc-fields lc-fields-2">
              <Field label="Invoice Number" value={ui.invoiceNumber} />
              <Field label="Invoice Date" value={ui.invoiceDate} />

              <Field label="Due Date" value={ui.dueDate} />
              <Field label="Purchase Order" value={ui.purchaseOrder} />
            </div>
          </Section>

          {/* For */}
          <Section title="For">
            <div className="lc-fields lc-fields-2">
              <Field label="Client" value={ui.clientName} />
              <Field label="Contact" value={ui.contact} />
            </div>
          </Section>

          {/* Shipment */}
          <Section title="Shipment">
            <div className="lc-fields lc-fields-2">
              <Field label="Pickup" value={ui.pickup} />
              <Field label="Delivery" value={ui.delivery} />

              <Field label="Load Type" value={ui.loadType} />
              <Field label="Equipment" value={ui.equipment} />
            </div>
          </Section>

          {/* Charges Breakdown */}
          <Section title="Charges Breakdown">
            <div className="lc-fields lc-fields-2">
              <Field label="Base Price" value={formatMoney(ui.basePrice)} />

              <Field
                label="Additional Charges"
                value={ui.priceCharges.length ? `${ui.priceCharges.length} item(s)` : "—"}
              />

              {ui.priceCharges.map((c) => (
                <Field key={c.id} label={c.name} value={formatMoney(c.amount)} />
              ))}

              <Field
                label="Total"
                value={<span className="lc-total">{formatMoney(ui.totalPrice)}</span>}
              />
            </div>
          </Section>

         <Section title="Company Details">
  <div className="lc-fields lc-fields-1" style={{ textAlign: "center" }}>
    <Field
      label={ui.issuer.name}
      value={
        <div style={{ lineHeight: 1.6 }}>
          {ui.issuer.addressLines.map((line: string, i: number) => (
            <div key={i}>{line}</div>
          ))}

          <div style={{ marginTop: 6 }}>
            Company Phone: {ui.issuer.phone}
          </div>
        </div>
      }
    />

    <Field
      label="Payment Terms"
      value={ui.issuer.termsLine}
    />
  </div>
</Section>

        </div>

        <div className="lc-footer">Powered by Navinside Ai</div>
      </div>
    </div>
  );
}
