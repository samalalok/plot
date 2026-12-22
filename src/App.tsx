import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, testConnection } from './firebase';
import { PLOTS, SITE_METADATA } from './data/layoutData';
import type {
  InfoDrawerTab,
  Language,
  LivePlotRecord,
  PlotDefinition,
  ProjectSettings,
} from './types';
import { HomePage } from './pages/HomePage';
import { LayoutPage } from './pages/LayoutPage';
import { PlotDetailModal } from './components/PlotDetailModal';
import { InfoDrawerModal } from './components/InfoDrawerModal';
import { AdminConsoleModal } from './components/AdminConsoleModal';
import { ErrorBoundary } from './components/ErrorBoundary';

const DEFAULT_SETTINGS: ProjectSettings = {
  projectName: SITE_METADATA.projectName,
  whatsappNumber: SITE_METADATA.defaultWhatsapp,
  phoneNumber: SITE_METADATA.defaultPhone,
  defaultRatePerSqFt: SITE_METADATA.defaultRatePerSqFt,
};

function readInitialHashRoute(): 'home' | 'layout' {
  const hash = window.location.hash || '#/';
  return hash.startsWith('#/layout') ? 'layout' : 'home';
}

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem('dewada_lang');
    if (saved === 'or' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export default function App() {
  const [route, setRoute] = useState<'home' | 'layout'>(readInitialHashRoute);
  const [lang, setLang] = useState<Language>(readInitialLanguage);
  const [mapTheme, setMapTheme] = useState<'dark' | 'light'>('dark');

  const [user, setUser] = useState<User | null>(null);
  const [inventoryMap, setInventoryMap] = useState<Record<string, LivePlotRecord>>({});
  const [settings, setSettings] = useState<ProjectSettings>(DEFAULT_SETTINGS);

  const [selectedPlot, setSelectedPlot] = useState<PlotDefinition | null>(null);
  const [focusTrigger, setFocusTrigger] = useState<{ plotNo: string; nonce: number } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<InfoDrawerTab>('gallery');
  const [adminOpen, setAdminOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform quota/auth failure notifications (Case A demo key)
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Sync hash routing
  useEffect(() => {
    const onHashChange = () => setRoute(readInitialHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist language choice & set html attribute for Marathi typography
  useEffect(() => {
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('dewada_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Firebase connection test & Auth listener
  useEffect(() => {
    testConnection();
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsubAuth;
  }, []);

  // Live Firestore inventory listener (matches security rule query constraint)
  useEffect(() => {
    const plotsQuery = query(
      collection(db, 'plots'),
      where('status', 'in', ['available', 'booked', 'sold']),
      limit(100)
    );
    const unsubPlots = onSnapshot(
      plotsQuery,
      (snapshot) => {
        const next: Record<string, LivePlotRecord> = {};
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as LivePlotRecord;
          next[data.plotNo || docSnap.id] = {
            plotNo: data.plotNo || docSnap.id,
            status: data.status,
            ratePerSqFt: typeof data.ratePerSqFt === 'number' ? data.ratePerSqFt : DEFAULT_SETTINGS.defaultRatePerSqFt,
            notes: typeof data.notes === 'string' ? data.notes : '',
            updatedAt: data.updatedAt,
            updatedBy: data.updatedBy,
          };
        });
        setInventoryMap(next);
      },
      (err) => {
        console.warn('Firestore plots listener notice:', err.message);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'main'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<ProjectSettings>;
        setSettings({
          projectName: data.projectName || DEFAULT_SETTINGS.projectName,
          whatsappNumber: data.whatsappNumber || DEFAULT_SETTINGS.whatsappNumber,
          phoneNumber: data.phoneNumber || DEFAULT_SETTINGS.phoneNumber,
          defaultRatePerSqFt:
            typeof data.defaultRatePerSqFt === 'number'
              ? data.defaultRatePerSqFt
              : DEFAULT_SETTINGS.defaultRatePerSqFt,
        });
      },
      (err) => {
        console.warn('Firestore settings listener notice:', err.message);
      }
    );

    return () => {
      unsubPlots();
      unsubSettings();
    };
  }, []);

  const handleToggleLang = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'or' : 'en'));
  }, []);

  const handleToggleMapTheme = useCallback(() => {
    setMapTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleNavigateLayout = useCallback(() => {
    window.location.hash = '#/layout';
    setRoute('layout');
  }, []);

  const handleNavigateHome = useCallback(() => {
    window.location.hash = '#/';
    setRoute('home');
  }, []);

  const handleOpenDrawer = useCallback((tab: InfoDrawerTab) => {
    setDrawerTab(tab);
    setDrawerOpen(true);
  }, []);

  const handleSelectPlot = useCallback((plot: PlotDefinition) => {
    setSelectedPlot(plot);
  }, []);

  const handleLocatePlot = useCallback((plotNo: string) => {
    const plot = PLOTS.find((p) => p.plotNo.toLowerCase() === plotNo.toLowerCase());
    if (!plot) return;
    setFocusTrigger({ plotNo: plot.plotNo, nonce: Date.now() });
    setSelectedPlot(plot);
  }, []);

  const handleJumpFromSchedule = useCallback((plotNo: string) => {
    const plot = PLOTS.find((p) => p.plotNo.toLowerCase() === plotNo.toLowerCase());
    if (!plot) return;
    setFocusTrigger({ plotNo: plot.plotNo, nonce: Date.now() });
    // If on home page, scroll smoothly to the embedded 3D map
    if (route === 'home') {
      document.getElementById('interactive-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setSelectedPlot(plot);
  }, [route]);

  return (
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {route === 'home' ? (
        <HomePage
          lang={lang}
          onToggleLang={handleToggleLang}
          mapTheme={mapTheme}
          inventoryMap={inventoryMap}
          settings={settings}
          selectedPlotNo={selectedPlot?.plotNo || null}
          focusTrigger={focusTrigger}
          onSelectPlot={handleSelectPlot}
          onOpenDrawer={handleOpenDrawer}
          onOpenAdmin={() => setAdminOpen(true)}
          onNavigateLayout={handleNavigateLayout}
        />
      ) : (
        <LayoutPage
          lang={lang}
          onToggleLang={handleToggleLang}
          mapTheme={mapTheme}
          onToggleMapTheme={handleToggleMapTheme}
          inventoryMap={inventoryMap}
          settings={settings}
          selectedPlotNo={selectedPlot?.plotNo || null}
          focusTrigger={focusTrigger}
          onSelectPlot={handleSelectPlot}
          onLocatePlot={handleLocatePlot}
          onOpenDrawer={handleOpenDrawer}
          onOpenAdmin={() => setAdminOpen(true)}
          onNavigateHome={handleNavigateHome}
        />
      )}

      <PlotDetailModal
        plot={selectedPlot}
        liveRecord={selectedPlot ? inventoryMap[selectedPlot.plotNo] : undefined}
        settings={settings}
        lang={lang}
        onClose={() => setSelectedPlot(null)}
      />

      <InfoDrawerModal
        open={drawerOpen}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onClose={() => setDrawerOpen(false)}
        onJumpToPlot={handleJumpFromSchedule}
        inventoryMap={inventoryMap}
        settings={settings}
        lang={lang}
      />

      <AdminConsoleModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        user={user}
        inventoryMap={inventoryMap}
        settings={settings}
        lang={lang}
      />
    </ErrorBoundary>
  );
}
