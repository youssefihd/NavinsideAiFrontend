// src/mocks/mimic.tsx
// PURPOSE: Centralized mock data for Navinside AI frontend
// NOTE: Replace gradually with real API responses

/* =========================
   TYPES
========================= */

export type Company = {
  id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  accountingEmail: string;
};

export type Contact = {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  phone?: string;
};

export type LoadDocumentType = "INVOICE" | "POD" | "BOL" | "RATE_CONFIRMATION";

export type LoadDocument = {
  id: string;
  type: LoadDocumentType;
  uploadedAt: string;
};

export type Load = {
  id: string;
  shipper: string;
  consignee: string;
  pickupDate: string;
  deliveryDate: string;
  status: "DELIVERED" | "IN_TRANSIT" | "DELAYED";
  revenue: number;
  cost: number;
  profit: number;
  documents: LoadDocument[];
};

export type PartnerRating = {
  score: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string;
};

export type Partner = {
  id: string;
  company: Company;
  contacts: Contact[];
  ratingHistory: PartnerRating[];
  loads: Load[];
};

export type AccountingSummary = {
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  unpaidInvoices: number;
};

/* =========================
   MOCK DATA
========================= */

// ---- NAVINSIDE CORE COMPANY ----
export const navinsideCompany: Company = {
  id: "navinside-001",
  name: "Navinside AI",
  address: "CFC Tower, Sidi Maârouf",
  city: "Casablanca",
  country: "Morocco",
  accountingEmail: "accounting@navinside.ai",
};

// ---- PARTNERS / CLIENTS ----
export const partners: Partner[] = [
  {
    id: "partner-001",
    company: {
      id: "company-3pl-001",
      name: "Atlas Freight Solutions",
      address: "123 Logistics Park",
      city: "Tangier",
      country: "Morocco",
      accountingEmail: "ar@atlasfreight.ma",
    },
    contacts: [
      {
        id: "contact-001",
        firstName: "Youssef",
        lastName: "El Amrani",
        role: "Head of Operations",
        email: "youssef@atlasfreight.ma",
        phone: "+212600000001",
      },
      {
        id: "contact-002",
        firstName: "Sara",
        lastName: "Bennani",
        role: "Accounting",
        email: "sara@atlasfreight.ma",
      },
    ],
    ratingHistory: [
      {
        score: 5,
        comment: "Very reliable, fast confirmations, clean paperwork.",
        createdAt: "2025-12-02",
      },
      {
        score: 4,
        comment: "Minor delay but communicated early.",
        createdAt: "2025-11-18",
      },
    ],
    loads: [
      {
        id: "LOAD-1001",
        shipper: "Renault Morocco",
        consignee: "Valencia Auto Hub",
        pickupDate: "2025-11-10",
        deliveryDate: "2025-11-13",
        status: "DELIVERED",
        revenue: 4200,
        cost: 3500,
        profit: 700,
        documents: [
          {
            id: "doc-001",
            type: "INVOICE",
            uploadedAt: "2025-11-14",
          },
          {
            id: "doc-002",
            type: "POD",
            uploadedAt: "2025-11-13",
          },
          {
            id: "doc-003",
            type: "BOL",
            uploadedAt: "2025-11-10",
          },
        ],
      },
      {
        id: "LOAD-1002",
        shipper: "Decathlon Warehouse",
        consignee: "Madrid DC",
        pickupDate: "2025-12-01",
        deliveryDate: "2025-12-04",
        status: "DELIVERED",
        revenue: 3100,
        cost: 2600,
        profit: 500,
        documents: [
          {
            id: "doc-004",
            type: "INVOICE",
            uploadedAt: "2025-12-05",
          },
          {
            id: "doc-005",
            type: "RATE_CONFIRMATION",
            uploadedAt: "2025-12-01",
          },
        ],
      },
    ],
  },

  {
    id: "partner-002",
    company: {
      id: "company-3pl-002",
      name: "BlueWave Logistics",
      address: "Zona Franca",
      city: "Barcelona",
      country: "Spain",
      accountingEmail: "finance@bluewavelogistics.es",
    },
    contacts: [
      {
        id: "contact-003",
        firstName: "Carlos",
        lastName: "Mendez",
        role: "Founder",
        email: "carlos@bluewavelogistics.es",
      },
    ],
    ratingHistory: [
      {
        score: 3,
        comment: "Slow response, paperwork comes late.",
        createdAt: "2025-12-10",
      },
    ],
    loads: [
      {
        id: "LOAD-2001",
        shipper: "IKEA Supplier Hub",
        consignee: "Marseille Crossdock",
        pickupDate: "2025-12-15",
        deliveryDate: "2025-12-18",
        status: "IN_TRANSIT",
        revenue: 5200,
        cost: 4700,
        profit: 500,
        documents: [],
      },
    ],
  },
];

// ---- ACCOUNTING SUMMARY (GLOBAL) ----
export const accountingSummary: AccountingSummary = {
  totalRevenue: partners
    .flatMap((p) => p.loads)
    .reduce((sum, l) => sum + l.revenue, 0),

  totalCost: partners
    .flatMap((p) => p.loads)
    .reduce((sum, l) => sum + l.cost, 0),

  totalProfit: partners
    .flatMap((p) => p.loads)
    .reduce((sum, l) => sum + l.profit, 0),

  unpaidInvoices: 2,
};

// ---- UTIL HELPERS ----
export const allLoads = partners.flatMap((p) => p.loads);
export const allPartners = partners.map((p) => p.company);
export const allContacts = partners.flatMap((p) => p.contacts);
