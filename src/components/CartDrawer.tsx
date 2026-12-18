import { useEffect, useMemo, useState } from 'react';
import { X, Minus, Plus, Trash2, ShoppingBag, Tag, ArrowRight, Pencil } from 'lucide-react';
import { useStore } from '../store';
import { cartCount, cartSubtotal, computeDiscount, describeOptions, formatPrice, TAX_RATE } from '../utils';

import { useLockBodyScroll } from '../hooks';

export function CartDrawer() {
  const open = useStore((s) => s.cartOpen);
  const setOpen = useStore((s) => s.setCartOpen);
  const cart = useStore((s) => s.cart);
  const products = useStore((s) => s.products);
  const updateQty = useStore((s) => s.updateCartQuantity);
  const remove = useStore((s) => s.removeFromCart);
  const clearCart = useStore((s) => s.clearCart);
  const openItemModal = useStore((s) => s.openItemModal);
  const appliedPromo = useStore((s) => s.appliedPromo);
  const applyPromo = useStore((s) => s.applyPromo);
  const removePromo = useStore((s) => s.removePromo);
  const setCheckoutOpen = useStore((s) => s.setCheckoutOpen);
  const addToCart = useStore((s) => s.addToCart);
  const addToast = useStore((s) => s.addToast);

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) { setConfirmClear(false); setPromoError(''); }
  }, [open]);

  const count = cartCount(cart);
  const subtotal = cartSubtotal(cart);
  const discount = computeDiscount(subtotal, appliedPromo);
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * TAX_RATE;
  const total = taxable + tax;

  const upsellItems = useMemo(() => {
    const hasPastry = cart.some((c) => {
      const item = products.find((m) => m.id === c.itemId);
      return item?.category === 'Pastries';
    });
    if (hasPastry) return [];
    return products.filter((m) => m.category === 'Pastries' && m.inStock).slice(0, 2);
  }, [cart, products]);

  const handleApplyPromo = () => {
    const res = applyPromo(promoInput);
    if (res.ok) {
      setPromoError('');
      setPromoInput('');
      addToast(res.message);
    } else {
      setPromoError(res.message);
    }
  };

  const handleEdit = (lineId: string, itemId: string) => {
    const menuItem = products.find((m) => m.id === itemId);
    if (!menuItem) return;
    setOpen(false);
    // open modal after a tick so scroll lock doesn't conflict
    window.setTimeout(() => openItemModal(menuItem, lineId), 120);
  };

  const handleCheckout = () => {
    setOpen(false);
    window.setTimeout(() => setCheckoutOpen(true), 150);
  };

  const handleBrowse = () => {
    setOpen(false);
    document.querySelector('#menu')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60]" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-[#2B1E16]/35 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
      <aside className="animate-slide-in-right absolute right-0 top-0 flex h-full w-full max-w-[480px] flex-col border-l border-[#E0D3C3] bg-[#FAF6F0] shadow-[-12px_0_40px_rgba(43,30,22,0.12)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6DACC] px-5 py-5 sm:px-6">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#2B1E16]">Your Cart</h2>
            <p className="mt-0.5 text-sm text-[#6F5B4B]">{count} {count === 1 ? 'item' : 'items'}</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F0E8DC]"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#F0E8DC] text-[#B46535]">
              <ShoppingBag className="h-9 w-9" />
            </div>
            <h3 className="mt-6 font-serif text-2xl font-semibold text-[#2B1E16]">Your cart is empty</h3>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#6F5B4B]">
              A good day starts with a good cup. Explore the menu and find your ritual.
            </p>
            <button
              onClick={handleBrowse}
              className="mt-7 rounded-full bg-[#B46535] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#9A5230]"
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <>
            {/* Items */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              <div className="space-y-5">
                {cart.map((line) => {
                  const details = describeOptions(line);
                  return (
                    <div key={line.lineId} className="flex gap-4 border-b border-[#EBE1D5] pb-5 last:border-b-0 last:pb-0">
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#EDE3D6]">
                        <img
                          src={line.image}
                          alt={line.name}
                          className="h-full w-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-serif text-[1.05rem] font-semibold leading-snug text-[#2B1E16]">{line.name}</h4>
                            <p className="mt-0.5 text-sm text-[#6F5B4B]">{formatPrice(line.unitPrice)}</p>
                          </div>
                          <button
                            onClick={() => remove(line.lineId)}
                            className="rounded p-1.5 text-[#9A8C7C] hover:bg-[#F5ECE2] hover:text-[#B46535]"
                            aria-label={`Remove ${line.name}`}
                            title="Remove"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {details.length > 0 && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-[#8A7A6A]">{details.join(' · ')}</p>
                        )}
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="inline-flex items-center rounded-full border border-[#DDD0BE] bg-white">
                            <button
                              onClick={() => updateQty(line.lineId, line.quantity - 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F5EFE7]"
                              aria-label={`Decrease ${line.name} quantity`}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold text-[#2B1E16]">{line.quantity}</span>
                            <button
                              onClick={() => updateQty(line.lineId, line.quantity + 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F5EFE7] disabled:opacity-40"
                              aria-label={`Increase ${line.name} quantity`}
                              disabled={line.quantity >= 20}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => handleEdit(line.lineId, line.itemId)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#6F5B4B] underline underline-offset-2 hover:text-[#B46535]"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                            <span className="text-sm font-semibold text-[#2B1E16]">{formatPrice(line.unitPrice * line.quantity)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Upsell */}
              {upsellItems.length > 0 && (
                <div className="mt-6 rounded-2xl border border-[#E6DACC] bg-[#F7F2EA] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A]">Pair it with...</p>
                  <div className="mt-3 space-y-3">
                    {upsellItems.map((p) => (
                      <div key={p.id} className="flex items-center gap-3">
                        <img src={p.image} alt={p.name} className="h-12 w-12 rounded-lg object-cover bg-[#EDE3D6]" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#2B1E16]">{p.name}</p>
                          <p className="text-xs text-[#6F5B4B]">{formatPrice(p.price)}</p>
                        </div>
                        <button
                          onClick={() => addToCart(p, { size: 'Small', temperature: 'Hot', milk: 'Whole', sweetness: '50%', addons: [], specialInstructions: '' }, 1)}
                          className="rounded-full border border-[#D6C7B5] px-3 py-1.5 text-xs font-medium text-[#2B1E16] hover:border-[#B46535] hover:text-[#B46535]"
                        >
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Promo */}
              <div className="mt-6 border-t border-[#E6DACC] pt-5">
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-[#2B1E16]">
                  <Tag className="h-4 w-4 text-[#B46535]" />
                  Promo code
                </label>
                {appliedPromo ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C9D9BF] bg-[#F2F7EE] px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-[#4F6A42]">{appliedPromo.code} applied</p>
                      <p className="text-xs text-[#6A7F5E]">{appliedPromo.label}</p>
                    </div>
                    <button onClick={() => { removePromo(); addToast('Promo code removed', 'info'); }} className="text-xs font-medium text-[#6F5B4B] underline underline-offset-2 hover:text-[#B46535]">
                      Remove
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoError(''); }}
                        placeholder="Enter code (e.g. FIRST10)"
                        className="min-w-0 flex-1 rounded-xl border border-[#E0D3C3] bg-white/70 px-4 py-2.5 text-sm text-[#2B1E16] placeholder:text-[#A89A8A] focus:border-[#B46535]"
                      />
                      <button
                        onClick={handleApplyPromo}
                        className="rounded-xl border border-[#2B1E16] px-4 py-2.5 text-sm font-medium text-[#2B1E16] transition hover:bg-[#2B1E16] hover:text-[#FAF6F0]"
                      >
                        Apply
                      </button>
                    </div>
                    {promoError && <p className="mt-2 text-xs text-[#C0564A]">{promoError}</p>}
                    <p className="mt-2 text-[11px] text-[#9A8C7C]">Try <span className="font-medium text-[#7A6A5A]">FIRST10</span> or <span className="font-medium text-[#7A6A5A]">COFFEE5</span></p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer totals */}
            <div className="border-t border-[#E0D3C3] bg-[#F7F2EA] px-5 py-5 sm:px-6">
              <div className="space-y-2 text-sm">
                <Row label="Subtotal" value={formatPrice(subtotal)} />
                {discount > 0 && <Row label="Discount" value={`-${formatPrice(discount)}`} accent />}
                <Row label="Estimated tax (10%)" value={formatPrice(tax)} />
                <div className="flex items-center justify-between border-t border-[#DDD0BE] pt-3 text-base font-semibold text-[#2B1E16]">
                  <span>Total</span>
                  <span className="font-serif text-xl">{formatPrice(total)}</span>
                </div>
              </div>

              <button
                onClick={handleCheckout}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#B46535] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(180,101,53,0.22)] transition hover:-translate-y-0.5 hover:bg-[#9A5230]"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="mt-3 flex items-center justify-between">
                <button
                  onClick={handleBrowse}
                  className="text-xs font-medium text-[#6F5B4B] underline underline-offset-2 hover:text-[#2B1E16]"
                >
                  Continue shopping
                </button>
                {!confirmClear ? (
                  <button
                    onClick={() => setConfirmClear(true)}
                    className="text-xs font-medium text-[#9A7A6A] underline underline-offset-2 hover:text-[#B46535]"
                  >
                    Clear cart
                  </button>
                ) : (
                  <span className="flex items-center gap-2 text-xs">
                    <span className="text-[#6F5B4B]">Clear all?</span>
                    <button onClick={() => { clearCart(); setConfirmClear(false); addToast('Cart cleared', 'info'); }} className="font-semibold text-[#B46535] underline underline-offset-2">Yes</button>
                    <button onClick={() => setConfirmClear(false)} className="font-medium text-[#6F5B4B] underline underline-offset-2">No</button>
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[#6F5B4B]">{label}</span>
      <span className={accent ? 'font-medium text-[#5F7A4A]' : 'text-[#2B1E16]'}>{value}</span>
    </div>
  );
}
