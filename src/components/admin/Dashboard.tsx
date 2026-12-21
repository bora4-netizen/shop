import { useTranslation } from 'react-i18next';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { orderStatusLabel, paymentStatusLabel } from '../../utils';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ErrorState, LoadingState, PrimaryButton, SectionTitle, StatusBadge, fmtDate, fmtMoney } from './ui';

function StatCard({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <AdminCard className={accent ? 'p-5 ring-1 ring-[#B46535]/25' : 'p-5'}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A] dark:text-[#9A8C7E]">{label}</p>
      <p className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{value}</p>
      {hint && <p className="mt-1 text-xs text-[#7A6A5A] dark:text-[#A89888]">{hint}</p>}
    </AdminCard>
  );
}

export function DashboardPanel({ onNavigate }: { onNavigate?: (section: string) => void }) {
  const { t } = useTranslation();
  const { data, loading, error, refetch } = useAdminResource('overview', () => adminApi.overview(), { refreshInterval: 10000 });

  if (loading && !data) return <LoadingState label={t('dashboard_loading')} />;
  if (error && !data) return <ErrorState message={error} onRetry={() => void refetch()} />;
  if (!data) return <ErrorState message={t('dashboard_load_error')} onRetry={() => void refetch()} />;

  const kpis = (data.kpis ?? {}) as ApiRow;
  const recentOrders = Array.isArray(data.recentOrders) ? data.recentOrders as ApiRow[] : [];
  const lowStock = Array.isArray(data.lowStock) ? data.lowStock as ApiRow[] : [];

  return (
    <div>
      <SectionTitle
        eyebrow={t('admin_dashboard')}
        title={t('dashboard_title')}
        subtitle={t('dashboard_subtitle')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => void refetch()} className="rounded-full border border-[#DDD0BE] px-4 py-2 text-xs font-medium text-[#5A4A3C] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]">{t('refresh')}</button>
            <button onClick={() => onNavigate?.('analytics')} className="rounded-full bg-[#2B1E16] px-4 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#3A2A1F] dark:bg-[#B46535] dark:hover:bg-[#A0582F]">{t('dashboard_detailed_analytics')}</button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard accent label={t('dashboard_today_revenue')} value={fmtMoney(kpis.todayRevenue)} hint={t('dashboard_orders_today', { count: Number(kpis.todayOrders ?? 0) })} />
        <StatCard label={t('dashboard_active_orders')} value={String(kpis.activeOrders ?? 0)} hint={t('dashboard_active_hint')} />
        <StatCard label={t('admin_products')} value={String(kpis.totalProducts ?? 0)} />
        <StatCard label={t('dashboard_low_stock')} value={String(kpis.lowStockCount ?? 0)} hint={Number(kpis.lowStockCount ?? 0) > 0 ? t('dashboard_low_stock_needs') : t('dashboard_low_stock_ok')} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <AdminCard className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#EAE1D4] px-5 py-4 dark:border-[#352B24]">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('dashboard_recent_orders')}</h3>
              <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{t('dashboard_recent_orders_sub')}</p>
            </div>
            <PrimaryButton onClick={() => onNavigate?.('orders')}>{t('dashboard_view_all_orders')}</PrimaryButton>
          </div>
          {recentOrders.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#8A7A6A]">{t('dashboard_no_orders')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">{t('admin_col_order')}</th>
                    <th className="px-5 py-3 font-semibold">{t('admin_col_customer')}</th>
                    <th className="px-5 py-3 font-semibold">{t('admin_col_placed')}</th>
                    <th className="px-5 py-3 font-semibold">{t('admin_col_payment')}</th>
                    <th className="px-5 py-3 font-semibold">{t('admin_col_total')}</th>
                    <th className="px-5 py-3 font-semibold">{t('admin_col_status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.slice(0, 8).map((order) => {
                    const paymentStatus = String(order.paymentStatus ?? 'Pending');
                    const orderStatus = String(order.status ?? 'New Order');
                    return (
                      <tr key={String(order.id)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                        <td className="px-5 py-3 font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(order.code ?? order.id)}</td>
                        <td className="px-5 py-3 text-[#5A4A3C] dark:text-[#D8CABB]">{String(order.customerName ?? '—')}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-[#7A6A5A] dark:text-[#B9AA9A]">{fmtDate(order.createdAt)}</td>
                        <td className="px-5 py-3"><StatusBadge value={paymentStatus} label={paymentStatusLabel(paymentStatus)} /></td>
                        <td className="px-5 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{fmtMoney(order.total)}</td>
                        <td className="px-5 py-3"><StatusBadge value={orderStatus} label={orderStatusLabel(orderStatus)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        <AdminCard className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('dashboard_low_stock')}</h3>
              <p className="mt-1 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">{t('dashboard_low_stock_sub')}</p>
            </div>
            <button onClick={() => onNavigate?.('inventory')} className="text-xs font-medium text-[#B46535] hover:underline">{t('admin_inventory')}</button>
          </div>
          <div className="mt-4 space-y-3">
            {lowStock.length === 0 ? <p className="py-4 text-sm text-[#8A7A6A]">{t('dashboard_all_stocked')}</p> : lowStock.map((product) => {
              const stockQty = Number(product.stockQty ?? 0);
              const outOfStock = stockQty === 0;
              return (
                <div key={String(product.id)} className="flex items-center justify-between gap-3 border-b border-[#EBE1D5] pb-3 last:border-0 last:pb-0 dark:border-[#352B24]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{String(product.name ?? t('product_fallback'))}</p>
                    <p className="text-xs text-[#8A7A6A]">{t('dashboard_threshold', { value: String(product.threshold ?? 0) })}</p>
                  </div>
                  <StatusBadge value={outOfStock ? 'Out of stock' : 'Low stock'} label={outOfStock ? t('out_of_stock') : t('dashboard_low_stock')} />
                  <span className="shrink-0 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('dashboard_left', { count: stockQty })}</span>
                </div>
              );
            })}
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
