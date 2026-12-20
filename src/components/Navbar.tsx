import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Heart, Menu, X, Coffee, LogOut, User } from 'lucide-react';
import { useStore } from '../store';
import { useAuthStore } from '../auth/authStore';
import i18n from '../i18n';

export function Navbar({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const { t } = useTranslation();
  const LINKS = [
    { label: t('nav_menu'), href: '#menu' },
    { label: t('nav_ourstory'), href: '#story' },
    { label: t('nav_visitus'), href: '#visit' },
    { label: t('nav_orderstatus'), href: '#order-status' },
  ];
  const [scrolled, setScrolled] = useState(false);
  const cart = useStore((s) => s.cart);
  const favorites = useStore((s) => s.favorites);
  const favoritesOnly = useStore((s) => s.favoritesOnly);
  const setFavoritesOnly = useStore((s) => s.setFavoritesOnly);
  const setCartOpen = useStore((s) => s.setCartOpen);
  const mobileNavOpen = useStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useStore((s) => s.setMobileNavOpen);
  const openOrderTracker = useStore((s) => s.openOrderTracker);
  const orders = useStore((s) => s.orders);
  const addToast = useStore((s) => s.addToast);

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isAdmin = user?.role === 'admin';

  const count = cartCount(cart);
  const prevCount = useRef(count);
  const [bounce, setBounce] = useState(false);

  useEffect(() => {
    if (count > prevCount.current) {
      setBounce(true);
      const t = setTimeout(() => setBounce(false), 400);
      prevCount.current = count;
      return () => clearTimeout(t);
    }
    prevCount.current = count;
  }, [count]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goTo = (href: string) => {
    setMobileNavOpen(false);
    if (href === '#order-status') {
      if (orders.length > 0) {
        openOrderTracker(orders[0].id);
      } else {
        openOrderTracker(null);
      }
      return;
    }
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFavoritesClick = () => {
    const next = !favoritesOnly;
    setFavoritesOnly(next);
    const el = document.querySelector('#menu');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLogout = async () => {
    await logout();
    addToast('Signed out', 'info');
    setMobileNavOpen(false);
    onNavigate('#/');
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled || mobileNavOpen
          ? 'border-b border-[#E0D3C3]/80 bg-[#FAF6F0]/95 shadow-[0_2px_16px_rgba(43,30,22,0.04)] backdrop-blur-md'
          : 'bg-transparent'
      }`}
    >
      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
        {/* Logo */}
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="group flex items-center gap-2.5 text-[#2B1E16]"
          aria-label="Roast & Ritual home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2B1E16] text-[#FAF6F0] transition-transform duration-300 group-hover:scale-105">
            <Coffee className="h-4.5 w-4.5" />
          </span>
          <span className="font-serif text-[1.35rem] font-semibold tracking-tight">
            Roast <span className="text-[#B46535]">&</span> Ritual
          </span>
        </button>

        {/* Desktop links */}
        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <button
              key={l.href}
              onClick={() => goTo(l.href)}
              className="group relative py-1 text-[0.92rem] font-medium text-[#6F5B4B] transition-colors hover:text-[#2B1E16]"
            >
              {l.label}
              <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-[#B46535] transition-all duration-300 group-hover:w-full" />
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={handleFavoritesClick}
            className={`relative flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-all ${
              favoritesOnly
                ? 'border-[#B46535] bg-[#B46535]/10 text-[#B46535]'
                : 'border-transparent text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16]'
            }`}
            aria-label={favoritesOnly ? 'Show all items' : 'Show favorites'}
            aria-pressed={favoritesOnly}
            title="Saved favorites"
          >
            <Heart className={`h-[18px] w-[18px] ${favoritesOnly ? 'fill-[#B46535]' : ''}`} />
            <span className="hidden lg:inline">{favoritesOnly ? 'Favorites' : 'Saved'}</span>
            {favorites.length > 0 && (
              <span className={`ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                favoritesOnly ? 'bg-[#B46535] text-white' : 'bg-[#E0D3C3] text-[#2B1E16]'
              }`}>
                {favorites.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-2 rounded-full bg-[#2B1E16] px-4 py-2.5 text-sm font-medium text-[#FAF6F0] transition-all hover:bg-[#3A2A1F] hover:shadow-md"
            aria-label={`Open cart, ${count} items`}
          >
            <ShoppingBag className="h-[18px] w-[18px]" />
            <span className="hidden sm:inline">Cart</span>
            {count > 0 && (
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B46535] px-1.5 text-[10px] font-bold text-white ${
                  bounce ? 'animate-badge-bounce' : ''
                }`}
              >
                {count}
              </span>
            )}
          </button>

          {/* Auth (desktop) */}
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="max-w-[120px] truncate text-sm text-[#6F5B4B]" title={user.name}>
                  Hi, {user.name.split(' ')[0]}
                </span>
                {isAdmin && (
                  <button
                    onClick={() => onNavigate('#/admin')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD0BE] px-3 py-2 text-sm font-medium text-[#6F5B4B] hover:border-[#CDBBA6] hover:text-[#2B1E16]"
                  >
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD0BE] px-3 py-2 text-sm font-medium text-[#6F5B4B] hover:border-[#CDBBA6] hover:text-[#2B1E16]"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden lg:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => onNavigate('#/login')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD0BE] px-3 py-2 text-sm font-medium text-[#6F5B4B] hover:border-[#CDBBA6] hover:text-[#2B1E16]"
              >
                <User className="h-4 w-4" />
                Sign in
              </button>
            )}
          </div>

          {/* Language switcher */}
          <button
            onClick={() => {
              const current = t('nav_menu') === 'Menu' ? 'en' : 'km';
              i18n.changeLanguage(current);
            }}
            className={`relative flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium transition-all ${
              i18n.language === 'km'
                ? 'border-[#B46535] bg-[#B46535]/10 text-[#B46535]'
                : 'border-transparent text-[#6F5B4B] hover:bg-[#F0E8DC] hover:text-[#2B1E16]'
            }`}
            aria-label={`Switch to ${t('nav_menu') === 'Menu' ? 'English' : 'Khmer'} language`}
          >
            {i18n.language === 'km' ? 'ខ្មែរ' : t('nav_menu')}
            <svg
              className="h-4 w-4 rotate-180 fill-current text-[#6F5B4B]"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="6" y1="18" x2="18" y2="6" />
            </svg>
          </button>

          <button
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="ml-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2B1E16] hover:bg-[#F0E8DC] md:hidden"
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="animate-slide-down border-t border-[#E0D3C3]/70 bg-[#FAF6F0]/98 px-5 pb-6 pt-4 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <button
                key={l.href}
                onClick={() => goTo(l.href)}
                className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] hover:bg-[#F0E8DC]"
              >
                {l.label}
              </button>
            ))}
            <div className="my-2 h-px bg-[#E6DACC]" />
            {user ? (
              <>
                <p className="px-3 py-2 text-sm text-[#6F5B4B]">Signed in as <span className="font-medium text-[#2B1E16]">{user.name}</span></p>
                {isAdmin && (
                  <button
                    onClick={() => { setMobileNavOpen(false); onNavigate('#/admin'); }}
                    className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] hover:bg-[#F0E8DC]"
                  >
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] hover:bg-[#F0E8DC]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                onClick={() => { setMobileNavOpen(false); onNavigate('#/login'); }}
                className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] hover:bg-[#F0E8DC]"
              >
                Sign in
              </button>
            )}
          </div>
          <p className="mt-5 px-3 font-serif text-sm italic text-[#6F5B4B]">
            Thoughtfully sourced. Brewed with intention.
          </p>
        </div>
      )}
    </header>
  );
}

function cartCount(cart: { quantity: number }[]) {
  return cart.reduce((s, i) => s + i.quantity, 0);
}
