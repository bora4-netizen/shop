import { useEffect, useState } from 'react';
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

function getRoute() {
  const h = window.location.hash.replace(/^#/, '');
  if (h === '/admin' || h === 'admin') return 'admin';
  if (window.location.pathname.endsWith('/admin')) return 'admin';
  return 'store';
}

function App() {
  const [route, setRoute] = useState<'store' | 'admin'>(getRoute());

  useEffect(() => {
    const onHash = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goStore = () => {
    window.location.hash = '#/';
    setRoute('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const goAdmin = () => {
    window.location.hash = '#/admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route === 'admin') {
    return (
      <div className="min-h-screen bg-[#FAF6F0] text-[#2B1E16]">
        <AdminDashboard onBack={goStore} />
        <Toasts />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2B1E16]">
      <Navbar onAdminClick={goAdmin} />
      <main>
        <Hero />
        <MenuSection />
        <StorySection />
      </main>
      <Footer onAdminClick={goAdmin} />

      {/* Overlays */}
      <CartDrawer />
      <ItemModal />
      <CheckoutModal />
      <OrderTrackingModal />
      <Toasts />
    </div>
  );
}

export default App;
