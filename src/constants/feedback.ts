export const FEEDBACK_TARGETS = {
  SHIPPER: "SHIPPER",
  CARRIER: "CARRIER",
  CLIENT: "CLIENT",
  CONSIGNEE: "CONSIGNEE",
} as const;

type FeedbackTarget = typeof FEEDBACK_TARGETS[keyof typeof FEEDBACK_TARGETS];

type FeedbackDTO = {
  id: number;
  username: string;
  companyName: string;
  rating: number;
  comment: string;
  createdAt: string; // ISO
};
