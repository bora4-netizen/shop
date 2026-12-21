import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, Heart, Menu, X, Coffee, LogOut, User, Languages, Moon, Sun } from 'lucide-react';
import { useStore } from '../store';
import { useAuthStore } from '../auth/authStore';

export function Navbar({ onNavigate, dark, onToggleTheme }: { onNavigate: (hash: string) => void; dark: boolean; onToggleTheme: () => void }) {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.resolvedLanguage?.startsWith('km') || i18n.language?.startsWith('km') ? 'km' : 'en';
  const changeLanguage = (lng: 'en' | 'km') => {
    void i18n.changeLanguage(lng);
    localStorage.setItem('rr_locale', lng);
  };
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
          ? 'border-b border-[#E0D3C3]/80 dark:border-[#3A2F26]/80 bg-[#FAF6F0]/95 dark:bg-[#141110]/95 shadow-[0_2px_16px_rgba(43,30,22,0.04)] backdrop-blur-md'
          : 'bg-transparent'
      }`}
    >
      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
        {/* Logo */}
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="group flex items-center gap-2.5 text-[#2B1E16] dark:text-[#F5EEE6]"
          aria-label="Roast & Ritual home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0] transition-transform duration-300 group-hover:scale-105">
            <Coffee className="h-4.5 w-4.5" />
          </span>
          <span className="font-serif text-[1.35rem] font-semibold tracking-tight">
            Roast <span className="text-[#B46535] dark:text-[#D4895A]">&</span> Ritual
          </span>
        </button>

        {/* Desktop links */}
        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <button
              key={l.href}
              onClick={() => goTo(l.href)}
              className="group relative py-1 text-[0.92rem] font-medium text-[#6F5B4B] dark:text-[#CFC0B0] transition-colors hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]"
            >
              {l.label}
              <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-[#B46535] transition-all duration-300 group-hover:w-full" />
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={handleFavoritesClick}
            className={`relative flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-all ${
              favoritesOnly
                ? 'border-[#B46535] dark:border-[#D4895A] bg-[#B46535]/10 text-[#B46535] dark:text-[#D4895A]'
                : 'border-transparent text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]'
            }`}
            aria-label={favoritesOnly ? 'Show all items' : 'Show favorites'}
            aria-pressed={favoritesOnly}
            title="Saved favorites"
          >
            <Heart className={`h-[18px] w-[18px] ${favoritesOnly ? 'fill-[#B46535]' : ''}`} />
            <span className="hidden lg:inline">{favoritesOnly ? 'Favorites' : 'Saved'}</span>
            {favorites.length > 0 && (
              <span className={`ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                favoritesOnly ? 'bg-[#B46535] text-white' : 'bg-[#E0D3C3] dark:bg-[#4A3C31] text-[#2B1E16] dark:text-[#F5EEE6]'
              }`}>
                {favorites.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setCartOpen(true)}
            className="relative flex h-10 items-center gap-2 rounded-full bg-[#2B1E16] dark:bg-[#B46535] px-3.5 text-sm font-medium whitespace-nowrap text-[#FAF6F0] transition-all hover:bg-[#3A2A1F] dark:hover:bg-[#C9723F] hover:shadow-md"
            aria-label={`Open cart, ${count} items`}
          >
            <ShoppingBag className="h-[18px] w-[18px] shrink-0" />
            <span className="hidden sm:inline">Cart</span>
            {count > 0 && (
              <span
                className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#B46535] px-1.5 text-[10px] font-bold text-white ${
                  bounce ? 'animate-badge-bounce' : ''
                }`}
              >
                {count}
              </span>
            )}
          </button>
          </div>

          <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-[#E6DACC] dark:bg-[#3A2F26] md:block" />

          <div className="hidden items-center gap-2 md:flex">
          <button
            onClick={onToggleTheme}
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] text-[#6F5B4B] dark:text-[#CFC0B0] transition hover:border-[#CDBBA6] dark:hover:border-[#5A4A3E] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6] md:inline-flex"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun key="sun" className="theme-icon-in h-4 w-4" /> : <Moon key="moon" className="theme-icon-in h-4 w-4" />}
          </button>

          <div
            className="inline-flex h-10 items-center gap-1 rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] bg-[#FBF8F3] dark:bg-[#1B1613] px-3.5 text-xs font-semibold"
            role="group"
            aria-label="Language"
          >
            <Languages className="mr-0.5 h-3.5 w-3.5 shrink-0 text-[#8A7A6A] dark:text-[#A89888]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => changeLanguage('en')}
              aria-pressed={currentLang === 'en'}
              className={`inline-flex h-7 items-center rounded-full px-2.5 leading-[1.7] transition ${
                currentLang === 'en'
                  ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0] shadow-sm'
                  : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]'
              }`}
            >
              EN
            </button>
            <span aria-hidden="true" className="px-0.5 text-[#CBBBA8] dark:text-[#5A4A3E]">|</span>
            <button
              type="button"
              onClick={() => changeLanguage('km')}
              aria-pressed={currentLang === 'km'}
              className={`inline-flex h-7 items-center rounded-full px-2.5 leading-[1.7] transition ${
                currentLang === 'km'
                  ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0] shadow-sm'
                  : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]'
              }`}
            >
              ខ្មែរ
            </button>
          </div>

          {/* Auth (desktop) */}
          <div className="flex shrink-0 items-center gap-2">
            {user ? (
              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                <span className="max-w-[120px] truncate text-sm text-[#6F5B4B] dark:text-[#CFC0B0]" title={user.name}>
                  Hi, <span className="capitalize">{user.name.split(' ')[0]}</span>
                </span>
                {isAdmin && (
                  <button
                    onClick={() => onNavigate('#/admin')}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] px-3.5 text-sm font-medium text-[#6F5B4B] dark:text-[#CFC0B0] transition hover:border-[#CDBBA6] dark:hover:border-[#5A4A3E] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]"
                  >
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] px-3.5 text-sm font-medium text-[#6F5B4B] dark:text-[#CFC0B0] transition hover:border-[#CDBBA6] dark:hover:border-[#5A4A3E] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => onNavigate('#/login')}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DDD0BE] dark:border-[#4A3C31] px-3.5 text-sm font-medium text-[#6F5B4B] dark:text-[#CFC0B0] transition hover:border-[#CDBBA6] dark:hover:border-[#5A4A3E] hover:text-[#2B1E16] dark:hover:text-[#F5EEE6]"
              >
                <User className="h-4 w-4 shrink-0" />
                Sign in
              </button>
            )}
          </div>
          </div>

          <button
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="ml-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2B1E16] dark:text-[#F5EEE6] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18] md:hidden"
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="animate-slide-down border-t border-[#E0D3C3]/70 dark:border-[#3A2F26]/70 bg-[#FAF6F0]/98 dark:bg-[#141110]/98 px-5 pb-6 pt-4 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <button
                key={l.href}
                onClick={() => goTo(l.href)}
                className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] dark:text-[#F5EEE6] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]"
              >
                {l.label}
              </button>
            ))}
            <div className="my-2 flex items-center gap-2 px-3">
              <Languages className="h-4 w-4 text-[#8A7A6A] dark:text-[#A89888]" />
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A7A6A] dark:text-[#A89888]">Language</span>
              <div className="ml-auto flex gap-1">
                <button
                  onClick={() => changeLanguage('en')}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${currentLang === 'en' ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0]' : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]'}`}
                >
                  EN
                </button>
                <button
                  onClick={() => changeLanguage('km')}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${currentLang === 'km' ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0]' : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]'}`}
                >
                  ខ្មែរ
                </button>
              </div>
            </div>
            <div className="my-2 flex items-center gap-2 px-3">
              {dark ? <Sun className="h-4 w-4 text-[#8A7A6A] dark:text-[#A89888]" /> : <Moon className="h-4 w-4 text-[#8A7A6A] dark:text-[#A89888]" />}
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A7A6A] dark:text-[#A89888]">Theme</span>
              <div className="ml-auto flex gap-1">
                <button
                  onClick={() => { if (dark) onToggleTheme(); }}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!dark ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0]' : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]'}`}
                >
                  Light
                </button>
                <button
                  onClick={() => { if (!dark) onToggleTheme(); }}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${dark ? 'bg-[#2B1E16] dark:bg-[#B46535] text-[#FAF6F0]' : 'text-[#6F5B4B] dark:text-[#CFC0B0] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]'}`}
                >
                  Dark
                </button>
              </div>
            </div>
            <div className="my-2 h-px bg-[#E6DACC] dark:bg-[#3A2F26]" />
            {user ? (
              <>
                <p className="px-3 py-2 text-sm text-[#6F5B4B] dark:text-[#CFC0B0]">Signed in as <span className="font-medium text-[#2B1E16] dark:text-[#F5EEE6]">{user.name}</span></p>
                {isAdmin && (
                  <button
                    onClick={() => { setMobileNavOpen(false); onNavigate('#/admin'); }}
                    className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] dark:text-[#F5EEE6] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]"
                  >
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] dark:text-[#F5EEE6] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                onClick={() => { setMobileNavOpen(false); onNavigate('#/login'); }}
                className="rounded-lg px-3 py-3 text-left text-[0.95rem] font-medium text-[#2B1E16] dark:text-[#F5EEE6] hover:bg-[#F0E8DC] dark:hover:bg-[#241D18]"
              >
                Sign in
              </button>
            )}
          </div>
          <p className="mt-5 px-3 font-serif text-sm italic text-[#6F5B4B] dark:text-[#CFC0B0]">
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
