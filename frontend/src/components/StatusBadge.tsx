import type { ApplicationStatus } from '../types';

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  SUBMITTED: 'bg-sky-50 text-sky-700 ring-sky-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-700 ring-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  COMPLETED: 'bg-teal-50 text-teal-800 ring-teal-300',
  REJECTED: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}

export function BatchStatusBadge({
  status,
}: {
  status: 'FOUND' | 'NOT_FOUND' | 'INVALID_ID';
}) {
  const styles = {
    FOUND: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    NOT_FOUND: 'bg-amber-50 text-amber-700 ring-amber-200',
    INVALID_ID: 'bg-rose-50 text-rose-700 ring-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}
    >
      {status}
    </span>
  );
}
