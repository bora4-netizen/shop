import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAuthStore } from '../../auth/authStore';
import { adminApi } from '../../lib/api';
import { invalidateAdminResources, useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, Field, Input, LoadingState, PrimaryButton, SectionTitle, TextArea, cx } from './ui';
import i18n from '../../i18n';

type Form = {
  cafeName: string; tagline: string; email: string; phone: string; address: string; currency: string; taxRate: string;
  lowStockThreshold: string; orderRules: string; maintenanceMode: boolean; maintenanceMessage: string;
  adminName: string; adminEmail: string;
  currentPassword: string; newPassword: string;
};

export function SettingsPanel({ dark, onToggleDark }: { dark: boolean; onToggleDark: () => void }) {
  const { data, loading, error, refetch } = useAdminResource('settings', () => adminApi.settings());
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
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
    maintenanceMode: false,
    maintenanceMessage: '',
    adminName: '',
    adminEmail: '',
    currentPassword: '',
    newPassword: '',
  });
  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      adminName: prev.adminName || user.name || '',
      adminEmail: prev.adminEmail || user.email || '',
    }));
  }, [user?.id, user?.name, user?.email]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const s = data?.settings;
    if (!s) return;
    const rules = s.orderRules;
    const taxRate = Number(s.taxRate ?? 0);
    setForm((prev) => ({
      ...prev,
      cafeName: String(s.cafeName ?? s.name ?? ''),
      tagline: String(s.tagline ?? ''),
      email: String(s.contactEmail ?? s.email ?? ''),
      phone: String(s.contactPhone ?? s.phone ?? ''),
      address: String(s.address ?? ''),
      currency: String(s.currency ?? 'USD'),
      taxRate: String(taxRate > 1 ? taxRate : taxRate * 100),
      lowStockThreshold: String(s.lowStockThreshold ?? 5),
      orderRules: typeof rules === 'string' ? rules : String(rules ?? ''),
      maintenanceMode: Boolean(s.maintenanceMode),
      maintenanceMessage: String(s.maintenanceMessage ?? ''),
      adminName: prev.adminName || user?.name || '',
      adminEmail: prev.adminEmail || user?.email || String(s.contactEmail ?? s.email ?? ''),
    }));
  }, [data, user?.id, user?.name, user?.email]);

  const save = async () => {
    const next: Record<string, string> = {};
    if (!form.cafeName.trim()) next.cafeName = 'Cafe name is required.';
    const emailValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (form.email && !emailValid(form.email)) next.email = 'Enter a valid email.';
    if (!form.adminName.trim()) next.adminName = 'Admin name is required.';
    if (form.adminEmail && !emailValid(form.adminEmail)) next.adminEmail = 'Enter a valid admin email.';
    const currency = form.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) next.currency = 'Use a 3-letter currency code, e.g. USD.';
    if (form.taxRate.trim() === '' || !Number.isFinite(Number(form.taxRate)) || Number(form.taxRate) < 0 || Number(form.taxRate) > 100) next.taxRate = 'Tax rate must be between 0 and 100.';
    if (form.lowStockThreshold.trim() === '' || !Number.isInteger(Number(form.lowStockThreshold)) || Number(form.lowStockThreshold) < 0) next.lowStockThreshold = 'Threshold must be a whole number, 0 or more.';
    if (form.orderRules.length > 1000) next.orderRules = 'Order rules must be 1000 characters or fewer.';
    if (form.maintenanceMessage.length > 300) next.maintenanceMessage = 'Maintenance message must be 300 characters or fewer.';
    if (form.newPassword && !form.currentPassword) next.currentPassword = 'Current password is required.';
    if (form.newPassword && form.newPassword.length < 6) next.newPassword = 'New password must be at least 6 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setServerError(''); setSuccess('');
    try {
      const profilePromise = form.adminName.trim() || form.adminEmail.trim()
        ? adminApi.updateAdminProfile({ name: form.adminName.trim(), email: form.adminEmail.trim() })
        : Promise.resolve(null);
      const [, profile] = await Promise.all([
        adminApi.updateSettings({
          cafeName: form.cafeName.trim(),
          tagline: form.tagline.trim(),
          contactEmail: form.email.trim(),
          contactPhone: form.phone.trim(),
          address: form.address.trim(),
          currency,
          taxRate: Number(form.taxRate) / 100,
          lowStockThreshold: Number(form.lowStockThreshold),
          orderRules: form.orderRules.trim(),
          maintenanceMode: form.maintenanceMode,
          maintenanceMessage: form.maintenanceMessage.trim(),
        }),
        profilePromise,
      ]);
      if (profile?.user) updateUser({ name: profile.user.name, email: profile.user.email });
      if (form.newPassword) await adminApi.updateAdminPassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      invalidateAdminResources();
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
            <Field label="Currency" error={errors.currency}><Input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} placeholder="USD" /></Field>
            <Field label="Tax rate (%)" error={errors.taxRate}><Input type="number" min="0" max="100" step="0.01" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} /></Field>
            <Field label="Low stock threshold" error={errors.lowStockThreshold}><Input type="number" min="0" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Order rules" error={errors.orderRules} hint="Shown to customers as order information"><TextArea rows={4} value={form.orderRules} onChange={(e) => setForm({ ...form, orderRules: e.target.value })} /></Field></div>
          </div>
          <div className="mt-6 border-t border-[#EAE1D4] pt-5 dark:border-[#352B24]">
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <div>
                <h4 className="font-serif text-lg font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Maintenance mode</h4>
                <p className="mt-1 text-xs text-[#7A6A5A] dark:text-[#A89888]">Temporarily close the storefront to customers. Admin access remains available.</p>
              </div>
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                className="mt-1 h-5 w-5 shrink-0 accent-[#B46535]"
              />
            </label>
            {form.maintenanceMode && (
              <div className="mt-4">
                <Field label="Maintenance message" error={errors.maintenanceMessage} hint="Shown on the storefront while maintenance mode is on.">
                  <TextArea rows={3} value={form.maintenanceMessage} onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })} placeholder="We'll be back soon!" />
                </Field>
              </div>
            )}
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
              <Field label="Current password" error={errors.currentPassword}><Input type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} placeholder="Enter current password" /></Field>
              <Field label="New password" error={errors.newPassword}><Input type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} placeholder="Enter new password" /></Field>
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
