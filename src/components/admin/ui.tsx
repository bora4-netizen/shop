import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

export function AdminCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] dark:border-[#3A2F26] dark:bg-[#1E1814]', className)}>{children}</div>;
}

export function SectionTitle({ eyebrow, title, subtitle, action, compact }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cx('flex flex-wrap items-start justify-between gap-4', compact ? 'mb-4' : 'mb-6')}>
      <div>
        {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535]">{eyebrow}</p>}
        <h2 className={cx('font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]', compact ? 'mt-1' : 'mt-2')}>{title}</h2>
        {subtitle && <p className={cx('text-sm text-[#6F5B4B] dark:text-[#B9AA9A]', compact ? 'mt-0.5' : 'mt-1')}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <AdminCard className="p-10 text-center">
      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#E6DACC] border-t-[#B46535]" />
      <p className="mt-4 text-sm text-[#7A6A5A] dark:text-[#B9AA9A]">{label}</p>
    </AdminCard>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <AdminCard className="p-8 text-center">
      <p className="text-sm font-medium text-[#B85C4A]">{message}</p>
      {onRetry && <button onClick={onRetry} className="mt-4 rounded-full bg-[#2B1E16] px-4 py-2 text-sm font-medium text-[#FAF6F0] hover:bg-[#3A2A1F] dark:bg-[#B46535] dark:hover:bg-[#A0582F]">{t('try_again')}</button>}
    </AdminCard>
  );
}

export function EmptyState({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <AdminCard className="p-10 text-center">
      <p className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{title}</p>
      {subtitle && <p className="mt-2 text-sm text-[#7A6A5A] dark:text-[#B9AA9A]">{subtitle}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </AdminCard>
  );
}

export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#2B1E16]/35 p-4 backdrop-blur-[2px]" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] shadow-2xl dark:border-[#3A2F26] dark:bg-[#1B1613]', wide ? 'max-w-4xl' : 'max-w-xl')}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#EAE1D4] bg-[#FBF8F3]/95 px-5 py-4 backdrop-blur dark:border-[#3A2F26] dark:bg-[#1B1613]/95">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{title}</h3>
          <button onClick={onClose} className="rounded-full p-2 text-[#7A6A5A] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', busy, onConfirm, onClose }: { open: boolean; title: string; message: string; confirmLabel?: string; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm leading-relaxed text-[#5A4A3C] dark:text-[#CFC0B0]">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} disabled={busy} className="rounded-full border border-[#DDD0BE] px-4 py-2 text-sm font-medium text-[#6F5B4B] hover:bg-[#F0E8DC] disabled:opacity-60 dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]">Cancel</button>
        <button onClick={onConfirm} disabled={busy} className="rounded-full bg-[#B85C4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#A44D3D] disabled:opacity-60">{busy ? 'Working...' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Field({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#B9AA9A]">{label}</span>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{hint}</p>}
      {error && <p className="mt-1.5 text-xs text-[#B85C4A]">{error}</p>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('w-full rounded-xl border border-[#DDD0BE] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535] focus:outline-none dark:border-[#4A3C31] dark:bg-[#171311] dark:text-[#F5EEE6] dark:placeholder:text-[#7E7166]', props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx('w-full rounded-xl border border-[#DDD0BE] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535] focus:outline-none dark:border-[#4A3C31] dark:bg-[#171311] dark:text-[#F5EEE6] dark:placeholder:text-[#7E7166]', props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx('w-full rounded-xl border border-[#DDD0BE] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2B1E16] focus:border-[#B46535] focus:outline-none dark:border-[#4A3C31] dark:bg-[#171311] dark:text-[#F5EEE6]', props.className)} />;
}

export function PrimaryButton({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={cx('inline-flex items-center gap-2 rounded-full bg-[#2B1E16] px-4 py-2.5 text-sm font-medium text-[#FAF6F0] hover:bg-[#3A2A1F] disabled:opacity-60 dark:bg-[#B46535] dark:hover:bg-[#A0582F]', className)}>{children}</button>;
}

export function SecondaryButton({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={cx('inline-flex items-center gap-2 rounded-full border border-[#DDD0BE] bg-transparent px-4 py-2.5 text-sm font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] disabled:opacity-60 dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]', className)}>{children}</button>;
}

export function StatusBadge({ value, label }: { value: string; label?: string }) {
  const v = value.toLowerCase();
  const styles =
    v.includes('paid') || v.includes('completed') || v.includes('active') || v.includes('delivered') ? 'bg-[#E7EFE2] text-[#5F7A4A] dark:bg-[#243022] dark:text-[#A9C79A]' :
    v.includes('pending') || v.includes('preparing') || v.includes('new') || v.includes('low') ? 'bg-[#F6EBDD] text-[#B46535] dark:bg-[#3A2A1D] dark:text-[#E4A97A]' :
    v.includes('failed') || v.includes('cancel') || v.includes('inactive') || v.includes('out') ? 'bg-[#FBEAE8] text-[#C0564A] dark:bg-[#3A2322] dark:text-[#F0A8A0]' :
    v.includes('ready') || v.includes('confirmed') ? 'bg-[#EAF0F6] text-[#5E7691] dark:bg-[#212A33] dark:text-[#AFC4DA]' :
    'bg-[#EFE8DF] text-[#6F5B4B] dark:bg-[#2A241F] dark:text-[#D2C3B2]';
  return <span className={cx('inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]', styles)}>{label ?? value}</span>;
}

export function fmtMoney(value: unknown) {
  const n = Number(value ?? 0);
  return `$${(Number.isFinite(n) ? n : 0).toFixed(2)}`;
}

export function fmtDate(value: unknown) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function fmtShortDate(value: unknown) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
