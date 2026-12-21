import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, BarChart3, Coffee, FolderTree, ShoppingBag, Users, Boxes, TicketPercent, FileText, Settings as SettingsIcon,
  Bell, Activity, ChevronDown, Menu, X, ArrowLeft, LogOut, Store, Sun, Moon, Languages
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../auth/authStore';
import { animateThemeChange } from '../theme';
import { adminApi } from '../lib/api';
import type { ApiRow } from '../lib/api';

import { DashboardPanel } from './admin/Dashboard';
import { AnalyticsPanel } from './admin/Analytics';
import { ProductsPanel } from './admin/Products';
import { CategoriesPanel } from './admin/Categories';
import { OrdersPanel } from './admin/Orders';
import { CustomersPanel } from './admin/Customers';
import { InventoryPanel } from './admin/Inventory';
import { PromotionsPanel } from './admin/Promotions';
import { ReportsPanel } from './admin/Reports';
import { SettingsPanel } from './admin/Settings';
import { Modal, SecondaryButton, cx, fmtDate } from './admin/ui';

type Section = 'dashboard' | 'analytics' | 'products' | 'categories' | 'orders' | 'customers' | 'inventory' | 'promotions' | 'reports' | 'settings';

const NAV: { groupKey: string; items: { id: Section; labelKey: string; icon: typeof LayoutDashboard }[] }[] = [
  { groupKey: 'nav_group_main', items: [{ id: 'dashboard', labelKey: 'admin_dashboard', icon: LayoutDashboard }, { id: 'analytics', labelKey: 'admin_analytics', icon: BarChart3 }] },
  { groupKey: 'nav_group_management', items: [{ id: 'products', labelKey: 'admin_products', icon: Coffee }, { id: 'categories', labelKey: 'admin_categories', icon: FolderTree }, { id: 'orders', labelKey: 'admin_orders', icon: ShoppingBag }, { id: 'customers', labelKey: 'admin_customers', icon: Users }, { id: 'inventory', labelKey: 'admin_inventory', icon: Boxes }] },
  { groupKey: 'nav_group_business', items: [{ id: 'promotions', labelKey: 'admin_promotions', icon: TicketPercent }, { id: 'reports', labelKey: 'admin_reports', icon: FileText }] },
  { groupKey: 'nav_group_system', items: [{ id: 'settings', labelKey: 'admin_settings', icon: SettingsIcon }] },
];

