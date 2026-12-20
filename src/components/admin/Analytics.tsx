import { useState } from 'react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, LoadingState, SectionTitle, Select, fmtMoney } from './ui';

export function AnalyticsPanel() {
  const [range, setRange] = useState('30d');
  const [group, setGroup] = useState('day');
  const { data, loading, error, refetch } = useAdminResource(`analytics:${range}:${group}`, () => adminApi.analytics({ range, group }));

  if (loading) return <LoadingState label="Loading analytics..." />;
  if (error || !data) return <ErrorState message={error || 'Could not load analytics.'} onRetry={() => void refetch()} />;

  const kpis = (data.kpis ?? {}) as ApiRow;
  const series = Array.isArray(data.revenueSeries) ? data.revenueSeries as ApiRow[] : [];
  const bestSellers = Array.isArray(data.bestSellers) ? data.bestSellers as ApiRow[] : [];
  const categorySales = Array.isArray(data.categorySales) ? data.categorySales as ApiRow[] : [];
  const paymentMix = Array.isArray(data.paymentMix) ? data.paymentMix as ApiRow[] : [];
  const maxRev = Math.max(1, ...series.map((r) => Number(r.revenue ?? r.total ?? 0)));

  return (
    <div>
      <SectionTitle eyebrow="Analytics" title="Performance insights" subtitle="Track revenue, product performance, and payment mix." action={
        <div className="flex flex-wrap gap-3">
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-[150px]">
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="year">Year</option>
          </Select>
          <Select value={group} onChange={(e) => setGroup(e.target.value)} className="w-[140px]">
            <option value="day">By day</option>
            <option value="week">By week</option>
            <option value="month">By month</option>
            <option value="year">By year</option>
          </Select>
        </div>
      } />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Revenue', value: fmtMoney(kpis.revenue ?? 0) },
          { label: 'Orders', value: String(kpis.orders ?? 0) },
          { label: 'Average order', value: fmtMoney(kpis.avgOrderValue ?? 0) },
          { label: 'Items sold', value: String(kpis.itemsSold ?? 0) },
        ].map((k) => (
          <AdminCard key={k.label} className="p-5">
            <p className="text-sm text-[#6F5B4B] dark:text-[#B9AA9A]">{k.label}</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{k.value}</p>
          </AdminCard>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Revenue trend</h3>
          <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">Gross revenue over time</p>
          <div className="mt-6 flex h-64 items-end gap-2">
            {series.length === 0 ? <p className="m-auto text-sm text-[#8A7A6A]">No data for this range.</p> : series.map((r, i) => {
              const val = Number(r.revenue ?? r.total ?? 0);
              return (
                <div key={String(r.label ?? r.date ?? i)} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                  <div className="flex h-52 w-full items-end rounded-t-md bg-[#F3EBE0] dark:bg-[#211C18]">
                    <div className="w-full rounded-t-md bg-[#B46535]" style={{ height: `${Math.max(4, (val / maxRev) * 100)}%` }} title={`${String(r.label ?? r.date ?? '')}: ${fmtMoney(val)}`} />
                  </div>
                  <span className="w-full truncate text-center text-[10px] text-[#7A6A5A] dark:text-[#A89888]">{String(r.label ?? r.date ?? '').slice(5) || String(r.label ?? '')}</span>
                </div>
              );
            })}
          </div>
        </AdminCard>

        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Payment mix</h3>
          <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">How customers pay</p>
          <div className="mt-6 space-y-4">
            {paymentMix.length === 0 ? <p className="text-sm text-[#8A7A6A]">No payment data.</p> : paymentMix.map((p) => {
              const total = Number(p.total ?? p.revenue ?? 0);
              const count = Number(p.count ?? 0);
              const max = Math.max(1, ...paymentMix.map((x) => Number(x.total ?? x.revenue ?? 0)));
              return (
                <div key={String(p.method ?? p.name)}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#5A4A3C] dark:text-[#D8CABB]">{String(p.method ?? p.name ?? 'Unknown')}</span>
                    <span className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(total)} <span className="font-normal text-[#8A7A6A]">({count})</span></span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EFE6DA] dark:bg-[#2A221D]"><div className="h-full rounded-full bg-[#7A9A68]" style={{ width: `${(total / max) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
        </AdminCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Best sellers</h3>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#A89888]"><tr><th className="py-2 pr-3">Product</th><th className="py-2 pr-3">Qty</th><th className="py-2">Revenue</th></tr></thead>
              <tbody>
                {bestSellers.length === 0 ? <tr><td colSpan={3} className="py-6 text-center text-[#8A7A6A]">No sales data.</td></tr> : bestSellers.map((p, i) => (
                  <tr key={String(p.productId ?? p.name ?? i)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="py-3 pr-3 text-[#2B1E16] dark:text-[#F5EEE6]">{String(p.name ?? 'Unknown')}</td>
                    <td className="py-3 pr-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(p.quantity ?? p.qty ?? 0)}</td>
                    <td className="py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(p.revenue ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Category sales</h3>
          <div className="mt-4 space-y-4">
            {categorySales.length === 0 ? <p className="py-4 text-sm text-[#8A7A6A]">No category data.</p> : categorySales.map((c) => {
              const total = Number(c.revenue ?? c.total ?? 0);
              const max = Math.max(1, ...categorySales.map((x) => Number(x.revenue ?? x.total ?? 0)));
              return (
                <div key={String(c.category ?? c.name)}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#5A4A3C] dark:text-[#D8CABB]">{String(c.category ?? c.name ?? 'Uncategorized')}</span>
                    <span className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(total)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EFE6DA] dark:bg-[#2A221D]"><div className="h-full rounded-full bg-[#C48B5A]" style={{ width: `${(total / max) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
