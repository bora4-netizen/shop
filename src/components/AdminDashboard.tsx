import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, BarChart3, Coffee, FolderTree, ShoppingBag, Users, Boxes, TicketPercent, FileText, Settings as SettingsIcon,
  Bell, Activity, ChevronDown, Menu, X, ArrowLeft, LogOut, Store, Sun, Moon
} from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { adminApi } from '../lib/api';
import type { ApiRow } from '../lib/api';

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

type Section = 'analytics' | 'products' | 'categories' | 'orders' | 'customers' | 'inventory' | 'promotions' | 'reports' | 'settings';

const NAV: { group: string; items: { id: Section; label: string; icon: typeof LayoutDashboard }[] }[] = [
  { group: 'MAIN', items: [{ id: 'analytics', label: 'Analytics', icon: BarChart3 }] },
  { group: 'MANAGEMENT', items: [{ id: 'products', label: 'Products', icon: Coffee }, { id: 'categories', label: 'Categories', icon: FolderTree }, { id: 'orders', label: 'Orders', icon: ShoppingBag }, { id: 'customers', label: 'Customers', icon: Users }, { id: 'inventory', label: 'Inventory', icon: Boxes }] },
  { group: 'BUSINESS', items: [{ id: 'promotions', label: 'Discounts & Promotions', icon: TicketPercent }, { id: 'reports', label: 'Reports', icon: FileText }] },
  { group: 'SYSTEM', items: [{ id: 'settings', label: 'Settings', icon: SettingsIcon }] },
];

