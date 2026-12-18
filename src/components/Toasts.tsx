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
          t.tone === 'error' ? 'text-[#C0564A]' : t.tone === 'info' ? 'text-[#6F5B4B]' : 'text-[#6B8F5E]';
        return (
          <div
            key={t.id}
            className="animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E0D3C3] bg-[#FAF6F0]/95 px-4 py-3 shadow-[0_8px_24px_rgba(43,30,22,0.12)] backdrop-blur"
            role="status"
            aria-live="polite"
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />
            <p className="flex-1 text-sm leading-snug text-[#2B1E16]">{t.message}</p>
            <button
              onClick={() => remove(t.id)}
              className="shrink-0 rounded p-0.5 text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16]"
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
