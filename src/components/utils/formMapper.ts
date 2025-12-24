// formMapper.ts
export default function mapLoadToForm(load: any): any {
  if (!load) return { ...INITIAL_FORM };

  return {
    status: load.status || "Quoting",
    trackingNumber: load.trackingNumber || "",
    purchaseOrder: load.purchaseOrder || "",
    
    // Client
    clientId: load.client?.id || null,
    
    // Shipper (pickup)
    shipperId: load.pickup?.id || null,
    shipperCompanyName: load.pickup?.companyName || load.pickup?.name || "",
    shipperContact: load.pickup?.contact || "",
    shipperEmail: load.pickup?.email || "",
    shipperPhoneNumber: load.pickup?.phoneNumber || load.pickup?.number || "",
    shipperAddress: load.pickup?.address || "",
    shipperCity: load.pickup?.city || "",
    shipperPostalCode: load.pickup?.postalCode || "",
    shipperProvince: load.pickup?.province || "",
    shipperCountry: load.pickup?.country || "",
    
    // Consignee (delivery)
    consigneeId: load.delivery?.id || null,
    consigneeCompanyName: load.delivery?.companyName || load.delivery?.name || "",
    consigneeContact: load.delivery?.contact || "",
    consigneeEmail: load.delivery?.email || "",
    consigneePhoneNumber: load.delivery?.phoneNumber || load.delivery?.number || "",
    consigneeAddress: load.delivery?.address || "",
    consigneeCity: load.delivery?.city || "",
    consigneePostalCode: load.delivery?.postalCode || "",
    consigneeProvince: load.delivery?.province || "",
    consigneeCountry: load.delivery?.country || "",
    
    // Equipment
    equipmentIds: (load.equipments || []).map((e: any) => e.id),
    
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
    
    // Money
    price: String(load.price || 0),
    cost: String(load.cost || 0),
    totalPrice: String(load.totalPrice || 0),
    totalCost: String(load.totalCost || 0),
    profit: String(load.profit || 0),
    profitPourcentage: String(load.profitPourcentage || 0),
    
    // Carrier
    carrierId: load.carrier?.id || null,
    carrierCompanyName: load.carrier?.companyName || load.carrier?.name || "",
    carrierDispatcher: load.carrier?.dispatcher || "",
    carrierEmail: load.carrier?.email || "",
    carrierAddress: load.carrier?.address || "",
    carrierCompanyNumber: load.carrier?.companyNumber || "",
    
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