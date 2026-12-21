import { X, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { useStore } from '../store';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const remove = useStore((s) => s.removeToast);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => {
        const Icon = t.tone === 'error' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2;
        const color =
          t.tone === 'error' ? 'text-[#C0564A] dark:text-[#E58C80]' : t.tone === 'info' ? 'text-[#6F5B4B] dark:text-[#CFC0B0]' : 'text-[#6B8F5E] dark:text-[#9DC18A]';
        return (
          <div
            key={t.id}
            className="animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E0D3C3] dark:border-[#3A2F26] bg-[#FAF6F0]/95 dark:bg-[#141110]/95 px-4 py-3 shadow-[0_8px_24px_rgba(43,30,22,0.12)] backdrop-blur"
            role="status"
            aria-live="polite"
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />
            <p className="flex-1 text-sm leading-snug text-[#2B1E16] dark:text-[#F5EEE6]">{t.message}</p>
            <button
              onClick={() => remove(t.id)}
              className="shrink-0 rounded p-0.5 text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
