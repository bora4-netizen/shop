import { useEffect, useMemo, useState } from 'react';
import { X, Package, Coffee, CheckCircle2, Clock, RotateCcw, ChevronRight, MapPin } from 'lucide-react';
import { useStore } from '../store';
import { formatDate, formatPrice } from '../utils';
import type { Order, OrderStatus } from '../types';
import { useLockBodyScroll } from '../hooks';

const STAGES: { status: OrderStatus; label: string; icon: typeof Package; note: string }[] = [
  { status: 'Order Received', label: 'Order Received', icon: Package, note: 'We got your order.' },
  { status: 'Brewing / Preparing', label: 'Brewing / Preparing', icon: Coffee, note: 'Your order is being crafted.' },
  { status: 'Ready for Pickup', label: 'Ready for Pickup', icon: MapPin, note: 'Ready at the counter!' },
  { status: 'Completed', label: 'Completed', icon: CheckCircle2, note: 'Enjoy your ritual.' },
];

export function OrderTrackingModal() {
  const open = useStore((s) => s.orderTrackerOpen);
  const close = useStore((s) => s.closeOrderTracker);
  const orders = useStore((s) => s.orders);
  const trackingOrderId = useStore((s) => s.trackingOrderId);
  const advanceOrderStatus = useStore((s) => s.advanceOrderStatus);
  const setCartOpen = useStore((s) => s.setCartOpen);

  const [tab, setTab] = useState<'track' | 'history'>('track');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useLockBodyScroll(open);

  useEffect(() => {
    if (open) {
      setSelectedId(trackingOrderId ?? orders[0]?.id ?? null);
      setTab(trackingOrderId ? 'track' : (orders.length > 0 ? 'history' : 'track'));
      if (trackingOrderId) setTab('track');
    }
  }, [open, trackingOrderId, orders]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  const selectedOrder: Order | null = useMemo(
    () => orders.find((o) => o.id === selectedId) ?? orders[0] ?? null,
    [orders, selectedId],
  );

  const reorderItems = useStore((s) => s.reorderItems);

  const handleReorder = (order: Order) => {
    reorderItems(order.items);
    close();
    window.setTimeout(() => setCartOpen(true), 200);
  };

  if (!open) return null;

  const currentStageIndex = selectedOrder ? STAGES.findIndex((s) => s.status === selectedOrder.status) : -1;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-[#2B1E16]/40 backdrop-blur-[2px]" onClick={close} />
      <div className="animate-scale-in relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#E0D3C3] bg-[#FAF6F0] shadow-[0_24px_80px_rgba(43,30,22,0.28)] sm:max-h-[88vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6DACC] px-5 py-4 sm:px-7">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#2B1E16]">Your Orders</h2>
            <p className="text-xs text-[#6F5B4B]">Track your order and revisit past favorites</p>
          </div>
          <button onClick={close} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F0E8DC]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#EAE1D4] px-5 pt-3 sm:px-7">
          {(['track', 'history'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`relative px-4 py-2.5 text-sm font-medium transition ${
                tab === t ? 'text-[#2B1E16]' : 'text-[#8A7A6A] hover:text-[#2B1E16]'
              }`}
            >
              {t === 'track' ? 'Track Order' : `Order History (${orders.length})`}
              {tab === t && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#B46535]" />}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto px-5 py-6 sm:px-7">
          {tab === 'track' ? (
            !selectedOrder ? (
              <div className="mx-auto flex max-w-md flex-col items-center py-14 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F0E8DC] text-[#B46535]">
                  <Clock className="h-8 w-8" />
                </div>
                <h3 className="mt-5 font-serif text-2xl font-semibold text-[#2B1E16]">No orders yet</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6F5B4B]">
                  When you place an order, you'll be able to track its progress here in real time.
                </p>
                <button
                  onClick={() => { close(); document.querySelector('#menu')?.scrollIntoView({ behavior: 'smooth' }); }}
                  className="mt-6 rounded-full bg-[#B46535] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#9A5230]"
                >
                  Browse the Menu
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
                {/* Tracker */}
                <div className="lg:col-span-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A7A6A]">Order number</p>
                      <p className="mt-1 font-serif text-3xl font-semibold text-[#2B1E16]">{selectedOrder.code}</p>
                      <p className="mt-1 text-sm text-[#6F5B4B]">
                        {selectedOrder.orderType} · {selectedOrder.pickupTime}
                        {selectedOrder.tableNumber ? ` · Table ${selectedOrder.tableNumber}` : ''}
                      </p>
                    </div>
                    <div className="rounded-full bg-[#F0E8DC] px-4 py-2 text-sm font-medium text-[#2B1E16]">
                      {selectedOrder.status}
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-8">
                    <div className="relative">
                      <div className="absolute left-[18px] top-5 bottom-5 w-0.5 bg-[#E6DACC] sm:left-5" />
                      <div
                        className="absolute left-[18px] top-5 w-0.5 bg-[#B46535] transition-all duration-500 sm:left-5"
                        style={{ height: `calc(${(Math.max(0, currentStageIndex) / (STAGES.length - 1)) * 100}% - 2.5rem)` }}
                      />
                      <div className="space-y-6">
                        {STAGES.map((stage, idx) => {
                          const done = idx <= currentStageIndex;
                          const current = idx === currentStageIndex;
                          const Icon = stage.icon;
                          return (
                            <div key={stage.status} className="relative flex items-start gap-4 pl-1">
                              <span
                                className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-all sm:h-10 sm:w-10 ${
                                  done
                                    ? 'border-[#B46535] bg-[#B46535] text-white'
                                    : 'border-[#DDD0BE] bg-[#FAF6F0] text-[#A89A8A]'
                                } ${current ? 'ring-4 ring-[#B46535]/10' : ''}`}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="pt-1">
                                <p className={`text-sm font-semibold ${done ? 'text-[#2B1E16]' : 'text-[#A89A8A]'}`}>{stage.label}</p>
                                <p className="mt-0.5 text-xs text-[#8A7A6A]">
                                  {current ? stage.note : done ? 'Completed' : 'Pending'}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => advanceOrderStatus(selectedOrder.id)}
                      disabled={selectedOrder.status === 'Completed'}
                      className="rounded-full border border-[#D6C7B5] px-5 py-2.5 text-sm font-medium text-[#2B1E16] transition hover:border-[#B46535] hover:text-[#B46535] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Advance Status (Demo)
                    </button>
                    <p className="text-xs text-[#8A7A6A]">Use this to preview the full order journey.</p>
                  </div>
                </div>

                {/* Order summary */}
                <div className="lg:col-span-2">
                  <div className="rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-5">
                    <h3 className="font-serif text-lg font-semibold text-[#2B1E16]">Order summary</h3>
                    <p className="mt-1 text-xs text-[#8A7A6A]">{formatDate(selectedOrder.createdAt)}</p>
                    <div className="mt-4 space-y-3">
                      {selectedOrder.items.map((line) => (
                        <div key={line.lineId} className="flex justify-between gap-3 text-sm">
                          <span className="text-[#5A4A3C]">
                            <span className="text-[#9A8C7C]">{line.quantity}×</span> {line.name}
                          </span>
                          <span className="shrink-0 text-[#2B1E16]">{formatPrice(line.unitPrice * line.quantity)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 space-y-1.5 border-t border-[#E6DACC] pt-4 text-sm">
                      <div className="flex justify-between"><span className="text-[#6F5B4B]">Subtotal</span><span>{formatPrice(selectedOrder.subtotal)}</span></div>
                      {selectedOrder.discount > 0 && <div className="flex justify-between"><span className="text-[#6F5B4B]">Discount</span><span className="text-[#5F7A4A]">-{formatPrice(selectedOrder.discount)}</span></div>}
                      <div className="flex justify-between"><span className="text-[#6F5B4B]">Tax</span><span>{formatPrice(selectedOrder.tax)}</span></div>
                      <div className="flex justify-between border-t border-[#E6DACC] pt-2 font-semibold text-[#2B1E16]">
                        <span>Total paid</span>
                        <span>{formatPrice(selectedOrder.total)}</span>
                      </div>
                    </div>
                    <div className="mt-4 rounded-xl bg-[#F3EBE1] px-4 py-3 text-xs text-[#6F5B4B]">
                      <p><span className="font-medium text-[#2B1E16]">Name:</span> {selectedOrder.customerName}</p>
                      <p className="mt-1"><span className="font-medium text-[#2B1E16]">Contact:</span> {selectedOrder.contact}</p>
                      <p className="mt-1"><span className="font-medium text-[#2B1E16]">Payment:</span> {selectedOrder.paymentId} · {selectedOrder.paymentMethod === 'QR' ? 'Digital Wallet (QR)' : selectedOrder.paymentMethod === 'Card' ? 'Card' : 'Pay at Counter'} · <span className={selectedOrder.paymentStatus === 'Paid' ? 'text-[#5F7A4A] font-medium' : 'text-[#B46535] font-medium'}>{selectedOrder.paymentStatus}</span></p>
                    </div>
                    <button
                      onClick={() => handleReorder(selectedOrder)}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#2B1E16] px-5 py-3 text-sm font-medium text-[#FAF6F0] transition hover:bg-[#3A2A1F]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Reorder this
                    </button>
                  </div>
                </div>
              </div>
            )
          ) : (
            /* History */
            <div>
              {orders.length === 0 ? (
                <div className="mx-auto flex max-w-md flex-col items-center py-14 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F0E8DC] text-[#B46535]">
                    <Package className="h-8 w-8" />
                  </div>
                  <h3 className="mt-5 font-serif text-2xl font-semibold text-[#2B1E16]">No past orders</h3>
                  <p className="mt-2 text-sm text-[#6F5B4B]">Your order history will appear here after your first purchase.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div key={order.id} className="rounded-2xl border border-[#E6DACC] bg-[#FBF8F3] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3">
                            <p className="font-serif text-xl font-semibold text-[#2B1E16]">{order.code}</p>
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                              order.status === 'Completed' ? 'bg-[#E7EFE2] text-[#5F7A4A]' :
                              order.status === 'Ready for Pickup' ? 'bg-[#F3E6D6] text-[#B46535]' :
                              'bg-[#EFE8DF] text-[#6F5B4B]'
                            }`}>
                              {order.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#8A7A6A]">{formatDate(order.createdAt)} · {order.orderType}</p>
                          <p className="mt-2 text-sm text-[#6F5B4B]">
                            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-serif text-lg font-semibold text-[#2B1E16]">{formatPrice(order.total)}</p>
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              onClick={() => { setSelectedId(order.id); setTab('track'); }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#DCCEBB] px-3.5 py-2 text-xs font-medium text-[#2B1E16] hover:border-[#B46535] hover:text-[#B46535]"
                            >
                              Track <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleReorder(order)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#2B1E16] px-3.5 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#3A2A1F]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Reorder
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