export function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [section, setSection] = useState<Section>('analytics');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    localStorage.removeItem('adminDarkTheme');
  }, []);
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

  const loadNotifications = async () => {
    try {
      const res = await adminApi.notifications();
      const list = Array.isArray(res?.notifications) ? res.notifications : Array.isArray(res) ? res : [];
      setNotifications(list as ApiRow[]);
    } catch {
      setNotifications([]);
    }
  };

  useEffect(() => { const timer = window.setTimeout(() => void loadNotifications(), 0); return () => window.clearTimeout(timer); }, []);

  const openActivity = async () => {
    setActivityOpen(true);
    setActivityLoading(true);
    setActivityError('');
    try {
      const res = await adminApi.activity();
      const list = Array.isArray(res?.activity) ? res.activity : Array.isArray(res?.logs) ? res.logs : Array.isArray(res) ? res : [];
      setActivity(list as ApiRow[]);
    } catch (e) {
      setActivityError(e instanceof Error ? e.message : 'Failed to load activity.');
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
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-4 px-1">
        <div>
          <p className="font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Roast <span className="text-[#B46535]">&</span> Ritual</p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-[#8A7A6A] dark:text-[#9A8C7E]">Admin Console</p>
        </div>
        <button onClick={() => setMobileOpen(false)} className="rounded-full p-2 text-[#6F5B4B] hover:bg-[#F0E8DC] lg:hidden dark:text-[#CFC0B0] dark:hover:bg-[#2A221D]" aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <nav className="mt-8 flex-1 space-y-6 overflow-y-auto pr-1">
        {NAV.map((group) => (
          <div key={group.group}>
            <p className="mb-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9A8C7C] dark:text-[#8A7E72]">{group.group}</p>
            <div className="space-y-1">{group.items.map((item) => navButton(item.id, item.label, item.icon))}</div>
          </div>
        ))}
      </nav>
      <div className="mt-6 border-t border-[#E6DACC] pt-4 dark:border-[#3A2F26]">
        <button onClick={onBack} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:text-[#CFC0B0] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]">
          <Store className="h-4 w-4" /> Back to store
        </button>
        <button onClick={handleLogout} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#6F5B4B] hover:bg-[#F8EFEA] hover:text-[#B46535] dark:text-[#CFC0B0] dark:hover:bg-[#2A221D]">
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className={cx(dark && 'dark')}>
      <div className="min-h-screen bg-[#F6F1E9] text-[#2B1E16] dark:bg-[#141110] dark:text-[#F5EEE6]">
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
            <header className="sticky top-0 z-40 border-b border-[#E6DACC] bg-[#F6F1E9]/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 dark:border-[#3A2F26] dark:bg-[#141110]/90">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button onClick={() => setMobileOpen(true)} className="rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] lg:hidden dark:border-[#4A3C31] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#8A7A6A] dark:text-[#9A8C7E]">
                      <span>Admin</span><span>/</span><span className="text-[#6F5B4B] dark:text-[#D8CABB]">{activeItem.label}</span>
                    </div>
                    <h1 className="font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{activeItem.label}</h1>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3">
                  <button onClick={() => setDark((v) => !v)} className="rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]" aria-label="Toggle theme">
                    {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                  <button onClick={() => void openActivity()} className="hidden rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] sm:inline-flex dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]" aria-label="Activity log">
                    <Activity className="h-4 w-4" />
                  </button>
                  <div className="relative">
                    <button onClick={() => { setNotifOpen((v) => !v); setUserMenuOpen(false); if (!notifOpen) void loadNotifications(); }} className="relative rounded-xl border border-[#DDD0BE] p-2.5 text-[#6F5B4B] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:text-[#E7D9CA] dark:hover:bg-[#2A221D]" aria-label="Notifications">
                      <Bell className="h-4 w-4" />
                      {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B46535] px-1 text-[10px] font-bold text-white">{unread}</span>}
                    </button>
                    {notifOpen && (
                      <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-2 shadow-xl dark:border-[#3A2F26] dark:bg-[#1B1613]">
                        <div className="flex items-center justify-between gap-3 px-2 py-2">
                          <p className="text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Notifications</p>
                          {unread > 0 && <button onClick={() => void markAllRead()} className="text-xs font-medium text-[#B46535] hover:underline">Mark all read</button>}
                        </div>
                        <div className="max-h-80 space-y-1 overflow-y-auto">
                          {notifications.length === 0 ? <p className="px-2 py-6 text-center text-sm text-[#8A7A6A]">No notifications.</p> : notifications.slice(0, 12).map((n, index) => {
                            const id = String(n.id ?? n._id ?? index);
                            const read = Boolean(n.readAt || n.read);
                            return (
                              <button key={id} onClick={() => void markRead(id)} className={cx('block w-full rounded-xl px-3 py-2.5 text-left hover:bg-[#F0E8DC] dark:hover:bg-[#2A221D]', !read && 'bg-[#F7F1E8] dark:bg-[#221C18]')}>
                                <div className="flex items-start justify-between gap-3">
                                  <p className={cx('text-sm', read ? 'text-[#6F5B4B] dark:text-[#CFC0B0]' : 'font-medium text-[#2B1E16] dark:text-[#F5EEE6]')}>{String(n.title ?? n.message ?? 'Notification')}</p>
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
                        <p className="max-w-[140px] truncate text-xs font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{user?.name || 'Admin'}</p>
                        <p className="max-w-[140px] truncate text-[11px] text-[#8A7A6A] dark:text-[#A89888]">{user?.role || 'admin'}</p>
                      </div>
                      <ChevronDown className="h-4 w-4 text-[#8A7A6A]" />
                    </button>
                    {userMenuOpen && (
                      <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-2 shadow-xl dark:border-[#3A2F26] dark:bg-[#1B1613]">
                        <div className="px-3 py-2">
                          <p className="truncate text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{user?.name || 'Admin user'}</p>
                          <p className="truncate text-xs text-[#8A7A6A] dark:text-[#A89888]">{user?.email || 'No email'}</p>
                          <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-[#B46535]">{user?.role || 'admin'}</p>
                        </div>
                        <div className="my-1 border-t border-[#EAE1D4] dark:border-[#3A2F26]" />
                        <button onClick={() => { setUserMenuOpen(false); onBack(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#5A4A3C] hover:bg-[#F0E8DC] dark:text-[#D8CABB] dark:hover:bg-[#2A221D]"><ArrowLeft className="h-4 w-4" />Back to store</button>
                        <button onClick={() => { void handleLogout(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#B85C4A] hover:bg-[#FBEAE8] dark:hover:bg-[#3A2322]"><LogOut className="h-4 w-4" />Logout</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </header>

            <main className="px-4 py-6 sm:px-6 lg:px-8">
              {section === 'analytics' && <AnalyticsPanel />}
              {section === 'products' && <ProductsPanel />}
              {section === 'categories' && <CategoriesPanel />}
              {section === 'orders' && <OrdersPanel />}
              {section === 'customers' && <CustomersPanel />}
              {section === 'inventory' && <InventoryPanel />}
              {section === 'promotions' && <PromotionsPanel />}
              {section === 'reports' && <ReportsPanel />}
              {section === 'settings' && <SettingsPanel dark={dark} onToggleDark={() => setDark((v) => !v)} />}
            </main>
          </div>
        </div>

        <Modal open={activityOpen} title="Activity log" onClose={() => setActivityOpen(false)} wide>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-[#7A6A5A] dark:text-[#B9AA9A]">Recent admin actions across the system.</p>
            <SecondaryButton onClick={() => void openActivity()} disabled={activityLoading}>{activityLoading ? 'Refreshing...' : 'Refresh'}</SecondaryButton>
          </div>
          {activityError && <p className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{activityError}</p>}
          {activityLoading ? (
            <div className="py-10 text-center text-sm text-[#7A6A5A]">Loading activity...</div>
          ) : activity.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#7A6A5A]">No activity recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:text-[#A89888]">
                  <tr><th className="px-3 py-2">Time</th><th className="px-3 py-2">Actor</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Entity</th></tr>
                </thead>
                <tbody>
                  {activity.map((a, i) => (
                    <tr key={String(a.id ?? i)} className="border-t border-[#EBE1D5] align-top dark:border-[#352B24]">
                      <td className="px-3 py-3 text-[#6F5B4B] dark:text-[#CFC0B0] whitespace-nowrap">{fmtDate(a.createdAt ?? a.time)}</td>
                      <td className="px-3 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">{String(a.actorName ?? a.user ?? a.actor ?? 'System')}</td>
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
