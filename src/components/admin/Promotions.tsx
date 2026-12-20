import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PrimaryButton, SecondaryButton, SectionTitle, Select, StatusBadge, fmtDate, fmtMoney } from './ui';

type Form = { id: string; code: string; type: 'percent' | 'fixed'; value: string; minOrderAmount: string; startsAt: string; expiresAt: string; label: string; active: boolean; usageLimit: string };
const empty = (): Form => ({ id: '', code: '', type: 'percent', value: '', minOrderAmount: '0', startsAt: '', expiresAt: '', label: '', active: true, usageLimit: '' });
const toInputDate = (v: unknown) => { if (!v) return ''; const d = new Date(String(v)); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10); };
const toForm = (p: ApiRow): Form => ({ id: String(p.id), code: String(p.code ?? ''), type: p.type === 'fixed' ? 'fixed' : 'percent', value: String(p.value ?? ''), minOrderAmount: String(p.minOrderAmount ?? 0), startsAt: toInputDate(p.startsAt), expiresAt: toInputDate(p.expiresAt), label: String(p.label ?? ''), active: Boolean(p.active), usageLimit: p.usageLimit == null ? '' : String(p.usageLimit) });

export function PromotionsPanel() {
  const { data, loading, error, refetch } = useAdminResource('promotions', () => adminApi.promotions());
  const promos = Array.isArray(data?.promotions) ? data!.promotions as ApiRow[] : [];
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(empty());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openNew = () => { setForm(empty()); setErrors({}); setServerError(''); setOpen(true); };
  const openEdit = (p: ApiRow) => { setForm(toForm(p)); setErrors({}); setServerError(''); setOpen(true); };

  const save = async () => {
    const next: Record<string, string> = {};
    if (!form.code.trim()) next.code = 'Code is required.';
    if (!form.value || Number(form.value) <= 0) next.value = 'Value must be greater than 0.';
    if (form.type === 'percent' && Number(form.value) > 100) next.value = 'Percent cannot exceed 100.';
    if (!form.expiresAt) next.expiresAt = 'Expiry date is required.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setServerError('');
    const payload = {
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value: Number(form.value),
      minOrderAmount: Number(form.minOrderAmount || 0),
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
      expiresAt: new Date(form.expiresAt).toISOString(),
      label: form.label.trim(),
      active: form.active,
      usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
    };
    try {
      if (form.id) await adminApi.updatePromotion(form.id, payload);
      else await adminApi.createPromotion(payload);
      setOpen(false);
      await refetch();
    } catch (e) { setServerError(e instanceof Error ? e.message : 'Failed to save promotion.'); }
    finally { setSaving(false); }
  };

  const doDelete = async () => {
    if (!confirmId) return;
    setDeleting(true);
    try { await adminApi.deletePromotion(confirmId); setConfirmId(null); await refetch(); }
    catch (e) { setServerError(e instanceof Error ? e.message : 'Failed to delete promotion.'); setConfirmId(null); }
    finally { setDeleting(false); }
  };

  if (loading) return <LoadingState label="Loading promotions..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  return (
    <div>
      <SectionTitle eyebrow="Business" title="Discounts & Promotions" subtitle="Create and manage promo codes." action={<PrimaryButton onClick={openNew}><Plus className="h-4 w-4" />Add promotion</PrimaryButton>} />
      {serverError && <div className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{serverError}</div>}
      <AdminCard>
        {promos.length === 0 ? <EmptyState title="No promotions" subtitle="Create a promo code to run a campaign." action={<PrimaryButton onClick={openNew}><Plus className="h-4 w-4" />Add promotion</PrimaryButton>} /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                <tr><th className="px-5 py-3 font-semibold">Code</th><th className="px-5 py-3 font-semibold">Discount</th><th className="px-5 py-3 font-semibold">Min order</th><th className="px-5 py-3 font-semibold">Usage</th><th className="px-5 py-3 font-semibold">Expires</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr>
              </thead>
              <tbody>
                {promos.map((p) => (
                  <tr key={String(p.id)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(p.code ?? '')}</div>
                      <div className="text-xs text-[#8A7A6A]">{String(p.label ?? '')}</div>
                    </td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{p.type === 'percent' ? `${String(p.value)}%` : fmtMoney(p.value)}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{fmtMoney(p.minOrderAmount)}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(p.usedCount ?? 0)}{p.usageLimit != null ? ` / ${String(p.usageLimit)}` : ''}</td>
                    <td className="px-5 py-3 text-[#7A6A5A] dark:text-[#B9AA9A]">{fmtDate(p.expiresAt)}</td>
                    <td className="px-5 py-3"><StatusBadge value={p.active ? 'Active' : 'Inactive'} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(p)} className="rounded-lg p-2 text-[#7A6A5A] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setConfirmId(String(p.id))} className="rounded-lg p-2 text-[#B85C4A] hover:bg-[#FBEAE8] dark:hover:bg-[#3A2322]" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal open={open} title={form.id ? 'Edit promotion' : 'Add promotion'} onClose={() => setOpen(false)}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Code" error={errors.code}><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="WELCOME10" /></Field>
          <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'percent' | 'fixed' })}><option value="percent">Percent</option><option value="fixed">Fixed amount</option></Select></Field>
          <Field label="Value" error={errors.value}><Input type="number" min="0" step="0.01" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></Field>
          <Field label="Minimum order"><Input type="number" min="0" step="0.01" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} /></Field>
          <Field label="Starts at"><Input type="date" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></Field>
          <Field label="Expires at" error={errors.expiresAt}><Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Label"><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Summer special" /></Field></div>
          <Field label="Usage limit" hint="Blank for unlimited"><Input type="number" min="0" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} /></Field>
          <label className="flex items-end gap-3 pb-2.5 text-sm text-[#5A4A3C] dark:text-[#D8CABB]"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[#B46535]" />Active</label>
        </div>
        {serverError && <p className="mt-4 text-sm text-[#B85C4A]">{serverError}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <SecondaryButton onClick={() => setOpen(false)} disabled={saving}>Cancel</SecondaryButton>
          <PrimaryButton onClick={() => void save()} disabled={saving}>{saving ? 'Saving...' : form.id ? 'Save changes' : 'Create promotion'}</PrimaryButton>
        </div>
      </Modal>

      <ConfirmDialog open={!!confirmId} title="Delete promotion" message="This promotion will be permanently deleted. Existing orders will keep their discounts." busy={deleting} onConfirm={() => void doDelete()} onClose={() => setConfirmId(null)} />
    </div>
  );
}
