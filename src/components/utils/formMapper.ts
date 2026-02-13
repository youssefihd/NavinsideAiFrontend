// formMapper.ts
export default function mapLoadToForm(load: any): any {
  if (!load) return { ...INITIAL_FORM };

  return {
    status: load.status || "Quoting",
    trackingNumber: load.trackingNumber || "",
    purchaseOrder: load.purchaseOrder || "",
    
    // Client
       // Money
    price: String(load.price ?? "0"),
    cost: String(load.cost ?? "0"),
    totalPrice: String(load.totalPrice ?? "0"),
    totalCost: String(load.totalCost ?? "0"),
    profit: String(load.profit ?? "0"),
    profitPourcentage: String(load.profitPourcentage ?? "0"),

    // ✅ Client (IMPORTANT)
    clientId: load.clientId ?? null,
    clientName: load.clientCompanyName ?? "",   // ✅ FIX (backend uses clientCompanyName)

    // ✅ Shipper
    shipperId: load.shipperId ?? null,
    shipperCompanyName: load.shipperCompanyName ?? "",
    shipperContact: load.shipperContact ?? "",
    shipperEmail: load.shipperEmail ?? "",
    shipperPhoneNumber: load.shipperPhoneNumber ?? "",
    shipperAddress: load.shipperAddress ?? "",
    shipperCity: load.shipperCity ?? "",
    shipperPostalCode: load.shipperPostalCode ?? "",
    shipperProvince: load.shipperProvince ?? "",
    shipperCountry: load.shipperCountry ?? "",

    // ✅ Consignee
    consigneeId: load.consigneeId ?? null,
    consigneeCompanyName: load.consigneeCompanyName ?? "",
    consigneeContact: load.consigneeContact ?? "",
    consigneeEmail: load.consigneeEmail ?? "",
    consigneePhoneNumber: load.consigneePhoneNumber ?? "",
    consigneeAddress: load.consigneeAddress ?? "",
    consigneeCity: load.consigneeCity ?? "",
    consigneePostalCode: load.consigneePostalCode ?? "",
    consigneeProvince: load.consigneeProvince ?? "",
    consigneeCountry: load.consigneeCountry ?? "",

    // ✅ Carrier
    carrierId: load.carrierId ?? null,
    carrierCompanyName: load.carrierCompanyName ?? "",
    carrierDispatcher: load.carrierDispatcher ?? "",
    carrierEmail: load.carrierEmail ?? "",
    carrierAddress: load.carrierAddress ?? "",
    carrierCompanyNumber: load.carrierCompanyNumber ?? "",
    carrierContactName: load.carrierContactName ?? "",

    // ✅ Equipment
    equipmentIds: Array.isArray(load.equipmentIds) ? load.equipmentIds : [],
    // Load meta
    type: load.type || "",
    loadType: load.loadType || "",
    dimensions: load.dimensions || "",
    quantity: load.quantity || "",
    weight: load.weight || "",
    
    // Dates
    pickupDate: load.pickupDate ? new Date(load.pickupDate) : null,
    deliveryDate: load.deliveryDate ? new Date(load.deliveryDate) : null,
    shippingHours: load.shippingHours || "",
    receivingHours: load.receivingHours || "",
    startShippingHours: load.startShippingHours || "",
    endShippingHours: load.endShippingHours || "",
    startReceivingHours: load.startReceivingHours || "",
    endReceivingHours: load.endReceivingHours || "",
    
    
    // Assignments
    dispatcherId: load.dispatcher?.id || null,
    accountManagerId: load.accountManager?.id || null,
    
    // Other
    appointment: load.appointment || "",
    codType: load.codType || "COLLECT",
    additionalInformation: load.additionalInformation || "",
    additionalShipper: load.additionalShipper || "",
    rating: load.rating || 0,
    
    // Generated numbers
    pickupNumber: load.pickupNumber || "",
    dropoffNumber: load.dropoffNumber || "",
    
    // Freight items - needs to be reconstructed from dimensions/weight/quantity
    freightItems: load.freightItems || [],
  };
}