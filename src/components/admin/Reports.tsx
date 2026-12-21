import { useState } from 'react';
import { Download } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, Input, LoadingState, SectionTitle, Select, fmtDate } from './ui';

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function ReportsPanel() {
  const [type, setType] = useState('revenue');
  const [from, setFrom] = useState(() => localDate(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(() => localDate(new Date()));
  const { data, loading, error, refetch } = useAdminResource(`reports:${type}:${from}:${to}`, () => adminApi.reports({ type, from, to }));

  const report = ((data?.report && typeof data.report === 'object' && !Array.isArray(data.report)) ? data.report : data) as ApiRow | null;
  const rows = Array.isArray(report?.rows) ? report!.rows as ApiRow[] : [];
  const rawColumns = Array.isArray(report?.columns) ? report!.columns as ApiRow[] : [];
  const columns = rawColumns.length
    ? rawColumns.map((c) => ({ key: String(c.key ?? c.id ?? ''), label: String(c.label ?? c.key ?? '') }))
    : (rows.length ? Object.keys(rows[0]).slice(0, 6).map((k) => ({ key: k, label: k.replace(/([A-Z_])/g, ' $1').trim() })) : []);
  const summaryRaw = report?.summary;
  const summaryEntries: { label: string; value: string }[] = Array.isArray(summaryRaw)
    ? (summaryRaw as ApiRow[]).map((s) => ({ label: String(s.label ?? ''), value: String(s.value ?? '') }))
    : Object.entries((summaryRaw ?? {}) as ApiRow).map(([label, value]) => ({ label, value: String(value ?? '') }));
  const cards = summaryEntries.length > 0
    ? summaryEntries.slice(0, 4)
    : [
        { label: 'Records', value: String(rows.length) },
        { label: 'Period', value: `${fmtDate(from)} — ${fmtDate(to)}` },
      ];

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
              <option value="revenue">Revenue</option>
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
              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {cards.map((card) => (
                  <AdminCard key={card.label} className="p-5">
                    <p className="text-sm text-[#6F5B4B] dark:text-[#B9AA9A]">{card.label}</p>
                    <p className="mt-2 font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{card.value}</p>
                  </AdminCard>
                ))}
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
                    <tr>{columns.map((c) => <th key={c.key} className="px-5 py-3 font-semibold">{c.label}</th>)}</tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={String(r.id ?? i)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                        {columns.map((c) => <td key={c.key} className="px-5 py-3 text-[#5A4A3C] dark:text-[#D8CABB]">{String(r[c.key] ?? '—')}</td>)}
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
