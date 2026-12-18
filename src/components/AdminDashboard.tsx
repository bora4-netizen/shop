import { useMemo, useState } from 'react';
import {
  LayoutDashboard, Package, ShoppingBag, ArrowLeft, LogOut, Plus, Pencil, Trash2, Search, X,
  DollarSign, Clock, CheckCircle2, Image as ImageIcon, Eye, EyeOff, ChevronRight
} from 'lucide-react';
import { useStore, type AdminTab } from '../store';
import type { CaffeineLevel, Category, OrderStatus, Product } from '../types';
import { formatDate, formatPrice, makeId } from '../utils';

const CATEGORIES: Exclude<Category, 'All'>[] = ['Espresso', 'Pour Over', 'Cold Brew', 'Matcha & Tea', 'Pastries'];
const TAGS = ['Hot', 'Iced', 'Vegan', 'Dairy-Free', 'Gluten-Free', 'Best Seller'] as const;

export function AdminDashboard({ onBack }: { onBack: () => void }) {
  const authed = useStore((s) => s.adminAuthed);
  const login = useStore((s) => s.adminLogin);
  const logout = useStore((s) => s.adminLogout);
  const tab = useStore((s) => s.adminTab);
  const setTab = useStore((s) => s.setAdminTab);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [showPin, setShowPin] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!login(pin)) setPinError('Incorrect PIN. Try the demo PIN: 1234.');
    else { setPin(''); setPinError(''); }
  };

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] px-5 py-10">
        <div className="mx-auto max-w-md">
          <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-[#6F5B4B] hover:text-[#2B1E16]">
            <ArrowLeft className="h-4 w-4" /> Back to store
          </button>
          <div className="mt-8 rounded-3xl border border-[#E6DACC] bg-[#FBF8F3] p-7 shadow-[0_12px_40px_rgba(43,30,22,0.06)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535]">Roast & Ritual</p>
            <h1 className="mt-3 font-serif text-3xl font-semibold text-[#2B1E16]">Admin Portal</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6F5B4B]">
              Sign in to manage products, orders, and payments. <span className="font-medium text-[#2B1E16]">Demo PIN: 1234</span>
            </p>
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C]">Admin PIN</label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => { setPin(e.target.value); setPinError(''); }}
                    placeholder="Enter PIN"
                    className={`w-full rounded-xl border bg-white/70 px-4 py-3 pr-11 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535] ${pinError ? 'border-[#D9887F]' : 'border-[#E0D3C3]'}`}
                  />
                  <button type="button" onClick={() => setShowPin((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#8A7A6A] hover:text-[#2B1E16]" aria-label={showPin ? 'Hide PIN' : 'Show PIN'}>
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {pinError && <p className="mt-1.5 text-xs text-[#C0564A]">{pinError}</p>}
              </div>
              <button type="submit" className="w-full rounded-full bg-[#B46535] px-6 py-3 text-sm font-semibold text-white hover:bg-[#9A5230]">
                Sign in
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const nav: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
  ];

  return (
    <div className="min-h-screen bg-[#F6F1E9]">
      <div className="mx-auto flex max-w-[1600px] flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="border-b border-[#E3D8C9] bg-[#FAF6F0] px-4 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[260px] lg:flex-col lg:border-b-0 lg:border-r lg:px-5 lg:py-6">
          <div className="flex items-center justify-between gap-4 lg:block">
            <div>
              <p className="font-serif text-2xl font-semibold text-[#2B1E16]">Roast <span className="text-[#B46535]">&</span> Ritual</p>
              <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#8A7A6A]">Admin Dashboard</p>
            </div>
            <button onClick={() => { logout(); onBack(); }} className="inline-flex items-center gap-2 rounded-full border border-[#DDD0BE] px-3 py-2 text-xs font-medium text-[#6F5B4B] hover:text-[#2B1E16] lg:hidden">
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>

          <nav className="mt-5 flex gap-2 overflow-x-auto lg:mt-8 lg:flex-col lg:overflow-visible">
            {nav.map((n) => {
              const Icon = n.icon;
              const active = tab === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setTab(n.id)}
                  className={`inline-flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-sm font-medium transition ${active ? 'bg-[#2B1E16] text-[#FAF6F0]' : 'text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16]'}`}
                >
                  <Icon className="h-4 w-4" />
                  {n.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto hidden pt-6 lg:block">
            <button onClick={onBack} className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16]">
              <ArrowLeft className="h-4 w-4" /> Back to store
            </button>
            <button onClick={() => { logout(); onBack(); }} className="mt-1 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-[#6F5B4B] hover:bg-[#F5ECE8] hover:text-[#B46535]">
              <LogOut className="h-4 w-4" /> Logout
            </button>
            <p className="mt-6 px-4 text-[11px] leading-relaxed text-[#9A8C7C]">Demo admin. PIN: 1234. Data is stored locally in this browser.</p>
          </div>
        </aside>

        {/* Main */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6 flex items-center justify-between gap-4 lg:hidden">
            <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-[#6F5B4B] hover:text-[#2B1E16]">
              <ArrowLeft className="h-4 w-4" /> Back to store
            </button>
          </div>
          {tab === 'overview' && <OverviewTab />}
          {tab === 'products' && <ProductsTab />}
          {tab === 'orders' && <OrdersTab />}
        </main>
      </div>
    </div>
  );
}

function OverviewTab() {
  const products = useStore((s) => s.products);
  const orders = useStore((s) => s.orders);

  const today = new Date().toDateString();
  const todaysPaid = orders.filter((o) => new Date(o.createdAt).toDateString() === today && o.paymentStatus === 'Paid');
  const revenue = todaysPaid.reduce((s, o) => s + o.total, 0);
  const active = orders.filter((o) => o.status === 'Order Received' || o.status === 'Brewing / Preparing');
  const outOfStock = products.filter((p) => !p.inStock);
  const recent = orders.slice(0, 6);

  const stats = [
    { label: "Today's Revenue", value: formatPrice(revenue), note: `${todaysPaid.length} paid order${todaysPaid.length === 1 ? '' : 's'} today`, icon: DollarSign, tone: 'text-[#6B8F5E] bg-[#EDF3E9]' },
    { label: 'Total Orders', value: String(orders.length), note: `${active.length} active right now`, icon: ShoppingBag, tone: 'text-[#B46535] bg-[#F8EFE8]' },
    { label: 'Products', value: String(products.length), note: `${outOfStock.length} out of stock`, icon: Package, tone: 'text-[#7A6A58] bg-[#F3EDE5]' },
    { label: 'Active Orders', value: String(active.length), note: 'Received / Preparing', icon: Clock, tone: 'text-[#6A7E96] bg-[#EEF2F6]' },
  ];

  return (
    <div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535]">Overview</p>
        <h2 className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16]">Good day, admin</h2>
        <p className="mt-1 text-sm text-[#6F5B4B]">Here's what's happening at Roast & Ritual.</p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-[#6F5B4B]">{s.label}</p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16]">{s.value}</p>
                  <p className="mt-2 text-xs text-[#8A7A6A]">{s.note}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-2xl border border-[#E6DACC] bg-[#FBF8F3]">
        <div className="flex items-center justify-between gap-4 border-b border-[#EAE1D4] px-5 py-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#2B1E16]">Recent orders</h3>
            <p className="text-xs text-[#8A7A6A]">Latest customer orders and payment status</p>
          </div>
        </div>
        {recent.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[#8A7A6A]">No orders yet. Orders placed by customers will appear here.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Order</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Payment</th>
                  <th className="px-5 py-3 font-semibold">Total</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} className="border-t border-[#EBE1D5]">
                    <td className="px-5 py-3 font-medium text-[#2B1E16]">{o.code}<div className="text-[11px] font-normal text-[#8A7A6A]">{formatDate(o.createdAt)}</div></td>
                    <td className="px-5 py-3 text-[#5A4A3C]">{o.customerName}</td>
                    <td className="px-5 py-3"><PaymentBadge status={o.paymentStatus} /></td>
                    <td className="px-5 py-3 text-[#2B1E16]">{formatPrice(o.total)}</td>
                    <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function PaymentBadge({ status }: { status: 'Paid' | 'Pending' | 'Failed' }) {
  const styles = status === 'Paid'
    ? 'bg-[#E7EFE2] text-[#5F7A4A]'
    : status === 'Pending'
    ? 'bg-[#F6EBDD] text-[#B46535]'
    : 'bg-[#FBEAE8] text-[#C0564A]';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${styles}`}>{status}</span>;
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const styles =
    status === 'Completed' ? 'bg-[#E7EFE2] text-[#5F7A4A]' :
    status === 'Ready for Pickup' ? 'bg-[#EAF0F6] text-[#5E7691]' :
    status === 'Brewing / Preparing' ? 'bg-[#F6EBDD] text-[#B46535]' :
    'bg-[#EFE8DF] text-[#6F5B4B]';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${styles}`}>{status}</span>;
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${checked ? 'bg-[#7A9A68]' : 'bg-[#D8CCBC]'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

type ProductDraft = {
  id?: string;
  name: string;
  category: Exclude<Category, 'All'>;
  price: string;
  description: string;
  tastingNotes: string;
  image: string;
  tags: string[];
  caffeineLevel: CaffeineLevel;
  customizable: boolean;
  inStock: boolean;
};

const emptyDraft = (): ProductDraft => ({
  name: '',
  category: 'Espresso',
  price: '',
  description: '',
  tastingNotes: '',
  image: '',
  tags: [],
  caffeineLevel: 'Medium',
  customizable: true,
  inStock: true,
});

function draftFromProduct(p: Product): ProductDraft {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    price: String(p.price),
    description: p.description,
    tastingNotes: p.tastingNotes,
    image: p.image,
    tags: [...p.tags],
    caffeineLevel: p.caffeineLevel,
    customizable: p.customizable,
    inStock: p.inStock,
  };
}

function ProductsTab() {
  const products = useStore((s) => s.products);
  const addProduct = useStore((s) => s.addProduct);
  const updateProduct = useStore((s) => s.updateProduct);
  const deleteProduct = useStore((s) => s.deleteProduct);
  const toggleStock = useStore((s) => s.toggleProductStock);
  const addToast = useStore((s) => s.addToast);

  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'All' | Exclude<Category, 'All'>>('All');
  const [editing, setEditing] = useState<ProductDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return products.filter((p) => {
      if (cat !== 'All' && p.category !== cat) return false;
      if (q && !(p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [products, query, cat]);

  const openNew = () => setEditing(emptyDraft());
  const openEdit = (p: Product) => setEditing(draftFromProduct(p));

  const save = (draft: ProductDraft) => {
    const name = draft.name.trim();
    const price = parseFloat(draft.price);
    if (!name) { addToast('Product name is required.', 'error'); return; }
    if (!Number.isFinite(price) || price <= 0) { addToast('Enter a valid price greater than 0.', 'error'); return; }
    if (!draft.description.trim()) { addToast('Description is required.', 'error'); return; }
    if (!draft.image.trim()) { addToast('Please provide an image URL or upload an image.', 'error'); return; }

    const isDrink = draft.category !== 'Pastries';
    const temps = isDrink ? (draft.tags.includes('Iced') && !draft.tags.includes('Hot') ? ['Iced'] : draft.tags.includes('Hot') && !draft.tags.includes('Iced') ? ['Hot'] : ['Hot', 'Iced']) : undefined;
    const defaultTemp = isDrink ? (draft.tags.includes('Iced') && !draft.tags.includes('Hot') ? 'Iced' : 'Hot') : undefined;
    const caffeineMg = draft.caffeineLevel === 'None' ? 0 : draft.caffeineLevel === 'Low' ? 50 : draft.caffeineLevel === 'Medium' ? 120 : 200;
    const tags = draft.tags.filter((t) => TAGS.includes(t as any)) as Product['tags'];

    const product: Product = {
      id: draft.id ?? `p_${makeId()}`,
      name,
      description: draft.description.trim(),
      tastingNotes: draft.tastingNotes.trim() || 'House signature',
      price: Math.round(price * 100) / 100,
      category: draft.category,
      image: draft.image.trim(),
      isDrink,
      customizable: isDrink ? draft.customizable : false,
      temperatures: temps as any,
      defaultTemp: defaultTemp as any,
      caffeineLevel: draft.caffeineLevel,
      caffeineMg,
      allergens: [],
      tags,
      popularity: draft.id ? (products.find((p) => p.id === draft.id)?.popularity ?? 70) : 70,
      inStock: draft.inStock,
    };

    if (draft.id) updateProduct(product);
    else addProduct(product);
    setEditing(null);
  };

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535]">Products</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16]">Menu management</h2>
          <p className="mt-1 text-sm text-[#6F5B4B]">Add, edit, or hide products. Changes appear on the storefront instantly.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center justify-center gap-2 self-start rounded-full bg-[#B46535] px-5 py-3 text-sm font-semibold text-white hover:bg-[#9A5230]">
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7A6A]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products..." className="w-full rounded-xl border border-[#E0D3C3] bg-white/70 py-2.5 pl-9 pr-3 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535]" />
        </div>
        <select value={cat} onChange={(e) => setCat(e.target.value as any)} className="rounded-xl border border-[#E0D3C3] bg-white/70 px-3 py-2.5 text-sm text-[#2B1E16] focus:border-[#B46535]">
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="text-sm text-[#8A7A6A]">{filtered.length} products</span>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E6DACC] bg-[#FBF8F3]">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A]">
            <tr>
              <th className="px-5 py-3 font-semibold">Product</th>
              <th className="px-5 py-3 font-semibold">Category</th>
              <th className="px-5 py-3 font-semibold">Price</th>
              <th className="px-5 py-3 font-semibold">Stock</th>
              <th className="px-5 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-t border-[#EBE1D5] align-middle">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EDE3D6]">
                      {p.image ? <img src={p.image} alt={p.name} className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} /> : <div className="flex h-full w-full items-center justify-center text-[#B8A896]"><ImageIcon className="h-4 w-4" /></div>}
                    </div>
                    <div>
                      <p className="font-medium text-[#2B1E16]">{p.name}</p>
                      <p className="max-w-[260px] truncate text-[11px] text-[#8A7A6A]">{p.description}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3 text-[#6F5B4B]">{p.category}</td>
                <td className="px-5 py-3 font-medium text-[#2B1E16]">{formatPrice(p.price)}</td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Toggle checked={p.inStock} onChange={() => toggleStock(p.id)} label={`Toggle stock for ${p.name}`} />
                    <span className={`text-xs font-medium ${p.inStock ? 'text-[#5F7A4A]' : 'text-[#B06A5F]'}`}>{p.inStock ? 'In Stock' : 'Out of Stock'}</span>
                  </div>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => openEdit(p)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD0BE] px-3 py-2 text-xs font-medium text-[#2B1E16] hover:border-[#B46535] hover:text-[#B46535]">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button onClick={() => setConfirmDelete(p)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7D5D2] px-3 py-2 text-xs font-medium text-[#A44A42] hover:bg-[#FBF1F0]">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-[#8A7A6A]">No products found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <ProductFormModal
          draft={editing}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-[#2B1E16]/35" onClick={() => setConfirmDelete(null)} />
          <div className="relative w-full max-w-md rounded-2xl border border-[#E6DACC] bg-[#FAF6F0] p-6 shadow-xl">
            <h3 className="font-serif text-2xl font-semibold text-[#2B1E16]">Delete product</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6F5B4B]">
              Are you sure you want to delete <span className="font-medium text-[#2B1E16]">"{confirmDelete.name}"</span>? This removes it from the storefront.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)} className="rounded-full border border-[#DDD0BE] px-5 py-2.5 text-sm font-medium text-[#2B1E16] hover:bg-[#F5EFE7]">Cancel</button>
              <button onClick={() => { deleteProduct(confirmDelete.id); setConfirmDelete(null); }} className="rounded-full bg-[#B85C52] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#A44A42]">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductFormModal({ draft, onClose, onSave }: { draft: ProductDraft; onClose: () => void; onSave: (d: ProductDraft) => void }) {
  const [d, setD] = useState<ProductDraft>(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isDrink = d.category !== 'Pastries';

  const set = <K extends keyof ProductDraft>(k: K, v: ProductDraft[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const toggleTag = (tag: string) => set('tags', d.tags.includes(tag) ? d.tags.filter((t) => t !== tag) : [...d.tags, tag]);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setErrors((e) => ({ ...e, image: 'Please select an image file.' })); return; }
    const reader = new FileReader();
    reader.onload = () => {
      set('image', String(reader.result || ''));
      setErrors((e) => { const n = { ...e }; delete n.image; return n; });
    };
    reader.readAsDataURL(file);
  };

  const validateAndSave = () => {
    const e: Record<string, string> = {};
    if (!d.name.trim()) e.name = 'Product name is required.';
    const price = parseFloat(d.price);
    if (!d.price.trim() || !Number.isFinite(price) || price <= 0) e.price = 'Enter a valid price greater than 0.';
    if (!d.description.trim()) e.description = 'Description is required.';
    if (!d.tastingNotes.trim()) e.tastingNotes = 'Tasting notes are required.';
    if (!d.image.trim()) e.image = 'Provide an image URL or upload an image.';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    onSave(d);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-[#2B1E16]/40" onClick={onClose} />
      <div className="relative z-10 flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#E6DACC] bg-[#FAF6F0] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E6DACC] px-5 py-4 sm:px-6">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#2B1E16]">{d.id ? 'Edit Product' : 'Add New Product'}</h3>
            <p className="text-xs text-[#6F5B4B]">{d.id ? 'Update product details and availability.' : 'Create a product that appears on the storefront instantly.'}</p>
          </div>
          <button onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F0E8DC]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-0 overflow-y-auto md:grid-cols-2">
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <Field label="Product name *" error={errors.name}>
              <input value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Honey Flat White" className={inputCls(errors.name)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category *">
                <select value={d.category} onChange={(e) => set('category', e.target.value as any)} className={inputCls()}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Base price ($) *" error={errors.price}>
                <input value={d.price} onChange={(e) => set('price', e.target.value)} placeholder="5.50" inputMode="decimal" className={inputCls(errors.price)} />
              </Field>
            </div>
            <Field label="Short description *" error={errors.description}>
              <textarea value={d.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe the drink..." rows={3} className={inputCls(errors.description) + ' resize-none'} />
            </Field>
            <Field label="Tasting notes *" error={errors.tastingNotes}>
              <input value={d.tastingNotes} onChange={(e) => set('tastingNotes', e.target.value)} placeholder="e.g. Chocolate, caramel, citrus" className={inputCls(errors.tastingNotes)} />
            </Field>
            <Field label="Caffeine level">
              <div className="flex flex-wrap gap-2">
                {(['None', 'Low', 'Medium', 'High'] as CaffeineLevel[]).map((lvl) => (
                  <button key={lvl} type="button" onClick={() => set('caffeineLevel', lvl)} className={`rounded-full border px-4 py-2 text-sm ${d.caffeineLevel === lvl ? 'border-[#B46535] bg-[#B46535] text-white' : 'border-[#DDD0BE] bg-white/60 text-[#5A4A3C] hover:border-[#CDBBA6]'}`}>
                    {lvl}
                  </button>
                ))}
              </div>
            </Field>
            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-3 text-sm text-[#2B1E16]">
                <Toggle checked={d.inStock} onChange={(v) => set('inStock', v)} label="In stock" />
                <span>{d.inStock ? 'In Stock' : 'Out of Stock'}</span>
              </label>
              {isDrink && (
                <label className="flex items-center gap-3 text-sm text-[#2B1E16]">
                  <Toggle checked={d.customizable} onChange={(v) => set('customizable', v)} label="Customizable" />
                  <span>Customizable</span>
                </label>
              )}
            </div>
          </div>

          <div className="space-y-4 border-t border-[#EAE1D4] px-5 py-5 sm:px-6 md:border-l md:border-t-0">
            <Field label="Image URL" error={errors.image}>
              <input value={d.image.startsWith('data:') ? '' : d.image} onChange={(e) => set('image', e.target.value)} placeholder="https://..." className={inputCls(errors.image)} />
            </Field>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C]">Or upload image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => onFile(e.target.files?.[0])}
                className="block w-full text-sm text-[#6F5B4B] file:mr-3 file:rounded-full file:border-0 file:bg-[#F0E8DC] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[#2B1E16] hover:file:bg-[#E8DDD0]"
              />
              <p className="mt-1 text-[11px] text-[#8A7A6A]">Uploads are stored locally (base64) so they persist in this browser.</p>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-[#5A4A3C]">Live preview</p>
              <div className="overflow-hidden rounded-2xl border border-[#E0D3C3] bg-[#F0E8DC]">
                <div className="aspect-[4/3] bg-[#EDE3D6]">
                  {d.image ? (
                    <img src={d.image} alt="Preview" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#A89A8A]">
                      <div className="text-center"><ImageIcon className="mx-auto h-8 w-8" /><p className="mt-2 text-xs">Image preview</p></div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-[#5A4A3C]">Dietary & tags</p>
              <div className="flex flex-wrap gap-2">
                {TAGS.map((tag) => {
                  const active = d.tags.includes(tag);
                  return (
                    <button key={tag} type="button" onClick={() => toggleTag(tag)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${active ? 'border-[#B46535] bg-[#B46535]/10 text-[#B46535]' : 'border-[#E0D3C3] text-[#6F5B4B] hover:border-[#CDBBA6]'}`}>
                      {tag}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-[#8A7A6A]">Tip: include "Hot" and/or "Iced" so storefront filters work correctly.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E6DACC] px-5 py-4 sm:px-6">
          <button onClick={onClose} className="rounded-full border border-[#DDD0BE] px-5 py-2.5 text-sm font-medium text-[#2B1E16] hover:bg-[#F5EFE7]">Cancel</button>
          <button onClick={validateAndSave} className="rounded-full bg-[#B46535] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#9A5230]">
            {d.id ? 'Save Changes' : 'Save Product'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C]">{label}</label>
      {children}
      {error && <p className="mt-1.5 text-xs text-[#C0564A]">{error}</p>}
    </div>
  );
}

function inputCls(error?: string) {
  return `w-full rounded-xl border bg-white/70 px-4 py-3 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535] focus:outline-none ${error ? 'border-[#D9887F]' : 'border-[#E0D3C3]'}`;
}

function OrdersTab() {
  const orders = useStore((s) => s.orders);
  const advance = useStore((s) => s.advanceOrderStatus);
  const markPaid = useStore((s) => s.markOrderPaid);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'active') return o.status !== 'Completed';
      if (filter === 'completed') return o.status === 'Completed';
      return true;
    });
  }, [orders, filter]);

  const nextLabel = (status: OrderStatus) => {
    if (status === 'Order Received') return 'Start Preparing';
    if (status === 'Brewing / Preparing') return 'Mark Ready';
    if (status === 'Ready for Pickup') return 'Complete Order';
    return 'Completed';
  };

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535]">Orders</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16]">Orders & payments</h2>
          <p className="mt-1 text-sm text-[#6F5B4B]">Track fulfillment and payment status. Updates sync to the customer tracker.</p>
        </div>
        <div className="flex gap-2">
          {(['all', 'active', 'completed'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-2 text-sm font-medium capitalize ${filter === f ? 'bg-[#2B1E16] text-[#FAF6F0]' : 'bg-[#EFE6D9] text-[#6F5B4B] hover:text-[#2B1E16]'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E6DACC] bg-[#FBF8F3]">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A]">
            <tr>
              <th className="px-5 py-3 font-semibold">Order</th>
              <th className="px-5 py-3 font-semibold">Customer</th>
              <th className="px-5 py-3 font-semibold">Items</th>
              <th className="px-5 py-3 font-semibold">Payment</th>
              <th className="px-5 py-3 font-semibold">Total</th>
              <th className="px-5 py-3 font-semibold">Order Status</th>
              <th className="px-5 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((o) => (
              <tr key={o.id} className="border-t border-[#EBE1D5] align-top">
                <td className="px-5 py-4">
                  <p className="font-medium text-[#2B1E16]">{o.code}</p>
                  <p className="mt-0.5 text-[11px] text-[#8A7A6A]">{formatDate(o.createdAt)}</p>
                  <p className="mt-1 text-[11px] text-[#8A7A6A]">{o.orderType}{o.tableNumber ? ` · Table ${o.tableNumber}` : ''} · {o.pickupTime}</p>
                </td>
                <td className="px-5 py-4 text-[#5A4A3C]">
                  <p>{o.customerName}</p>
                  <p className="mt-0.5 text-[11px] text-[#8A7A6A]">{o.contact}</p>
                </td>
                <td className="px-5 py-4 text-[#5A4A3C]">
                  <p className="max-w-[220px] text-xs leading-relaxed">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                </td>
                <td className="px-5 py-4">
                  <p className="text-xs font-medium text-[#2B1E16]">{o.paymentId}</p>
                  <p className="mt-0.5 text-[11px] text-[#8A7A6A]">{o.paymentMethod === 'QR' ? 'QR / Wallet' : o.paymentMethod === 'Card' ? 'Card' : 'Counter'}</p>
                  <div className="mt-2"><PaymentBadge status={o.paymentStatus} /></div>
                </td>
                <td className="px-5 py-4 font-medium text-[#2B1E16]">{formatPrice(o.total)}</td>
                <td className="px-5 py-4"><StatusBadge status={o.status} /></td>
                <td className="px-5 py-4">
                  <div className="flex flex-col gap-2">
                    {o.paymentStatus === 'Pending' && (
                      <button onClick={() => markPaid(o.id)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CFE0C6] bg-[#F4F8F1] px-3 py-2 text-xs font-medium text-[#5F7A4A] hover:bg-[#EDF3E9]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Paid
                      </button>
                    )}
                    {o.status !== 'Completed' ? (
                      <button onClick={() => advance(o.id)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DDD0BE] px-3 py-2 text-xs font-medium text-[#2B1E16] hover:border-[#B46535] hover:text-[#B46535]">
                        {nextLabel(o.status)} <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-1 py-2 text-xs text-[#7A8C6A]"><CheckCircle2 className="h-3.5 w-3.5" /> Done</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-[#8A7A6A]">No orders to show.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
