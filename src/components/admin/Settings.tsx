import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAuthStore } from '../../auth/authStore';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, Field, Input, LoadingState, PrimaryButton, SectionTitle, TextArea, cx } from './ui';
import i18n from '../../i18n';

type Form = {
  cafeName: string; tagline: string; email: string; phone: string; address: string; currency: string; taxRate: string;
  lowStockThreshold: string; orderRules: string;
  adminName: string; adminEmail: string;
  currentPassword: string; newPassword: string;
};

export function SettingsPanel({ dark, onToggleDark }: { dark: boolean; onToggleDark: () => void }) {
  const { data, loading, error, refetch } = useAdminResource('settings', () => adminApi.settings());
  const user = useAuthStore((s) => s.user);
  const [form, setForm] = useState<Form>({
    cafeName: '',
    tagline: '',
    email: '',
    phone: '',
    address: '',
    currency: 'USD',
    taxRate: '0',
    lowStockThreshold: '5',
    orderRules: '',
    adminName: '',
    adminEmail: '',
    currentPassword: '',
    newPassword: '',
  });
  useEffect(() => {
    setForm({
      cafeName: '',
      tagline: '',
      email: '',
      phone: '',
      address: '',
      currency: 'USD',
      taxRate: '0',
      lowStockThreshold: '5',
      orderRules: '',
      adminName: user?.name ?? '',
      adminEmail: user?.email ?? '',
      currentPassword: '',
      newPassword: '',
    });
  }, [user?.id]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const s = data?.settings;
    if (!s) return;
    const rules = s.orderRules;
    const timer = window.setTimeout(() => setForm({
      cafeName: String(s.cafeName ?? s.name ?? ''),
      tagline: String(s.tagline ?? ''),
      email: String(s.email ?? s.contactEmail ?? ''),
      phone: String(s.phone ?? s.contactPhone ?? ''),
      address: String(s.address ?? ''),
      currency: String(s.currency ?? 'USD'),
      taxRate: String(s.taxRate ?? 0),
      lowStockThreshold: String(s.lowStockThreshold ?? 5),
      orderRules: typeof rules === 'string' ? rules : JSON.stringify(rules ?? {}, null, 2),
      adminName: user?.name ?? String(s.cafeName ?? s.name ?? ''),
      adminEmail: user?.email ?? String(s.email ?? s.contactEmail ?? ''),
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    }), 0);
    return () => window.clearTimeout(timer);
  }, [data, user?.id]);

  const save = async () => {
    const next: Record<string, string> = {};
    if (!form.cafeName.trim()) next.cafeName = 'Cafe name is required.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email.';
    if (Number(form.taxRate) < 0 || Number(form.taxRate) > 100) next.taxRate = 'Tax rate must be between 0 and 100.';
    if (Number(form.lowStockThreshold) < 0) next.lowStockThreshold = 'Threshold cannot be negative.';
    let parsedRules: ApiRow;
    try { parsedRules = JSON.parse(form.orderRules || '{}') as ApiRow; }
    catch { next.orderRules = 'Must be valid JSON.'; parsedRules = {}; }
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setServerError(''); setSuccess('');
    try {
      await Promise.all([
        adminApi.updateSettings({
          cafeName: form.cafeName.trim(), tagline: form.tagline.trim(), email: form.email.trim(), phone: form.phone.trim(),
          address: form.address.trim(), currency: form.currency.trim().toUpperCase(), taxRate: Number(form.taxRate),
          lowStockThreshold: Number(form.lowStockThreshold), orderRules: parsedRules,
        }),
        form.adminName || form.adminEmail ? adminApi.updateAdminProfile({ name: form.adminName.trim(), email: form.adminEmail?.trim() }) : Promise.resolve(),
      ]);
      if (form.newPassword) await adminApi.updateAdminPassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      await refetch();
      setSuccess('Settings saved.');
    } catch (e) { setServerError(e instanceof Error ? e.message : 'Failed to save settings.'); }
    finally { setSaving(false); }
  };

  if (loading && !data) return <LoadingState label="Loading settings..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  return (
    <div>
      <SectionTitle eyebrow="System" title="Settings" subtitle="Configure your cafe identity and operating rules." />
      {serverError && <div className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{serverError}</div>}
      {success && <div className="mb-4 rounded-xl bg-[#E7EFE2] px-4 py-3 text-sm text-[#5F7A4A]">{success}</div>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#F5EEE6]">Cafe details</h3>
          <p className="mt-1 text-xs text-mocha dark:text-[#9A8C7E]">Manage your cafe identity, taxes, and operating rules.</p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Cafe name" error={errors.cafeName}><Input value={form.cafeName} onChange={(e) => setForm({ ...form, cafeName: e.target.value })} /></Field>
            <Field label="Tagline"><Input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></Field>
            <Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field></div>
            <Field label="Currency"><Input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} placeholder="USD" /></Field>
            <Field label="Tax rate (%)" error={errors.taxRate}><Input type="number" min="0" max="100" step="0.01" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} /></Field>
            <Field label="Low stock threshold" error={errors.lowStockThreshold}><Input type="number" min="0" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Order rules" error={errors.orderRules} hint="JSON configuration"><TextArea rows={6} value={form.orderRules} onChange={(e) => setForm({ ...form, orderRules: e.target.value })} className="font-mono text-xs" /></Field></div>
          </div>
          <div className="mt-6 flex justify-end">
            <PrimaryButton onClick={() => void save()} disabled={saving}>{saving ? 'Saving...' : 'Save settings'}</PrimaryButton>
          </div>
        </AdminCard>

        <div className="space-y-6">
          <AdminCard className="p-5">
            <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#F5EEE6]">Appearance</h3>
            <p className="mt-1 text-xs text-mocha dark:text-[#9A8C7E]">Switch the admin console between light and dark mode.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={() => { if (dark) onToggleDark(); }} className={cx('flex flex-col items-center gap-2 rounded-xl border px-4 py-5 text-sm font-medium transition', !dark ? 'border-caramel bg-cream text-espresso dark:bg-[#2A221D] dark:text-[#F5EEE6]' : 'border-latte text-mocha hover:bg-latte dark:border-[#4A3C31] dark:text-[#CFC0B0]')}>
                <Sun className="h-5 w-5" />Light
              </button>
              <button onClick={() => { if (!dark) onToggleDark(); }} className={cx('flex flex-col items-center gap-2 rounded-xl border px-4 py-5 text-sm font-medium transition', dark ? 'border-caramel bg-[#2A221D] text-[#F5EEE6]' : 'border-latte text-mocha hover:bg-latte dark:border-[#4A3C31] dark:text-[#CFC0B0]')}>
                <Moon className="h-5 w-5" />Dark
              </button>
            </div>
          </AdminCard>

          <AdminCard className="p-5">
            <h3 className="font-serif text-sm font-medium text-espresso dark:text-[#F5EEE6]">Language</h3>
            <p className="mt-1 text-xs text-mocha dark:text-[#9A8C7E]">Switch between English and Khmer.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  i18n.changeLanguage('en');
                  localStorage.setItem('rr_locale', 'en');
                }}
                className={cx('rounded-full border px-4 py-2 text-sm font-medium transition', i18n.language === 'en' ? 'border-espresso bg-cream text-espresso' : 'border-transparent text-mocha hover:bg-latte hover:text-espresso')}>
                EN
              </button>
              <button
                onClick={() => {
                  i18n.changeLanguage('km');
                  localStorage.setItem('rr_locale', 'km');
                }}
                className={cx('rounded-full border px-4 py-2 text-sm font-medium transition', i18n.language === 'km' ? 'border-caramel bg-caramel/10 text-caramel' : 'border-transparent text-mocha hover:bg-latte hover:text-espresso')}>
                ខ្មែរ
              </button>
            </div>
          </AdminCard>

          <AdminCard className="p-5">
            <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#F5EEE6]">Admin profile</h3>
            <p className="mt-1 text-xs text-mocha dark:text-[#9A8C7E]">Update your admin name and email.</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name" error={errors.adminName ?? undefined}><Input value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} /></Field>
              <Field label="Email" error={errors.adminEmail ?? undefined}><Input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} /></Field>
            </div>
          </AdminCard>

          <AdminCard className="p-5">
            <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#F5EEE6]">Password management</h3>
            <p className="mt-1 text-xs text-mocha dark:text-[#9A8C7E]">Change your admin password.</p>
            <div className="mt-4 space-y-4">
              <Field label="Current password"><Input type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} placeholder="Enter current password" /></Field>
              <Field label="New password"><Input type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} placeholder="Enter new password" /></Field>
            </div>
          </AdminCard>

          <AdminCard className="p-5">
            <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#F5EEE6]">Access</h3>
            <p className="mt-2 text-sm leading-relaxed text-mocha dark:text-[#CFC0B0]">Admin access is protected by role-based authentication. All data shown here is loaded from the cafe API.</p>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
