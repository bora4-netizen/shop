import { useEffect, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { MenuSection } from './components/MenuSection';
import { StorySection } from './components/StorySection';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { ItemModal } from './components/ItemModal';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { Toasts } from './components/Toasts';
import { AdminDashboard } from './components/AdminDashboard';
import { MaintenancePage } from './components/MaintenancePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { useAuthStore } from './auth/authStore';
import { getPostAuthRedirect } from './auth/guard';
import { useStore } from './store';
import { clearPendingCartItem } from './cart/pendingCart';
import { animateThemeChange } from './theme';

type Route = 'store' | 'admin' | 'login' | 'register';

function getRoute(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const h = raw.split('?')[0].replace(/\/$/, '') || '/';
  if (h === '/admin' || h === 'admin') return 'admin';
  if (h === '/login' || h === 'login') return 'login';
  if (h === '/register' || h === 'register') return 'register';
  if (window.location.pathname.endsWith('/admin')) return 'admin';
  if (window.location.pathname.endsWith('/login')) return 'login';
  if (window.location.pathname.endsWith('/register')) return 'register';
  return 'store';
}

function hasCartIntent() {
  const q = (window.location.hash || '').split('?')[1] || '';
  return new URLSearchParams(q).get('intent') === 'add-to-cart';
}

function navigate(hash: string) {
  window.location.hash = hash;
}

function App() {
  const [route, setRoute] = useState<Route>(getRoute());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('rr_theme') === 'dark' ? 'dark' : 'light'));
  const isDark = theme === 'dark';
  const toggleTheme = () => {
    animateThemeChange();
    setTheme((v) => (v === 'dark' ? 'light' : 'dark'));
  };
  const userThemeClass = `user-theme${isDark ? ' dark' : ''}`;
  const initialized = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  const initialize = useAuthStore((s) => s.initialize);
  const addToast = useStore((s) => s.addToast);
  const loadCatalog = useStore((s) => s.loadCatalog);
  const syncMyOrders = useStore((s) => s.syncMyOrders);
  const settings = useStore((s) => s.settings);
  const userId = user?.id;
  const lastGuardMessage = useRef('');

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    localStorage.setItem('rr_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onHash = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (route === 'store') void loadCatalog();
  }, [route, loadCatalog]);

  useEffect(() => {
    if (route === 'store' && userId) void syncMyOrders();
  }, [route, userId, syncMyOrders]);

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible' && getRoute() === 'store' && useAuthStore.getState().user) void syncMyOrders();
    };
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [syncMyOrders]);

  useEffect(() => {
    const refreshCatalog = () => {
      if (document.visibilityState === 'visible' && getRoute() === 'store') void loadCatalog(true);
    };
    window.addEventListener('focus', refreshCatalog);
    window.addEventListener('hashchange', refreshCatalog);
    document.addEventListener('visibilitychange', refreshCatalog);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('admin-resource-invalidate');
      channel.onmessage = () => {
        if (getRoute() === 'store') void loadCatalog(true);
      };
    }

    return () => {
      window.removeEventListener('focus', refreshCatalog);
      window.removeEventListener('hashchange', refreshCatalog);
      document.removeEventListener('visibilitychange', refreshCatalog);
      channel?.close();
    };
  }, [loadCatalog]);

  // Guard: protect /admin
  useEffect(() => {
    if (!initialized) return;
    if (route === 'admin') {
      if (!user) {
        navigate('#/login');
        return;
      }
      if (user.role !== 'admin') {
        const msg = 'admin-blocked';
        if (lastGuardMessage.current !== msg) {
          lastGuardMessage.current = msg;
          addToast('You do not have access to the admin dashboard.', 'error');
        }
        navigate('#/');
        return;
      }
    }
    // Guard: auth pages redirect authenticated users (cart-intent flow handles itself)
    if ((route === 'login' || route === 'register') && user && !hasCartIntent()) {
      navigate(getPostAuthRedirect(user.role));
      return;
    }
    // Discard pending cart action when login flow is abandoned
    if (route !== 'login' && route !== 'register' && !user) {
      clearPendingCartItem();
    }
    // reset guard marker when on safe routes
    if (route !== 'admin') lastGuardMessage.current = '';
  }, [route, initialized, user, addToast]);

  const goStore = () => {
    navigate('#/');
    setRoute('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (hash: string) => {
    navigate(hash);
    setRoute(getRoute());
  };

  // While auth initializes, avoid flashing protected content.
  if (!initialized) {
    return (
      <div className={`${userThemeClass} flex min-h-screen items-center justify-center bg-[#FAF6F0] dark:bg-[#141110] text-[#2B1E16] dark:text-[#F5EEE6]`}>
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#E0D3C3] dark:border-[#3A2F26] border-t-[#B46535]" />
          <p className="mt-4 font-serif text-lg text-[#6F5B4B] dark:text-[#CFC0B0]">Loading...</p>
        </div>
        <Toasts />
      </div>
    );
  }

  // Auth pages
  if (route === 'login') {
    if (user) return <Redirecting />;
    return (
      <div className={`${userThemeClass} min-h-screen bg-[#FAF6F0] dark:bg-[#141110] text-[#2B1E16] dark:text-[#F5EEE6]`}>
        <LoginPage onNavigate={handleNavigate} />
        <Toasts />
      </div>
    );
  }
  if (route === 'register') {
    if (user) return <Redirecting />;
    return (
      <div className={`${userThemeClass} min-h-screen bg-[#FAF6F0] dark:bg-[#141110] text-[#2B1E16] dark:text-[#F5EEE6]`}>
        <RegisterPage onNavigate={handleNavigate} />
        <Toasts />
      </div>
    );
  }

  // Admin (protected)
  if (route === 'admin') {
    if (!user || user.role !== 'admin') return <Redirecting />;
    return (
      <div className="min-h-screen bg-[#FAF6F0] text-[#2B1E16]">
        <AdminDashboard onBack={goStore} />
        <Toasts />
      </div>
    );
  }

  // Storefront (public)
  if (settings?.maintenanceMode && user?.role !== 'admin') {
    return (
      <div className={userThemeClass}>
        <MaintenancePage onNavigate={handleNavigate} />
      </div>
    );
  }

  return (
    <div className={`${userThemeClass} min-h-screen bg-[#FAF6F0] dark:bg-[#141110] text-[#2B1E16] dark:text-[#F5EEE6]`}>
      <Navbar onNavigate={handleNavigate} dark={isDark} onToggleTheme={toggleTheme} />
      <main>
        <Hero />
        <MenuSection />
        <StorySection />
      </main>
      <Footer />

      {/* Overlays */}
      <CartDrawer />
      <ItemModal />
      <CheckoutModal />
      <OrderTrackingModal />
      <Toasts />
    </div>
  );
}

function Redirecting() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0] text-[#2B1E16]">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#E0D3C3] border-t-[#B46535]" />
        <p className="mt-4 font-serif text-lg text-[#6F5B4B]">Redirecting...</p>
      </div>
      <Toasts />
    </div>
  );
}

export default App;
