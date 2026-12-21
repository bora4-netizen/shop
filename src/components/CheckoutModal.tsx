import { useEffect, useMemo, useState } from 'react';
import { X, ChevronLeft, Clock, CreditCard, Store, CheckCircle2, Loader2, ShieldCheck, AlertTriangle, Receipt, QrCode } from 'lucide-react';
import { useStore } from '../store';
import { TAX_RATE, cartSubtotal, computeDiscount, formatPrice, getPickupSlots } from '../utils';
import type { OrderType, PaymentMethod, PaymentRecord } from '../types';
import { useLockBodyScroll } from '../hooks';
import { api, cartItemToOrderInput, normalizeApiOrder, paymentFromOrder } from '../lib/api';

type Step = 'details' | 'payment' | 'confirmation';

export function CheckoutModal() {
  const open = useStore((s) => s.checkoutOpen);
  const setOpen = useStore((s) => s.setCheckoutOpen);
  const cart = useStore((s) => s.cart);
  const taxRate = useStore((s) => s.settings?.taxRate ?? TAX_RATE);
  const appliedPromo = useStore((s) => s.appliedPromo);
  const placeOrder = useStore((s) => s.placeOrder);
  const addToast = useStore((s) => s.addToast);
  const orders = useStore((s) => s.orders);

  const [step, setStep] = useState<Step>('details');
  const [orderType, setOrderType] = useState<OrderType>('Pickup');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [pickupTime, setPickupTime] = useState('ASAP (~10–15 mins)');
  const [tableNumber, setTableNumber] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QR');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [processing, setProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [simulateFail, setSimulateFail] = useState(false);
  const [qrSeconds, setQrSeconds] = useState(300);

  // confirmation
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<PaymentRecord | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !processing) setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, processing, setOpen]);

  useEffect(() => {
    if (open) {
      setStep('details');
      setErrors({});
      setPaymentError('');
      setProcessing(false);
      setSimulateFail(false);
      setConfirmedOrderId(null);
      setConfirmedPayment(null);
      setQrSeconds(300);
      setIdempotencyKey(
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`,
      );
    }
  }, [open]);

  // QR countdown
  useEffect(() => {
    if (!open || step !== 'payment' || paymentMethod !== 'QR') return;
    setQrSeconds(300);
    const t = window.setInterval(() => {
      setQrSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [open, step, paymentMethod]);

  const slots = useMemo(() => getPickupSlots(), []);
  const subtotal = cartSubtotal(cart);
  const discount = computeDiscount(subtotal, appliedPromo);
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * taxRate;
  const total = taxable + tax;

  const confirmedOrder = useMemo(() => orders.find((o) => o.id === confirmedOrderId) ?? null, [orders, confirmedOrderId]);

  const validateDetails = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Please enter your full name.';
    if (!contact.trim()) e.contact = 'Please enter a phone number or email.';
    else {
      const v = contact.trim();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      const phoneOk = /^[\d\s()+-]{7,}$/.test(v) && /\d{7,}/.test(v.replace(/\D/g, ''));
      if (!emailOk && !phoneOk) e.contact = 'Enter a valid email or phone number.';
    }
    if (!pickupTime) e.pickupTime = 'Please select a pickup time.';
    if (orderType === 'Dine-In' && !tableNumber.trim()) e.tableNumber = 'Please enter your table number.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validatePayment = () => {
    const e: Record<string, string> = {};
    if (paymentMethod === 'Card') {
      if (!cardName.trim()) e.cardName = 'Name on card is required.';
      if (cardNumber.replace(/\s/g, '').length < 12) e.cardNumber = 'Enter a valid card number.';
      if (!/^\d{2}\s?\/?\s?\d{2}$/.test(cardExpiry.trim())) e.cardExpiry = 'Use MM/YY format.';
      if (!/^\d{3,4}$/.test(cardCvc.trim())) e.cardCvc = 'Enter a 3–4 digit CVC.';
    }
    if (paymentMethod === 'QR' && qrSeconds <= 0) {
      e.qr = 'QR code expired. Please refresh the payment view.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handlePay = async () => {
    setPaymentError('');
    if (!validatePayment()) return;
    if (cart.length === 0) {
      setPaymentError('Your cart is empty.');
      return;
    }
    setProcessing(true);
    await new Promise((r) => setTimeout(r, 1400));

    if (simulateFail) {
      setProcessing(false);
      setPaymentError('Payment could not be verified. No order was created. Please try again.');
      addToast('Payment failed — order not created', 'error');
      return;
    }

    try {
      const response = await api.createOrder({
        idempotencyKey: idempotencyKey || `ord_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`,
        customerName: name.trim(),
        contact: contact.trim(),
        orderType,
        pickupTime,
        tableNumber: orderType === 'Dine-In' ? tableNumber.trim() : undefined,
        paymentMethod,
        promoCode: appliedPromo?.code,
        items: cartItemToOrderInput(cart),
      });
      const order = normalizeApiOrder(response.order);
      const payment = paymentFromOrder(order);
      placeOrder(order, payment);
      setConfirmedOrderId(order.id);
      setConfirmedPayment(payment);
      setProcessing(false);
      setStep('confirmation');
      void useStore.getState().loadCatalog(true);
      addToast(payment.status === 'Paid'
        ? `Payment verified — Order ${order.code} created`
        : `Order ${order.code} created (payment pending at counter)`);
    } catch (e) {
      setProcessing(false);
      const message = e instanceof Error ? e.message : 'Could not create your order. Please try again.';
      setPaymentError(message);
      addToast(message, 'error');
    }
  };

  const formatCardNumber = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  const formatExpiry = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return digits.slice(0, 2) + '/' + digits.slice(2);
  };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  if (!open) return null;

  const stepIndex = step === 'details' ? 0 : step === 'payment' ? 1 : 2;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-[#2B1E16]/40 backdrop-blur-[2px]" onClick={() => { if (!processing) setOpen(false); }} />
      <div className="animate-scale-in relative z-10 flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#E0D3C3] dark:border-[#3A2F26] bg-[#FAF6F0] dark:bg-[#141110] shadow-[0_24px_80px_rgba(43,30,22,0.28)] sm:max-h-[92vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6DACC] dark:border-[#3A2F26] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            {step !== 'confirmation' && (
              <button
                onClick={() => {
                  if (step === 'payment') setStep('details');
                  else { setOpen(false); window.setTimeout(() => useStore.getState().setCartOpen(true), 120); }
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]"
                aria-label="Back"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">
                {step === 'confirmation' ? 'Order Confirmed' : 'Checkout'}
              </h2>
              <p className="text-xs text-[#6F5B4B] dark:text-[#CFC0B0]">
                {step === 'details' && 'Step 1 of 3 — Your details'}
                {step === 'payment' && 'Step 2 of 3 — Payment (required before order is created)'}
                {step === 'confirmation' && 'Step 3 of 3 — Receipt & tracking'}
              </p>
            </div>
          </div>
          <button onClick={() => { if (!processing) setOpen(false); }} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2B1E16] dark:text-[#F5EEE6] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="border-b border-[#EBE1D5] dark:border-[#3A2F26] px-5 py-3 sm:px-7">
          <div className="flex items-center gap-2 text-xs">
            {['Details', 'Payment', 'Confirmation'].map((label, i) => (
              <div key={label} className="flex items-center gap-2">
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${i <= stepIndex ? 'bg-[#B46535] text-white' : 'bg-[#E8DDD0] dark:bg-[#2A221D] text-[#8A7A6A] dark:text-[#A89888]'}`}>
                  {i < stepIndex ? '✓' : i + 1}
                </span>
                <span className={i === stepIndex ? 'font-medium text-[#2B1E16] dark:text-[#F5EEE6]' : 'text-[#8A7A6A] dark:text-[#A89888]'}>{label}</span>
                {i < 2 && <span className="mx-1 h-px w-6 bg-[#DDD0BE] dark:bg-[#4A3C31] sm:w-10" />}
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto">
          {step === 'details' && (
            <div className="grid grid-cols-1 gap-0 md:grid-cols-5">
              <div className="space-y-6 px-5 py-6 sm:px-7 md:col-span-3">
                <div>
                  <p className="mb-2 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Order type</p>
                  <div className="inline-flex rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] bg-[#F5EFE7] dark:bg-[#221C18] p-1">
                    {(['Pickup', 'Dine-In'] as OrderType[]).map((t) => (
                      <button key={t} onClick={() => setOrderType(t)} className={`rounded-full px-5 py-2 text-sm font-medium transition ${orderType === t ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0] shadow-sm' : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]'}`}>
                        {t === 'Dine-In' ? 'Dine-In (Table #)' : t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <p className="text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Your details</p>
                  <FieldInput label="Full name *" value={name} onChange={setName} placeholder="Your name" error={errors.name} autoComplete="name" />
                  <FieldInput label="Phone number or email *" value={contact} onChange={setContact} placeholder="you@example.com or (555) 000-0000" error={errors.contact} />
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C] dark:text-[#D8CABB]">Pickup time *</label>
                    <div className="relative">
                      <Clock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7A6A] dark:text-[#A89888]" />
                      <select value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="w-full appearance-none rounded-xl border border-[#E0D3C3] dark:border-[#3A2F26] bg-white/70 dark:bg-[#1B1613]/70 py-3 pl-11 pr-4 text-sm text-[#2B1E16] dark:text-[#F5EEE6] focus:border-[#B46535] dark:focus:border-[#D4895A]">
                        {slots.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    {errors.pickupTime && <p className="mt-1.5 text-xs text-[#C0564A] dark:text-[#E58C80]">{errors.pickupTime}</p>}
                  </div>
                  {orderType === 'Dine-In' && (
                    <FieldInput label="Table number *" value={tableNumber} onChange={setTableNumber} placeholder="e.g. 12" error={errors.tableNumber} />
                  )}
                </div>
                <button onClick={() => { if (validateDetails()) setStep('payment'); }} className="w-full rounded-full bg-[#B46535] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(180,101,53,0.22)] transition hover:-translate-y-0.5 hover:bg-[#9A5230] dark:hover:bg-[#C9723F] sm:w-auto">
                  Continue to Payment
                </button>
              </div>
              <OrderSummaryPanel cart={cart} subtotal={subtotal} discount={discount} tax={tax} total={total} taxRate={taxRate} promoCode={appliedPromo?.code} />
            </div>
          )}

          {step === 'payment' && (
            <div className="grid grid-cols-1 gap-0 md:grid-cols-5">
              <div className="space-y-6 px-5 py-6 sm:px-7 md:col-span-3">
                <div className="rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A] dark:text-[#A89888]">Amount due</p>
                      <p className="mt-1 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{formatPrice(total)}</p>
                      <p className="mt-1 text-xs text-[#6F5B4B] dark:text-[#CFC0B0]">Payment is verified before your order is created.</p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0E8DC] dark:bg-[#241D18] text-[#B46535] dark:text-[#D4895A]">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-3 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Payment method</p>
                  <div className="space-y-2.5">
                    {([
                      { value: 'QR', icon: QrCode, title: 'QR / Digital Wallet', desc: 'Scan & confirm (simulated)' },
                      { value: 'Card', icon: CreditCard, title: 'Credit / Debit Card', desc: 'Visa, Mastercard, Amex' },
                      { value: 'Counter', icon: Store, title: 'Pay at Counter', desc: 'Create a pending payment' },
                    ] as const).map((opt) => {
                      const Icon = opt.icon;
                      const active = paymentMethod === opt.value;
                      return (
                        <label key={opt.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${active ? 'border-[#B46535] dark:border-[#D4895A] bg-[#B46535]/5' : 'border-[#E0D3C3] dark:border-[#3A2F26] bg-white/50 dark:bg-[#1B1613]/50 hover:border-[#D2C2AE] dark:hover:border-[#5A4A3E]'}`}>
                          <input type="radio" name="pm" checked={active} onChange={() => { setPaymentMethod(opt.value); setPaymentError(''); setErrors({}); }} className="h-4 w-4 accent-[#B46535]" />
                          <Icon className={`h-4 w-4 ${active ? 'text-[#B46535] dark:text-[#D4895A]' : 'text-[#8A7A6A] dark:text-[#A89888]'}`} />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{opt.title}</p>
                            <p className="text-[11px] text-[#8A7A6A] dark:text-[#A89888]">{opt.desc}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {paymentMethod === 'QR' && (
                  <div className="rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-5">
                    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                      <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-2xl border border-[#DDD0BE] dark:border-[#4A3C31] bg-white p-3">
                        <svg viewBox="0 0 120 120" className="h-full w-full text-[#2B1E16]" aria-label="Simulated QR code">
                          <rect width="120" height="120" fill="white"/>
                          <g fill="currentColor">
                            <path d="M10 10h35v35H10zM17 17v21h21V17zM75 10h35v35H75zM82 17v21h21V17zM10 75h35v35H10zM17 82v21h21V82zM52 10h8v8h-8zM60 18h8v8h-8zM52 26h8v8h-8zM68 52h8v8h-8zM76 60h8v8h-8zM84 52h8v8h-8zM92 60h8v8h-8zM100 52h10v8h-10zM52 52h8v8h-8zM52 68h8v8h-8zM60 76h8v8h-8zM52 84h8v8h-8zM68 76h8v8h-8zM76 84h8v8h-8zM84 76h8v8h-8zM92 84h8v8h-8zM100 76h10v8h-10zM60 92h8v18h-8zM76 100h18v10H76zM100 92h10v18h-10zM52 100h8v10h-8z"/>
                            <rect x="24" y="24" width="7" height="7"/><rect x="89" y="24" width="7" height="7"/><rect x="24" y="89" width="7" height="7"/>
                          </g>
                        </svg>
                      </div>
                      <div className="flex-1 text-center sm:text-left">
                        <p className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Scan to pay</p>
                        <p className="mt-1 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">Use any supported wallet app to scan this demo QR code, then confirm below.</p>
                        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#F0E8DC] dark:bg-[#241D18] px-4 py-2 text-sm text-[#2B1E16] dark:text-[#F5EEE6]">
                          <Clock className="h-4 w-4 text-[#B46535] dark:text-[#D4895A]" />
                          Expires in <span className="font-semibold tabular-nums">{mmss(qrSeconds)}</span>
                        </div>
                        {errors.qr && <p className="mt-2 text-xs text-[#C0564A] dark:text-[#E58C80]">{errors.qr}</p>}
                        <p className="mt-3 text-[11px] text-[#8A7A6A] dark:text-[#A89888]">Demo only — no real funds are transferred.</p>
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'Card' && (
                  <div className="space-y-3 rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-5">
                    <p className="text-xs text-[#8A7A6A] dark:text-[#A89888]">Demo only — no real payment is processed.</p>
                    <FieldInput label="Name on card *" value={cardName} onChange={setCardName} placeholder="Jane Smith" error={errors.cardName} />
                    <FieldInput label="Card number *" value={cardNumber} onChange={(v) => setCardNumber(formatCardNumber(v))} placeholder="1234 5678 9012 3456" error={errors.cardNumber} maxLength={19} />
                    <div className="grid grid-cols-2 gap-3">
                      <FieldInput label="Expiry (MM/YY) *" value={cardExpiry} onChange={(v) => setCardExpiry(formatExpiry(v))} placeholder="MM/YY" error={errors.cardExpiry} maxLength={5} />
                      <FieldInput label="CVC *" value={cardCvc} onChange={(v) => setCardCvc(v.replace(/\D/g, '').slice(0, 4))} placeholder="123" error={errors.cardCvc} maxLength={4} />
                    </div>
                  </div>
                )}

                {paymentMethod === 'Counter' && (
                  <div className="rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-5">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#F0E8DC] dark:bg-[#241D18] text-[#B46535] dark:text-[#D4895A]">
                        <Store className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">Pay at counter</p>
                        <p className="mt-1 text-sm leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">
                          We'll create your order now and mark the payment as <span className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">Pending</span>. You can pay when you pick up. An admin can mark it as paid later.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {paymentError && (
                  <div className="flex items-start gap-3 rounded-xl border border-[#EBCDCB] dark:border-[#5A3430] bg-[#FBF1F0] dark:bg-[#2E1D1B] px-4 py-3 text-sm text-[#A44A42] dark:text-[#E58C80]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{paymentError}</p>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-[#DDD0BE] dark:border-[#4A3C31] bg-[#FAF7F2] dark:bg-[#171311] px-4 py-3">
                  <div>
                    <p className="text-xs font-medium text-[#5A4A3C] dark:text-[#D8CABB]">Demo control</p>
                    <p className="text-[11px] text-[#8A7A6A] dark:text-[#A89888]">Simulate a failed payment (order will not be created).</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimulateFail((v) => !v)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${simulateFail ? 'bg-[#C06A5F]' : 'bg-[#D8CCBC] dark:bg-[#4A3C31]'}`}
                    aria-pressed={simulateFail}
                    aria-label="Toggle simulate payment failure"
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${simulateFail ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                <button
                  onClick={handlePay}
                  disabled={processing || cart.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#B46535] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(180,101,53,0.22)] transition hover:-translate-y-0.5 hover:bg-[#9A5230] dark:hover:bg-[#C9723F] disabled:translate-y-0 disabled:opacity-70"
                >
                  {processing ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />Processing Payment...</>
                  ) : paymentMethod === 'Counter' ? (
                    <><Receipt className="h-4 w-4" />Create Order (Pay at Counter) — {formatPrice(total)}</>
                  ) : (
                    <><ShieldCheck className="h-4 w-4" />Pay {formatPrice(total)}</>
                  )}
                </button>
                <p className="text-center text-[11px] leading-relaxed text-[#8A7A6A] dark:text-[#A89888]">
                  Your order is created only after a payment record is successfully created.
                </p>
              </div>
              <OrderSummaryPanel cart={cart} subtotal={subtotal} discount={discount} tax={tax} total={total} taxRate={taxRate} promoCode={appliedPromo?.code} />
            </div>
          )}

          {step === 'confirmation' && confirmedOrder && confirmedPayment && (
            <div className="px-5 py-8 sm:px-7">
              <div className="mx-auto max-w-2xl">
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF1E6] dark:bg-[#1B2418] text-[#6B8F5E] dark:text-[#9DC18A]">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535] dark:text-[#D4895A]">Payment recorded · Order created</p>
                  <h3 className="mt-2 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Thank you, {confirmedOrder.customerName.split(' ')[0]}!</h3>
                  <p className="mt-2 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">Your order has been received and is being prepared with care.</p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A] dark:text-[#A89888]">Order code</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{confirmedOrder.code}</p>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A] dark:text-[#A89888]">Payment receipt</p>
                    <p className="mt-1 text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{confirmedPayment.paymentId}</p>
                  </div>
                  <div className="rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A7A6A] dark:text-[#A89888]">Payment status</p>
                    <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${confirmedPayment.status === 'Paid' ? 'bg-[#E7EFE2] dark:bg-[#1F2A1B] text-[#5F7A4A] dark:text-[#9DC18A]' : 'bg-[#F6EBDD] dark:bg-[#2A2018] text-[#B46535] dark:text-[#D4895A]'}`}>
                      {confirmedPayment.status === 'Paid' ? 'Paid' : 'Pending — Pay at Counter'}
                    </span>
                    <p className="mt-3 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">{confirmedPayment.label}</p>
                    <p className="mt-1 text-sm font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">{formatPrice(confirmedPayment.amount)}</p>
                  </div>
                </div>

                <div className="mt-6 rounded-2xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-5">
                  <div className="flex items-center justify-between gap-4">
                    <h4 className="font-serif text-lg font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Order status</h4>
                    <span className="rounded-full bg-[#F0E8DC] dark:bg-[#241D18] px-3 py-1 text-xs font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{confirmedOrder.status}</span>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {['New Order', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Completed'].map((s, idx) => {
                      const stages = ['New Order', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Completed'];
                      const current = stages.indexOf(confirmedOrder.status);
                      const done = current >= 0 && idx <= current;
                      const active = idx === current;
                      return (
                        <div key={s} className="text-center">
                          <div className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-semibold ${done ? 'border-[#B46535] dark:border-[#D4895A] bg-[#B46535] text-white' : 'border-[#DDD0BE] dark:border-[#4A3C31] bg-[#FAF6F0] dark:bg-[#141110] text-[#A89A8A] dark:text-[#9A8E80]'} ${active ? 'ring-4 ring-[#B46535]/10' : ''}`}>
                            {idx + 1}
                          </div>
                          <p className={`mt-2 text-[11px] leading-snug ${done ? 'font-medium text-[#2B1E16] dark:text-[#F5EEE6]' : 'text-[#A89A8A] dark:text-[#9A8E80]'}`}>{s}</p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-4 text-xs text-[#8A7A6A] dark:text-[#A89888]">Track progress anytime from the <span className="font-medium text-[#6F5B4B] dark:text-[#CFC0B0]">Order Status</span> link in the menu.</p>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <button onClick={() => { setOpen(false); useStore.getState().openOrderTracker(confirmedOrder.id); }} className="rounded-full bg-[#2B1E16] dark:bg-[#B46535] px-6 py-3 text-sm font-medium text-[#FAF6F0] hover:bg-[#3A2A1F] dark:hover:bg-[#C9723F]">
                    View full order tracker
                  </button>
                  <button onClick={() => setOpen(false)} className="rounded-full border border-[#D6C7B5] dark:border-[#4A3C31] px-6 py-3 text-sm font-medium text-[#2B1E16] dark:text-[#F5EEE6] hover:border-[#B46535] dark:hover:border-[#D4895A] hover:text-[#B46535] dark:hover:text-[#D4895A]">
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderSummaryPanel({ cart, subtotal, discount, tax, total, taxRate, promoCode }: { cart: any[]; subtotal: number; discount: number; tax: number; total: number; taxRate: number; promoCode?: string }) {
  return (
    <div className="border-t border-[#E6DACC] dark:border-[#3A2F26] bg-[#F7F2EA] dark:bg-[#1E1916] px-5 py-6 sm:px-7 md:col-span-2 md:border-l md:border-t-0">
      <h3 className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Order summary</h3>
      <div className="mt-4 space-y-3">
        {cart.map((line: any) => (
          <div key={line.lineId} className="flex items-start justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]"><span className="text-[#8A7A6A] dark:text-[#A89888]">{line.quantity}×</span> {line.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-[#8A7A6A] dark:text-[#A89888]">
                {[line.options.size, line.options.temperature, line.isDrink ? line.options.milk + ' milk' : ''].filter(Boolean).join(' · ')}
              </p>
            </div>
            <span className="shrink-0 text-[#2B1E16] dark:text-[#F5EEE6]">{formatPrice(line.unitPrice * line.quantity)}</span>
          </div>
        ))}
        {cart.length === 0 && <p className="text-sm text-[#8A7A6A] dark:text-[#A89888]">Your cart is empty.</p>}
      </div>
      <div className="mt-5 space-y-2 border-t border-[#DDD0BE] dark:border-[#4A3C31] pt-4 text-sm">
        <div className="flex justify-between"><span className="text-[#6F5B4B] dark:text-[#CFC0B0]">Subtotal</span><span className="text-[#2B1E16] dark:text-[#F5EEE6]">{formatPrice(subtotal)}</span></div>
        {discount > 0 && <div className="flex justify-between"><span className="text-[#6F5B4B] dark:text-[#CFC0B0]">Discount {promoCode ? `(${promoCode})` : ''}</span><span className="text-[#5F7A4A] dark:text-[#9DC18A]">-{formatPrice(discount)}</span></div>}
        <div className="flex justify-between"><span className="text-[#6F5B4B] dark:text-[#CFC0B0]">Tax ({Number((taxRate * 100).toFixed(2))}%)</span><span className="text-[#2B1E16] dark:text-[#F5EEE6]">{formatPrice(tax)}</span></div>
        <div className="flex justify-between border-t border-[#DDD0BE] dark:border-[#4A3C31] pt-3 text-base font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">
          <span>Total</span>
          <span className="font-serif text-xl">{formatPrice(total)}</span>
        </div>
      </div>
    </div>
  );
}

function FieldInput({ label, value, onChange, placeholder, error, autoComplete, maxLength }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; error?: string; autoComplete?: string; maxLength?: number; }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C] dark:text-[#D8CABB]">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        maxLength={maxLength}
        className={`w-full rounded-xl border bg-white/70 dark:bg-[#1B1613]/70 px-4 py-3 text-sm text-[#2B1E16] dark:text-[#F5EEE6] placeholder:text-[#A89A8A] dark:placeholder:text-[#8A7E72] focus:border-[#B46535] dark:focus:border-[#D4895A] ${error ? 'border-[#D9887F] dark:border-[#A85B52]' : 'border-[#E0D3C3] dark:border-[#3A2F26]'}`}
      />
      {error && <p className="mt-1.5 text-xs text-[#C0564A] dark:text-[#E58C80]">{error}</p>}
    </div>
  );
}
