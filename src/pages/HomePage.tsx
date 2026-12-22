import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ExternalLink,
  FileText,
  Languages,
  ListChecks,
  Maximize2,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AREA_STATEMENT_ROWS,
  cleanPhoneForHref,
  formatNumber,
  GALLERY_ITEMS,
  PLOTS,
  SITE_METADATA,
  TOTAL_PLOTABLE_SQFT,
  TOTAL_SCHEDULED_PLOTS,
} from '../data/layoutData';
import type {
  GalleryItem,
  InfoDrawerTab,
  Language,
  LivePlotRecord,
  PlotDefinition,
  ProjectSettings,
} from '../types';
import {
  buildWhatsAppLocationUrl,
  buildWhatsAppVisitUrl,
  TRANSLATIONS,
} from '../i18n/translations';
import { MasterplanViewer } from '../components/MasterplanViewer';
import { useSitePlacement } from '../hooks/useSitePlacement';
import { formatLatLngLabel } from '../utils/geoProjection';

interface HomePageProps {
  lang: Language;
  onToggleLang: () => void;
  mapTheme: 'dark' | 'light';
  inventoryMap: Record<string, LivePlotRecord>;
  settings: ProjectSettings;
  selectedPlotNo: string | null;
  focusTrigger: { plotNo: string; nonce: number } | null;
  onSelectPlot: (plot: PlotDefinition) => void;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  onOpenAdmin: () => void;
  onNavigateLayout: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  lang,
  onToggleLang,
  mapTheme,
  inventoryMap,
  settings,
  selectedPlotNo,
  focusTrigger,
  onSelectPlot,
  onOpenDrawer,
  onOpenAdmin,
  onNavigateLayout,
}) => {
  const t = TRANSLATIONS[lang];
  const [galleryCategory, setGalleryCategory] = useState<'All' | GalleryItem['category']>('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const counts = useMemo(() => {
    const res = { available: 0, booked: 0, sold: 0 };
    PLOTS.forEach((p) => {
      const st = inventoryMap[p.plotNo]?.status || p.defaultStatus;
      res[st] += 1;
    });
    return res;
  }, [inventoryMap]);

  const filteredGallery = useMemo(() => {
    if (galleryCategory === 'All') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((g) => g.category === galleryCategory);
  }, [galleryCategory]);

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const placement = useSitePlacement();
  const mapsEmbedSrc = `https://maps.google.com/maps?q=${placement.lat},${placement.lng}&z=17&output=embed`;
  const mapsOpenUrl = `https://www.google.com/maps?q=${placement.lat},${placement.lng}`;
  const waVisitUrl = buildWhatsAppVisitUrl(settings.whatsappNumber, lang, settings.projectName);
  const waPinUrl = buildWhatsAppLocationUrl(
    settings.whatsappNumber,
    lang,
    settings.projectName,
    placement.lat,
    placement.lng
  );
  const gpsDisplayLabel = formatLatLngLabel(placement.lat, placement.lng);

  return (
    <div className="min-h-screen bg-[#04070f] text-slate-100">
      {/* Sticky Single-Line Navigation Header */}
      <header className="sticky top-0 z-40 bg-[#04070f]/95 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {settings.projectName}
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => scrollToId('interactive-map')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.interactiveMap}
            </button>
            <button
              type="button"
              onClick={onNavigateLayout}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.layoutPage}
            </button>
            <button
              type="button"
              onClick={() => scrollToId('area-statement')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.areaStatement}
            </button>
            <button
              type="button"
              onClick={() => scrollToId('gallery')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.gallery}
            </button>
            <button
              type="button"
              onClick={() => scrollToId('location')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.location}
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-emerald-400/70 text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-emerald-400" />
              {lang === 'en' ? 'ଓଡ଼ିଆ' : 'English'}
            </button>
            <button
              type="button"
              onClick={onNavigateLayout}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.open3dMap}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 lg:pt-14 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium text-emerald-300 tracking-wide">
                {t.hero.eyebrow}
              </p>

              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 4.1vw, 3.55rem)', textWrap: 'balance' }}
              >
                {t.hero.headline}
              </h1>

              <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                {t.hero.subheadline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onNavigateLayout}
                  className="px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.hero.ctaPrimary}
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToId('interactive-map')}
                  className="px-5 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.hero.ctaSecondary}
                </button>
                <a
                  href={waVisitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-3 rounded-lg border border-emerald-500/40 hover:border-emerald-400 text-emerald-300 hover:text-emerald-200 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  {t.hero.ctaWhatsapp}
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0b1120]">
                <img
                  src={GALLERY_ITEMS[0].image}
                  alt="Dewada Green aerial residential plot masterplan render"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                  <div className="text-xs text-slate-200 font-medium">{t.hero.heroCaption}</div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Live KPI & Specification Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            <div className="rounded-xl bg-[#0b1120] border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t.kpi.available}</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-emerald-400 mt-1 tabular-nums">
                {counts.available}
                <span className="text-sm font-normal text-slate-400"> / {TOTAL_SCHEDULED_PLOTS}</span>
              </div>
              <div className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                {t.kpi.bookedSold}: {counts.booked} / {counts.sold}
              </div>
            </div>

            <div className="rounded-xl bg-[#0b1120] border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t.kpi.plotableArea}</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                {formatNumber(TOTAL_PLOTABLE_SQFT, 0)}
              </div>
              <div className="text-xs text-slate-400 mt-1">sq.ft. ({t.kpi.totalPlots}: {TOTAL_SCHEDULED_PLOTS})</div>
            </div>

            <div className="rounded-xl bg-[#0b1120] border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t.kpi.roadWidths}</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                40&apos; / 25&apos;
              </div>
              <div className="text-xs text-slate-400 mt-1">{t.kpi.roadWidthsSub}</div>
            </div>

            <div className="rounded-xl bg-[#0b1120] border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t.kpi.openPark}</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                Gata 249
              </div>
              <div className="text-xs text-slate-400 mt-1">{t.kpi.openParkSub}</div>
            </div>
          </div>
        </section>

        {/* Embedded Interactive 3D Layout Map Section */}
        <section id="interactive-map" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-medium text-emerald-400">{t.mapSection.kicker}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {t.mapSection.title}
              </h2>
              <p className="text-sm text-slate-400">{t.mapSection.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onNavigateLayout}
              className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-emerald-400 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
              {t.mapSection.fullScreenBtn}
            </button>
          </div>

          <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl h-[540px] sm:h-[620px]">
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
          </div>
        </section>

        {/* Official Area Statement & Infrastructure Section */}
        <section id="area-statement" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="space-y-1 max-w-3xl">
              <p className="text-xs font-medium text-emerald-400">{t.area.kicker}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {t.area.title}
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">{t.area.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenDrawer('schedule')}
                className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <ListChecks className="w-4 h-4" />
                {t.area.viewScheduleBtn}
              </button>
              <a
                href={SITE_METADATA.layoutAssetPath}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-emerald-400" />
                {t.area.originalSheetBtn}
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-slate-800 bg-[#0b1120]">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900/90 text-xs text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{t.area.colItem}</th>
                    <th className="px-4 py-3 font-semibold text-right">{t.area.colSqFt}</th>
                    <th className="px-4 py-3 font-semibold text-right">{t.area.colSqM}</th>
                    <th className="px-4 py-3 font-semibold hidden sm:table-cell">{t.area.colSource}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {AREA_STATEMENT_ROWS.map((row, idx) => (
                    <tr key={row.key} className={idx === 0 ? 'bg-emerald-950/20' : ''}>
                      <td className="px-4 py-3.5 text-slate-100 font-medium">
                        {lang === 'or' ? row.labelOr : row.labelEn}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-right text-white">
                        {formatNumber(row.sqFt, 2)}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-right text-slate-300">
                        {formatNumber(row.sqM, 2)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-400 hidden sm:table-cell">
                        {lang === 'or' ? row.noteOr : row.noteEn}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="px-4 py-3 border-t border-slate-800 text-xs text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>Khata: <strong className="text-slate-200 font-mono">{SITE_METADATA.khataNo}</strong></span>
                <span>Gata: <strong className="text-slate-200 font-mono">{SITE_METADATA.gataNo}</strong></span>
                <span>Village: <strong className="text-slate-200">{SITE_METADATA.village}</strong></span>
                <span>Tehsil: <strong className="text-slate-200">{SITE_METADATA.tehsil}</strong></span>
                <span>District: <strong className="text-slate-200">{SITE_METADATA.district}</strong></span>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-display text-lg font-semibold text-white">
                {t.area.highlightsTitle}
              </h3>
              <div className="space-y-3">
                {t.area.highlights.map((h) => (
                  <div
                    key={h.no}
                    className="p-4 rounded-xl bg-[#0b1120] border border-slate-800 space-y-1"
                  >
                    <div className="text-sm font-display font-semibold text-white">
                      {h.no}. {h.title}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{h.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Architectural Render Gallery */}
        <section id="gallery" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-medium text-emerald-400">{t.gallery.kicker}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {t.gallery.title}
              </h2>
              <p className="text-sm text-slate-400">{t.gallery.subtitle}</p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b1120] border border-slate-800">
              {(['All', 'Masterplan', 'Infrastructure', 'Amenities'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGalleryCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    galleryCategory === cat
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cat === 'All'
                    ? t.gallery.all
                    : cat === 'Masterplan'
                    ? t.gallery.masterplan
                    : cat === 'Infrastructure'
                    ? t.gallery.infrastructure
                    : t.gallery.amenities}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGallery.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className={`group text-left rounded-2xl overflow-hidden bg-[#0b1120] border border-slate-800 hover:border-emerald-400/60 transition-colors cursor-pointer ${
                  idx === 0 && galleryCategory === 'All' ? 'md:col-span-2 lg:col-span-2' : ''
                }`}
              >
                <div className="aspect-video w-full overflow-hidden bg-slate-950">
                  <img
                    src={item.image}
                    alt={lang === 'or' ? item.titleOr : item.titleEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4">
                  <div className="text-xs text-emerald-400 font-medium">
                    {lang === 'or' ? item.specOr : item.specEn}
                  </div>
                  <h3 className="font-display font-semibold text-base text-white mt-0.5">
                    {lang === 'or' ? item.titleOr : item.titleEn}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {lang === 'or' ? item.captionOr : item.captionEn}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Site Location & Connectivity */}
        <section id="location" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="space-y-1 max-w-3xl mb-8">
            <p className="text-xs font-medium text-emerald-400">{t.location.kicker}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {t.location.title}
            </h2>
            <p className="text-sm text-slate-400">{t.location.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-slate-800 bg-[#0b1120] min-h-[340px]">
              <iframe
                src={mapsEmbedSrc}
                title="Dewada Green Madharmau Kala Lucknow location"
                className="w-full h-full min-h-[340px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#0b1120] border border-slate-800 p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4 text-sm">
                <div>
                  <div className="text-xs text-slate-400">{t.location.gpsLabel}</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{gpsDisplayLabel}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{t.location.surveyLabel}</div>
                  <div className="text-slate-200 mt-0.5">
                    Khata {SITE_METADATA.khataNo} · Gata No. {SITE_METADATA.gataNo} · {SITE_METADATA.village}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{t.location.architectLabel}</div>
                  <div className="text-slate-200 mt-0.5">
                    {SITE_METADATA.architect} ({SITE_METADATA.architectReg})
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{t.location.deskLabel}</div>
                  <div className="font-mono text-lg font-bold text-emerald-400 mt-0.5">
                    {settings.phoneNumber}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <a
                  href={mapsOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-semibold text-white transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  {t.location.openMapsBtn}
                </a>
                <a
                  href={waPinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {t.location.whatsappPinBtn}
                </a>
                <a
                  href={`tel:${cleanPhoneForHref(settings.phoneNumber)}`}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-emerald-400 text-slate-200 text-sm font-semibold transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-400" />
                  {t.location.callNowBtn}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-slate-800/80 bg-[#03060d] mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="font-display text-lg font-bold text-white">{settings.projectName}</div>
            <p className="text-xs text-slate-400 mt-1">{t.footer.tagline}</p>
            <p className="text-[11px] text-slate-500 mt-2 max-w-xl">{t.footer.disclaimer}</p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-300">
            <button type="button" onClick={onNavigateLayout} className="hover:text-white cursor-pointer">
              {t.nav.layoutPage}
            </button>
            <button type="button" onClick={() => onOpenDrawer('schedule')} className="hover:text-white cursor-pointer">
              {t.mapSection.scheduleBtn}
            </button>
            <a href={`tel:${cleanPhoneForHref(settings.phoneNumber)}`} className="font-mono hover:text-emerald-400">
              {settings.phoneNumber}
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="flex items-center gap-1.5 text-slate-400 hover:text-emerald-400 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {t.mapSection.adminBtn}
            </button>
          </div>
        </div>
      </footer>

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div className="max-w-5xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-display text-lg font-bold text-white">
                  {lang === 'or' ? lightboxItem.titleOr : lightboxItem.titleEn}
                </h4>
                <p className="text-xs text-slate-400">
                  {lang === 'or' ? lightboxItem.specOr : lightboxItem.specEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white cursor-pointer"
                aria-label={t.gallery.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxItem.image}
              alt={lang === 'or' ? lightboxItem.titleOr : lightboxItem.titleEn}
              referrerPolicy="no-referrer"
              className="w-full max-h-[78vh] object-contain rounded-xl border border-slate-800 bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
