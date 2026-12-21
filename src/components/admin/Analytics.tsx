import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, LoadingState, SectionTitle, Select, fmtMoney } from './ui';

function rangeToDates(range: string) {
  const to = new Date();
  const from = new Date(to);
  if (range === '7d') {
    from.setDate(to.getDate() - 6);
  } else if (range === '90d') {
    from.setDate(to.getDate() - 89);
  } else if (range === 'year') {
    from.setMonth(0, 1);
  } else if (range !== 'today') {
    from.setDate(to.getDate() - 29);
  }
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: fmt(from), to: fmt(to) };
}

export function AnalyticsPanel({ onNavigate }: { onNavigate?: (section: string) => void }) {
  const { t } = useTranslation();
  const [range, setRange] = useState('30d');
  const [group, setGroup] = useState('day');
  const dates = rangeToDates(range);
  const { data, loading, error, refetch } = useAdminResource(`analytics:${range}:${group}`, () => adminApi.analytics({ ...dates, group }));

  if (loading) return <LoadingState label={t('analytics_loading')} />;
  if (error || !data) return <ErrorState message={error || t('analytics_load_error')} onRetry={() => void refetch()} />;

  const kpis = (data.kpis ?? {}) as ApiRow;
  const series = Array.isArray(data.series) ? data.series as ApiRow[] : Array.isArray(data.revenueSeries) ? data.revenueSeries as ApiRow[] : [];
  const bestSellers = Array.isArray(data.bestSellers) ? data.bestSellers as ApiRow[] : [];
  const categorySales = Array.isArray(data.categorySales) ? data.categorySales as ApiRow[] : [];
  const paymentMix = Array.isArray(data.paymentMix) ? data.paymentMix as ApiRow[] : [];
  const maxRev = Math.max(1, ...series.map((r) => Number(r.revenue ?? r.total ?? 0)));
  const hasRevenue = series.some((r) => Number(r.revenue ?? r.total ?? 0) > 0);

  const viewOrdersButton = (
    <button onClick={() => onNavigate?.('orders')} className="rounded-full border border-[#DDD0BE] px-4 py-2 text-xs font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]">
      {t('analytics_view_orders')}
    </button>
  );

  return (
    <div>
      <SectionTitle eyebrow={t('admin_analytics')} title={t('analytics_title')} subtitle={t('analytics_subtitle')} action={
        <div className="flex flex-wrap gap-3">
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-[150px]">
            <option value="today">{t('range_today')}</option>
            <option value="7d">{t('range_7d')}</option>
            <option value="30d">{t('range_30d')}</option>
            <option value="90d">{t('range_90d')}</option>
            <option value="year">{t('range_year')}</option>
          </Select>
          <Select value={group} onChange={(e) => setGroup(e.target.value)} className="w-[140px]">
            <option value="day">{t('group_day')}</option>
            <option value="week">{t('group_week')}</option>
            <option value="month">{t('group_month')}</option>
            <option value="year">{t('group_year')}</option>
          </Select>
        </div>
      } />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: t('analytics_kpi_revenue'), value: fmtMoney(kpis.totalRevenue ?? kpis.revenue ?? 0) },
          { label: t('analytics_kpi_orders'), value: String(kpis.totalOrders ?? kpis.orders ?? 0) },
          { label: t('analytics_kpi_avg_order'), value: fmtMoney(kpis.averageOrderValue ?? kpis.avgOrderValue ?? 0) },
          { label: t('analytics_kpi_completed'), value: String(kpis.completedOrders ?? 0) },
        ].map((k) => (
          <AdminCard key={k.label} className="p-5">
            <p className="text-sm text-[#6F5B4B] dark:text-[#B9AA9A]">{k.label}</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{k.value}</p>
          </AdminCard>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('analytics_revenue_trend')}</h3>
          <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{t('analytics_revenue_trend_sub')}</p>
          {series.length === 0 ? (
            <div className="mt-6 flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#DDD0BE] dark:border-[#4A3C31]">
              <p className="text-sm text-[#8A7A6A]">{t('analytics_no_data_range')}</p>
              {viewOrdersButton}
            </div>
          ) : !hasRevenue ? (
            <div className="mt-6 flex h-64 flex-col justify-between rounded-xl border border-[#E6DACC] px-4 py-5 dark:border-[#3A2F26]">
              <div className="flex flex-1 items-end">
                <div className="h-px w-full bg-[#DDD0BE] dark:bg-[#4A3C31]" />
              </div>
              <div className="flex flex-col items-center gap-2">
                <p className="text-sm text-[#8A7A6A]">{t('analytics_no_revenue_range')}</p>
                {viewOrdersButton}
              </div>
            </div>
          ) : (
            <div className="mt-6 flex h-64 items-end gap-2">
              {series.map((r, i) => {
                const label = String(r.label ?? r.date ?? r.period ?? i);
                const val = Number(r.revenue ?? r.total ?? 0);
                return (
                  <div key={label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                    {val > 0 ? (
                      <div className="flex h-52 w-full items-end rounded-t-md bg-[#F3EBE0] dark:bg-[#211C18]">
                        <div className="w-full rounded-t-md bg-[#B46535]" style={{ height: `${Math.max(4, (val / maxRev) * 100)}%` }} title={`${label}: ${fmtMoney(val)}`} />
                      </div>
                    ) : (
                      <div className="h-52 w-full border-b border-[#E6DACC] dark:border-[#3A2F26]" title={`${label}: ${fmtMoney(0)}`} />
                    )}
                    <span className="w-full truncate text-center text-[10px] text-[#7A6A5A] dark:text-[#A89888]">{label.slice(5) || label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </AdminCard>

        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('analytics_payment_mix')}</h3>
          <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{t('analytics_payment_mix_sub')}</p>
          <div className="mt-6 space-y-4">
            {paymentMix.length === 0 ? <p className="text-sm text-[#8A7A6A]">{t('analytics_no_payment')}</p> : paymentMix.map((p) => {
              const total = Number(p.revenue ?? p.total ?? 0);
              const count = Number(p.orders ?? p.count ?? 0);
              const max = Math.max(1, ...paymentMix.map((x) => Number(x.revenue ?? x.total ?? 0)));
              return (
                <div key={String(p.method ?? p.name)}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#5A4A3C] dark:text-[#D8CABB]">{String(p.method ?? p.name ?? t('analytics_unknown'))}</span>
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
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('analytics_best_sellers')}</h3>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#A89888]"><tr><th className="py-2 pr-3">{t('analytics_col_product')}</th><th className="py-2 pr-3">{t('analytics_col_qty')}</th><th className="py-2">{t('analytics_col_revenue')}</th></tr></thead>
              <tbody>
                {bestSellers.length === 0 ? <tr><td colSpan={3} className="py-6 text-center text-[#8A7A6A]">{t('analytics_no_sales')}</td></tr> : bestSellers.map((p, i) => (
                  <tr key={String(p.productId ?? p.name ?? i)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="py-3 pr-3 text-[#2B1E16] dark:text-[#F5EEE6]">{String(p.name ?? t('analytics_unknown'))}</td>
                    <td className="py-3 pr-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(p.units ?? p.quantity ?? p.qty ?? 0)}</td>
                    <td className="py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(p.revenue ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
        <AdminCard className="p-5">
          <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('analytics_category_sales')}</h3>
          <div className="mt-4 space-y-4">
            {categorySales.length === 0 ? <p className="py-4 text-sm text-[#8A7A6A]">{t('analytics_no_category')}</p> : categorySales.map((c) => {
              const total = Number(c.revenue ?? c.total ?? 0);
              const max = Math.max(1, ...categorySales.map((x) => Number(x.revenue ?? x.total ?? 0)));
              return (
                <div key={String(c.category ?? c.name)}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#5A4A3C] dark:text-[#D8CABB]">{String(c.category ?? c.name ?? t('analytics_uncategorized'))}</span>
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
