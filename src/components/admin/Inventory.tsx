import { useState } from 'react';
import { RefreshCcw } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow, ApiProduct } from '../../lib/api';
import { invalidateAdminResources, useAdminResource } from './useAdminResource';
import { AdminCard, EmptyState, ErrorState, Field, Input, LoadingState, PrimaryButton, SectionTitle, Select, StatusBadge, TextArea, fmtDate } from './ui';

export function InventoryPanel() {
  const { data, loading, error, refetch } = useAdminResource('inventory', () => adminApi.inventory());
  const { data: history, loading: hLoading, refetch: refetchHistory } = useAdminResource('inventory-history', () => adminApi.inventoryHistory());
  const { data: allProducts } = useAdminResource('inventory-products', () => adminApi.products());

  const lowStock = Array.isArray(data?.items) ? data!.items as ApiProduct[] : Array.isArray(data?.lowStockProducts) ? data!.lowStockProducts as ApiProduct[] : Array.isArray(data?.products) ? data!.products as ApiProduct[] : [];
  const productOptions = (allProducts?.products ?? []) as ApiProduct[];
  const adjustments = Array.isArray(history?.adjustments) ? history!.adjustments as ApiRow[] : Array.isArray(history?.history) ? history!.history as ApiRow[] : [];

  const [productId, setProductId] = useState('');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');

  const save = async () => {
    const next: Record<string, string> = {};
    if (!productId) next.productId = 'Select a product.';
    if (delta === '' || !Number.isFinite(Number(delta)) || Number(delta) === 0) next.delta = 'Enter a non-zero adjustment.';
    if (!reason.trim()) next.reason = 'Reason is required.';
    setErrors(next); setServerError(''); setSuccess('');
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await adminApi.adjustInventory({ productId, delta: Number(delta), reason: reason.trim() });
      setDelta(''); setReason('');
      setSuccess('Inventory adjusted.');
      invalidateAdminResources();
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Failed to adjust inventory.');
    } finally { setSaving(false); }
  };

  if (loading) return <LoadingState label="Loading inventory..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  return (
    <div>
      <SectionTitle eyebrow="Management" title="Inventory" subtitle="Monitor low stock and record adjustments." action={<button onClick={() => { void refetch(); void refetchHistory(); }} className="inline-flex items-center gap-2 rounded-full border border-[#DDD0BE] px-4 py-2.5 text-sm font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]"><RefreshCcw className="h-4 w-4" />Refresh</button>} />
      {serverError && <div className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{serverError}</div>}
      {success && <div className="mb-4 rounded-xl bg-[#E7EFE2] px-4 py-3 text-sm text-[#5F7A4A]">{success}</div>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <AdminCard>
          <div className="border-b border-[#EAE1D4] px-5 py-4 dark:border-[#352B24]">
            <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Low stock</h3>
            <p className="text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{lowStock.length} products need attention</p>
          </div>
          {lowStock.length === 0 ? <EmptyState title="All stocked up" subtitle="No products are below their threshold." /> : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                  <tr><th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Category</th><th className="px-5 py-3 font-semibold">In stock</th><th className="px-5 py-3 font-semibold">Threshold</th><th className="px-5 py-3 font-semibold">Status</th></tr>
                </thead>
                <tbody>
                  {lowStock.map((p) => (
                    <tr key={String(p.id)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                      <td className="px-5 py-3 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(p.name ?? '')}</td>
                      <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(p.category ?? '—')}</td>
                      <td className="px-5 py-3 font-medium text-[#C0564A]">{String(p.stockQty ?? 0)}</td>
                      <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(p.lowStockThreshold ?? 0)}</td>
                      <td className="px-5 py-3"><StatusBadge value={Number(p.stockQty ?? 0) <= 0 ? 'Out of stock' : 'Low stock'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Adjust stock</h3>
          <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">Use negative values to remove stock.</p>
          <div className="mt-5 space-y-4">
            <Field label="Product" error={errors.productId}>
              <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product</option>
                {(productOptions.length ? productOptions : lowStock).map((p) => <option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}
              </Select>
            </Field>
            <Field label="Delta" error={errors.delta} hint="e.g. +20 or -5"><Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="0" /></Field>
            <Field label="Reason" error={errors.reason}><TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Delivery received, damaged goods..." /></Field>
            <PrimaryButton onClick={() => void save()} disabled={saving} className="w-full justify-center">{saving ? 'Adjusting...' : 'Adjust inventory'}</PrimaryButton>
          </div>
        </AdminCard>
      </div>

      <AdminCard className="mt-6">
        <div className="border-b border-[#EAE1D4] px-5 py-4 dark:border-[#352B24]">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Adjustment history</h3>
          <p className="text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">Audit trail of stock changes</p>
        </div>
        {hLoading ? <div className="p-10 text-center text-sm text-[#7A6A5A]">Loading history...</div> : adjustments.length === 0 ? <EmptyState title="No adjustments" subtitle="Stock changes will be recorded here." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                <tr><th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Delta</th><th className="px-5 py-3 font-semibold">Reason</th><th className="px-5 py-3 font-semibold">By</th></tr>
              </thead>
              <tbody>
                {adjustments.map((a, i) => (
                  <tr key={String(a.id ?? i)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="px-5 py-3 text-[#7A6A5A] dark:text-[#B9AA9A] whitespace-nowrap">{fmtDate(a.createdAt ?? a.time)}</td>
                    <td className="px-5 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{String(a.productName ?? a.product?.name ?? a.productId ?? '—')}</td>
                    <td className={`px-5 py-3 font-medium ${Number(a.delta) >= 0 ? 'text-[#5F7A4A]' : 'text-[#C0564A]'}`}>{Number(a.delta) >= 0 ? '+' : ''}{String(a.delta ?? 0)}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(a.reason ?? '—')}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(a.actorName ?? a.userName ?? a.actor ?? '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
