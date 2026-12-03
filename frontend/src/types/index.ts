export type StaffRole = 'ADMIN' | 'REVIEWER';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  department: string;
  role: StaffRole;
}

export interface AuthSession {
  accessToken: string;
  user: StaffUser;
}

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'COMPLETED'
  | 'REJECTED';

export interface LagIdProfile {
  lag_id: string;
  first_name: string;
  last_name: string;
  verification_status: boolean;
  [key: string]: unknown;
}

export interface ApiTelemetry {
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  timestamp: string;
}

export interface Programme {
  id: string;
  code: string;
  name: string;
  category: string;
  agency: string;
  description: string;
  isActive: boolean;
}

export interface ServiceApplication {
  id: string;
  referenceNumber: string;
  lagId: string;
  firstName: string;
  lastName: string;
  verificationStatus: boolean;
  programmeId: string;
  programme: Programme;
  status: ApplicationStatus;
  notes: string | null;
  reviewNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BatchResultItem {
  lag_id: string;
  status: 'FOUND' | 'NOT_FOUND' | 'INVALID_ID';
  message: string;
  identity: LagIdProfile | null;
}

export interface BatchAuditRun {
  id: string;
  batchCode: string;
  title: string;
  programmeCode: string | null;
  requestedCount: number;
  foundCount: number;
  notFoundCount: number;
  invalidCount: number;
  latencyMs: number;
  resultsJson: BatchResultItem[];
  createdAt: string;
}

export interface DashboardMetrics {
  totalApplications: number;
  uniqueVerifiedResidents: number;
  duplicatesBlocked: number;
  batchRunsCount: number;
  byStatus: Record<ApplicationStatus, number>;
  byProgramme: Array<{
    code: string;
    name: string;
    category: string;
    count: number;
  }>;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  lagId: string | null;
  referenceNumber: string | null;
  statusCode: number | null;
  latencyMs: number | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface PaginatedApplications {
  items: ServiceApplication[];
  page: number;
  limit: number;
  totalElements: number;
  totalPages: number;
}

export interface PaginatedAuditLogs {
  items: AuditLogEntry[];
  page: number;
  limit: number;
  totalElements: number;
  totalPages: number;
}
