import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { trustPassApi } from '../api/client';
import type { ApiTelemetry, LagIdProfile, ServiceApplication } from '../types';
import { ApplicationStatusBadge } from './StatusBadge';

const verifySchema = z.object({
  lagId: z.string().trim().min(2, 'Enter a valid LagID (e.g. LAG100001)'),
});

const applySchema = z.object({
  programmeCode: z.string().min(1, 'Select a service programme'),
  notes: z.string().max(500).optional(),
});

interface VerifyAndApplyTabProps {
  isStaffAuthenticated?: boolean;
  onOpenDirectory: () => void;
  selectedLagIdFromDrawer: string;
  selectedProgrammeCode?: string;
  onTelemetry: (t: ApiTelemetry) => void;
  onTrackReference: (ref: string) => void;
}

export function VerifyAndApplyTab({
  isStaffAuthenticated = false,
  onOpenDirectory,
  selectedLagIdFromDrawer,
  selectedProgrammeCode,
  onTelemetry,
  onTrackReference,
}: VerifyAndApplyTabProps) {
  const queryClient = useQueryClient();
  const [verifiedProfile, setVerifiedProfile] = useState<LagIdProfile | null>(
    null,
  );
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const [duplicateConflict, setDuplicateConflict] = useState<{
    message: string;
    existingReference?: string;
    existingStatus?: string;
  } | null>(null);
  const [submittedApp, setSubmittedApp] = useState<ServiceApplication | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: programmes = [] } = useQuery({
    queryKey: ['programmes'],
    queryFn: trustPassApi.getProgrammes,
  });

  const verifyForm = useForm<z.infer<typeof verifySchema>>({
    resolver: zodResolver(verifySchema),
    values: { lagId: selectedLagIdFromDrawer || '' },
  });

  const applyForm = useForm<z.infer<typeof applySchema>>({
    resolver: zodResolver(applySchema),
    values: {
      programmeCode: selectedProgrammeCode || 'FOOD_RELIEF',
      notes: '',
    },
  });

  const handleVerify = async (values: z.infer<typeof verifySchema>) => {
    setIsVerifying(true);
    setVerifyError(null);
    setVerifiedProfile(null);
    setDuplicateConflict(null);
    setSubmittedApp(null);

    try {
      const res = await trustPassApi.verifySingle(values.lagId);
      onTelemetry(res.telemetry);
      setVerifiedProfile(res.data);
      toast.success(`Verified ${res.data.first_name} ${res.data.last_name}`);
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { data?: { message?: string; statusCode?: number } };
      };
      const msg =
        axiosErr.response?.data?.message ||
        'Verification failed. Check the LagID and try again.';
      setVerifyError(msg);
      toast.error('LagID verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSubmitApplication = async (
    values: z.infer<typeof applySchema>,
  ) => {
    if (!verifiedProfile) return;
    setIsSubmitting(true);
    setDuplicateConflict(null);

    try {
      const res = await trustPassApi.submitApplication({
        lagId: verifiedProfile.lag_id,
        programmeCode: values.programmeCode,
        notes: values.notes,
      });
      onTelemetry(res.telemetry);
      setSubmittedApp(res.data);
      toast.success(`Application ${res.data.referenceNumber} submitted!`);
      await queryClient.invalidateQueries({ queryKey: ['applications'] });
      await queryClient.invalidateQueries({ queryKey: ['metrics'] });
      await queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: {
          status?: number;
          data?: {
            message?: string;
            details?: {
              existingReference?: string;
              existingStatus?: string;
            };
          };
        };
      };
      if (axiosErr.response?.status === 409) {
        setDuplicateConflict({
          message:
            axiosErr.response.data?.message ||
            'Duplicate application detected for this LagID and programme.',
          existingReference: axiosErr.response.data?.details?.existingReference,
          existingStatus: axiosErr.response.data?.details?.existingStatus,
        });
        toast.error('Duplicate application blocked by TrustPass Guard');
        await queryClient.invalidateQueries({ queryKey: ['metrics'] });
        await queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      } else {
        toast.error(
          axiosErr.response?.data?.message || 'Failed to submit application',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left column: Step 1 & Step 2 */}
      <div className="space-y-6 lg:col-span-7">
        {/* Step 1: LagID Verification */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                Step 1 · Live LagID KYC
              </span>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                Verify Lagos Resident Identity
              </h2>
            </div>
            {isStaffAuthenticated ? (
              <button
                type="button"
                onClick={onOpenDirectory}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Database className="h-4 w-4 text-[#0A2540]" />
                Browse Sandbox IDs
              </button>
            ) : (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600">
                Demo ID: LAG100001
              </span>
            )}
          </div>

          <form
            onSubmit={verifyForm.handleSubmit(handleVerify)}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="flex-1">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Enter LagID (e.g. LAG100001)"
                  {...verifyForm.register('lagId')}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 font-mono text-sm text-slate-900 uppercase placeholder:normal-case focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
              {verifyForm.formState.errors.lagId && (
                <p className="mt-1 text-xs text-rose-600">
                  {verifyForm.formState.errors.lagId.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={isVerifying}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2540] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A2540]/90 disabled:opacity-60"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verify LagID
                </>
              )}
            </button>
          </form>

          {/* Error state */}
          {verifyError && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Identity Verification Blocked</p>
                <p className="mt-0.5 text-xs text-rose-700">{verifyError}</p>
              </div>
            </div>
          )}

          {/* Verified Profile */}
          {verifiedProfile && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {verifiedProfile.first_name} {verifiedProfile.last_name}
                    </p>
                    <p className="font-mono text-xs text-slate-600">
                      LagID: {verifiedProfile.lag_id} · Active Resident
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                  VERIFIED
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Submit Service Request */}
        <section
          className={`rounded-2xl border bg-white p-5 shadow-xs transition sm:p-6 ${
            verifiedProfile
              ? 'border-slate-200 opacity-100'
              : 'pointer-events-none border-slate-100 opacity-50'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            Step 2 · Service Request & Duplicate Guard
          </span>
          <h2 className="mt-1.5 text-lg font-bold text-slate-900">
            Submit Verified Service Request
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Identity details are locked from LagID. Duplicate applications for
            the same programme are automatically blocked.
          </p>

          <form
            onSubmit={applyForm.handleSubmit(handleSubmitApplication)}
            className="mt-4 space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Lagos State Service / Support Programme
              </label>
              <select
                {...applyForm.register('programmeCode')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {programmes.map((p) => (
                  <option key={p.id} value={p.code}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Supporting Context / LGA Note (Optional)
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Surulere LGA household request, ward 4..."
                {...applyForm.register('notes')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {duplicateConflict && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="flex-1">
                    <p className="font-bold">Duplicate Application Blocked</p>
                    <p className="mt-1 text-xs text-amber-800">
                      {duplicateConflict.message}
                    </p>
                    {duplicateConflict.existingReference && (
                      <button
                        type="button"
                        onClick={() =>
                          onTrackReference(
                            duplicateConflict.existingReference!,
                          )
                        }
                        className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Track {duplicateConflict.existingReference}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!verifiedProfile || isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking Duplicates & Submitting...
                </>
              ) : (
                <>
                  <FileCheck2 className="h-4 w-4" />
                  Submit Verified Service Request
                </>
              )}
            </button>
          </form>
        </section>
      </div>

      {/* Right column: Digital TrustPass Receipt */}
      <div className="lg:col-span-5">
        <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h3 className="text-base font-bold text-slate-900">
            Digital TrustPass Receipt
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Issued automatically upon live LagID verification & submission.
          </p>

          {submittedApp ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#0A2540] to-[#113A63] p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Lagos TrustPass
                </span>
                <ApplicationStatusBadge status={submittedApp.status} />
              </div>

              <div className="mt-4">
                <p className="text-xs text-slate-300">Verified Resident</p>
                <p className="text-lg font-bold">
                  {submittedApp.firstName} {submittedApp.lastName}
                </p>
                <p className="font-mono text-xs text-emerald-300">
                  {submittedApp.lagId}
                </p>
              </div>

              <div className="mt-4 rounded-xl bg-white/10 p-3 text-xs">
                <p className="text-slate-300">Programme</p>
                <p className="font-semibold text-white">
                  {submittedApp.programme.name}
                </p>
                <p className="mt-2 text-slate-300">Reference Number</p>
                <p className="font-mono text-sm font-bold text-emerald-300">
                  {submittedApp.referenceNumber}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-white p-3 text-slate-900">
                <QRCodeSVG
                  value={JSON.stringify({
                    ref: submittedApp.referenceNumber,
                    lagId: submittedApp.lagId,
                    programme: submittedApp.programme.code,
                  })}
                  size={76}
                />
                <div className="flex-1 text-xs">
                  <p className="font-bold text-[#0A2540]">
                    Scan to Verify Pass
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    Backed by LagID Sandbox & PostgreSQL Audit Trail.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onTrackReference(submittedApp.referenceNumber)
                    }
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                  >
                    Open in Tracker <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center">
              <ShieldCheck className="mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">
                No Active Receipt Yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Verify a resident LagID on the left and submit a service request
                to generate a QR-verified TrustPass receipt.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
