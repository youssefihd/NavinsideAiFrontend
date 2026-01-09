import React from "react";

/**
 * PRINT-FIRST: single-page Load Confirmation (English only)
 * - No app layout wrapper (so Sidebar/Navbar won’t print)
 * - Compact typography + dense grid so it fits on ONE page
 * - Logo from /public/nv1.png => "/nv1.png"
 */

type YesNo = "Yes" | "No";

const mock = {
  brokerCompany: {
    name: "Navinside AI Logistics Inc.",
    logoSrc: "/navinside-full.jpg",
  },

  load: {
    id: "708820",
    quantity: 12,
    pickupNumber: "PU-RPB6CE",
    dropoffNumber: "DO-5LG5FC",
    loadType: "LTL",
    equipment: "FLATBED",
    weight: "18,500 lb",
    price: 1200.0,
    additionalCharges: 37.32,
  },

  carrier: {
    name: "CLENCY",
    contactName: "Youssef Ihdouka",
    contactEmail: "youssef.ihdouka@clencylogistics.ca",
  },

  pickup: {
    name: "ENSET Warehouse",
    addressLine: "Résidence Al Morjane n° 109 Almansouria, Quebec, Canada",
    contact: "enset - +212684875005",
    date: "2025-10-16",
    time: "02:02",
    appointment: "Yes" as YesNo,
  },

  delivery: {
    name: "ENSET Receiving",
    addressLine: "Résidence Al Morjane n° 109 Almansouria, Ontario, Canada",
    contact: "enset - +212684875005",
    date: "2025-10-19",
    time: "08:00 - 15:30",
    appointment: "Yes" as YesNo,
  },

  signatures: {
    signedByUser: "User 1",
    userCompanyName: "Navinside AI Logistics Inc.",
    carrierRepName: "Youssef Ihdouka",
    carrierCompanyName: "CLENCY",
  },
};

function Field({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="lc-label">{label}</div>
      <div className="lc-value">{value}</div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="lc-section">
      <div className="lc-section-title">{title}</div>
      <div className="lc-section-body">{children}</div>
    </div>
  );
}

export default function LoadConfirmation() {
  const totalPrice = (
    Number(mock.load.price) + Number(mock.load.additionalCharges)
  ).toFixed(2);

  return (
    <div className="lc-page">
      {/* Top actions (hidden in print) */}
      <div className="lc-actions print-hide">
        <button
          className="lc-btn lc-btn-outline"
          onClick={() => window.print()}
        >
          Print / Save PDF
        </button>
      </div>

      {/* Document */}
      <div className="lc-doc" id="lc-print-root">

                    {/* Header */}
                    <div className="lc-header">
                     <div
                className="lc-header-logo"
                style={{
                flex: "30 0 60%",
                display: "flex",
                alignItems: "center",
                gap: "5px",
                }}
            >
                <img src={mock.brokerCompany.logoSrc} alt="Company logo" className="lc-logo" />
                <span className="lc-brand-name">{mock.brokerCompany.name}</span>
            </div>

            <div
                className="lc-header-title"
                style={{
                flex: "20 0 0%",
                textAlign: "right",
                }}
            >
                <div className="lc-title">Load Confirmation</div>
                <div className="lc-subtitle">
                <span className="lc-pill">{mock.load.id}</span>
                </div>
            </div>
            </div>

        {/* Grid content */}
        <div className="lc-grid">
          {/* General Information */}
          <Section title="General Information">
            <div className="lc-fields lc-fields-2">
              <Field label="Drop Off Number" value={mock.load.dropoffNumber} />
              <Field label="Pick Up Number" value={mock.load.pickupNumber} />
              <Field label="Weight" value={mock.load.weight} />
              <Field label="Quantity" value={mock.load.quantity} />
              <Field label="Load Type" value={mock.load.loadType} />
              <Field label="Equipment" value={mock.load.equipment} />
              <Field label="Commodity" value={`Wood`} />
              <Field
                label="Payment Type"
                value={`COD - Collect on Delivery`}
              />
            </div>
          </Section>

          {/* Carrier + Total */}
          <div className="lc-row lc-row-2">
            <Section title="Carrier">
              <div className="lc-fields lc-fields-1">
                <Field label="Carrier Name" value={mock.carrier.name} />
              </div>
            </Section>

            <Section title="Pricing Summary">
              <div className="lc-fields lc-fields-2">
                <Field
                  label="Additional Charges"
                  value={`$${mock.load.additionalCharges.toFixed(2)}`}
                />
                <Field label="Total Price" value={<span className="lc-total">${totalPrice}</span>} />
              </div>
            </Section>
          </div>

          {/* Pickup + Delivery side-by-side */}
          <div className="lc-row lc-row-2">
            <Section title="Pick Up">
              <div className="lc-fields lc-fields-1">
                <Field label="Location" value={mock.pickup.name} />
                <Field label="Address" value={mock.pickup.addressLine} />
                <Field label="Contact" value={mock.delivery.contact} />
                <Field label="Phone" value={"514 - 142 -2334"} />
                <Field label="Email" value={"navinside@ai.com"} />
              </div>

              <div className="lc-mini lc-fields lc-fields-3">
                <Field label="Date" value={mock.pickup.date} />
                <Field label="Time" value={mock.pickup.time} />
                <Field label="Appointment" value={mock.pickup.appointment} />
              </div>
            </Section>

            <Section title="Delivery">
              <div className="lc-fields lc-fields-1">
                <Field label="Location" value={mock.delivery.name} />
                <Field label="Address" value={mock.delivery.addressLine} />
                <Field label="Contact" value={mock.delivery.contact} />
                <Field label="Phone" value={"514 - 142 -2334"} />
                <Field label="Email" value={"navinside@ai.com"} />
              </div>

              <div className="lc-mini lc-fields lc-fields-3">
                <Field label="Date" value={mock.delivery.date} />
                <Field label="Time" value={mock.delivery.time} />
                <Field label="Appointment" value={mock.delivery.appointment} />
              </div>
            </Section>
          </div>

          {/* Signature / agreement line */}
          <Section title="Agreement & Sign-off">
            <div className="lc-sign">
              <div className="lc-sign-line">
                Contract signed and agreed by{" "}
                <span className="lc-strong">
                  {mock.signatures.signedByUser} at {mock.signatures.userCompanyName}
                </span>
              </div>
              <div className="lc-sign-line">
                Authorized Carrier Representative{" "}
                <span className="lc-strong">
                  {mock.signatures.carrierRepName} at {mock.signatures.carrierCompanyName}
                </span>
              </div>

              <div className="lc-sign-boxes">
                <div className="lc-sign-box">
                  <div className="lc-label">Broker Signature</div>
                  <div className="lc-signature-line" />
                  <div className="lc-hint">Name / Date</div>
                </div>
                <div className="lc-sign-box">
                  <div className="lc-label">Carrier Signature</div>
                  <div className="lc-signature-line" />
                  <div className="lc-hint">Name / Date</div>
                </div>
              </div>
            </div>
          </Section>
        </div>

        {/* Footer tiny */}
        <div className="lc-footer">
          Powered by Navinside Ai
        </div>
      </div>
    </div>
  );
}