export function AdminDashboard({ onBack }: { onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const [section, setSection] = useState<Section>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('adminDarkTheme') === 'dark');
  useEffect(() => {
    localStorage.setItem('adminDarkTheme', dark ? 'dark' : 'light');
  }, [dark]);
  const toggleDark = () => {
    animateThemeChange();
    setDark((v) => !v);
  };
  const [notifications, setNotifications] = useState<ApiRow[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [activity, setActivity] = useState<ApiRow[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const unread = notifications.filter((n) => !n.readAt && !n.read).length;
  const activeItem = useMemo(() => NAV.flatMap((g) => g.items).find((i) => i.id === section)!, [section]);
  const activeLabel = t(activeItem.labelKey);
  const currentLang = i18n.resolvedLanguage?.startsWith('km') || i18n.language?.startsWith('km') ? 'km' : 'en';
  const changeLanguage = (lng: 'en' | 'km') => {
    void i18n.changeLanguage(lng);
    localStorage.setItem('rr_locale', lng);
  };

  const loadNotifications = async () => {
    try {
      const res = await adminApi.notifications();
      const list = Array.isArray(res?.notifications) ? res.notifications : Array.isArray(res) ? res : [];
      setNotifications(list as ApiRow[]);
    } catch {
      setNotifications([]);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => void loadNotifications(), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadNotifications();
    }, 15000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, []);

  const openActivity = async () => {
    setActivityOpen(true);
    setActivityLoading(true);
    setActivityError('');
    try {
      const res = await adminApi.activity();
      const list = Array.isArray(res?.activity) ? res.activity : Array.isArray(res?.logs) ? res.logs : Array.isArray(res) ? res : [];
      setActivity(list as ApiRow[]);
    } catch (e) {
      setActivityError(e instanceof Error ? e.message : t('activity_failed'));
      setActivity([]);
    } finally {
      setActivityLoading(false);
    }
  };

  const markRead = async (id: string) => {
    try { await adminApi.readNotification(id); await loadNotifications(); } catch { /* ignore */ }
  };
  const markAllRead = async () => {
    try { await adminApi.readAllNotifications(); await loadNotifications(); } catch { /* ignore */ }
  };
  const handleLogout = async () => { await logout(); onBack(); };

  const navButton = (id: Section, label: string, Icon: typeof LayoutDashboard) => {
    const active = section === id;
    return (
      <button key={id} onClick={() => { setSection(id); setMobileOpen(false); }} className={cx('flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition', active ? 'bg-[#2B1E16] text-[#FAF6F0] dark:bg-[#B46535] dark:text-white' : 'text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:text-[#CFC0B0] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]')}>
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
      </button>
    );
  };

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-4 px-1">
        <div>
          <p className="font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Roast <span className="text-[#B46535]">&</span> Ritual</p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-[#8A7A6A] dark:text-[#9A8C7E]">{t('admin_console')}</p>
        </div>
        <button onClick={() => setMobileOpen(false)} className="rounded-full p-2 text-[#6F5B4B] hover:bg-[#F0E8DC] lg:hidden dark:text-[#CFC0B0] dark:hover:bg-[#2A221D]" aria-label={t('close_menu')}><X className="h-5 w-5" /></button>
      </div>
      <nav className="mt-6 min-h-0 flex-1 space-y-6 overflow-y-auto pt-1 pb-6 pr-1">
        {NAV.map((group) => (
          <div key={group.groupKey}>
            <p className="mb-2 px-3.5 text-[10px] font-semibold uppercase leading-4 tracking-[0.2em] text-[#9A8C7C] dark:text-[#8A7E72]">{t(group.groupKey)}</p>
            <div className="space-y-1">{group.items.map((item) => navButton(item.id, t(item.labelKey), item.icon))}</div>
          </div>
        ))}
      </nav>
      <div className="mt-6 shrink-0 border-t border-[#E6DACC] pt-4 dark:border-[#3A2F26]">
        <button onClick={onBack} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:text-[#CFC0B0] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]">
          <Store className="h-4 w-4" /> {t('back_to_store')}
        </button>
        <button onClick={handleLogout} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#6F5B4B] hover:bg-[#F8EFEA] hover:text-[#B46535] dark:text-[#CFC0B0] dark:hover:bg-[#2A221D]">
          <LogOut className="h-4 w-4" /> {t('logout')}
        </button>
      </div>
    </div>
  );

  return (
    <div className={cx(dark && 'dark')}>
      <div className="min-h-screen bg-[#FAF6F0] text-[#2B1E16] dark:bg-[#141110] dark:text-[#F5EEE6]">
        <div className="mx-auto flex max-w-[1800px]">
          <aside className="hidden w-[280px] shrink-0 border-r border-[#E6DACC] bg-[#FAF6F0] px-5 py-6 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col dark:border-[#3A2F26] dark:bg-[#191513]">
            {sidebar}
          </aside>

          {mobileOpen && (
            <div className="fixed inset-0 z-[70] lg:hidden">
              <div className="absolute inset-0 bg-[#2B1E16]/35" onClick={() => setMobileOpen(false)} />
              <aside className="absolute inset-y-0 left-0 w-[300px] max-w-[85vw] overflow-y-auto border-r border-[#E6DACC] bg-[#FAF6F0] px-5 py-6 dark:border-[#3A2F26] dark:bg-[#191513]">
                {sidebar}
              </aside>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <header className="sticky top-0 z-40 border-b border-[#E6DACC] bg-[#FAF6F0]/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 dark:border-[#3A2F26] dark:bg-[#141110]/90">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button onClick={() => setMobileOpen(true)} className="rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] lg:hidden dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]" aria-label={t('open_menu')}><Menu className="h-5 w-5" /></button>
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">
                      <span>{t('admin')}</span><span>/</span><span className="text-[#6F5B4B] dark:text-[#D8CABB]">{activeLabel}</span>
                    </div>
                    <h1 className="font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{activeLabel}</h1>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3">
                  <div
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#DDD0BE] bg-[#FBF8F3] px-2 text-xs font-semibold dark:border-[#4A3C31] dark:bg-[#1B1613] sm:px-2.5"
                    role="group"
                    aria-label={t('language')}
                  >
                    <Languages className="mr-0.5 hidden h-3.5 w-3.5 shrink-0 text-[#8A7A6A] dark:text-[#A89888] sm:block" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => changeLanguage('en')}
                      aria-pressed={currentLang === 'en'}
                      className={cx('inline-flex h-7 items-center rounded-lg px-2 leading-[1.7] transition', currentLang === 'en' ? 'bg-[#2B1E16] text-[#FAF6F0] dark:bg-[#B46535]' : 'text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:text-[#CFC0B0] dark:hover:bg-[#241D18] dark:hover:text-[#F5EEE6]')}
                    >
                      EN
                    </button>
                    <span aria-hidden="true" className="px-0.5 text-[#CBBBA8] dark:text-[#5A4A3E]">|</span>
                    <button
                      type="button"
                      onClick={() => changeLanguage('km')}
                      aria-pressed={currentLang === 'km'}
                      className={cx('inline-flex h-7 items-center rounded-lg px-2 leading-[1.7] transition', currentLang === 'km' ? 'bg-[#2B1E16] text-[#FAF6F0] dark:bg-[#B46535]' : 'text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:text-[#CFC0B0] dark:hover:bg-[#241D18] dark:hover:text-[#F5EEE6]')}
                    >
                      ខ្មែរ
                    </button>
                  </div>
                  <button onClick={toggleDark} className="rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]" aria-label={t('toggle_theme')}>
                    {dark ? <Sun key="sun" className="theme-icon-in h-4 w-4" /> : <Moon key="moon" className="theme-icon-in h-4 w-4" />}
                  </button>
                  <button onClick={() => void openActivity()} className="hidden rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] sm:inline-flex dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]" aria-label={t('activity_log')}>
                    <Activity className="h-4 w-4" />
                  </button>
                  <div className="relative">
                    <button onClick={() => { setNotifOpen((v) => !v); setUserMenuOpen(false); if (!notifOpen) void loadNotifications(); }} className="relative rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]" aria-label={t('notifications')}>
                      <Bell className="h-4 w-4" />
                      {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B46535] px-1 text-[10px] font-bold text-white">{unread}</span>}
                    </button>
                    {notifOpen && (
                      <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-2 shadow-xl dark:border-[#3A2F26] dark:bg-[#1B1613]">
                        <div className="flex items-center justify-between gap-3 px-2 py-2">
                          <p className="text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{t('notifications')}</p>
                          {unread > 0 && <button onClick={() => void markAllRead()} className="text-xs font-medium text-[#B46535] hover:underline">{t('mark_all_read')}</button>}
                        </div>
                        <div className="max-h-80 space-y-1 overflow-y-auto">
                          {notifications.length === 0 ? <p className="px-2 py-6 text-center text-sm text-[#8A7A6A]">{t('no_notifications')}</p> : notifications.slice(0, 12).map((n, index) => {
                            const id = String(n.id ?? n._id ?? index);
                            const read = Boolean(n.readAt || n.read);
                            return (
                              <button key={id} onClick={() => void markRead(id)} className={cx('block w-full rounded-xl px-3 py-2.5 text-left hover:bg-[#F0E8DC] dark:hover:bg-[#2A221D]', !read && 'bg-[#F7F1E8] dark:bg-[#221C18]')}>
                                <div className="flex items-start justify-between gap-3">
                                  <p className={cx('text-sm', read ? 'text-[#6F5B4B] dark:text-[#CFC0B0]' : 'font-medium text-[#2B1E16] dark:text-[#F5EEE6]')}>{String(n.title ?? n.message ?? t('notification_fallback'))}</p>
                                  {!read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#B46535]" />}
                                </div>
                                <p className="mt-1 text-xs text-[#8A7A6A]">{String(n.message ?? n.body ?? '')}</p>
                                <p className="mt-1 text-[11px] text-[#9A8C7C]">{fmtDate(n.createdAt ?? n.time)}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="relative">
                    <button onClick={() => { setUserMenuOpen((v) => !v); setNotifOpen(false); }} className="flex items-center gap-2 rounded-xl border border-[#DDD0BE] px-2.5 py-2 text-sm hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:hover:bg-[#2A221D]">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EADFD0] font-semibold text-[#6F5B4B] dark:bg-[#3A2D22] dark:text-[#F1D8BE]">{(user?.name || user?.email || 'A').slice(0, 1).toUpperCase()}</div>
                      <div className="hidden text-left md:block">
                        <p className="max-w-[140px] truncate text-xs font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{user?.name || t('admin_user')}</p>
                        <p className="max-w-[140px] truncate text-[11px] text-[#8A7A6A] dark:text-[#A89888]">{user?.role || 'admin'}</p>
                      </div>
                      <ChevronDown className="h-4 w-4 text-[#8A7A6A]" />
                    </button>
                    {userMenuOpen && (
                      <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-2 shadow-xl dark:border-[#3A2F26] dark:bg-[#1B1613]">
                        <div className="px-3 py-2">
                          <p className="truncate text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{user?.name || t('admin_user')}</p>
                          <p className="truncate text-xs text-[#8A7A6A] dark:text-[#A89888]">{user?.email || t('admin_no_email')}</p>
                          <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-[#B46535]">{user?.role || 'admin'}</p>
                        </div>
                        <div className="my-1 border-t border-[#EAE1D4] dark:border-[#3A2F26]" />
                        <button onClick={() => { setUserMenuOpen(false); onBack(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#5A4A3C] hover:bg-[#F0E8DC] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]"><ArrowLeft className="h-4 w-4" />{t('back_to_store')}</button>
                        <button onClick={() => { void handleLogout(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#B85C4A] hover:bg-[#FBEAE8] dark:hover:bg-[#3A2322]"><LogOut className="h-4 w-4" />{t('logout')}</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </header>

            <main className="px-4 py-6 sm:px-6 lg:px-8">
              {section === 'dashboard' && <DashboardPanel onNavigate={(next) => setSection(next as Section)} />}
              {section === 'analytics' && <AnalyticsPanel onNavigate={(next) => setSection(next as Section)} />}
              {section === 'products' && <ProductsPanel />}
              {section === 'categories' && <CategoriesPanel />}
              {section === 'orders' && <OrdersPanel refreshInterval={10000} />}
              {section === 'customers' && <CustomersPanel />}
              {section === 'inventory' && <InventoryPanel />}
              {section === 'promotions' && <PromotionsPanel />}
              {section === 'reports' && <ReportsPanel />}
              {section === 'settings' && <SettingsPanel dark={dark} onToggleDark={toggleDark} />}
            </main>
          </div>
        </div>

        <Modal open={activityOpen} title={t('activity_log')} onClose={() => setActivityOpen(false)} wide>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-[#7A6A5A] dark:text-[#B9AA9A]">{t('activity_desc')}</p>
            <SecondaryButton onClick={() => void openActivity()} disabled={activityLoading}>{activityLoading ? t('refreshing') : t('refresh')}</SecondaryButton>
          </div>
          {activityError && <p className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{activityError}</p>}
          {activityLoading ? (
            <div className="py-10 text-center text-sm text-[#7A6A5A]">{t('loading_activity')}</div>
          ) : activity.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#7A6A5A]">{t('no_activity')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#A89888]">
                  <tr><th className="px-3 py-2">{t('activity_col_time')}</th><th className="px-3 py-2">{t('activity_col_actor')}</th><th className="px-3 py-2">{t('activity_col_action')}</th><th className="px-3 py-2">{t('activity_col_entity')}</th></tr>
                </thead>
                <tbody>
                  {activity.map((a, i) => (
                    <tr key={String(a.id ?? i)} className="border-t border-[#EBE1D5] align-top dark:border-[#352B24]">
                      <td className="px-3 py-3 text-[#6F5B4B] dark:text-[#CFC0B0] whitespace-nowrap">{fmtDate(a.createdAt ?? a.time)}</td>
                      <td className="px-3 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{String(a.actorName ?? a.user ?? a.actor ?? t('system'))}</td>
                      <td className="px-3 py-3 text-[#5A4A3C] dark:text-[#D8CABB]">{String(a.action ?? a.message ?? a.type ?? '—')}</td>
                      <td className="px-3 py-3 text-[#7A6A5A] dark:text-[#B9AA9A]">{String(a.entity ?? a.entityType ?? a.target ?? '—')}{a.entityId ? ` #${String(a.entityId)}` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
