import axios from 'axios';
import type {
  ApiTelemetry,
  ApplicationStatus,
  AuthSession,
  BatchAuditRun,
  DashboardMetrics,
  LagIdProfile,
  PaginatedApplications,
  PaginatedAuditLogs,
  Programme,
  ServiceApplication,
  StaffUser,
} from '../types';

export const TOKEN_STORAGE_KEY = 'trustpass_staff_token';

const baseURL = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface DirectoryResponse {
  content: LagIdProfile[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export const trustPassApi = {
  // Staff Auth
  login: async (email: string, password: string) => {
    const res = await apiClient.post<{
      status: boolean;
      message: string;
      data: AuthSession;
    }>('/api/auth/login', { email, password });
    return res.data.data;
  },

  me: async () => {
    const res = await apiClient.get<{ status: boolean; data: StaffUser }>(
      '/api/auth/me',
    );
    return res.data.data;
  },

  // LagID BFF Proxy endpoints
  getDirectory: async (page = 0, limit = 10) => {
    const res = await apiClient.get<{
      status: boolean;
      data: DirectoryResponse;
      telemetry: ApiTelemetry;
    }>('/api/lagid/directory', { params: { page, limit } });
    return res.data;
  },

  verifySingle: async (lagId: string) => {
    const res = await apiClient.get<{
      status: boolean;
      message: string;
      data: LagIdProfile;
      telemetry: ApiTelemetry;
    }>(`/api/lagid/verify/${encodeURIComponent(lagId.trim())}`);
    return res.data;
  },

  // Programmes
  getProgrammes: async () => {
    const res = await apiClient.get<{ status: boolean; data: Programme[] }>(
      '/api/programmes',
    );
    return res.data.data;
  },

  // Service Applications
  submitApplication: async (payload: {
    lagId: string;
    programmeCode: string;
    notes?: string;
  }) => {
    const res = await apiClient.post<{
      status: boolean;
      message: string;
      data: ServiceApplication;
      telemetry: ApiTelemetry;
    }>('/api/applications', payload);
    return res.data;
  },

  listApplications: async (status?: ApplicationStatus) => {
    const res = await apiClient.get<{
      status: boolean;
      data: ServiceApplication[];
    }>('/api/applications', {
      params: status ? { status } : undefined,
    });
    return res.data.data;
  },

  listApplicationsPaginated: async (params: {
    page?: number;
    limit?: number;
    status?: ApplicationStatus;
    programmeCode?: string;
    search?: string;
  }) => {
    const res = await apiClient.get<{
      status: boolean;
      data: PaginatedApplications;
    }>('/api/applications/paginated', { params });
    return res.data.data;
  },

  trackApplications: async (query: string) => {
    const res = await apiClient.get<{
      status: boolean;
      data: ServiceApplication[];
    }>(`/api/applications/track/${encodeURIComponent(query.trim())}`);
    return res.data.data;
  },

  updateApplicationStatus: async (
    id: string,
    payload: {
      status: ApplicationStatus;
      reviewNotes?: string;
      reviewedBy?: string;
    },
  ) => {
    const res = await apiClient.patch<{
      status: boolean;
      message: string;
      data: ServiceApplication;
    }>(`/api/applications/${id}/status`, payload);
    return res.data;
  },

  getMetrics: async () => {
    const res = await apiClient.get<{ status: boolean; data: DashboardMetrics }>(
      '/api/applications/metrics',
    );
    return res.data.data;
  },

  // Batch Audits
  runBatchAudit: async (payload: {
    title?: string;
    programmeCode?: string;
    lagIds: string[];
  }) => {
    const res = await apiClient.post<{
      status: boolean;
      message: string;
      data: BatchAuditRun;
      telemetry: ApiTelemetry;
    }>('/api/batch-audits', payload);
    return res.data;
  },

  listBatchAudits: async () => {
    const res = await apiClient.get<{
      status: boolean;
      data: Omit<BatchAuditRun, 'resultsJson'>[];
    }>('/api/batch-audits');
    return res.data.data;
  },

  getBatchAudit: async (id: string) => {
    const res = await apiClient.get<{ status: boolean; data: BatchAuditRun }>(
      `/api/batch-audits/${id}`,
    );
    return res.data.data;
  },

  // Audit Trail
  getAuditLogs: async (page = 0, limit = 10, action?: string) => {
    const res = await apiClient.get<{
      status: boolean;
      data: PaginatedAuditLogs;
    }>('/api/audit', {
      params: { page, limit, ...(action ? { action } : {}) },
    });
    return res.data.data;
  },
};
