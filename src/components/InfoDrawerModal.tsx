import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ListChecks,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  X,
} from 'lucide-react';
import {
  cleanPhoneForHref,
  formatINRCompact,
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
  PlotStatus,
  ProjectSettings,
} from '../types';
import {
  buildWhatsAppLocationUrl,
  FACING_LABELS,
  STATUS_LABELS,
  TRANSLATIONS,
} from '../i18n/translations';
import { useSitePlacement } from '../hooks/useSitePlacement';
import { formatLatLngLabel } from '../utils/geoProjection';

interface InfoDrawerModalProps {
  open: boolean;
  activeTab: InfoDrawerTab;
  onTabChange: (tab: InfoDrawerTab) => void;
  onClose: () => void;
  onJumpToPlot: (plotNo: string) => void;
  inventoryMap: Record<string, LivePlotRecord>;
  settings: ProjectSettings;
  lang: Language;
}

export const InfoDrawerModal: React.FC<InfoDrawerModalProps> = ({
  open,
  activeTab,
  onTabChange,
  onClose,
  onJumpToPlot,
  inventoryMap,
  settings,
  lang,
}) => {
  const t = TRANSLATIONS[lang];
  const [galleryCategory, setGalleryCategory] = useState<'All' | GalleryItem['category']>('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | PlotStatus>('all');
  const placement = useSitePlacement();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxItem) setLightboxItem(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, lightboxItem, onClose]);

  const filteredGallery = useMemo(() => {
    if (galleryCategory === 'All') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((g) => g.category === galleryCategory);
  }, [galleryCategory]);

  const filteredPlots = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return PLOTS.filter((p) => {
      const status = inventoryMap[p.plotNo]?.status || p.defaultStatus;
      if (scheduleFilter !== 'all' && status !== scheduleFilter) return false;
      if (q && !p.plotNo.toLowerCase().includes(q) && !String(p.sno).includes(q)) return false;
      return true;
    });
  }, [inventoryMap, scheduleFilter, scheduleSearch]);

  if (!open) return null;

  const mapsEmbedSrc = `https://maps.google.com/maps?q=${placement.lat},${placement.lng}&z=17&output=embed`;
  const mapsOpenUrl = `https://www.google.com/maps?q=${placement.lat},${placement.lng}`;
  const waPinUrl = buildWhatsAppLocationUrl(
    settings.whatsappNumber,
    lang,
    settings.projectName,
    placement.lat,
    placement.lng
  );
  const gpsDisplayLabel = formatLatLngLabel(placement.lat, placement.lng);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1120] border border-slate-700/80 text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header with Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-[#070d1a] border-b border-slate-800">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => onTabChange('gallery')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'gallery'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              {t.mapSection.galleryBtn}
            </button>
            <button
              type="button"
              onClick={() => onTabChange('location')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'location'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {t.mapSection.locationBtn}
            </button>
            <button
              type="button"
              onClick={() => onTabChange('schedule')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'schedule'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              {t.mapSection.scheduleBtn}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'gallery' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">{t.gallery.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t.gallery.subtitle}</p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                  {(['All', 'Masterplan', 'Infrastructure', 'Amenities'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGalleryCategory(cat)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        galleryCategory === cat
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredGallery.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className="group text-left rounded-xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-emerald-400/60 transition-colors cursor-pointer"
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
                      <div className="text-[11px] text-emerald-400 font-medium">
                        {lang === 'or' ? item.specOr : item.specEn}
                      </div>
                      <h4 className="font-display font-semibold text-white mt-0.5">
                        {lang === 'or' ? item.titleOr : item.titleEn}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {lang === 'or' ? item.captionOr : item.captionEn}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'location' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-xl font-bold text-white">{t.location.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{t.location.subtitle}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                  <div className="text-[11px] text-slate-400">{t.location.summaryPlots}</div>
                  <div className="font-mono text-lg font-bold text-white mt-0.5 tabular-nums">
                    {TOTAL_SCHEDULED_PLOTS}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                  <div className="text-[11px] text-slate-400">{t.location.summaryPlotable}</div>
                  <div className="font-mono text-lg font-bold text-white mt-0.5 tabular-nums">
                    {formatNumber(TOTAL_PLOTABLE_SQFT, 0)} sf
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                  <div className="text-[11px] text-slate-400">{t.location.summaryMainRoad}</div>
                  <div className="font-mono text-lg font-bold text-white mt-0.5 tabular-nums">
                    40 ft
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                  <div className="text-[11px] text-slate-400">{t.location.summaryInternalRoad}</div>
                  <div className="font-mono text-lg font-bold text-white mt-0.5 tabular-nums">
                    25 ft
                  </div>
                </div>
              </div>

              <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                <iframe
                  src={mapsEmbedSrc}
                  title="Dewada Green location map"
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 space-y-2 text-xs">
                  <div className="font-display font-semibold text-sm text-white mb-2">
                    {t.location.surroundingTitle}
                  </div>
                  <div>
                    <span className="text-emerald-400 font-semibold">{t.location.north}: </span>
                    <span className="text-slate-300">{SITE_METADATA.boundaries.north[lang]}</span>
                  </div>
                  <div>
                    <span className="text-emerald-400 font-semibold">{t.location.south}: </span>
                    <span className="text-slate-300">{SITE_METADATA.boundaries.south[lang]}</span>
                  </div>
                  <div>
                    <span className="text-emerald-400 font-semibold">{t.location.east}: </span>
                    <span className="text-slate-300">{SITE_METADATA.boundaries.east[lang]}</span>
                  </div>
                  <div>
                    <span className="text-emerald-400 font-semibold">{t.location.west}: </span>
                    <span className="text-slate-300">{SITE_METADATA.boundaries.west[lang]}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="text-slate-400">{t.location.gpsLabel}</div>
                    <div className="font-mono text-white font-semibold">{gpsDisplayLabel}</div>
                    <div className="text-slate-400 pt-2">{t.location.surveyLabel}</div>
                    <div className="text-slate-200">
                      Khata {SITE_METADATA.khataNo} · Gata No. {SITE_METADATA.gataNo}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={mapsOpenUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {t.location.openMapsBtn}
                    </a>
                    <a
                      href={waPinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {t.location.whatsappPinBtn}
                    </a>
                    <a
                      href={`tel:${cleanPhoneForHref(settings.phoneNumber)}`}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      {t.location.callNowBtn}
                    </a>
                    <a
                      href={SITE_METADATA.layoutAssetPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg border border-slate-700 hover:border-emerald-400 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      {t.area.originalSheetBtn}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'schedule' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">{t.schedule.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t.schedule.clickHint}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={scheduleSearch}
                      onChange={(e) => setScheduleSearch(e.target.value)}
                      placeholder={t.schedule.searchPlaceholder}
                      className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400 w-44"
                    />
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                    {(['all', 'available', 'booked', 'sold'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setScheduleFilter(st)}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          scheduleFilter === st
                            ? 'bg-emerald-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {st === 'all' ? t.schedule.all : STATUS_LABELS[st][lang]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/90 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">{t.schedule.colSno}</th>
                      <th className="px-3 py-2.5 font-semibold">{t.schedule.colPlot}</th>
                      <th className="px-3 py-2.5 font-semibold text-right">{t.schedule.colAreaFt}</th>
                      <th className="px-3 py-2.5 font-semibold text-right">{t.schedule.colAreaM}</th>
                      <th className="px-3 py-2.5 font-semibold text-right">{t.schedule.colAreaYd}</th>
                      <th className="px-3 py-2.5 font-semibold">{t.schedule.colFacing}</th>
                      <th className="px-3 py-2.5 font-semibold">{t.schedule.colRoad}</th>
                      <th className="px-3 py-2.5 font-semibold">{t.schedule.colStatus}</th>
                      <th className="px-3 py-2.5 font-semibold text-right">{t.schedule.colValue}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredPlots.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                          {t.schedule.empty}
                        </td>
                      </tr>
                    ) : (
                      filteredPlots.map((p) => {
                        const live = inventoryMap[p.plotNo];
                        const st = live?.status || p.defaultStatus;
                        const rate =
                          typeof live?.ratePerSqFt === 'number' && live.ratePerSqFt > 0
                            ? live.ratePerSqFt
                            : settings.defaultRatePerSqFt;
                        const val = p.areaSqFt * rate;

                        return (
                          <tr
                            key={p.plotNo}
                            onClick={() => {
                              onClose();
                              onJumpToPlot(p.plotNo);
                            }}
                            className="hover:bg-slate-800/70 transition-colors cursor-pointer"
                          >
                            <td className="px-3 py-2.5 font-mono tabular-nums text-slate-400">{p.sno}</td>
                            <td className="px-3 py-2.5 font-display font-semibold text-white">
                              {p.plotNo}
                              {p.isScheduleRef && (
                                <span className="ml-1.5 text-[10px] text-sky-400 font-mono">*</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-right text-slate-100">
                              {formatNumber(p.areaSqFt, 2)}
                            </td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-right text-slate-300">
                              {formatNumber(p.areaSqM, 2)}
                            </td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-right text-slate-300">
                              {formatNumber(p.areaSqYd, 2)}
                            </td>
                            <td className="px-3 py-2.5 text-slate-300">{FACING_LABELS[p.facing][lang]}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300">
                              {p.roadWidthFt}&apos;
                            </td>
                            <td
                              className={`px-3 py-2.5 font-semibold ${
                                st === 'available'
                                  ? 'text-emerald-400'
                                  : st === 'booked'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {STATUS_LABELS[st][lang]}
                            </td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-right text-slate-200">
                              {formatINRCompact(val, lang)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500">
                * {t.mapSection.scheduleRefNote}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Preview */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxItem(null);
          }}
        >
          <div
            className="max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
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
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white font-medium cursor-pointer"
              >
                {t.gallery.close}
              </button>
            </div>
            <img
              src={lightboxItem.image}
              alt={lang === 'or' ? lightboxItem.titleOr : lightboxItem.titleEn}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain rounded-xl border border-slate-800 bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
