import { useState } from 'react';
import { Plus, Pencil, Trash2, ImageIcon } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ApiRow } from '../../lib/api';
import { useAdminResource } from './useAdminResource';
import { AdminCard, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PrimaryButton, SecondaryButton, SectionTitle, TextArea } from './ui';

type FormState = { id: string; name: string; description: string; image: string; icon: string; sortOrder: string; imagePreview: string };
const empty = (): FormState => ({ id: '', name: '', description: '', image: '', icon: '', sortOrder: '0', imagePreview: '' });

export function CategoriesPanel() {
  const { data, loading, error, refetch } = useAdminResource('categories', () => adminApi.categories());
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(empty());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = Array.isArray(data?.categories) ? data!.categories : [];

  const openNew = () => { setForm(empty()); setErrors({}); setServerError(''); setOpen(true); };
  const openEdit = (c: ApiRow) => {
    const preview = c.image && !c.image.startsWith('data:') ? c.image : '';
    setForm({ id: String(c.id), name: String(c.name ?? ''), description: String(c.description ?? ''), image: String(c.image ?? ''), icon: String(c.icon ?? ''), sortOrder: String(c.sortOrder ?? 0), imagePreview: preview || '' });
    setErrors({}); setServerError(''); setOpen(true);
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setServerError('');
    try {
      const payload = { name: form.name.trim(), description: form.description.trim(), icon: form.icon.trim(), sortOrder: Number(form.sortOrder || 0), image: form.image.trim() };
      if (form.id) await adminApi.updateCategory(form.id, payload);
      else await adminApi.createCategory(payload);
      setOpen(false);
      await refetch();
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Failed to save category.');
    } finally { setSaving(false); }
  };

  const doDelete = async () => {
    if (!confirmId) return;
    setDeleting(true);
    try { await adminApi.deleteCategory(confirmId); setConfirmId(null); await refetch(); }
    catch (e) { setServerError(e instanceof Error ? e.message : 'Failed to delete category.'); setConfirmId(null); }
    finally { setDeleting(false); }
  };

  if (loading) return <LoadingState label="Loading categories..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  return (
    <div>
      <SectionTitle eyebrow="Management" title="Categories" subtitle="Organize your menu into clear groups." action={<PrimaryButton onClick={openNew}><Plus className="h-4 w-4" />Add category</PrimaryButton>} />
      {serverError && <div className="mb-4 rounded-xl bg-[#FBEAE8] px-4 py-3 text-sm text-[#B85C4A]">{serverError}</div>}
      <AdminCard>
        {categories.length === 0 ? <EmptyState title="No categories" subtitle="Create categories to organize products." action={<PrimaryButton onClick={openNew}><Plus className="h-4 w-4" />Add category</PrimaryButton>} /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#F5EFE7] text-xs uppercase tracking-[0.12em] text-[#7A6A5A] dark:bg-[#211C18] dark:text-[#A89888]">
                <tr><th className="px-5 py-3 font-semibold">Name</th><th className="px-5 py-3 font-semibold">Description</th><th className="px-5 py-3 font-semibold">Products</th><th className="px-5 py-3 font-semibold">Order</th><th className="px-5 py-3 font-semibold text-right">Actions</th></tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={String(c.id)} className="border-t border-[#EBE1D5] dark:border-[#352B24]">
                    <td className="px-5 py-3 font-medium text-[#2B1E16] dark:text-[#F5EEE6]"><span className="mr-2">{String(c.icon ?? '')}</span>{String(c.name ?? '')}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0] max-w-md truncate">{String(c.description ?? '—')}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(c.productCount ?? 0)}</td>
                    <td className="px-5 py-3 text-[#6F5B4B] dark:text-[#CFC0B0]">{String(c.sortOrder ?? 0)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(c)} className="rounded-lg p-2 text-[#7A6A5A] hover:bg-[#F0E8DC] hover:text-[#2B1E16] dark:hover:bg-[#2A221D] dark:hover:text-[#F5EEE6]" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setConfirmId(String(c.id))} className="rounded-lg p-2 text-[#B85C4A] hover:bg-[#FBEAE8] dark:hover:bg-[#3A2322]" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal open={open} title={form.id ? 'Edit category' : 'Add category'} onClose={() => setOpen(false)}>
        <div className="space-y-4">
          <Field label="Name" error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Espresso" /></Field>
          <Field label="Description"><TextArea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional description" /></Field>
          <Field label="Image URL"><Input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="https://..." /></Field>
          {form.imagePreview ? <img src={form.imagePreview} alt="preview" className="mt-2 rounded-xl max-w-full h-32 object-cover" /> : <div className="mt-2 h-32 w-full flex items-center justify-center text-[#A89A8A] dark:text-[#7E7166] border-2 border-dashed border-[#DDD0BE] rounded-xl dark:bg-[#171311] dark:border-[#4A3C31]"><ImageIcon className="h-6 w-6 text-[#A89A8A]" /></div>}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Icon" hint="Optional emoji or short text"><Input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="☕" /></Field>
            <Field label="Sort order"><Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          </div>
          {serverError && <p className="text-sm text-[#B85C4A]">{serverError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <SecondaryButton onClick={() => setOpen(false)} disabled={saving}>Cancel</SecondaryButton>
            <PrimaryButton onClick={() => void save()} disabled={saving}>{saving ? 'Saving...' : form.id ? 'Save changes' : 'Create category'}</PrimaryButton>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!confirmId} title="Delete category" message="This category will be permanently deleted. Products in it may become uncategorized. This cannot be undone." busy={deleting} onConfirm={() => void doDelete()} onClose={() => setConfirmId(null)} />
    </div>
  );
}
