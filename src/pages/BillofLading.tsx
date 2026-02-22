import React, { useEffect, useMemo, useState } from "react";
import axios from "@/lib/axios";
import { useParams } from "react-router-dom";

type FreightTerms = "Prepaid" | "Collect" | "COD";
type YesNo = "Yes" | "No";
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

  clientCompanyName: string | null;
  clientContact: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientAddress: string | null;

  carrierCompanyName: string | null;
  carrierDispatcher: string | null;
  carrierEmail: string | null;
  carrierAddress: string | null;
  carrierCompanyNumber: string | null;
  carrierRating: number;

  shipperCompanyName: string | null;
  shipperContact: string | null;
  shipperEmail: string | null;
  shipperPhoneNumber: string | null;
  shipperAddress: string | null;
  shipperCity: string | null;
  shipperPostalCode: string | null;
  shipperProvince: string | null;
  shipperCountry: string | null;

  consigneeCompanyName: string | null;
  consigneeContact: string | null;
  consigneeEmail: string | null;
  consigneePhoneNumber: string | null;
  consigneeAddress: string | null;
  consigneeCity: string | null;
  consigneePostalCode: string | null;
  consigneeProvince: string | null;
  consigneeCountry: string | null;
companyLogoUrl?: string | null;
companyName?: string | null;
  equipmentIds: number[];
  additionalCharges: AdditionalCharge[];
equipmentTypes:string[];
  totalPrice: number;
  totalCost: number;
  profit: number;
  profitPourcentage: string;
};

function safe(v: string | null | undefined) {
  const t = (v ?? "").trim();
  return t ? t : "—";
}

function joinAddress(parts: Array<string | null | undefined>) {
  const cleaned = parts.map((p) => (p ?? "").trim()).filter(Boolean);
  return cleaned.length ? cleaned.join(", ") : "—";
}

function formatDateSafe(d: string | null | undefined) {
  return d ?? "—";
}

function inferAppointmentFlag(hours: string | null): YesNo {
  return (hours ?? "").trim() ? "Yes" : "No";
}

function inferFreightTerms(load: LoadData): FreightTerms {
  // only codType exists in your API shape -> COD if present, else Collect
  return (load.codType ?? "").trim() ? "COD" : "Collect";
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function Check({ checked, label }: { checked: boolean; label: string }) {
  return (
    <div className="bol-check">
      <div className={cx("bol-boxcheck", checked && "bol-boxcheck-checked")}>
        {checked ? "X" : ""}
      </div>
      <div className="bol-check-label">{label}</div>
    </div>
  );
}

function SmallKV({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="bol-kv">
      <div className="lc-label">{label}</div>
      <div className="lc-value">{value ?? <span className="bol-blank" />}</div>
    </div>
  );
}

function BoxTitle({ children }: { children: React.ReactNode }) {
  return <div className="bol-title">{children}</div>;
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bol-box">
      <BoxTitle>{title}</BoxTitle>
      <div className="bol-body">{children}</div>
    </div>
  );
}

type CustomerOrderRow = {
  orderNo: string;
  pkgs: number | string;
  weight: number | string;
  palletSlip: "Y" | "N";
  addlInfo: string;
};

