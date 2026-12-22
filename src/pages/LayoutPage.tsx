import React, { useState } from 'react';
import {
  ArrowLeft,
  Languages,
  ListChecks,
  Moon,
  Phone,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { cleanPhoneForHref, PLOTS } from '../data/layoutData';
import type {
  InfoDrawerTab,
  Language,
  LivePlotRecord,
  PlotDefinition,
  ProjectSettings,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { MasterplanViewer } from '../components/MasterplanViewer';

interface LayoutPageProps {
  lang: Language;
  onToggleLang: () => void;
  mapTheme: 'dark' | 'light';
  onToggleMapTheme: () => void;
  inventoryMap: Record<string, LivePlotRecord>;
  settings: ProjectSettings;
  selectedPlotNo: string | null;
  focusTrigger: { plotNo: string; nonce: number } | null;
  onSelectPlot: (plot: PlotDefinition) => void;
  onLocatePlot: (plotNo: string) => void;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  onOpenAdmin: () => void;
  onNavigateHome: () => void;
}

export const LayoutPage: React.FC<LayoutPageProps> = ({
  lang,
  onToggleLang,
  mapTheme,
  onToggleMapTheme,
  inventoryMap,
  settings,
  selectedPlotNo,
  focusTrigger,
  onSelectPlot,
  onLocatePlot,
  onOpenDrawer,
  onOpenAdmin,
  onNavigateHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [query, setQuery] = useState('');
  const [searchError, setSearchError] = useState('');

  const handleLocateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError('');
    const cleaned = query.trim().toLowerCase();
    if (!cleaned) return;
    const match = PLOTS.find((p) => p.plotNo.toLowerCase() === cleaned);
    if (!match) {
      setSearchError(t.mapSection.plotNotFound);
      return;
    }
    onLocatePlot(match.plotNo);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#04070f] text-slate-100 overflow-hidden">
      {/* Dedicated Full-Screen Map Header */}
      <header className="shrink-0 z-30 bg-[#050a16] border-b border-slate-800 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onNavigateHome}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
            {t.mapSection.homeBtn}
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-white truncate leading-tight">
              {settings.projectName}
            </h1>
            <div className="text-[11px] text-slate-400 truncate">
              Gata No. 249 · Madharmau Kala, Lucknow
            </div>
          </div>
        </div>

        {/* Numeric / Alphanumeric Plot Search */}
        <form onSubmit={handleLocateSubmit} className="relative flex items-center gap-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (searchError) setSearchError('');
              }}
              placeholder={t.mapSection.searchPlaceholder}
              className="pl-8 pr-3 py-1.5 w-36 sm:w-44 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.mapSection.locateBtn}
          </button>
          {searchError && (
            <div className="absolute top-full left-0 mt-1.5 z-40 px-2.5 py-1 rounded bg-rose-950 border border-rose-500/40 text-rose-200 text-[11px] whitespace-nowrap">
              {searchError}
            </div>
          )}
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-emerald-400 text-xs font-semibold text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-emerald-400" />
            {lang === 'en' ? 'ଓଡ଼ିଆ' : 'EN'}
          </button>

          <button
            type="button"
            onClick={onToggleMapTheme}
            title={mapTheme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-emerald-400 text-xs font-semibold text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mapTheme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden md:inline">{t.mapSection.lightMode}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden md:inline">{t.mapSection.darkMode}</span>
              </>
            )}
          </button>

          <a
            href={`tel:${cleanPhoneForHref(settings.phoneNumber)}`}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{t.mapSection.callBtn}</span>
          </a>

          <button
            type="button"
            onClick={() => onOpenDrawer('schedule')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ListChecks className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">{t.mapSection.scheduleBtn}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">{t.mapSection.adminBtn}</span>
          </button>
        </div>
      </header>

      {/* Full-Viewport 3D Masterplan */}
      <main className="flex-1 min-h-0">
        <MasterplanViewer
          lang={lang}
          theme={mapTheme}
          inventoryMap={inventoryMap}
          selectedPlotNo={selectedPlotNo}
          focusTrigger={focusTrigger}
          onSelectPlot={onSelectPlot}
          onOpenDrawer={onOpenDrawer}
          heightClass="h-full"
        />
      </main>
    </div>
  );
};
