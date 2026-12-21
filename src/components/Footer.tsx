import { useEffect, useMemo, useState } from 'react';
import { MapPin, Phone, Mail, Clock, ArrowUpRight, Send, Coffee } from 'lucide-react';
import { getOpenStatus } from '../utils';
import { useStore } from '../store';

const HOURS = [
  { day: 'Monday – Friday', hours: '7:00 AM – 7:00 PM' },
  { day: 'Saturday', hours: '8:00 AM – 6:00 PM' },
  { day: 'Sunday', hours: '8:00 AM – 6:00 PM' },
];

export function Footer() {
  const addToast = useStore((s) => s.addToast);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [signedUp, setSignedUp] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // tick every minute for open/closed status
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const openStatus = useMemo(() => getOpenStatus(now), [now]);

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim().toLowerCase();
    if (!v) {
      setEmailError('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    const key = 'rr_newsletter_emails';
    let existing: string[] = [];
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]') as unknown;
      existing = Array.isArray(raw) ? raw.filter((entry): entry is string => typeof entry === 'string') : [];
    } catch {
      existing = [];
    }
    if (existing.includes(v)) {
      setEmailError('This email is already on the list.');
      return;
    }
    existing.push(v);
    localStorage.setItem(key, JSON.stringify(existing));
    setEmail('');
    setEmailError('');
    setSignedUp(true);
    addToast('Thanks for subscribing — see you soon!');
    setTimeout(() => setSignedUp(false), 4000);
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText('128 Willow Lane, San Francisco, CA 94107');
      addToast('Address copied to clipboard');
    } catch {
      addToast('Could not copy address', 'error');
    }
  };

  return (
    <footer id="visit" className="scroll-mt-24 bg-[#2B1E16] text-[#EDE3D6]">
      {/* Visit / Hours / Newsletter */}
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Visit us */}
          <div className="lg:col-span-4">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#D4A87A]">
              <span className="inline-block h-px w-6 bg-[#D4A87A]" />
              Visit Us
            </p>
            <h2 className="mt-5 font-serif text-3xl font-semibold leading-tight text-[#FAF6F0] sm:text-4xl">
              A seat is waiting
              <br />
              <span className="italic text-[#D4A87A]">for you.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#CFC0AE]">
              Drop by for your morning ritual, a slow afternoon pour-over, or a pastry on the go.
              We can't wait to welcome you.
            </p>

            <div className="mt-8 space-y-4 text-sm">
              <button
                onClick={copyAddress}
                className="group flex items-start gap-3 text-left text-[#D8CABB] transition hover:text-[#FAF6F0]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D4A87A]" />
                <span>
                  <span className="block">128 Willow Lane</span>
                  <span className="block">San Francisco, CA 94107</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#B9A896] group-hover:text-[#D4A87A]">
                    Copy address <ArrowUpRight className="h-3 w-3" />
                  </span>
                </span>
              </button>
              <p className="flex items-center gap-3 text-[#D8CABB]">
                <Phone className="h-4 w-4 shrink-0 text-[#D4A87A]" />
                <a href="tel:+14155520188" className="hover:text-[#FAF6F0]">(415) 552-0188</a>
              </p>
              <p className="flex items-center gap-3 text-[#D8CABB]">
                <Mail className="h-4 w-4 shrink-0 text-[#D4A87A]" />
                <a href="mailto:hello@roastandritual.co" className="hover:text-[#FAF6F0]">hello@roastandritual.co</a>
              </p>
            </div>
          </div>

          {/* Hours */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-[#4A3A2E] bg-[#35271E] p-6 sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#D4A87A]" />
                  <h3 className="font-serif text-xl font-semibold text-[#FAF6F0]">Store Hours</h3>
                </div>
                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    openStatus.isOpen
                      ? 'bg-[#3E5A3A]/60 text-[#B9D8A8]'
                      : 'bg-[#5A3A34]/50 text-[#E7B9B1]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${openStatus.isOpen ? 'bg-[#8FC07A] animate-pulse' : 'bg-[#D9887F]'}`} />
                  {openStatus.label}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#CBBBA8]">{openStatus.detail}</p>

              <div className="mt-6 space-y-0">
                {HOURS.map((h, i) => {
                  const day = now.getDay();
                  const isToday =
                    (i === 0 && day >= 1 && day <= 5) ||
                    (i === 1 && day === 6) ||
                    (i === 2 && day === 0);
                  return (
                    <div
                      key={h.day}
                      className={`flex items-center justify-between gap-4 border-b border-[#4A3A2E] py-3 text-sm last:border-b-0 last:pb-0 ${
                        isToday ? 'text-[#FAF6F0]' : 'text-[#CBBBA8]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {isToday && <span className="h-1.5 w-1.5 rounded-full bg-[#D4A87A]" />}
                        <span className={isToday ? 'font-medium' : ''}>{h.day}</span>
                      </span>
                      <span className={isToday ? 'font-medium' : ''}>{h.hours}</span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-5 text-[11px] leading-relaxed text-[#A89A8A]">
                * Holiday hours may vary. Follow us on Instagram for updates.
              </p>
            </div>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-4">
            <h3 className="font-serif text-xl font-semibold text-[#FAF6F0]">Join the ritual</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#CFC0AE]">
              Get early access to seasonal drops, brewing tips, and the occasional sweet perk. No spam, just good coffee.
            </p>

            <form onSubmit={handleNewsletter} className="mt-6">
              <label htmlFor="newsletter-email" className="mb-2 block text-sm font-medium text-[#D8CABB]">
                Email address
              </label>
              <div className="flex gap-2">
                <input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                  placeholder="you@example.com"
                  className={`min-w-0 flex-1 rounded-xl border bg-[#3A2C22] px-4 py-3 text-sm text-[#FAF6F0] placeholder:text-[#8E8072] focus:border-[#D4A87A] focus:outline-none ${
                    emailError ? 'border-[#D9887F]' : 'border-[#5A4A3E]'
                  }`}
                  autoComplete="email"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B46535] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#A45A30]"
                >
                  <span className="hidden sm:inline">Subscribe</span>
                  <Send className="h-4 w-4" />
                </button>
              </div>
              {emailError && <p className="mt-2 text-xs text-[#E7A9A1]">{emailError}</p>}
              {signedUp && !emailError && (
                <p className="mt-2 text-xs text-[#B9D8A8]">You're on the list. Welcome to the ritual.</p>
              )}
            </form>

            <div className="mt-8">
              <p className="text-sm font-medium text-[#D8CABB]">Follow along</p>
              <div className="mt-3 flex items-center gap-3">
                <a
                  href="https://www.instagram.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#5A4A3E] text-[#D8CABB] transition hover:border-[#D4A87A] hover:text-[#D4A87A]"
                  aria-label="Instagram"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4.2" />
                    <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </a>
                <a
                  href="https://maps.google.com/?q=128+Willow+Lane+San+Francisco+CA+94107"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#5A4A3E] text-[#D8CABB] transition hover:border-[#D4A87A] hover:text-[#D4A87A]"
                  aria-label="Find us on Google Maps"
                >
                  <MapPin className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-[#44352A]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 py-6 text-sm text-[#A89A8A] sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3A2C22] text-[#D4A87A]">
              <Coffee className="h-3.5 w-3.5" />
            </span>
            <span className="font-serif text-base text-[#D8CABB]">Roast <span className="text-[#D4A87A]">&</span> Ritual</span>
          </div>
          <p className="text-xs text-[#9A8C7C]">© {now.getFullYear()} Roast &amp; Ritual Coffee. All rights reserved.</p>
          <div className="flex items-center gap-5 text-xs">
            <button onClick={() => document.querySelector('#menu')?.scrollIntoView({ behavior: 'smooth' })} className="hover:text-[#D8CABB]">Menu</button>
            <button onClick={() => document.querySelector('#story')?.scrollIntoView({ behavior: 'smooth' })} className="hover:text-[#D8CABB]">Our Story</button>
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-[#D8CABB]">Back to top</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
