import { useEffect, useRef, useState } from 'react';
import { Coffee, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { getPostAuthRedirect } from '../auth/guard';
import { useStore } from '../store';
import { clearPendingCartItem, loadPendingCartItem } from '../cart/pendingCart';

function readAuthIntent() {
  const hash = window.location.hash || '';
  const q = hash.split('?')[1] || '';
  const params = new URLSearchParams(q);
  return {
    intent: params.get('intent'),
    redirect: params.get('redirect'),
  };
}

export function LoginPage({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const { user, initialized, loading, error, login, clearError } = useAuthStore();
  const resumePendingCartItem = useStore((s) => s.resumePendingCartItem);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [localError, setLocalError] = useState('');
  const completedRef = useRef(false);
  const intent = readAuthIntent();
  const cartIntent = intent.intent === 'add-to-cart';

  useEffect(() => {
    if (initialized && user && !completedRef.current) {
      // If user is already logged in but arrived with cart intent, resume.
      if (cartIntent && loadPendingCartItem()) {
        completedRef.current = true;
        resumePendingCartItem();
        onNavigate(intent.redirect ? `#${intent.redirect}` : '#/');
        return;
      }
      onNavigate(getPostAuthRedirect(user.role));
    }
  }, [initialized, user, onNavigate, cartIntent, intent.redirect, resumePendingCartItem]);

  useEffect(() => () => clearError(), [clearError]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearError();
    const em = email.trim().toLowerCase();
    if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setLocalError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setLocalError('Password is required.');
      return;
    }
    try {
      const session = await login({ email: em, password });
      const pending = loadPendingCartItem();
      const isCartIntent = readAuthIntent().intent === 'add-to-cart';
      if (pending && isCartIntent) {
        completedRef.current = true;
        resumePendingCartItem();
        onNavigate(intent.redirect ? `#${intent.redirect}` : '#/');
        return;
      }
      clearPendingCartItem();
      onNavigate(getPostAuthRedirect(session.user.role));
    } catch {
      // store sets error
    }
  };

  const msg = localError || error;

  return (
    <div className="min-h-screen bg-[#FAF6F0] dark:bg-[#141110] px-5 py-10 text-[#2B1E16] dark:text-[#F5EEE6]">
      <div className="mx-auto max-w-md">
        <button onClick={() => { if (cartIntent) clearPendingCartItem(); onNavigate('#/'); }} className="inline-flex items-center gap-2 text-sm font-medium text-[#6F5B4B] dark:text-[#CFC0B0] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]">
          <ArrowLeft className="h-4 w-4" /> Back to store
        </button>

        <div className="mt-8 rounded-3xl border border-[#E6DACC] dark:border-[#3A2F26] bg-[#FBF8F3] dark:bg-[#1B1613] p-7 shadow-[0_12px_40px_rgba(43,30,22,0.06)]">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0]">
              <Coffee className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="font-serif text-xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Roast <span className="text-[#B46535] dark:text-[#D4895A]">&</span> Ritual</p>
            </div>
          </div>

          <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B46535] dark:text-[#D4895A]">Welcome back</p>
          <h1 className="mt-3 font-serif text-3xl font-semibold text-[#2B1E16] dark:text-[#F5EEE6]">Sign in</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6F5B4B] dark:text-[#CFC0B0]">
            {cartIntent ? 'Please sign in to add items to your bag. Your selection will be saved and added after you sign in.' : 'Sign in to your account to continue.'}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C] dark:text-[#D8CABB]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-xl border border-[#E0D3C3] dark:border-[#3A2F26] bg-white/70 dark:bg-[#1B1613]/70 px-4 py-3 text-sm text-[#2B1E16] dark:text-[#F5EEE6] placeholder:text-[#A89A8A] dark:placeholder:text-[#8A7E72] focus:border-[#B46535] dark:focus:border-[#D4895A] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#5A4A3C] dark:text-[#D8CABB]">Password</label>
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-[#E0D3C3] dark:border-[#3A2F26] bg-white/70 dark:bg-[#1B1613]/70 px-4 py-3 pr-11 text-sm text-[#2B1E16] dark:text-[#F5EEE6] placeholder:text-[#A89A8A] dark:placeholder:text-[#8A7E72] focus:border-[#B46535] dark:focus:border-[#D4895A] focus:outline-none"
                />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#8A7A6A] dark:text-[#A89888] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {msg && <p className="rounded-xl border border-[#EBCDCB] dark:border-[#5A3430] bg-[#FBF1F0] dark:bg-[#2E1D1B] px-4 py-3 text-sm text-[#A44A42] dark:text-[#E58C80]">{msg}</p>}

            <button type="submit" disabled={loading} className="w-full rounded-full bg-[#B46535] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#9A5230] dark:hover:bg-[#C9723F] disabled:opacity-70">
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">
            Don't have an account?{' '}
            <button onClick={() => onNavigate(cartIntent ? '#/register?redirect=/&intent=add-to-cart' : '#/register')} className="font-medium text-[#B46535] dark:text-[#D4895A] underline underline-offset-2 hover:text-[#9A5230] dark:hover:text-[#E09A6C]">
              Create one
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
