import { Coffee, LogIn, Mail, Phone, Wrench } from 'lucide-react';
import { useStore } from '../store';
import { useAuthStore } from '../auth/authStore';

export function MaintenancePage({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const settings = useStore((s) => s.settings);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const cafeName = settings?.cafeName || 'Roast & Ritual';
  const message = settings?.maintenanceMessage || 'We are temporarily closed for maintenance. Please check back soon.';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0] dark:bg-[#141110] px-5 py-16 text-[#2B1E16] dark:text-[#F5EEE6]">
      <div className="w-full max-w-lg rounded-3xl border border-[#E0D3C3] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-8 text-center shadow-[0_20px_60px_rgba(43,30,22,0.1)] sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0]">
          <Coffee className="h-6 w-6" />
        </span>
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#B46535] dark:text-[#D4895A]">{cafeName}</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight">We'll be right back</h1>
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">
          <Wrench className="h-4 w-4 text-[#B46535] dark:text-[#D4895A]" />
          <span>Storefront maintenance</span>
        </div>
        <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">{message}</p>

        {(settings?.contactPhone || settings?.contactEmail) && (
          <div className="mt-7 space-y-2 rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#F7F2EA] dark:bg-[#1E1916] px-5 py-4 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">
            {settings?.contactPhone && (
              <p className="flex items-center justify-center gap-2">
                <Phone className="h-4 w-4 text-[#B46535] dark:text-[#D4895A]" />
                <a href={`tel:${settings.contactPhone}`} className="hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]">{settings.contactPhone}</a>
              </p>
            )}
            {settings?.contactEmail && (
              <p className="flex items-center justify-center gap-2">
                <Mail className="h-4 w-4 text-[#B46535] dark:text-[#D4895A]" />
                <a href={`mailto:${settings.contactEmail}`} className="hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]">{settings.contactEmail}</a>
              </p>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {user ? (
            <button
              onClick={() => { void logout().then(() => onNavigate('#/')); }}
              className="rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] px-5 py-2.5 text-sm font-medium text-[#6F5B4B] dark:text-[#CFC0B0] transition hover:border-[#B46535] dark:hover:border-[#D4895A] hover:text-[#B46535] dark:hover:text-[#D4895A]"
            >
              Sign out
            </button>
          ) : (
            <button
              onClick={() => onNavigate('#/login')}
              className="inline-flex items-center gap-2 rounded-full bg-[#2B1E16] dark:bg-[#B46535] px-5 py-2.5 text-sm font-medium text-[#FAF6F0] transition hover:bg-[#3A2A1F] dark:hover:bg-[#C9723F]"
            >
              <LogIn className="h-4 w-4" />
              Staff sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
