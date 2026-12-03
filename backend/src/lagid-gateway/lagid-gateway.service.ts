import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';
import { AuditService } from '../audit/audit.service';

export interface LagIdProfile {
  lag_id: string;
  first_name: string;
  last_name: string;
  verification_status: boolean;
  [key: string]: unknown;
}

export interface LagIdDirectoryResponse {
  content: LagIdProfile[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface LagIdBatchItem {
  lag_id: string;
  status: 'FOUND' | 'NOT_FOUND' | 'INVALID_ID';
  message: string;
  identity: LagIdProfile | null;
}

export interface LagIdBatchResponse {
  requested_count: number;
  found_count: number;
  not_found_count: number;
  invalid_count: number;
  results: LagIdBatchItem[];
}

export interface ApiTelemetry {
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  timestamp: string;
}

@Injectable()
export class LagIdGatewayService {
  private readonly logger = new Logger(LagIdGatewayService.name);
  private readonly http: AxiosInstance;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {
    this.baseUrl =
      this.config.get<string>('LAGID_API_BASE_URL') ||
      'https://hackathon-api.dev.identikosharedsolutions.com';
    this.apiKey = this.config.get<string>('LAG_API_KEY') || '';
    const timeoutMs = Number(this.config.get<string>('LAGID_TIMEOUT_MS')) || 10000;

    if (!this.apiKey || this.apiKey === 'YOUR_TEAM_API_KEY') {
      this.logger.warn(
        'LAG_API_KEY is not configured. Upstream LagID calls will fail with 401.',
      );
    }

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });
  }

  private getAuthHeaders(): Record<string, string> {
    return {
      'X-API-Key': this.apiKey,
    };
  }

  async listDirectory(
    page = 0,
    limit = 20,
    actor = 'SANDBOX_EXPLORER',
  ): Promise<{
    data: LagIdDirectoryResponse;
    telemetry: ApiTelemetry;
  }> {
    const endpoint = `/api/v1/identity/verify?page=${page}&limit=${limit}`;
    const start = Date.now();

    try {
      const response = await this.http.get<{
        status: boolean;
        message: string;
        data: LagIdDirectoryResponse;
      }>('/api/v1/identity/verify', {
        params: { page, limit },
        headers: this.getAuthHeaders(),
      });

      const latencyMs = Date.now() - start;
      await this.audit.record({
        action: 'LAGID_DIRECTORY_LIST',
        actor,
        statusCode: response.status,
        latencyMs,
        details: { page, limit, totalElements: response.data?.data?.totalElements },
      });

      return {
        data: response.data.data,
        telemetry: {
          endpoint,
          method: 'GET',
          statusCode: response.status,
          latencyMs,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (err) {
      const latencyMs = Date.now() - start;
      await this.handleUpstreamError(err, endpoint, 'GET', latencyMs, actor);
      throw err;
    }
  }

  async lookupSingle(
    rawLagId: string,
    actor = 'RESIDENT_PORTAL',
  ): Promise<{
    profile: LagIdProfile;
    telemetry: ApiTelemetry;
  }> {
    const lagId = rawLagId.trim();
    if (!lagId) {
      throw new BadRequestException('LagID must not be empty');
    }

    const endpoint = `/api/v1/identity/lag/${encodeURIComponent(lagId)}`;
    const start = Date.now();

    try {
      const response = await this.http.get<{
        status: boolean;
        message: string;
        data: LagIdProfile;
      }>(endpoint, {
        headers: this.getAuthHeaders(),
      });

      const latencyMs = Date.now() - start;
      const profile = response.data.data;

      await this.audit.record({
        action: 'LAGID_VERIFY_SINGLE',
        actor,
        lagId: profile.lag_id || lagId,
        statusCode: response.status,
        latencyMs,
        details: {
          verification_status: profile.verification_status,
          first_name: profile.first_name,
          last_name: profile.last_name,
        },
      });

      return {
        profile,
        telemetry: {
          endpoint,
          method: 'GET',
          statusCode: response.status,
          latencyMs,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (err) {
      const latencyMs = Date.now() - start;
      await this.handleUpstreamError(err, endpoint, 'GET', latencyMs, actor, lagId);
      throw err;
    }
  }

  async lookupBatch(
    lagIds: string[],
    actor = 'BATCH_AUDIT_DESK',
  ): Promise<{
    data: LagIdBatchResponse;
    telemetry: ApiTelemetry;
  }> {
    const endpoint = '/api/v1/identity/lag/batch';
    const start = Date.now();

    try {
      const response = await this.http.post<{
        status: boolean;
        message: string;
        data: LagIdBatchResponse;
      }>(
        endpoint,
        { lag_ids: lagIds },
        {
          headers: this.getAuthHeaders(),
        },
      );

      const latencyMs = Date.now() - start;
      const batchData = response.data.data;

      await this.audit.record({
        action: 'LAGID_VERIFY_BATCH',
        actor,
        statusCode: response.status,
        latencyMs,
        details: {
          requested_count: batchData.requested_count,
          found_count: batchData.found_count,
          not_found_count: batchData.not_found_count,
          invalid_count: batchData.invalid_count,
        },
      });

      return {
        data: batchData,
        telemetry: {
          endpoint,
          method: 'POST',
          statusCode: response.status,
          latencyMs,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (err) {
      const latencyMs = Date.now() - start;
      await this.handleUpstreamError(err, endpoint, 'POST', latencyMs, actor);
      throw err;
    }
  }

  private async handleUpstreamError(
    err: unknown,
    endpoint: string,
    method: string,
    latencyMs: number,
    actor: string,
    lagId?: string,
  ): Promise<never> {
    if (axios.isAxiosError(err)) {
      const axiosErr = err as AxiosError<{
        message?: string;
        data?: { error?: string; httpStatus?: number };
      }>;
      const status = axiosErr.response?.status;
      const upstreamMsg =
        axiosErr.response?.data?.message || axiosErr.message || 'Upstream error';

      await this.audit.record({
        action: `LAGID_${method}_ERROR`,
        actor,
        lagId,
        statusCode: status ?? 503,
        latencyMs,
        details: { endpoint, error: upstreamMsg },
      });

      if (status === 400) {
        throw new BadRequestException({
          message: upstreamMsg || 'Invalid LagID or query parameters',
          details: { endpoint, upstreamStatus: 400 },
        });
      }
      if (status === 404) {
        throw new NotFoundException({
          message: lagId
            ? `No active LagID record found for "${lagId}". Verify the ID or reactivate with LASRRA.`
            : 'Requested LagID resource was not found',
          details: { endpoint, upstreamStatus: 404 },
        });
      }
      if (status === 401 || status === 403) {
        this.logger.error(
          `LagID API authentication/authorization failure (${status}) on ${endpoint}`,
        );
        throw new BadGatewayException({
          message:
            'LagID gateway authentication failed. Please check server-side LAG_API_KEY configuration.',
          details: { endpoint, upstreamStatus: status },
        });
      }

      throw new ServiceUnavailableException({
        message: 'LagID verification service is temporarily unavailable. Please retry.',
        details: { endpoint, upstreamStatus: status ?? 503 },
      });
    }

    throw new ServiceUnavailableException(
      'Unable to reach LagID verification service',
    );
  }
}
