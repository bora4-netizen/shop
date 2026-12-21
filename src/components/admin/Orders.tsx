import { useState } from 'react';
import { Search, Eye } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PrimaryButton, SecondaryButton, SectionTitle, Select, StatusBadge, fmtDate, fmtMoney } from './ui';

const ORDER_STATUSES = ['New Order', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled'];
const NEXT_STATUS: Record<string, string[]> = {
  'New Order': ['Confirmed', 'Cancelled'],
  Confirmed: ['Preparing', 'Cancelled'],
  Preparing: ['Ready for Pickup', 'Cancelled'],
  'Ready for Pickup': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

function renderItemOptions(options: unknown) {
  if (!options || typeof options !== 'object') return null;
  const o = options as ApiRow;
  const parts: string[] = [];
  if (o.size) parts.push(String(o.size));
  if (o.temperature) parts.push(String(o.temperature));
  if (o.milk) parts.push(String(o.milk));
  if (o.sweetness) parts.push(`${String(o.sweetness)} sweet`);
  const addons = Array.isArray(o.addons) ? o.addons.map(String) : [];
  const note = o.specialInstructions ? String(o.specialInstructions) : '';
  if (!parts.length && !addons.length && !note) return null;
  return (
    <div className="mt-1 space-y-0.5 text-xs text-[#8A7A6A]">
      {parts.length > 0 && <div>{parts.join(' · ')}</div>}
      {addons.length > 0 && <div>Add-ons: {addons.join(', ')}</div>}
      {note && <div>Note: {note}</div>}
    </div>
  );
}

export function OrdersPanel({ refreshInterval = 0 }: { refreshInterval?: number }) {
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, loading, error, refetch } = useAdminResource(`orders:${status}:${payment}:${q}:${from}:${to}`, () => adminApi.orders({ status, payment, q, from, to }), { refreshInterval });
  const orders = Array.isArray(data?.orders) ? data!.orders as ApiRow[] : [];

  const [selected, setSelected] = useState<ApiRow | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  const openOrder = async (o: ApiRow) => {
    setActionError('');
    setDetailLoading(true);
    setSelected(o);
    try {
      const res = await adminApi.order(String(o.id));
      setSelected((res.order ?? res) as ApiRow);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load order details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (next: string) => {
    if (!selected) return;
    setSavingStatus(true); setActionError('');
    try { const res = await adminApi.updateOrderStatus(String(selected.id), next); setSelected((res.order ?? res) as ApiRow); await refetch(); }
    catch (e) { setActionError(e instanceof Error ? e.message : 'Failed to update status.'); }
    finally { setSavingStatus(false); }
  };
  const updatePayment = async (next: string) => {
    if (!selected) return;
    setSavingPayment(true); setActionError('');
    try { const res = await adminApi.updatePayment(String(selected.id), next); setSelected((res.order ?? res) as ApiRow); await refetch(); }
    catch (e) { setActionError(e instanceof Error ? e.message : 'Failed to update payment.'); }
    finally { setSavingPayment(false); }
  };

  const counts = {
    total: orders.length,
    pending: orders.filter((o) => String(o.status) !== 'Completed' && String(o.status) !== 'Cancelled').length,
  };

  if (loading) return <LoadingState label="Loading orders..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  const items = Array.isArray(selected?.items) ? selected!.items as ApiRow[] : [];
  const timeline = Array.isArray(selected?.timeline) ? selected!.timeline as ApiRow[] : Array.isArray(selected?.statusHistory) ? selected!.statusHistory as ApiRow[] : [];
  const currentStatus = String(selected?.status ?? 'New Order');
  const nextStatuses = NEXT_STATUS[currentStatus] ?? [];
  const nextAdvance = nextStatuses.find((next) => next !== 'Cancelled');
  const currentPaymentStatus = String(selected?.paymentStatus ?? 'Pending');
  const paymentPending = currentPaymentStatus === 'Pending';

  return (
    <div>
      <SectionTitle eyebrow="Management" title="Orders" subtitle={`${counts.total} orders · ${counts.pending} active`} compact />
      <AdminCard>
        <div className="grid grid-cols-1 gap-3 border-b border-[#EAE1D4] p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,0.85fr)_minmax(0,0.85fr)_minmax(0,1.8fr)] dark:border-[#352B24]">
          <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A8C7C]" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code, name, contact..." className="min-w-0 pl-9" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="min-w-0"><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          <Select value={payment} onChange={(e) => setPayment(e.target.value)} className="min-w-0"><option value="">All payments</option>{['Paid', 'Pending', 'Failed'].map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2 xl:col-span-1">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-w-0" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-w-0" />
          </div>
        </div>
        {orders.length === 0 ? <EmptyState title="No orders found" subtitle="Try adjusting filters or wait for new orders." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Order</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Type</th>
                  <th className="px-5 py-3 font-semibold">Payment</th>
                  <th className="px-5 py-3 font-semibold">Total</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={String(o.id)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="px-5 py-3 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(o.code ?? o.id)}</td>
                    <td className="px-5 py-3 text-[#5A4A3C] dark:text-[#D8CABB]"><div>{String(o.customerName ?? '—')}</div><div className="text-xs text-[#8A7A6A]">{String(o.contact ?? '')}</div></td>
                    <td className="px-5 py-3 text-[#7A6A5A] dark:text-[#B9AA9A] whitespace-nowrap">{fmtDate(o.createdAt)}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(o.orderType ?? '—')}</td>
                    <td className="px-5 py-3"><StatusBadge value={String(o.paymentStatus ?? 'Pending')} /></td>
                    <td className="px-5 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(o.total)}</td>
                    <td className="px-5 py-3"><StatusBadge value={String(o.status ?? 'New Order')} /></td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => void openOrder(o)} className="inline-flex items-center gap-2 rounded-full border border-[#DDD0BE] px-3 py-1.5 text-xs font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]"><Eye className="h-3.5 w-3.5" />View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal open={!!selected} title={selected ? `Order ${String(selected.code ?? selected.id)}` : 'Order'} onClose={() => setSelected(null)} wide>
        {selected && (
          <div className="space-y-6">
            {actionError && <div className="rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{actionError}</div>}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]">
                <p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Customer</p>
                <p className="mt-2 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(selected.customerName ?? '—')}</p>
                <p className="text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">{String(selected.contact ?? '')}</p>
                <p className="mt-2 text-xs text-[#8A7A6A]">{String(selected.orderType ?? '')}{selected.tableNumber ? ` · Table ${String(selected.tableNumber)}` : ''}</p>
              </div>
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]">
                <p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Payment</p>
                <div className="mt-2"><StatusBadge value={String(selected.paymentStatus ?? 'Pending')} /></div>
                <p className="mt-2 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">Method: {String(selected.paymentMethod ?? '—')}</p>
                <p className="text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">Pickup: {String(selected.pickupTime ?? '—')}</p>
              </div>
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]">
                <p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Total</p>
                <p className="mt-2 font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(selected.total)}</p>
                <p className="text-xs text-[#8A7A6A]">Subtotal {fmtMoney(selected.subtotal)} · Tax {fmtMoney(selected.tax)}</p>
                {Number(selected.discount ?? selected.discountAmount ?? 0) > 0 && <p className="text-xs text-[#6B8F5E]">Discount -{fmtMoney(selected.discount ?? selected.discountAmount)}{selected.promoCode ? ` (${String(selected.promoCode)})` : ''}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Order status">
                <div className="space-y-2">
                  <Select value={currentStatus} onChange={(e) => void updateStatus(e.target.value)} disabled={savingStatus || detailLoading || nextStatuses.length === 0}>
                    {[currentStatus, ...nextStatuses].map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                  {nextAdvance ? (
                    <SecondaryButton disabled={savingStatus || detailLoading} onClick={() => void updateStatus(nextAdvance)}>{savingStatus ? 'Updating...' : `Advance to ${nextAdvance}`}</SecondaryButton>
                  ) : (
                    <p className="text-xs text-[#8A7A6A]">{currentStatus === 'Cancelled' ? 'This order is cancelled and cannot be changed.' : 'This order is complete.'}</p>
                  )}
                </div>
              </Field>
              <Field label="Payment status" hint={paymentPending ? 'Only pending payments can be updated.' : 'Final payment status cannot be changed.'}>
                <Select
                  value={currentPaymentStatus}
                  onChange={(e) => { if (e.target.value !== currentPaymentStatus) void updatePayment(e.target.value); }}
                  disabled={savingPayment || detailLoading || !paymentPending}
                >
                  {paymentPending ? (
                    <>
                      <option value="Pending" disabled>Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Failed">Failed</option>
                    </>
                  ) : (
                    <option value={currentPaymentStatus}>{currentPaymentStatus}</option>
                  )}
                </Select>
              </Field>
            </div>

            <div>
              <h4 className="mb-3 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Items</h4>
              <div className="overflow-x-auto rounded-xl border border-[#EAE1D4] dark:border-[#352B24]">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-[#F7F2EA] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                    <tr><th className="px-4 py-2.5">Item</th><th className="px-4 py-2.5">Qty</th><th className="px-4 py-2.5">Unit</th><th className="px-4 py-2.5">Total</th></tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-[#8A7A6A]">{detailLoading ? 'Loading items...' : 'No items.'}</td></tr> : items.map((it, idx) => (
                      <tr key={String(it.id ?? idx)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                        <td className="px-4 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">
                          <div>{String(it.productName ?? it.name ?? 'Item')}</div>
                          {it.variantName && <div className="text-xs text-[#8A7A6A]">{String(it.variantName)}</div>}
                          {renderItemOptions(it.options)}
                        </td>
                        <td className="px-4 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(it.quantity ?? 0)}</td>
                        <td className="px-4 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{fmtMoney(it.unitPrice ?? it.price)}</td>
                        <td className="px-4 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(it.lineTotal ?? (Number(it.unitPrice ?? it.price ?? 0) * Number(it.quantity ?? 0)))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="mb-3 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Timeline</h4>
              {timeline.length === 0 ? <p className="text-sm text-[#8A7A6A]">No timeline events.</p> : (
                <div className="space-y-3">
                  {timeline.map((t, i) => (
                    <div key={String(t.id ?? i)} className="flex gap-3">
                      <div className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#B46535]" />
                      <div>
                        <p className="text-sm text-[#2B1E16] dark:text-[#F5EEE6]">
                          {t.from ? `${String(t.from)} → ${String(t.to ?? '')}` : String(t.status ?? t.label ?? t.message ?? 'Update')}
                        </p>
                        <p className="text-xs text-[#8A7A6A]">
                          {fmtDate(t.at ?? t.createdAt ?? t.time)}
                          {t.actor ? ` · ${String(t.actor)}` : ''}
                          {t.note ? ` · ${String(t.note)}` : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3">
              <SecondaryButton onClick={() => setSelected(null)}>Close</SecondaryButton>
              <PrimaryButton onClick={() => void refetch()}>Refresh list</PrimaryButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
