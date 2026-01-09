import React from "react";

/**
 * PRINT-FIRST: Bill of Lading (single-page)
 * Updates requested:
 * - Pickup info goes inside Ship From
 * - Delivery info goes inside Ship To
 * - Special Instructions spans FULL width (same “length” area as pickup+delivery used to)
 * - Signatures: Shipper / Carrier / Receiver (each with date line)
 * - Customer Order Information is dynamic but MUST always stay 1 page:
 *   -> limit visible rows + show “+ N more items not shown”
 */

type FreightTerms = "Prepaid" | "Collect" | "COD";
type YesNo = "Yes" | "No";

const mock = {
  brokerCompany: {
    name: "Navinside AI Logistics Inc.",
    logoSrc: "/nv1.png",
  },

  bol: {
    date: "8-January-2026",
    number: "BOL-708820",
    fobFromShipFrom: true,
    fobFromShipTo: false,
    barcodeTop: "CARRIER INFORMATION",
  },

  carrier: {
    name: "CLENCY",
    trailerNo: "TR-8821",
    sealNumbers: "SEAL-11, SEAL-12",
    scac: "CLCY",
    proNo: "PRO-99021",
    permittedEquipment: "FLATBED",
  },

  shipFrom: {
    name: "ENSET Warehouse",
    address1: "Résidence Al Morjane n° 109 Almansouria",
    city: "Montreal",
    province: "QC",
    postal: "H3G 2M2",
    country: "Canada",
  },

  shipTo: {
    name: "ENSET Receiving",
    address1: "Résidence Al Morjane n° 109 Almansouria",
    city: "Toronto",
    province: "ON",
    postal: "M5V 2T6",
    country: "Canada",
  },

  thirdPartyBillTo: {
    company: "Clency Logistics",
    address1: "617-10350 Av Bois De Boulogne",
    city: "Montreal",
    province: "QC",
    postal: "H4N 1L2",
    country: "Canada",
  },

  freightTerms: {
    selected: "Collect" as FreightTerms,
  },

  pickup: {
    pickupNumber: "PU-RPB6CE",
    date: "2025-10-16",
    time: "02:02",
    appointment: "Yes" as YesNo,
  },

  delivery: {
    dropoffNumber: "DO-5LG5FC",
    date: "2025-10-19",
    time: "08:00 - 15:30",
    appointment: "Yes" as YesNo,
  },

  specialInstructions:
    "For security purposes, driver must match all information for Pick Up & Delivery. One transfer is allowed.",

  customerOrderRows: [
    { orderNo: "ORD-1001", pkgs: 6, weight: 8500, palletSlip: "Y", addlInfo: "Wood" },
    { orderNo: "ORD-1002", pkgs: 6, weight: 10000, palletSlip: "Y", addlInfo: "Wood" },
    // Add more rows here to test overflow behavior
    // { orderNo: "ORD-1003", pkgs: 2, weight: 400, palletSlip: "N", addlInfo: "Boxes" },
    // { orderNo: "ORD-1004", pkgs: 1, weight: 220, palletSlip: "N", addlInfo: "Machinery" },
    // { orderNo: "ORD-1005", pkgs: 3, weight: 1200, palletSlip: "Y", addlInfo: "Parts" },
  ],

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

export default function BillofLading() {
  const totalPkgs = mock.customerOrderRows.reduce((s, r) => s + Number(r.pkgs || 0), 0);
  const totalWeight = mock.customerOrderRows.reduce((s, r) => s + Number(r.weight || 0), 0);

  // ✅ One-page guarantee: limit how many dynamic rows we show on the PDF
  const MAX_BOL_ROWS = 4;
  const visibleRows = mock.customerOrderRows.slice(0, MAX_BOL_ROWS);
  const remaining = Math.max(0, mock.customerOrderRows.length - visibleRows.length);

  return (
    <div className="bol-page">
      <div className="bol-actions print-hide">
        <button className="lc-btn lc-btn-outline" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <div className="bol-doc" id="bol-print-root">
        {/* Header */}
        <div className="bol-header">
          <div className="bol-header-left" style={{ width: "70%" }}>
            <img src={mock.brokerCompany.logoSrc} alt="Company logo" className="lc-logo" />
            <div className="lc-brand-name">{mock.brokerCompany.name}</div>
          </div>

          <div className="bol-header-right" style={{ width: "20%" }}>
            <div className="bol-h1">Bill of Lading</div>
            <div className="bol-meta">
              <div className="bol-meta-row">
          <span className="lc-label">Date</span>
          <span className="lc-value">{mock.bol.date}</span>
              </div>
              <div className="bol-meta-row">
          <span className="lc-label">Bill of Lading No</span>
          <span className="lc-value">{mock.bol.number}</span>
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
                  <div className="bol-strong">{mock.shipFrom.name}</div>
                  <div className="bol-text">{mock.shipFrom.address1}</div>
                  <div className="bol-text">
                    {mock.shipFrom.city}, {mock.shipFrom.province} {mock.shipFrom.postal}
                  </div>
                  <div className="bol-text">{mock.shipFrom.country}</div>

                  <div className="bol-subrow bol-subrow-4">
                    <SmallKV label="Pick Up #" value={mock.pickup.pickupNumber} />
                    <SmallKV label="Date" value={mock.pickup.date} />
                    <SmallKV label="Time" value={mock.pickup.time} />
                    <SmallKV label="Appointment" value={mock.pickup.appointment} />
                  </div>
                </div>
              </Box>
            </div>

            {/* Ship To (includes delivery info) */}
            <div className="bol-equal">
              <Box title="Ship To">
                <div className="bol-pad">
                  <div className="bol-strong">{mock.shipTo.name}</div>
                  <div className="bol-text">{mock.shipTo.address1}</div>
                  <div className="bol-text">
                    {mock.shipTo.city}, {mock.shipTo.province} {mock.shipTo.postal}
                  </div>
                  <div className="bol-text">{mock.shipTo.country}</div>

                  <div className="bol-subrow bol-subrow-4">
                    <SmallKV label="DropOff #" value={mock.delivery.dropoffNumber} />
                    <SmallKV label="Date" value={mock.delivery.date} />
                    <SmallKV label="Time" value={mock.delivery.time} />
                    <SmallKV label="Appointment" value={mock.delivery.appointment} />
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
                  <SmallKV label="Carrier Name" value={mock.carrier.name} />
                  <SmallKV label="Permitted Equipment" value={mock.carrier.permittedEquipment} />
                      <div className="bol-rows">
                  <SmallKV label="Trailer No" value={mock.carrier.trailerNo} />
                  <SmallKV label="Seal Number(s)" value={mock.carrier.sealNumbers} />
                  <SmallKV label="SCAC" value={mock.carrier.scac} />
                  <SmallKV label="Pro No" value={mock.carrier.proNo} />
                </div>
                </div>
              </div>
            </div>



            <div className="bol-box">
              <BoxTitle>Freight Charge Terms</BoxTitle>
              <div className="bol-body bol-pad">
                <div className="bol-terms">
                  <Check checked={mock.freightTerms.selected === "Prepaid"} label="Prepaid" />
                  <Check checked={mock.freightTerms.selected === "Collect"} label="Collect" />
                  <Check checked={mock.freightTerms.selected === "COD"} label="COD" />
                </div>
              </div>
            </div>
          </div>
        </div>

{/* Bill To + Special Instructions */}
<div className="bol-mid-grid">
  {/* Third Party Freight Charges - Bill To (split into 2) */}
  <Box title="Third Party Freight Charges - Bill To">
    <div className="bol-pad">
      <div className="bol-inner-split">
        {/* LEFT half */}
        <div className="bol-inner-col">
          <div className="bol-strong">{mock.thirdPartyBillTo.company}</div>
          <div className="bol-text">{mock.thirdPartyBillTo.address1}</div>
          <div className="bol-text">
            {mock.thirdPartyBillTo.city}, {mock.thirdPartyBillTo.province} {mock.thirdPartyBillTo.postal}
          </div>
          <div className="bol-text">{mock.thirdPartyBillTo.country}</div>
        </div>

        {/* RIGHT half */}
        <div className="bol-inner-col bol-inner-divider">
          <div className="bol-strong bol-note">
            The carrier may claim freight charges only from the third party, unless explicitly stated otherwise.
          </div>
        </div>
      </div>
    </div>
  </Box>

  {/* Special Instructions (same row, right side) */}
  <Box title="Special Instructions">
    <div className="bol-pad2">
      <div className="bol-instructions-space" />
    </div>
  </Box>
</div>

{/* Bottom: legal + trailer loaded / freight counted (MUST be outside bol-mid-grid) */}
<div className="bol-bottom">
  <div className="bol-bottom-left">
    <div className="bol-legal bol-legal-block">
      <div className="bol-legal-text">{mock.bottom.legalLeft}</div>
    </div>
    <div className="bol-legal bol-legal-block">
      <div className="bol-legal-text">{mock.bottom.legalMid}</div>
    </div>
    <div className="bol-legal bol-legal-block">
      <div className="bol-legal-text">{mock.bottom.legalRight}</div>
    </div>
  </div>

  <div className="bol-bottom-right">
    <div className="bol-minichecks">
      <div className="bol-mini-title">Trailer Loaded</div>
      <div className="bol-mini-grid">
        <Check checked={mock.bottom.trailerLoaded.byShipper} label="By Shipper" />
        <Check checked={mock.bottom.trailerLoaded.byDriver} label="By Driver" />
      </div>

      <div className="bol-mini-title">Freight Counted</div>
      <div className="bol-mini-grid">
        <Check checked={mock.bottom.freightCounted.byShipper} label="By Shipper" />
        <Check checked={mock.bottom.freightCounted.byDriverPallets} label="By Driver/Pallets said to contain" />
        <Check checked={mock.bottom.freightCounted.byDriverPieces} label="By Driver/Pieces" />
      </div>
    </div>
  </div>
</div>


        {/* Customer Order Information table (one-page safe) */}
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

              {/* filler rows to keep stable height */}
              {Array.from({ length: Math.max(0, 6 - visibleRows.length - (remaining > 0 ? 1 : 0)) }).map((_, i) => (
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
        </div>


        {/* Signatures: Shipper / Carrier / Receiver */}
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
