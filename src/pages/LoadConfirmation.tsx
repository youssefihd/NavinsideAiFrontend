import React from "react";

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

  clientId: number | null;
  clientCompanyName: string | null;
  clientContact: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientAddress: string | null;

  carrierId: number | null;
  carrierCompanyName: string | null;
  carrierContactName: string | null;
  carrierEmail: string | null;
  carrierAddress: string | null;
  carrierCompanyNumber: string | null;
  carrierRating: number;

  shipperId: number | null;
  shipperCompanyName: string | null;
  shipperContact: string | null;
  shipperEmail: string | null;
  shipperPhoneNumber: string | null;
  shipperAddress: string | null;
  shipperCity: string | null;
  shipperPostalCode: string | null;
  shipperProvince: string | null;
  shipperCountry: string | null;

  consigneeId: number | null;
  consigneeCompanyName: string | null;
  consigneeContact: string | null;
  consigneeEmail: string | null;
  consigneePhoneNumber: string | null;
  consigneeAddress: string | null;
  consigneeCity: string | null;
  consigneePostalCode: string | null;
  consigneeProvince: string | null;
  consigneeCountry: string | null;

  dispatcherId: number | null;
  accountManagerId: number | null;
userFullName: string | null;
  equipmentIds: number[];

  additionalCharges: AdditionalCharge[];
companyLogoUrl?: string | null;
companyName?: string | null;
  totalPrice: number;
  totalCost: number;
  profit: number;
  profitPourcentage: string;
};

type LoadConfirmationProps = {
  data: LoadData; // now strongly typed to your shape
};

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




function formatMoney(n: number | null | undefined) {
  return `$${Number(n ?? 0).toFixed(2)}`;
}

function joinAddress(parts: Array<string | null | undefined>) {
  const cleaned = parts.map((p) => (p ?? "").trim()).filter(Boolean);
  return cleaned.length ? cleaned.join(", ") : "—";
}

