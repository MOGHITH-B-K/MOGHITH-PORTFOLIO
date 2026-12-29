import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { PortfolioData } from './types/portfolio';
import {
  fetchPortfolioFromSupabase,
  subscribeRealtime,
  getCachedPortfolio,
  saveCachedPortfolio,
  setAdminApiToken
} from './services/supabase';
import { Header } from './components/public/Header';
import { Hero } from './components/public/Hero';
import { About } from './components/public/About';
import { ExperienceEducation } from './components/public/ExperienceEducation';
import { Projects } from './components/public/Projects';
import { Certificates } from './components/public/Certificates';
import { Contact } from './components/public/Contact';
import { Footer } from './components/public/Footer';
// Admin UI is code-split: it only downloads when someone opens #admin,
// keeping the public bundle (what every visitor loads) much smaller.
const AdminLogin = lazy(() =>
  import('./components/admin/AdminLogin').then((m) => ({ default: m.AdminLogin }))
);
const AdminConsole = lazy(() =>
  import('./components/admin/AdminConsole').then((m) => ({ default: m.AdminConsole }))
);
import { Toast } from './components/common/Toast';
import { MarqueeStrip } from './components/common/MarqueeStrip';
import { sanitizeSectionOrder } from './utils/order';

export const App: React.FC = () => {
  const [data, setData] = useState<PortfolioData>(() => getCachedPortfolio());
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // View state: 'public' | 'admin'
  const [currentView, setCurrentView] = useState<'public' | 'admin'>(() => {
    return window.location.hash === '#admin' || window.location.pathname === '/admin'
      ? 'admin'
      : 'public';
  });

  // Keep server-issued admin bearer token strictly in memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminTokenExpiresAt, setAdminTokenExpiresAt] = useState<number>(0);
  const isAdminAuthenticated = Boolean(adminToken && adminTokenExpiresAt > Date.now());

  // Keep the data service's save-through-API token in sync (memory only).
  useEffect(() => {
    setAdminApiToken(adminToken && adminTokenExpiresAt > Date.now() ? adminToken : null);
  }, [adminToken, adminTokenExpiresAt]);

  const isMountedRef = useRef(true);
  const progressRef = useRef<HTMLDivElement | null>(null);

  // Reading progress bar: scaleX tracks scroll position in real time.
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = progressRef.current;
        if (!el) return;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
        el.style.transform = `scaleX(${progress})`;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const loadData = useCallback(async () => {
    const res = await fetchPortfolioFromSupabase();
    if (!isMountedRef.current) return res.ok;
    if (res.ok) {
      setData(res.data);
      setIsConnected(true);
    } else {
      setIsConnected(false);
      if (res.error) {
        console.warn('Supabase fetch issue:', res.error);
      }
    }
    return res.ok;
  }, []);

  // Initial load & realtime sync
  useEffect(() => {
    loadData();

    // Subscribe to realtime changes
    const unsubscribe = subscribeRealtime(() => {
      loadData();
    });

    // Hash change handler for #admin
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setCurrentView('admin');
      } else if (window.location.hash === '' || window.location.hash === '#top') {
        setCurrentView('public');
      }
    };

    // Secret shortcut to open admin (Ctrl+Shift+A or Alt+A)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') ||
        (e.altKey && e.key.toLowerCase() === 'a')
      ) {
        e.preventDefault();
        window.location.hash = 'admin';
        setCurrentView('admin');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unsubscribe();
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [loadData]);

  // Sync body class for effects
  useEffect(() => {
    const fx = data.profile.effects || { typewriter: true, slides: true, blink: true };
    if (fx.blink) {
      document.body.classList.add('fx-blink-on');
    } else {
      document.body.classList.remove('fx-blink-on');
    }
  }, [data.profile.effects]);

  // Re-verify active token with the server when viewing admin console
  useEffect(() => {
    if (currentView !== 'admin' || !adminToken) return;
    let active = true;
    const verify = async () => {
      try {
        const res = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store'
        });
        if (!active) return;
        if (!res.ok) {
          setAdminToken(null);
          setAdminTokenExpiresAt(0);
          showToast('Admin session expired. Please sign in again.');
        }
      } catch {
        // Keep current view during transient network blips
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [currentView, adminToken, showToast]);

  const handleOpenAdmin = useCallback(() => {
    window.location.hash = 'admin';
    setCurrentView('admin');
  }, []);

  const handleBackToSite = useCallback(() => {
    window.location.hash = '';
    setCurrentView('public');
  }, []);

  const handleLogout = useCallback(() => {
    if (adminToken) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store'
      }).catch(() => {});
    }
    setAdminToken(null);
    setAdminTokenExpiresAt(0);
    showToast('Logged out of admin console');
  }, [adminToken, showToast]);

  const handleLoginSuccess = useCallback((token: string, expiresAt: number) => {
    setAdminToken(token);
    setAdminTokenExpiresAt(expiresAt);
    showToast('Admin access unlocked ✓');
  }, [showToast]);

  const handleDataChange = useCallback((next: PortfolioData) => {
    setData(next);
    saveCachedPortfolio(next);
  }, []);

  const handleCloseToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const sectionOrder = useMemo(
    () => sanitizeSectionOrder(data.profile.section_order || data.profile.sectionOrder),
    [data.profile.section_order, data.profile.sectionOrder]
  );

  return (
    <div className="min-h-screen text-[var(--ink)]">
      {/* Reading progress bar */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-[60] bg-[var(--signal)] origin-left"
        style={{ transform: 'scaleX(0)' }}
      />
      {/* Toast Notification */}
      <Toast message={toastMessage} onClose={handleCloseToast} />

      {currentView === 'admin' ? (
        <Suspense
          fallback={
            <div className="min-h-screen grid place-items-center">
              <p className="font-display font-bold text-xl text-[var(--ink)]">Loading admin console…</p>
            </div>
          }
        >
        {isAdminAuthenticated ? (
          <AdminConsole
            data={data}
            isConnected={isConnected}
            onDataChange={handleDataChange}
            onBackToSite={handleBackToSite}
            onLogout={handleLogout}
            onToast={showToast}
            onTestConnection={loadData}
          />
        ) : (
          <AdminLogin
            onLoginSuccess={handleLoginSuccess}
            onBackToSite={handleBackToSite}
          />
        )}
        </Suspense>
      ) : (
        <div className="flex flex-col min-h-screen">
          <Header
            onOpenAdmin={handleOpenAdmin}
            brandName={data.profile.name}
            isBlinkOn={data.profile.effects?.blink}
            sectionOrder={sectionOrder}
          />
          <main id="top" className="flex-1">
            <Hero
              profile={data.profile}
              experience={data.experience}
              projects={data.projects}
              certificates={data.certificates}
              socials={data.contact.socials || []}
            />
            <MarqueeStrip items={data.profile.skills || []} />
            {sectionOrder.map((key) => {
              switch (key) {
                case 'about':
                  return <About key="about" profile={data.profile} />;
                case 'projects':
                  return <Projects key="projects" projects={data.projects} />;
                case 'experience':
                  return (
                    <ExperienceEducation
                      key="experience"
                      experience={data.experience}
                      education={data.education}
                    />
                  );
                case 'certificates':
                  return <Certificates key="certificates" certificates={data.certificates} />;
                case 'contact':
                  return <Contact key="contact" contact={data.contact} />;
                default:
                  return null;
              }
            })}
          </main>
          <Footer
            name={data.profile.name}
            isConnected={isConnected}
            onOpenAdmin={handleOpenAdmin}
          />
        </div>
      )}
    </div>
  );
};

export default App;
