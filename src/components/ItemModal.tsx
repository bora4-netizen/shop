import { useEffect, useMemo, useState } from 'react';
import { X, Minus, Plus, Flame, Leaf, AlertCircle } from 'lucide-react';
import { useStore } from '../store';
import { ADDON_OPTIONS, ADDON_PRICES, MILK_PRICES, SIZE_PRICES, calcUnitPrice, formatPrice } from '../utils';
import type { CustomizationOptions, DrinkTemp, Milk, Size, Sweetness } from '../types';
import { useLockBodyScroll } from '../hooks';

const SIZES: Size[] = ['Small', 'Medium', 'Large'];
const SWEETNESS: Sweetness[] = ['0%', '25%', '50%', '75%', '100%'];
const MILKS: Milk[] = ['Whole', 'Skim', 'Oat', 'Almond', 'Soy'];

export function ItemModal() {
  const item = useStore((s) => s.activeModalItem);
  const editingLineId = useStore((s) => s.editingLineId);
  const cart = useStore((s) => s.cart);
  const close = useStore((s) => s.closeItemModal);
  const addToCart = useStore((s) => s.addToCart);
  const updateCartLine = useStore((s) => s.updateCartLine);

  const editingLine = useMemo(() => cart.find((c) => c.lineId === editingLineId) ?? null, [cart, editingLineId]);

  const [size, setSize] = useState<Size>('Small');
  const [temp, setTemp] = useState<DrinkTemp>('Hot');
  const [milk, setMilk] = useState<Milk>('Whole');
  const [sweetness, setSweetness] = useState<Sweetness>('50%');
  const [addons, setAddons] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);
  const [imgError, setImgError] = useState(false);

  useLockBodyScroll(!!item);

  // Initialize/reset when item or editing line changes
  useEffect(() => {
    if (!item) return;
    setImgError(false);
    if (editingLine && editingLine.itemId === item.id) {
      setSize(editingLine.options.size);
      setTemp(editingLine.options.temperature);
      setMilk(editingLine.options.milk);
      setSweetness(editingLine.options.sweetness);
      setAddons(editingLine.options.addons);
      setNote(editingLine.options.specialInstructions);
      setQty(editingLine.quantity);
    } else {
      setSize('Small');
      setTemp(item.defaultTemp ?? 'Hot');
      setMilk('Whole');
      setSweetness('50%');
      setAddons([]);
      setNote('');
      setQty(1);
    }
  }, [item, editingLine]);

  // Esc to close
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, close]);

  const options: CustomizationOptions = useMemo(() => ({
    size,
    temperature: temp,
    milk,
    sweetness,
    addons,
    specialInstructions: note,
  }), [size, temp, milk, sweetness, addons, note]);

  const unitPrice = useMemo(() => (item ? calcUnitPrice(item, options) : 0), [item, options]);
  const total = unitPrice * qty;

  if (!item) return null;

  const toggleAddon = (a: string) => {
    setAddons((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSubmit = async () => {
    if (!item.inStock) return;
    if (editingLine) {
      const ok = await updateCartLine(editingLine.lineId, options, qty);
      if (ok) close();
    } else {
      const ok = addToCart(item, options, qty);
      if (ok) close();
    }
  };

  const availableTemps: DrinkTemp[] = item.temperatures ?? ['Hot'];
  const showDrinkOptions = item.isDrink;
  const showCustomizations = item.isDrink && item.customizable !== false;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-[#2B1E16]/40 backdrop-blur-[2px]" onClick={close} />
      <div className="animate-scale-in relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#E0D3C3] bg-[#FAF6F0] shadow-[0_24px_80px_rgba(43,30,22,0.28)] sm:max-h-[88vh] sm:rounded-3xl">
        {/* Close */}
        <button
          onClick={close}
          className="absolute right-4 top-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF6F0]/90 text-[#2B1E16] shadow-sm backdrop-blur hover:bg-[#F0E8DC]"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 overflow-y-auto md:grid-cols-2">
          {/* Image */}
          <div className="relative min-h-[260px] bg-[#EDE3D6] md:min-h-full">
            {imgError ? (
              <div className="flex h-full min-h-[260px] w-full items-center justify-center bg-gradient-to-br from-[#EDE3D6] to-[#D9CABB]">
                <span className="font-serif text-2xl text-[#8A7A6A]">{item.name}</span>
              </div>
            ) : (
              <img
                src={item.image}
                alt={item.name}
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2B1E16]/20 via-transparent to-transparent md:bg-gradient-to-r" />
          </div>

          {/* Details */}
          <div className="flex flex-col p-6 sm:p-7 md:max-h-[88vh] md:overflow-y-auto">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B46535]">{item.category}</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold leading-tight text-[#2B1E16]">{item.name}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6F5B4B]">{item.description}</p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6F5B4B]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0E8DC] px-3 py-1">
                <Leaf className="h-3.5 w-3.5 text-[#7A8F5E]" />
                Notes: <span className="italic text-[#5A4A3C]">{item.tastingNotes}</span>
              </span>
              {item.isDrink && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0E8DC] px-3 py-1">
                  <Flame className="h-3.5 w-3.5 text-[#B46535]" />
                  Caffeine: {item.caffeineLevel}{item.caffeineMg ? ` (${item.caffeineMg} mg)` : ''}
                </span>
              )}
            </div>

            {item.allergens.length > 0 && (
              <div className="mt-3 flex items-start gap-2 text-xs text-[#8A6A5A]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Contains: {item.allergens.join(', ')}</span>
              </div>
            )}

            <div className="my-5 h-px bg-[#E6DACC]" />

            {/* Options */}
            <div className="space-y-5">
              {showDrinkOptions && (
                <>
                  {/* Size */}
                  <Field label="Size">
                    <div className="flex flex-wrap gap-2">
                      {SIZES.map((s) => (
                        <OptionPill
                          key={s}
                          active={size === s}
                          onClick={() => setSize(s)}
                          label={s}
                          sub={SIZE_PRICES[s] > 0 ? `+${formatPrice(SIZE_PRICES[s])}` : 'Base'}
                        />
                      ))}
                    </div>
                  </Field>

                  {/* Temperature */}
                  {availableTemps.length > 1 && (
                    <Field label="Temperature">
                      <div className="flex flex-wrap gap-2">
                        {availableTemps.map((t) => (
                          <OptionPill key={t} active={temp === t} onClick={() => setTemp(t)} label={t} />
                        ))}
                      </div>
                    </Field>
                  )}
                  {availableTemps.length === 1 && (
                    <Field label="Temperature">
                      <p className="text-sm text-[#6F5B4B]">Served {availableTemps[0].toLowerCase()}.</p>
                    </Field>
                  )}

                  {showCustomizations && (
                    <>
                      {/* Milk */}
                      <Field label="Milk">
                        <div className="flex flex-wrap gap-2">
                          {MILKS.map((m) => (
                            <OptionPill
                              key={m}
                              active={milk === m}
                              onClick={() => setMilk(m)}
                              label={m}
                              sub={MILK_PRICES[m] > 0 ? `+${formatPrice(MILK_PRICES[m])}` : undefined}
                            />
                          ))}
                        </div>
                      </Field>

                      {/* Sweetness */}
                      <Field label="Sweetness">
                        <div className="flex flex-wrap gap-2">
                          {SWEETNESS.map((s) => (
                            <OptionPill
                              key={s}
                              active={sweetness === s}
                              onClick={() => setSweetness(s)}
                              label={s === '0%' ? '0% (Unsweetened)' : s}
                            />
                          ))}
                        </div>
                      </Field>

                      {/* Add-ons */}
                      <Field label="Add-ons">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {ADDON_OPTIONS.map((a) => {
                            const checked = addons.includes(a);
                            return (
                              <label
                                key={a}
                                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${
                                  checked ? 'border-[#B46535] bg-[#B46535]/5 text-[#2B1E16]' : 'border-[#E6DACC] bg-white/50 text-[#6F5B4B] hover:border-[#D2C2AE]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAddon(a)}
                                  className="h-4 w-4 rounded border-[#CDBBA6] text-[#B46535] accent-[#B46535]"
                                />
                                <span className="flex-1">{a}</span>
                                <span className="text-xs text-[#8A7A6A]">+{formatPrice(ADDON_PRICES[a])}</span>
                              </label>
                            );
                          })}
                        </div>
                      </Field>
                    </>
                  )}
                </>
              )}

              {/* Special instructions */}
              <Field label="Special instructions" optional>
                <div>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 100))}
                    maxLength={100}
                    placeholder={showDrinkOptions ? 'e.g. light ice, extra hot...' : 'Any special request...'}
                    className="w-full rounded-xl border border-[#E0D3C3] bg-white/60 px-4 py-3 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535]"
                  />
                  <p className="mt-1.5 text-right text-[11px] text-[#9A8C7C]">{note.length}/100</p>
                </div>
              </Field>
            </div>

            {/* Footer actions */}
            <div className="mt-6 flex flex-col gap-3 border-t border-[#E6DACC] pt-5 sm:flex-row sm:items-center">
              <div className="inline-flex items-center self-start rounded-full border border-[#DCCEBB] bg-white">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F5EFE7] disabled:opacity-40"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold text-[#2B1E16]">{qty}</span>
                <button
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F5EFE7] disabled:opacity-40"
                  aria-label="Increase quantity"
                  disabled={qty >= 20}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                onClick={handleSubmit}
                disabled={!item.inStock}
                className="flex-1 rounded-full bg-[#B46535] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(180,101,53,0.22)] transition hover:-translate-y-0.5 hover:bg-[#9A5230] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {item.inStock ? (editingLine ? 'Update Item' : 'Add to Cart') : 'Out of Stock'}{item.inStock ? ` — ${formatPrice(total)}` : ''}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, optional, children }: { label: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-semibold text-[#2B1E16]">{label}</span>
        {optional && <span className="text-xs text-[#9A8C7C]">(optional)</span>}
      </div>
      {children}
    </div>
  );
}

function OptionPill({
  active,
  onClick,
  label,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  sub?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm transition-all ${
        active
          ? 'border-[#B46535] bg-[#B46535] text-white shadow-sm'
          : 'border-[#DDD0BE] bg-white/60 text-[#5A4A3C] hover:border-[#CDBBA6] hover:text-[#2B1E16]'
      }`}
    >
      <span>{label}</span>
      {sub && <span className={`ml-1.5 text-xs ${active ? 'text-white/80' : 'text-[#9A8C7C]'}`}>{sub}</span>}
    </button>
  );
}