export default function LoadConfirmation({ data }: LoadConfirmationProps) {
  const priceChargesTotal = (data.additionalCharges ?? [])
    .filter((c) => c.type === "price")
    .reduce((sum, c) => sum + Number(c.amount ?? 0), 0);

  const costChargesTotal = (data.additionalCharges ?? [])
    .filter((c) => c.type === "cost")
    .reduce((sum, c) => sum + Number(c.amount ?? 0), 0);

  // Prefer backend totals if provided.
  const totalPrice = Number(data.totalPrice ?? data.price ?? 0).toFixed(2);
  const totalCost = Number(data.totalCost ?? data.cost ?? 0).toFixed(2);
const logoSrc = buildLogoSrc(data.companyLogoUrl);

  return (
    <div className="lc-page">
      <div className="lc-actions print-hide">
        <button className="lc-btn lc-btn-outline" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <div className="lc-doc" id="lc-print-root">
        <div className="lc-header">
<div className="lc-header">
  <div className="lc-brand">
    {logoSrc ? (
      <img
        src={logoSrc}
        alt={data.companyName ?? "Company Logo"}
        className="lc-logo"
        onError={(e) => {
          console.log("LOGO FAILED", (data.companyLogoUrl ?? "").slice(0, 60));
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    ) : null}

    <div className="lc-brand-text">
      <div className="lc-title">{data.companyName ?? "Load Confirmation"}</div>
    </div>
  </div>

   
</div>


           <div className="lc-header-title" style={{ flex: "20 0 0%", textAlign: "right" }}>
            <div className="lc-title">Load Confirmation</div>
            <div className="lc-subtitle">
              <span className="lc-pill">#{data.id}</span>
            </div>
          </div>
        </div>

        <div className="lc-grid">
          <Section title="General Information">
            <div className="lc-fields lc-fields-2">
              <Field label="Drop Off Number" value={data.dropoffNumber ?? "—"} />
              <Field label="Pick Up Number" value={data.pickupNumber ?? "—"} />

              <Field label="Tracking Number" value={data.trackingNumber ?? "—"} />
              <Field label="Purchase Order" value={data.purchaseOrder ?? "—"} />

              <Field label="Weight" value={data.weight ?? "—"} />
              <Field label="Quantity" value={data.quantity ?? "—"} />

              <Field label="Shipment Type" value={data.type ?? "—"} />
              <Field label="Status" value={data.status ?? "—"} />

              <Field label="Pickup Date" value={data.pickupDate ?? "—"} />
              <Field label="Delivery Date" value={data.deliveryDate ?? "—"} />

              <Field label="Shipping Hours" value={data.shippingHours ?? "—"} />
              <Field label="Receiving Hours" value={data.receivingHours ?? "—"} />

              <Field label="COD Type" value={data.codType ?? "—"} />
              <Field label="Additional Info" value={data.additionalInformation ?? "—"} />
            </div>
          </Section>

          <div className="lc-row lc-row-2">
            <Section title="Carrier">
              <div className="lc-fields">
                <Field label="Carrier ID" value={data.carrierId ?? "—"} />
                <Field label="Carrier Company" value={data.carrierCompanyName ?? "—"} />
                <Field label="Dispatcher" value={data.carrierContactName ?? "—"} />
                <Field label="Email" value={data.carrierEmail ?? "—"} />
                <Field label="Phone" value={data.carrierCompanyNumber ?? "—"} />
                <Field label="Address" value={data.carrierAddress ?? "—"} />              </div>
            </Section>

            <Section title="Pricing Summary">
              <div className="lc-fields lc-fields-2">
                <Field label="Base Price" value={formatMoney(data.price)} />
                <Field label="Base Cost" value={formatMoney(data.cost)} />

                <Field label="Price Charges" value={formatMoney(priceChargesTotal)} />
                <Field label="Cost Charges" value={formatMoney(costChargesTotal)} />

                <Field label="Total Cost" value={formatMoney(Number(totalCost))} />
                <Field label="Total Price" value={<span className="lc-total">{`$${totalPrice}`}</span>} />

                <Field label="Profit" value={formatMoney(data.profit)} />
                <Field label="Profit %" value={data.profitPourcentage ?? "—"} />
              </div>

              {(data.additionalCharges?.length ?? 0) > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div className="lc-label" style={{ marginBottom: 6 }}>
                    Additional Charges
                  </div>
                  <div className="lc-fields lc-fields-1">
                    {data.additionalCharges.map((c) => (
                      <Field
                        key={c.id}
                        label={`${c.name} (${c.type})`}
                        value={formatMoney(c.amount)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </Section>
          </div>

          <div className="lc-row lc-row-2">
            <Section title="Pick Up (Shipper)">
              <div className="lc-fields lc-fields-1">
                <Field label="Company" value={data.shipperCompanyName ?? "—"} />
                <Field label="Contact" value={data.shipperContact ?? "—"} />
                <Field label="Phone" value={data.shipperPhoneNumber ?? "—"} />
                <Field label="Email" value={data.shipperEmail ?? "—"} />
                <Field
                  label="Address"
                  value={joinAddress([
                    data.shipperAddress,
                    data.shipperCity,
                    data.shipperProvince,
                    data.shipperPostalCode,
                    data.shipperCountry,
                  ])}
                />
              </div>

              <div className="lc-mini lc-fields lc-fields-3">
                <Field label="Pickup Date" value={data.pickupDate ?? "—"} />
                <Field label="Shipping Hours" value={data.shippingHours ?? "—"} />
                <Field label="Pickup #" value={data.pickupNumber ?? "—"} />
              </div>
            </Section>

            <Section title="Delivery (Consignee)">
              <div className="lc-fields lc-fields-1">
                <Field label="Company" value={data.consigneeCompanyName ?? "—"} />
                <Field label="Contact" value={data.consigneeContact ?? "—"} />
                <Field label="Phone" value={data.consigneePhoneNumber ?? "—"} />
                <Field label="Email" value={data.consigneeEmail ?? "—"} />
                <Field
                  label="Address"
                  value={joinAddress([
                    data.consigneeAddress,
                    data.consigneeCity,
                    data.consigneeProvince,
                    data.consigneePostalCode,
                    data.consigneeCountry,
                  ])}
                />
              </div>

              <div className="lc-mini lc-fields lc-fields-3">
                <Field label="Delivery Date" value={data.deliveryDate ?? "—"} />
                <Field label="Receiving Hours" value={data.receivingHours ?? "—"} />
                <Field label="Dropoff #" value={data.dropoffNumber ?? "—"} />
              </div>
            </Section>
          </div>

          <Section title="Client">
            <div className="lc-fields lc-fields-2">
              <Field label="Company" value={data.clientCompanyName ?? "—"} />
              <Field label="Contact" value={data.clientContact ?? "—"} />
              <Field label="Email" value={data.clientEmail ?? "—"} />
              <Field label="Phone" value={data.clientPhone ?? "—"} />
              <Field label="Address" value={data.clientAddress ?? "—"} />
            </div>
          </Section>

          <Section title="Agreement & Sign-off">
            <div className="lc-sign">
              <div className="lc-sign-line">
                Contract signed and agreed by <span className="lc-strong"> <Field value={data.userFullName ?? "—"} /></span>
              </div>
              <div className="lc-sign-line">
                Authorized Carrier Representative <span className="lc-strong"> <Field value={data.carrierContactName ?? "—"} /></span>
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
            <div className="lc-footer">A Confirmation of the shipment by email equals an official signature.</div>
          </Section>
        </div>

        <div className="lc-footer">Powered by Navinside Ai</div>
      </div>
    </div>
  );
}
