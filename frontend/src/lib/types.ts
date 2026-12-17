export type UserRole = "SUPER_ADMIN" | "BUSINESS_OWNER" | "BUSINESS_STAFF";
export type BusinessStatus = "PENDING" | "VERIFIED" | "SUSPENDED";
export type ReportStatus = "PENDING" | "VERIFIED" | "REJECTED" | "RESOLVED";
export type RiskTier = "LOW" | "MEDIUM" | "HIGH";
export type RejectionReason =
  | "REFUSED_AT_DOORSTEP"
  | "UNREACHABLE_FAKE_NUMBER"
  | "REPEATEDLY_RESCHEDULED"
  | "ABUSIVE_BEHAVIOR";

export const REJECTION_REASON_LABELS: Record<RejectionReason, string> = {
  REFUSED_AT_DOORSTEP: "Refused order at doorstep",
  UNREACHABLE_FAKE_NUMBER: "Phone unreachable / fake number",
  REPEATEDLY_RESCHEDULED: "Kept rescheduling delivery",
  ABUSIVE_BEHAVIOR: "Rude or abusive to delivery rider",
};

export const SELECTABLE_REJECTION_REASONS: Array<{
  value: Exclude<RejectionReason, "ABUSIVE_BEHAVIOR">;
  label: string;
}> = [
  { value: "REFUSED_AT_DOORSTEP", label: REJECTION_REASON_LABELS.REFUSED_AT_DOORSTEP },
  { value: "UNREACHABLE_FAKE_NUMBER", label: REJECTION_REASON_LABELS.UNREACHABLE_FAKE_NUMBER },
  { value: "REPEATEDLY_RESCHEDULED", label: REJECTION_REASON_LABELS.REPEATEDLY_RESCHEDULED },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Platform Admin",
  BUSINESS_OWNER: "Business Manager",
  BUSINESS_STAFF: "Staff Member",
};

export function getUserRoleLabel(
  user: Pick<CurrentUser, "role" | "businessId">
): string {
  if (user.role === "SUPER_ADMIN") return ROLE_LABELS.SUPER_ADMIN;
  if (!user.businessId) return "Platform Member";
  return ROLE_LABELS[user.role];
}

export const BUSINESS_STATUS_LABELS: Record<BusinessStatus, string> = {
  PENDING: "Waiting for Approval",
  VERIFIED: "Verified Shop",
  SUSPENDED: "Suspended",
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: "Under Review",
  VERIFIED: "Confirmed",
  REJECTED: "Not Approved",
  RESOLVED: "Resolved",
};

export interface Business {
  id: string;
  name: string;
  brnOrUrl: string;
  contactPhone: string;
  joinCode?: string | null;
  status: BusinessStatus;
  dailyLookupLimit: number;
  createdAt: string;
  _count?: {
    users: number;
    incidentReports: number;
  };
  reportBreakdown?: {
    byReason: Record<RejectionReason, number>;
    byStatus: Record<ReportStatus, number>;
  };
  team?: Array<{
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    createdAt: string;
  }>;
}

export interface AdminOverview {
  totalBusinesses: number;
  businessesByStatus: Record<BusinessStatus, number>;
  totalReports: number;
  reportsByStatus: Record<ReportStatus, number>;
  reportsByReason: Record<RejectionReason, number>;
}

export interface ReportReasonOption {
  id: string;
  code: string;
  label: string;
  description: string | null;
  weight: number;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface CurrentUser {
  id: string;
  clerkUserId: string;
  email: string;
  name: string | null;
  role: UserRole;
  businessId: string | null;
  business: Business | null;
  createdAt: string;
}

export interface MaskedRiskResult {
  riskTier: RiskTier;
  riskScore: number;
  verifiedReportCount: number;
  distinctBusinessCount: number;
  mostCommonReason: RejectionReason | null;
  lastReportedAt: string | null;
  match_found?: boolean;
  match_type?: "exact_anchor" | "fuzzy_pair" | "none";
  matched_on?: Array<"phone" | "nic" | "email" | "name_and_address">;
  identity_match_confidence?: number;
  bad_percentage?: number;
  risk_tier?: "low" | "moderate" | "high";
  metrics?: {
    total_reported_returns: number;
    unique_reporting_stores: number;
    most_recent_return_days_ago: number | null;
  };
  reasoning?: string;
}

export interface IncidentReportItem {
  id: string;
  customerName?: string | null;
  customerNic?: string | null;
  customerEmail?: string | null;
  addressLine1?: string | null;
  addressApartment?: string | null;
  addressStreet?: string | null;
  deliveryCity: string;
  postalCode?: string | null;
  reason: RejectionReason;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: string;
  business?: {
    id: string;
    name: string;
    status: BusinessStatus;
  };
  submittedByUser?: {
    id: string;
    email: string;
    name: string | null;
  };
  customerProfile?: {
    id: string;
    phoneHash: string;
    lastKnownCity: string | null;
    riskScore: number;
    verifiedReportCount: number;
    distinctBusinessCount: number;
  };
}
