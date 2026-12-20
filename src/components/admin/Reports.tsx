import { useState } from 'react';
import { Download } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, Input, LoadingState, SectionTitle, Select, fmtDate, fmtMoney } from './ui';

export function ReportsPanel() {
  const [type, setType] = useState('sales');
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const { data, loading, error, refetch } = useAdminResource(`reports:${type}:${from}:${to}`, () => adminApi.reports({ type, from, to }));

  const rows = Array.isArray(data?.rows) ? data!.rows as ApiRow[] : Array.isArray(data?.report) ? data!.report as ApiRow[] : [];
  const summary = (data?.summary ?? {}) as ApiRow;
  const columns = Array.isArray(data?.columns) ? data!.columns.map(String) : rows.length ? Object.keys(rows[0]).slice(0, 6) : [];

  const download = (format: 'pdf' | 'xlsx') => {
    window.location.href = adminApi.reportFileUrl({ type, format, from, to });
  };

  return (
    <div>
      <SectionTitle eyebrow="Business" title="Reports" subtitle="Generate and export business reports." action={
        <div className="flex flex-wrap gap-2">
          <button onClick={() => download('pdf')} className="inline-flex items-center gap-2 rounded-full border border-[#DDD0BE] px-4 py-2.5 text-sm font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]"><Download className="h-4 w-4" />PDF</button>
          <button onClick={() => download('xlsx')} className="inline-flex items-center gap-2 rounded-full bg-[#2B1E16] px-4 py-2.5 text-sm font-medium text-[#FAF6F0] hover:bg-[#3A2A1F] dark:bg-[#B46535] dark:hover:bg-[#A0582F]"><Download className="h-4 w-4" />Excel</button>
        </div>
      } />

      <AdminCard className="mb-6 p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#B9AA9A]">Report type</span>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="sales">Sales</option>
              <option value="orders">Orders</option>
              <option value="products">Products</option>
              <option value="customers">Customers</option>
              <option value="inventory">Inventory</option>
              <option value="promotions">Promotions</option>
            </Select>
          </label>
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#B9AA9A]">From</span><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#B9AA9A]">To</span><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <div className="flex items-end"><button onClick={() => void refetch()} className="w-full rounded-full bg-[#2B1E16] px-4 py-2.5 text-sm font-medium text-[#FAF6F0] hover:bg-[#3A2A1F] dark:bg-[#B46535] dark:hover:bg-[#A0582F]">Run report</button></div>
        </div>
      </AdminCard>

      {loading && data === null ? <LoadingState label="Generating report..." /> : error ? <ErrorState message={error} onRetry={() => void refetch()} /> : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <AdminCard className="p-5"><p className="text-sm text-[#6F5B4B] dark:text-[#B9AA9A]">Total revenue</p><p className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(summary.revenue ?? summary.totalRevenue)}</p></AdminCard>
            <AdminCard className="p-5"><p className="text-sm text-[#6F5B4B] dark:text-[#B9AA9A]">Records</p><p className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{String(summary.count ?? summary.total ?? rows.length)}</p></AdminCard>
            <AdminCard className="p-5"><p className="text-sm text-[#6F5B4B] dark:text-[#B9AA9A]">Period</p><p className="mt-2 text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{fmtDate(from)} — {fmtDate(to)}</p></AdminCard>
          </div>
          <AdminCard>
            <div className="border-b border-[#EAE1D4] px-5 py-4 dark:border-[#352B24]">
              <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Preview</h3>
              <p className="text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{rows.length} rows · {loading ? 'refreshing...' : 'up to date'}</p>
            </div>
            {rows.length === 0 ? <div className="p-10 text-center text-sm text-[#8A7A6A]">No data for this report.</div> : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                    <tr>{columns.map((c) => <th key={c} className="px-5 py-3 font-semibold">{c.replace(/([A-Z])/g, ' $1')}</th>)}</tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={String(r.id ?? i)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                        {columns.map((c) => <td key={c} className="px-5 py-3 text-[#5A4A3C] dark:text-[#D8CABB]">{String(r[c] ?? '—')}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminCard>
        </>
      )}
    </div>
  );
}