export default function BillofLading() {
  const { id } = useParams<{ id: string }>();
  const loadId = Number(id);

  const [load, setLoad] = useState<LoadData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // ✅ fetch real load
  useEffect(() => {
    if (!loadId || Number.isNaN(loadId)) {
      setError("Invalid load id in URL");
      setLoading(false);
      return;
    }

    const companyId = localStorage.getItem("companyId");
    if (!companyId) {
      setError("Missing companyId");
      setLoading(false);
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
        // If your API wraps data, use: res.data.data
        setLoad(res.data);
      } catch (e: any) {
        if (!alive) return;
        setError(e?.response?.data?.message ?? e?.message ?? "Failed to load BOL data");
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [loadId]);

  // ✅ build UI data from API load (keeps your UI exactly)
const ui = useMemo(() => {
  // remove Navinside example
  const companyName = load?.companyName ?? "—";
  const companyLogoUrl = load?.companyLogoUrl ?? null;

  if (!load) {
    return {
      companyName,
      companyLogoUrl,
      // ...rest of your fallback ui
      bol: { date: "", number: "", fobFromShipFrom: true, fobFromShipTo: false, barcodeTop: "CARRIER INFORMATION" },
      carrier: { name: "—", trailerNo: "—", sealNumbers: "—", scac: "—", proNo: "—", permittedEquipment: "—" },
      shipFrom: { name: "—", address1: "—", city: "—", province: "—", postal: "—", country: "—" },
      shipTo: { name: "—", address1: "—", city: "—", province: "—", postal: "—", country: "—" },
      thirdPartyBillTo: { company: "—", address1: "—", city: "—", province: "—", postal: "—", country: "—" },
      freightTerms: { selected: "Collect" as FreightTerms },
      pickup: { pickupNumber: "—", date: "—", time: "—", appointment: "No" as YesNo },
      delivery: { dropoffNumber: "—", date: "—", time: "—", appointment: "No" as YesNo },
      specialInstructions: "—",
      customerOrderRows: [] as CustomerOrderRow[],
        bottom: {
          trailerLoaded: { byShipper: true, byDriver: false },
          freightCounted: { byShipper: true, byDriverPallets: true, byDriverPieces: false },
          legalLeft:
            "RECEIVED, subject to individually determined rates or contracts that have been agreed upon in writing between the carrier and shipper, if applicable, otherwise to the rates, classifications and rules that have been established by the carrier and are available to the shipper on request, and to all applicable state and federal regulations.",
          legalMid:
            "This is to certify that the above-named materials are properly classified, packaged, marked and labeled, and are in proper condition for transportation according to the applicable regulations of the DOT.",
          legalRight:
            "Carrier certifies emergency response information was made available and/or carrier has the DOT emergency response guidebook or equivalent documentation in the vehicle. Property described above is received in good order, except as noted.",
        },
      };
    }

    const freightTerms = inferFreightTerms(load);

    const shipFromCityLine = {
      city: safe(load.shipperCity),
      province: safe(load.shipperProvince),
      postal: safe(load.shipperPostalCode),
      country: safe(load.shipperCountry),
    };

    const shipToCityLine = {
      city: safe(load.consigneeCity),
      province: safe(load.consigneeProvince),
      postal: safe(load.consigneePostalCode),
      country: safe(load.consigneeCountry),
    };

    // no line items in API -> build 1 row
    const customerOrderRows: CustomerOrderRow[] = [
      {
        orderNo: safe(load.purchaseOrder) !== "—" ? safe(load.purchaseOrder) : `LOAD-${load.id}`,
        pkgs: load.quantity ?? "—",
        weight: load.weight ?? "—",
        palletSlip: "N",
        addlInfo: safe(load.additionalInformation),
      },
    ];

    return {
       companyName,
    companyLogoUrl,
      bol: {
        date: new Date().toLocaleDateString(),
        number: `BOL-${load.id}`,
        fobFromShipFrom: true,
        fobFromShipTo: false,
        barcodeTop: "CARRIER INFORMATION",
      },
      carrier: {
        name: safe(load.carrierCompanyName),
        trailerNo: "—",
        sealNumbers: "—",
        scac: "—",
        proNo: safe(load.trackingNumber),
        permittedEquipment: load.equipmentTypes?.length ? `${load.equipmentTypes.join(",")}` : "—",
      },
      shipFrom: {
        name: safe(load.shipperCompanyName),
        address1: safe(load.shipperAddress),
        city: shipFromCityLine.city,
        province: shipFromCityLine.province,
        postal: shipFromCityLine.postal,
        country: shipFromCityLine.country,
      },
      shipTo: {
        name: safe(load.consigneeCompanyName),
        address1: safe(load.consigneeAddress),
        city: shipToCityLine.city,
        province: shipToCityLine.province,
        postal: shipToCityLine.postal,
        country: shipToCityLine.country,
      },
      thirdPartyBillTo: {
        company: safe(load.clientCompanyName),
        address1: safe(load.clientAddress),
        city: "—",
        province: "—",
        postal: "—",
        country: "—",
      },
      freightTerms: { selected: freightTerms },
      pickup: {
        pickupNumber: safe(load.pickupNumber),
        date: formatDateSafe(load.pickupDate),
        time: safe(load.shippingHours),
        appointment: inferAppointmentFlag(load.shippingHours),
      },
      delivery: {
        dropoffNumber: safe(load.dropoffNumber),
        date: formatDateSafe(load.deliveryDate),
        time: safe(load.receivingHours),
        appointment: inferAppointmentFlag(load.receivingHours),
      },
      specialInstructions: safe(load.additionalInformation),
      customerOrderRows,
      bottom: {
        trailerLoaded: { byShipper: true, byDriver: false },
        freightCounted: { byShipper: true, byDriverPallets: true, byDriverPieces: false },
        legalLeft:
          "RECEIVED, subject to individually determined rates or contracts that have been agreed upon in writing between the carrier and shipper, if applicable, otherwise to the rates, classifications and rules that have been established by the carrier and are available to the shipper on request, and to all applicable state and federal regulations.",
        legalMid:
          "This is to certify that the above-named materials are properly classified, packaged, marked and labeled, and are in proper condition for transportation according to the applicable regulations of the DOT.",
        legalRight:
          "Carrier certifies emergency response information was made available and/or carrier has the DOT emergency response guidebook or equivalent documentation in the vehicle. Property described above is received in good order, except as noted.",
      },
    };
  }, [load]);

  // ✅ one-page safe table
  const totalPkgs = ui.customerOrderRows.reduce((s, r) => s + Number(r.pkgs || 0), 0);
  const totalWeight = ui.customerOrderRows.reduce((s, r) => s + Number(r.weight || 0), 0);

  const MAX_BOL_ROWS = 4;
  const visibleRows = ui.customerOrderRows.slice(0, MAX_BOL_ROWS);
  const remaining = Math.max(0, ui.customerOrderRows.length - visibleRows.length);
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
const logoSrc = buildLogoSrc(ui.companyLogoUrl);
  if (loading) return <div style={{ padding: 16 }}>Loading Bill of Lading…</div>;

  if (error) {
    return (
      <div style={{ padding: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>Could not load Bill of Lading</div>
        <div style={{ opacity: 0.8 }}>{error}</div>
      </div>
    );
  }


  // from here: UI is EXACTLY your mock UI, just replaced mock -> ui
  return (
    <div className="bol-page">
      <div className="bol-actions print-hide">
        <button className="lc-btn lc-btn-outline" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <div className="bol-doc" id="bol-print-root">
<div className="bol-doc" id="bol-print-root">
  <div className="bol-header">

    {/* LEFT SIDE */}
    <div className="bol-header-left">
      {logoSrc ? (
        <img
          src={logoSrc}
          alt={ui.companyName ?? "Company Logo"}
          style={{ height: 75, maxWidth: 280, objectFit: "contain" }}
          className="bol-logo"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
      ) : null}

      <span className="bol-h1">
        {ui.companyName ?? "—"}
      </span>
    </div>

    {/* RIGHT SIDE */}
    <div className="bol-header-right">
      <div className="bol-h1">Bill of Lading</div>

      <div className="bol-meta">
        <div className="bol-meta-row">
          <span className="lc-label">Date</span>
          <span className="lc-value">{ui.bol.date}</span>
        </div>

        <div className="bol-meta-row">
          <span className="lc-label">Bill of Lading No</span>
          <span className="lc-value">{ui.bol.number}</span>
        </div>
      </div>
    </div>

  </div>
</div>

        {/* Top grid */}
        <div className="bol-top-grid">
          <div className="bol-left-stack">
            {/* Ship From (includes pickup info) */}
            <div className="bol-equal">
              <Box title="Ship From">
                <div className="bol-pad">
                  <div className="bol-strong">{ui.shipFrom.name}</div>
                  <div className="bol-text">{ui.shipFrom.address1}</div>
                  <div className="bol-text">
                    {ui.shipFrom.city}, {ui.shipFrom.province} {ui.shipFrom.postal}
                  </div>
                  <div className="bol-text">{ui.shipFrom.country}</div>

                  <div className="bol-subrow bol-subrow-4">
                    <SmallKV label="Pick Up #" value={ui.pickup.pickupNumber} />
                    <SmallKV label="Date" value={ui.pickup.date} />
                    <SmallKV label="Time" value={ui.pickup.time} />
                    <SmallKV label="Appointment" value={ui.pickup.appointment} />
                  </div>
                </div>
              </Box>
            </div>

            {/* Ship To (includes delivery info) */}
            <div className="bol-equal">
              <Box title="Ship To">
                <div className="bol-pad">
                  <div className="bol-strong">{ui.shipTo.name}</div>
                  <div className="bol-text">{ui.shipTo.address1}</div>
                  <div className="bol-text">
                    {ui.shipTo.city}, {ui.shipTo.province} {ui.shipTo.postal}
                  </div>
                  <div className="bol-text">{ui.shipTo.country}</div>

                  <div className="bol-subrow bol-subrow-4">
                    <SmallKV label="DropOff #" value={ui.delivery.dropoffNumber} />
                    <SmallKV label="Date" value={ui.delivery.date} />
                    <SmallKV label="Time" value={ui.delivery.time} />
                    <SmallKV label="Appointment" value={ui.delivery.appointment} />
                  </div>
                </div>
              </Box>
            </div>
          </div>

          {/* Right stack */}
          <div className="bol-right-stack">
            <div className="bol-box">
              <BoxTitle>Carrier Information</BoxTitle>
              <div className="bol-body bol-pad">
                <div className="bol-rows">
                  <SmallKV label="Carrier Name" value={ui.carrier.name} />
                  <SmallKV label="Permitted Equipment" value={ui.carrier.permittedEquipment} />
                  <div className="bol-rows">
                    <SmallKV label="Trailer No" value={ui.carrier.trailerNo} />
                    <SmallKV label="Seal Number(s)" value={ui.carrier.sealNumbers} />
                    <SmallKV label="SCAC" value={ui.carrier.scac} />
                    <SmallKV label="Pro No" value={ui.carrier.proNo} />
                  </div>
                </div>
              </div>
            </div>

            <div className="bol-box">
              <BoxTitle>Freight Charge Terms</BoxTitle>
              <div className="bol-body bol-pad">
                <div className="bol-terms">
                  <Check checked={ui.freightTerms.selected === "Prepaid"} label="Prepaid" />
                  <Check checked={ui.freightTerms.selected === "Collect"} label="Collect" />
                  <Check checked={ui.freightTerms.selected === "COD"} label="COD" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bill To + Special Instructions */}
        <div className="bol-mid-grid">
          <Box title="Third Party Freight Charges - Bill To">
            <div className="bol-pad">
              <div className="bol-inner-split">
                <div className="bol-inner-col">
                  <div className="bol-strong">{ui.thirdPartyBillTo.company}</div>
                  <div className="bol-text">{ui.thirdPartyBillTo.address1}</div>
                  <div className="bol-text">
                    {ui.thirdPartyBillTo.city}, {ui.thirdPartyBillTo.province} {ui.thirdPartyBillTo.postal}
                  </div>
                  <div className="bol-text">{ui.thirdPartyBillTo.country}</div>
                </div>

                <div className="bol-inner-col bol-inner-divider">
                  <div className="bol-strong bol-note">
                    The carrier may claim freight charges only from the third party, unless explicitly stated otherwise.
                  </div>
                </div>
              </div>
            </div>
          </Box>

          <Box title="Special Instructions">
            <div className="bol-pad2">
              <div className="bol-instructions-space">{ui.specialInstructions}</div>
            </div>
          </Box>
        </div>

        {/* Bottom */}
        <div className="bol-bottom">
          <div className="bol-bottom-left">
            <div className="bol-legal bol-legal-block">
              <div className="bol-legal-text">{ui.bottom.legalLeft}</div>
            </div>
            <div className="bol-legal bol-legal-block">
              <div className="bol-legal-text">{ui.bottom.legalMid}</div>
            </div>
            <div className="bol-legal bol-legal-block">
              <div className="bol-legal-text">{ui.bottom.legalRight}</div>
            </div>
          </div>

          <div className="bol-bottom-right">
            <div className="bol-minichecks">
              <div className="bol-mini-title">Trailer Loaded</div>
              <div className="bol-mini-grid">
                <Check checked={ui.bottom.trailerLoaded.byShipper} label="By Shipper" />
                <Check checked={ui.bottom.trailerLoaded.byDriver} label="By Driver" />
              </div>

              <div className="bol-mini-title">Freight Counted</div>
              <div className="bol-mini-grid">
                <Check checked={ui.bottom.freightCounted.byShipper} label="By Shipper" />
                <Check checked={ui.bottom.freightCounted.byDriverPallets} label="By Driver/Pallets said to contain" />
                <Check checked={ui.bottom.freightCounted.byDriverPieces} label="By Driver/Pieces" />
              </div>
            </div>
          </div>
        </div>

        {/* Customer Order Information table 
        <div className="bol-box">
          <BoxTitle>Customer Order Information</BoxTitle>
          <div className="bol-body">
            <div className="bol-table">
              <div className="bol-tr bol-th">
                <div>Customer Order No.</div>
                <div># Pkgs.</div>
                <div>Weight</div>
                <div>Pallet/Slip (Y/N)</div>
                <div>Additional Shipper Info</div>
              </div>

              {visibleRows.map((r, i) => (
                <div className="bol-tr" key={i}>
                  <div>{r.orderNo}</div>
                  <div>{r.pkgs}</div>
                  <div>{r.weight}</div>
                  <div>{r.palletSlip}</div>
                  <div>{r.addlInfo}</div>
                </div>
              ))}

              {remaining > 0 && (
                <div className="bol-tr bol-more">
                  <div className="bol-strong">+ {remaining} more items not shown</div>
                  <div />
                  <div />
                  <div />
                  <div />
                </div>
              )}

              {Array.from({
                length: Math.max(0, 6 - visibleRows.length - (remaining > 0 ? 1 : 0)),
              }).map((_, i) => (
                <div className="bol-tr bol-empty" key={`e-${i}`}>
                  <div>&nbsp;</div><div>&nbsp;</div><div>&nbsp;</div><div>&nbsp;</div><div>&nbsp;</div>
                </div>
              ))}

              <div className="bol-tr bol-total">
                <div className="bol-strong">Totals</div>
                <div className="bol-strong">{totalPkgs}</div>
                <div className="bol-strong">{totalWeight}</div>
                <div />
                <div />
              </div>
            </div>
          </div>
        </div>*/}

        {/* Signatures */}
        <div className="bol-sign">
          <div className="bol-sign-grid-3">
            <div className="bol-sign-cell">
              <div className="lc-label">Shipper Signature</div>
              <div className="bol-line" />
              <div className="lc-label bol-date-label">Date</div>
              <div className="bol-line bol-line-date" />
            </div>

            <div className="bol-sign-cell">
              <div className="lc-label">Carrier Signature</div>
              <div className="bol-line" />
              <div className="lc-label bol-date-label">Date</div>
              <div className="bol-line bol-line-date" />
            </div>

            <div className="bol-sign-cell">
              <div className="lc-label">Receiver Signature</div>
              <div className="bol-line" />
              <div className="lc-label bol-date-label">Date</div>
              <div className="bol-line bol-line-date" />
            </div>
          </div>
        </div>

        <div className="bol-footer">Powered by Navinside Ai</div>
      </div>
    </div>
  );
}
