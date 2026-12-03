import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { KeyRound, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import { trustPassApi } from '../api/client';
import type { AuthSession, StaffRole } from '../types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid staff email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

interface StaffLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (session: AuthSession) => void;
}

export function StaffLoginModal({
  open,
  onClose,
  onSuccess,
}: StaffLoginModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<StaffRole>('ADMIN');

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'supervisor@lagostrustpass.gov.ng',
      password: 'TrustPass@2026!',
    },
  });

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const selectPreset = (role: StaffRole) => {
    setSelectedRole(role);
    setError(null);
    if (role === 'ADMIN') {
      form.setValue('email', 'supervisor@lagostrustpass.gov.ng');
      form.setValue('password', 'TrustPass@2026!');
    } else {
      form.setValue('email', 'reviewer@lagostrustpass.gov.ng');
      form.setValue('password', 'Reviewer@2026!');
    }
  };

  const handleLogin = async (values: z.infer<typeof loginSchema>) => {
    setLoading(true);
    setError(null);
    try {
      const session = await trustPassApi.login(values.email, values.password);
      toast.success(`Welcome, ${session.user.fullName}`);
      onSuccess(session);
      onClose();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(
        axiosErr.response?.data?.message ||
          'Invalid staff credentials. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0A2540] text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Agency & Staff Sign In
              </h2>
              <p className="text-xs text-slate-500">
                Protected access to Bulk Audit, Review Queue & Audit Trail
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Judge / Demo Quick-Fill */}
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            Demo / Judge Quick Access
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => selectPreset('ADMIN')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                selectedRole === 'ADMIN'
                  ? 'bg-[#0A2540] text-white shadow-xs ring-2 ring-emerald-500/40'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Supervisor (Admin)
            </button>
            <button
              type="button"
              onClick={() => selectPreset('REVIEWER')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                selectedRole === 'REVIEWER'
                  ? 'bg-[#0A2540] text-white shadow-xs ring-2 ring-emerald-500/40'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Case Reviewer
            </button>
          </div>
        </div>

        <form
          onSubmit={form.handleSubmit(handleLogin)}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Staff Email
            </label>
            <input
              type="email"
              placeholder="supervisor@lagostrustpass.gov.ng"
              {...form.register('email')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {form.formState.errors.email && (
              <p className="mt-1 text-xs text-rose-600">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <input
              type="password"
              placeholder="••••••••••••"
              {...form.register('password')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {form.formState.errors.password && (
              <p className="mt-1 text-xs text-rose-600">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Sign In to Staff Console
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
