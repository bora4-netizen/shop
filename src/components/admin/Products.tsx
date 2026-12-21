import { useState } from 'react';
import { Plus, Pencil, Trash2, Search, Image as ImageIcon } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiProduct, ApiRow } from '../../lib/api';
import { invalidateAdminResources, useAdminResource } from './useAdminResource';
import { AdminCard, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PrimaryButton, SecondaryButton, SectionTitle, Select, StatusBadge, TextArea, fmtMoney } from './ui';

type Form = {
  id: string; name: string; nameKm: string; description: string; descriptionKm: string; tastingNotes: string; tastingNotesKm: string; categoryId: string; category: string; image: string; imagePreview: string;
  price: string; salePrice: string; lowStockThreshold: string; isAvailable: boolean; isDrink: boolean;
  customizable: boolean; tags: string; allergens: string;
  stockQty: string; caffeineLevel: string;
};
const empty = (cats: ApiRow[]): Form => ({
  id: '', name: '', nameKm: '', description: '', descriptionKm: '', tastingNotes: '', tastingNotesKm: '', categoryId: String(cats[0]?.id ?? ''), category: String(cats[0]?.name ?? ''),
  image: '', imagePreview: '', price: '', salePrice: '', stockQty: '0', lowStockThreshold: '5', isAvailable: true, isDrink: true,
  customizable: true, caffeineLevel: 'Medium', tags: '', allergens: ''
});

function asList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : value ? [String(value)] : [];
}

function toForm(p: ApiProduct): Form {
  const preview = p.image && !p.image.startsWith('data:') ? p.image : '';
  return {
    id: p.id, name: p.name, nameKm: p.nameKm ?? '', description: p.description, descriptionKm: p.descriptionKm ?? '',
    tastingNotes: asList(p.tastingNotes).join(', '), tastingNotesKm: asList(p.tastingNotesKm).join(', '), categoryId: p.categoryId || '',
    category: p.category || '', image: p.image || '', imagePreview: preview || '', price: String(p.regularPrice ?? p.price ?? ''),
    salePrice: p.salePrice != null ? String(p.salePrice) : '',
    lowStockThreshold: String(p.lowStockThreshold ?? 5), isAvailable: p.isAvailable ?? p.inStock,
    isDrink: p.isDrink, customizable: p.customizable, stockQty: String(p.stockQty ?? '0'), caffeineLevel: String(p.caffeineLevel ?? 'Medium'), tags: (p.tags || []).join(', '),
    allergens: (p.allergens || []).join(', '),
  };
}

