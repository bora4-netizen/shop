import { useState } from 'react';
import { Search, Eye, Users } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, EmptyState, ErrorState, Input, LoadingState, Modal, SectionTitle, StatusBadge, fmtDate, fmtMoney } from './ui';

export function CustomersPanel() {
  const [q, setQ] = useState('');
  const { data, loading, error, refetch } = useAdminResource(`customers:${q}`, () => adminApi.customers({ q }));
  const customers = Array.isArray(data?.customers) ? data!.customers as ApiRow[] : [];
  const [selected, setSelected] = useState<ApiRow | null>(null);
  const [detail, setDetail] = useState<ApiRow | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const openCustomer = async (c: ApiRow) => {
    setSelected(c); setDetail(null); setDetailError(''); setDetailLoading(true);
    try {
      const res = await adminApi.customer(String(c.id));
      setDetail(res as ApiRow);
    } catch (e) { setDetailError(e instanceof Error ? e.message : 'Failed to load customer details.'); }
    finally { setDetailLoading(false); }
  };

  const history = Array.isArray(detail?.orders) ? detail!.orders as ApiRow[] : Array.isArray(detail?.orderHistory) ? detail!.orderHistory as ApiRow[] : [];

  if (loading) return <LoadingState label="Loading customers..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  return (
    <div>
      <SectionTitle eyebrow="Management" title="Customers" subtitle={`${customers.length} customers`} />
      <AdminCard>
        <div className="border-b border-[#EAE1D4] p-4 dark:border-[#352B24]">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A8C7C]" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email..." className="pl-9" />
          </div>
        </div>
        {customers.length === 0 ? <EmptyState title="No customers found" subtitle="Customers will appear here after their first order." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                <tr><th className="px-5 py-3 font-semibold">Customer</th><th className="px-5 py-3 font-semibold">Contact</th><th className="px-5 py-3 font-semibold">Orders</th><th className="px-5 py-3 font-semibold">Total spend</th><th className="px-5 py-3 font-semibold">Last order</th><th className="px-5 py-3 font-semibold">Role</th><th className="px-5 py-3 text-right font-semibold">Action</th></tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={String(c.id)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFE6DA] text-[#7A6A58] dark:bg-[#2A221D] dark:text-[#D8CABB]"><Users className="h-4 w-4" /></div>
                        <span className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(c.name ?? c.customerName ?? 'Unknown')}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(c.email ?? c.contact ?? '—')}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(c.totalOrders ?? c.orderCount ?? 0)}</td>
                    <td className="px-5 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(c.totalSpend ?? c.spend)}</td>
                    <td className="px-5 py-3 text-[#7A6A5A] dark:text-[#B9AA9A]">{fmtDate(c.lastOrderAt)}</td>
                    <td className="px-5 py-3"><StatusBadge value={String(c.role ?? 'customer')} /></td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => void openCustomer(c)} className="inline-flex items-center gap-2 rounded-full border border-[#DDD0BE] px-3 py-1.5 text-xs font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]"><Eye className="h-3.5 w-3.5" />View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal open={!!selected} title="Customer details" onClose={() => setSelected(null)} wide>
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]"><p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Name</p><p className="mt-2 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(detail?.name ?? selected.name ?? selected.customerName ?? '—')}</p></div>
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]"><p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Email</p><p className="mt-2 text-sm text-[#2B1E16] dark:text-[#F5EEE6]">{String(detail?.email ?? selected.email ?? '—')}</p></div>
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]"><p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Contact</p><p className="mt-2 text-sm text-[#2B1E16] dark:text-[#F5EEE6]">{String(detail?.contact ?? selected.contact ?? '—')}</p></div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]"><p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Total orders</p><p className="mt-2 font-serif text-2xl text-[#2B1E16] dark:text-[#F5EEE6]">{String(detail?.totalOrders ?? selected.totalOrders ?? 0)}</p></div>
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]"><p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Total spend</p><p className="mt-2 font-serif text-2xl text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(detail?.totalSpend ?? selected.totalSpend)}</p></div>
              <div className="rounded-xl bg-[#F7F2EA] p-4 dark:bg-[#211C18]"><p className="text-xs uppercase tracking-[0.12em] text-[#8A7A6A]">Last order</p><p className="mt-2 text-sm text-[#2B1E16] dark:text-[#F5EEE6]">{fmtDate(detail?.lastOrderAt ?? selected.lastOrderAt)}</p></div>
            </div>

            <div>
              <h4 className="mb-3 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Order history</h4>
              {detailLoading ? <p className="text-sm text-[#8A7A6A]">Loading history...</p> : detailError ? <p className="rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{detailError}</p> : history.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#8A7A6A]">No orders yet.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#EAE1D4] dark:border-[#352B24]">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-[#F7F2EA] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]"><tr><th className="px-4 py-2.5">Order</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">Payment</th><th className="px-4 py-2.5">Total</th><th className="px-4 py-2.5">Status</th></tr></thead>
                    <tbody>
                      {history.map((o, i) => (
                        <tr key={String(o.id ?? i)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                          <td className="px-4 py-3 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(o.code ?? o.id)}</td>
                          <td className="px-4 py-3 text-[#7A6A5A] dark:text-[#B9AA9A]">{fmtDate(o.createdAt)}</td>
                          <td className="px-4 py-3"><StatusBadge value={String(o.paymentStatus ?? 'Pending')} /></td>
                          <td className="px-4 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(o.total)}</td>
                          <td className="px-4 py-3"><StatusBadge value={String(o.status ?? 'New Order')} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