export function ProductsPanel() {
  const { data: prodData, loading: pLoading, error: pError, refetch } = useAdminResource('products', () => adminApi.products());
  const { data: catData } = useAdminResource('categories-for-products', () => adminApi.categories());
  const products = (prodData?.products ?? []) as ApiProduct[];
  const categories = Array.isArray(catData?.categories) ? catData!.categories : [];

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(empty([]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = products.filter((p) => {
    const q = search.toLowerCase().trim();
    const matchQ = !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    const matchC = catFilter === 'all' || p.categoryId === catFilter || p.category === catFilter;
    return matchQ && matchC;
  });

  const openNew = () => { setForm(empty(categories)); setErrors({}); setServerError(''); setOpen(true); };
  const openEdit = (p: ApiProduct) => { setForm(toForm(p)); setErrors({}); setServerError(''); setOpen(true); };

const save = async () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (!form.categoryId && !form.category) next.categoryId = 'Category is required.';
    if (!form.price || Number(form.price) <= 0) next.price = 'Price must be greater than 0.';
    if (form.salePrice.trim() !== '') {
      const sale = Number(form.salePrice);
      if (!Number.isFinite(sale) || sale < 0 || (Number(form.price) > 0 && sale >= Number(form.price))) next.salePrice = 'Sale price must be less than the regular price.';
    }
    if (form.stockQty === '' || !Number.isInteger(Number(form.stockQty)) || Number(form.stockQty) < 0) next.stockQty = 'Stock must be a whole number, 0 or more.';
    if (form.lowStockThreshold === '' || !Number.isInteger(Number(form.lowStockThreshold)) || Number(form.lowStockThreshold) < 0) next.lowStockThreshold = 'Low stock threshold must be a whole number, 0 or more.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setServerError('');
    const cat = categories.find((c) => String(c.id) === form.categoryId);
    const payload: ApiRow = {
      name: form.name.trim(),
      nameKm: form.nameKm.trim(),
      description: form.description.trim(),
      descriptionKm: form.descriptionKm.trim(),
      tastingNotes: form.tastingNotes.split(',').map((s) => s.trim()).filter(Boolean),
      tastingNotesKm: form.tastingNotesKm.split(',').map((s) => s.trim()).filter(Boolean),
      categoryId: form.categoryId || undefined,
      category: cat?.name ?? form.category,
      image: form.image.trim(),
      price: Number(form.price),
      salePrice: form.salePrice.trim() === '' ? null : Number(form.salePrice),
      stockQty: Number(form.stockQty),
      lowStockThreshold: Number(form.lowStockThreshold),
      isAvailable: form.isAvailable,
      isDrink: form.isDrink,
      customizable: form.customizable,
      caffeineLevel: form.isDrink ? form.caffeineLevel : undefined,
      tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
      allergens: form.allergens.split(',').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (form.id) await adminApi.updateProduct(form.id, payload);
      else await adminApi.createProduct(payload);
      setOpen(false);
      invalidateAdminResources();
    } catch (e) { setServerError(e instanceof Error ? e.message : 'Failed to save product.'); }
    finally { setSaving(false); }
  };
  const toggleAvailability = async (p: ApiProduct) => {
    try { await adminApi.setProductAvailability(p.id, !(p.isAvailable ?? p.inStock)); invalidateAdminResources(); }
    catch (e) { setServerError(e instanceof Error ? e.message : "Failed to update availability."); }
  };

  const doDelete = async () => {
    if (!confirmId) return;
    setDeleting(true);
    try { await adminApi.deleteProduct(confirmId); setConfirmId(null); invalidateAdminResources(); }
    catch (e) { setServerError(e instanceof Error ? e.message : 'Failed to delete product.'); setConfirmId(null); }
    finally { setDeleting(false); }
  };

  if (pLoading) return <LoadingState label="Loading products..." />;
  if (pError) return <ErrorState message={pError} onRetry={() => void refetch()} />;

  return (
    <div>
      <SectionTitle eyebrow="Management" title="Products" subtitle="Manage menu items, pricing, stock, and availability." action={<PrimaryButton onClick={openNew}><Plus className="h-4 w-4" />Add product</PrimaryButton>} />
      {serverError && <div className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{serverError}</div>}
      <AdminCard>
        <div className="flex flex-col gap-3 border-b border-[#EAE1D4] p-4 sm:flex-row dark:border-[#352B24]">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A8C7C]" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." className="pl-9" />
          </div>
          <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="sm:w-56">
            <option value="all">All categories</option>
            {categories.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}
          </Select>
        </div>
        {filtered.length === 0 ? <EmptyState title="No products found" subtitle="Try a different filter or add a new product." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Product</th>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Price</th>
                  <th className="px-5 py-3 font-semibold">Stock</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-t border-[#EBE1D5] align-middle dark:border-[#352B24]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#EFE6DA] dark:bg-[#2A221D]">
                          {p.image ? <img src={p.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-[#A89A8A]"><ImageIcon className="h-5 w-5" /></div>}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{p.name}</p>
                          <p className="truncate text-xs text-[#8A7A6A]">{(p.tags || []).slice(0, 2).join(' · ') || p.description.slice(0, 40)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{p.category}</td>
                    <td className="px-5 py-3 text-[#2B1E16] dark:text-[#F5EEE6]">
                      {p.salePrice != null ? <span><span className="font-medium">{fmtMoney(p.salePrice)}</span> <span className="text-xs text-[#A89A8A] line-through">{fmtMoney(p.regularPrice)}</span></span> : fmtMoney(p.regularPrice ?? p.price)}
                    </td>
                    <td className="px-5 py-3">
                      <span className={p.stockQty <= (p.lowStockThreshold ?? 5) ? 'font-medium text-[#C0564A]' : 'text-[#6F5B4B] dark:text-[#CFC0B0]'}>{p.stockQty}</span>
                    </td>
                    <td className="px-5 py-3">
                      <button onClick={() => void toggleAvailability(p)} className="inline-flex items-center gap-2" title="Toggle availability">
                        <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${(p.isAvailable ?? p.inStock) ? 'bg-[#7A9A68]' : 'bg-[#D8CCBC] dark:bg-[#4A3C31]'}`}>
                          <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${(p.isAvailable ?? p.inStock) ? 'translate-x-4' : 'translate-x-1'}`} />
                        </span>
                        <StatusBadge value={(p.isAvailable ?? p.inStock) ? 'Available' : 'Unavailable'} />
                      </button>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(p)} className="rounded-lg p-2 text-[#7A6A5A] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setConfirmId(p.id)} className="rounded-lg p-2 text-[#B85C4A] hover:bg-[#FBEAE8] dark:hover:bg-[#3A2322]" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal open={open} title={form.id ? 'Edit product' : 'Add product'} onClose={() => setOpen(false)} wide>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Name" error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Name (Khmer)" hint="Optional — falls back to English"><Input value={form.nameKm} onChange={(e) => setForm({ ...form, nameKm: e.target.value })} /></Field>
          <Field label="Category" error={errors.categoryId}>
            <Select value={form.categoryId} onChange={(e) => { const c = categories.find((x) => String(x.id) === e.target.value); setForm({ ...form, categoryId: e.target.value, category: String(c?.name ?? '') }); }}>
              <option value="">Select category</option>
              {categories.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}
            </Select>
          </Field>
          <div className="md:col-span-2"><Field label="Description"><TextArea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field></div>
          <div className="md:col-span-2"><Field label="Description (Khmer)" hint="Optional — falls back to English"><TextArea rows={3} value={form.descriptionKm} onChange={(e) => setForm({ ...form, descriptionKm: e.target.value })} /></Field></div>
          <Field label="Tasting notes" hint="Comma separated"><Input value={form.tastingNotes} onChange={(e) => setForm({ ...form, tastingNotes: e.target.value })} placeholder="Chocolate, caramel, citrus" /></Field>
          <Field label="Tasting notes (Khmer)" hint="Optional, comma separated"><Input value={form.tastingNotesKm} onChange={(e) => setForm({ ...form, tastingNotesKm: e.target.value })} /></Field>
          <Field label="Image URL"><Input value={form.image.startsWith('data:') ? '' : form.image} onChange={(e) => setForm({ ...form, image: e.target.value, imagePreview: e.target.value })} placeholder="https://..." /></Field>
          <Field label="Image upload"><div className="flex flex-col gap-2">
            <label className="relative inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-[#DDD0BE] bg-[#FAF6F0] px-3.5 py-2.5 text-sm text-[#2B1E16] hover:bg-[#F0E8DC] dark:border-[#4A3C31] dark:bg-[#171311] dark:text-[#F5EEE6]">
              <span>Upload image</span><ImageIcon className="h-4 w-4" />
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = (ev) => { const result = String(ev.target?.result ?? ''); setForm((prev) => ({ ...prev, image: result, imagePreview: result })); }; reader.readAsDataURL(file); e.currentTarget.value = ''; }} />
            </label>
            {(form.imagePreview || form.image) ? <img src={form.imagePreview || form.image} alt="Preview" className="mt-2 h-32 w-full max-w-xs rounded-xl border border-[#EAE1D4] object-cover dark:border-[#3A2F26]" /> : <div className="mt-2 flex h-32 w-full items-center justify-center rounded-xl border-2 border-dashed border-[#DDD0BE] text-[#A89A8A] dark:border-[#4A3C31] dark:bg-[#171311] dark:text-[#7E7166]"><ImageIcon className="h-6 w-6" /></div>}
          </div></Field>
          <Field label="Price" error={errors.price}><Input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          <Field label="Sale price" error={errors.salePrice} hint="Optional"><Input type="number" min="0" step="0.01" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} /></Field>
          <Field label="Stock quantity" error={errors.stockQty}><Input type="number" min="0" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} /></Field>
          <Field label="Low stock threshold" hint="Advanced"><Input type="number" min="0" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} /></Field>
          <Field label="Tags" hint="Comma separated"><Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="Best Seller, Iced" /></Field>
          <Field label="Allergens" hint="Comma separated"><Input value={form.allergens} onChange={(e) => setForm({ ...form, allergens: e.target.value })} placeholder="Milk, Nuts" /></Field>
          <div className="flex flex-wrap gap-x-6 gap-y-3 md:col-span-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-[#5A4A3C] dark:text-[#D8CABB]">
              <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} className="h-4 w-4 accent-[#B46535]" />
              Available for ordering
            </label>
            <label className="inline-flex items-center gap-2.5 text-sm text-[#5A4A3C] dark:text-[#D8CABB]">
              <input type="checkbox" checked={form.isDrink} onChange={(e) => setForm({ ...form, isDrink: e.target.checked })} className="h-4 w-4 accent-[#B46535]" />
              Drink (size & temperature options)
            </label>
            <label className="inline-flex items-center gap-2.5 text-sm text-[#5A4A3C] dark:text-[#D8CABB]">
              <input type="checkbox" checked={form.customizable} onChange={(e) => setForm({ ...form, customizable: e.target.checked })} className="h-4 w-4 accent-[#B46535]" />
              Customizable (milk, sweetness, add-ons)
            </label>
          </div>
          {form.isDrink && (
            <Field label="Caffeine level">
              <Select value={form.caffeineLevel} onChange={(e) => setForm({ ...form, caffeineLevel: e.target.value })}>
                <option>None</option><option>Low</option><option>Medium</option><option>High</option>
              </Select>
            </Field>
          )}
        </div>
        {serverError && <p className="mt-4 text-sm text-[#B85C4A]">{serverError}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <SecondaryButton onClick={() => setOpen(false)} disabled={saving}>Cancel</SecondaryButton>
          <PrimaryButton onClick={() => void save()} disabled={saving}>{saving ? 'Saving...' : form.id ? 'Save changes' : 'Create product'}</PrimaryButton>
        </div>
      </Modal>

      <ConfirmDialog open={!!confirmId} title="Delete product" message="This product will be permanently deleted. This cannot be undone." busy={deleting} onConfirm={() => void doDelete()} onClose={() => setConfirmId(null)} />
    </div>
  );
}
