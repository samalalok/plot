import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Compass,
  ExternalLink,
  MessageCircle,
  Phone,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  cleanPhoneForHref,
  formatINRCompact,
  formatNumber,
} from '../data/layoutData';
import type { Language, LivePlotRecord, PlotDefinition, PlotStatus, ProjectSettings } from '../types';
import {
  buildWhatsAppPlotUrl,
  FACING_LABELS,
  STATUS_LABELS,
  TRANSLATIONS,
} from '../i18n/translations';

interface PlotDetailModalProps {
  plot: PlotDefinition | null;
  liveRecord?: LivePlotRecord;
  settings: ProjectSettings;
  lang: Language;
  onClose: () => void;
}

const STATUS_BADGE_STYLE: Record<PlotStatus, string> = {
  available: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  booked: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  sold: 'text-rose-300 border-rose-500/40 bg-rose-500/10',
};

export const PlotDetailModal: React.FC<PlotDetailModalProps> = ({
  plot,
  liveRecord,
  settings,
  lang,
  onClose,
}) => {
  const t = TRANSLATIONS[lang];
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<'idle' | 'success' | 'error'>('idle');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setShowForm(false);
    setSubmitState('idle');
    setFormError('');
  }, [plot?.plotNo]);

  useEffect(() => {
    if (!plot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [plot, onClose]);

  if (!plot) return null;

  const status: PlotStatus = liveRecord?.status || plot.defaultStatus;
  const rate =
    typeof liveRecord?.ratePerSqFt === 'number' && liveRecord.ratePerSqFt > 0
      ? liveRecord.ratePerSqFt
      : settings.defaultRatePerSqFt;
  const estValue = plot.areaSqFt * rate;

  // Proportional SVG diagram dimensions
  const ratio = Math.max(0.55, Math.min(2.1, plot.widthFt / Math.max(1, plot.depthFt)));
  const boxW = ratio >= 1 ? 190 : Math.round(115 * ratio + 40);
  const boxH = ratio >= 1 ? Math.round(190 / ratio) : 120;
  const clampedH = Math.max(78, Math.min(128, boxH));
  const clampedW = Math.max(96, Math.min(210, boxW));
  const svgX = (320 - clampedW) / 2;
  const svgY = (195 - clampedH) / 2 - 8;

  const waUrl = buildWhatsAppPlotUrl(
    settings.whatsappNumber,
    lang,
    settings.projectName,
    plot.plotNo,
    plot.areaSqFt,
    plot.widthFt,
    plot.depthFt,
    status
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError(lang === 'or' ? 'ଦୟାକରି ସଠିକ୍ ପୂର୍ଣ୍ଣ ନାମ ଲେଖନ୍ତୁ।' : 'Please enter a valid full name.');
      return;
    }
    if (!/^[+0-9\-\s]{7,24}$/.test(trimmedPhone)) {
      setFormError(
        lang === 'or' ? 'ଦୟାକରି ସଠିକ୍ ମୋବାଇଲ୍ ନମ୍ବର ଦିଅନ୍ତୁ।' : 'Please enter a valid mobile number.'
      );
      return;
    }

    setSubmitting(true);
    setSubmitState('idle');
    try {
      await addDoc(collection(db, 'inquiries'), {
        name: trimmedName,
        phone: trimmedPhone,
        plotNo: plot.plotNo,
        preferredDate: preferredDate.trim().slice(0, 40),
        message: message.trim().slice(0, 800),
        language: lang,
        createdAt: serverTimestamp(),
      });
      setSubmitState('success');
      setName('');
      setPhone('');
      setPreferredDate('');
      setMessage('');
    } catch (err) {
      setSubmitState('error');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'inquiries');
      } catch {
        // Logged by handleFirestoreError; keep user-friendly inline feedback visible
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Plot ${plot.plotNo} details`}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b1120] border border-slate-700/80 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-4 bg-[#0b1120] border-b border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className={`px-2 py-0.5 rounded border font-semibold ${STATUS_BADGE_STYLE[status]}`}>
                {STATUS_LABELS[status][lang]}
              </span>
              <span aria-hidden="true">·</span>
              <span>S.No. {plot.sno}</span>
              {plot.isCorner && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300 font-medium">{t.plotModal.cornerBadge}</span>
                </>
              )}
              {plot.isScheduleRef && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-medium">{t.plotModal.scheduleRefBadge}</span>
                </>
              )}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-1">
              {lang === 'or' ? `ପ୍ଲଟ୍ ନଂ ${plot.plotNo}` : `Plot No. ${plot.plotNo}`}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.plotModal.close}
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {plot.isScheduleRef && (
            <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed">
              {t.plotModal.scheduleRefDisclaimer}
            </div>
          )}

          {/* Proportional Architectural Plot Blueprint Diagram */}
          <div className="rounded-xl bg-[#070d1a] border border-slate-800 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                {FACING_LABELS[plot.facing][lang]}
              </span>
              <span className="font-mono tabular-nums">
                {plot.roadWidthFt} ft ({plot.roadWidthM} m) {t.plotModal.diagramRoadLabel}
              </span>
            </div>

            <svg viewBox="0 0 320 215" className="w-full h-44" role="img" aria-label="Plot blueprint diagram">
              {/* Plot rectangle */}
              <rect
                x={svgX}
                y={svgY}
                width={clampedW}
                height={clampedH}
                rx={3}
                fill={
                  status === 'available'
                    ? 'rgba(16, 185, 129, 0.16)'
                    : status === 'booked'
                    ? 'rgba(245, 158, 11, 0.16)'
                    : 'rgba(244, 63, 94, 0.16)'
                }
                stroke={
                  status === 'available'
                    ? '#34d399'
                    : status === 'booked'
                    ? '#fbbf24'
                    : '#fb7185'
                }
                strokeWidth="2"
                strokeDasharray={plot.isScheduleRef ? '6 4' : undefined}
              />

              {/* Inside label */}
              <text
                x="160"
                y={svgY + clampedH / 2 - 4}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="17"
                fontWeight="700"
              >
                {plot.plotNo}
              </text>
              <text
                x="160"
                y={svgY + clampedH / 2 + 15}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatNumber(plot.areaSqFt, 2)} sq.ft.
              </text>

              {/* Width dimension line (top) */}
              <line
                x1={svgX}
                y1={svgY - 12}
                x2={svgX + clampedW}
                y2={svgY - 12}
                stroke="#64748b"
                strokeWidth="1"
              />
              <text
                x="160"
                y={svgY - 18}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                ~{plot.widthFt} ft ({plot.widthM} m)
              </text>

              {/* Depth dimension line (right) */}
              <text
                x={svgX + clampedW + 10}
                y={svgY + clampedH / 2 + 4}
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                ~{plot.depthFt} ft
              </text>

              {/* Road frontage strip below */}
              <rect
                x={Math.max(16, svgX - 24)}
                y={svgY + clampedH + 10}
                width={Math.min(288, clampedW + 48)}
                height={24}
                rx={2}
                fill="#1e293b"
                stroke="#475569"
                strokeWidth="1"
              />
              <text
                x="160"
                y={svgY + clampedH + 26}
                textAnchor="middle"
                fill="#93c5fd"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="IBM Plex Mono, monospace"
              >
                {plot.roadWidthFt}&apos; WIDE ROAD ({plot.roadWidthM} m)
              </text>
            </svg>
          </div>

          {/* Specification Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">{t.plotModal.netArea} (Sq.Ft.)</div>
              <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                {formatNumber(plot.areaSqFt, 2)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">{t.plotModal.netArea} (m²)</div>
              <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                {formatNumber(plot.areaSqM, 2)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">{t.plotModal.netArea} (Sq.Yd.)</div>
              <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                {formatNumber(plot.areaSqYd, 2)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">{t.plotModal.dimensions}</div>
              <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                {plot.widthFt}′ × {plot.depthFt}′
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">{t.plotModal.dimensionsNote}</div>
            </div>
            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">{t.plotModal.roadWidth}</div>
              <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                {plot.roadWidthFt} ft ({plot.roadWidthM} m)
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-3">
              <div className="text-xs text-slate-400">{t.plotModal.permissibleBua}</div>
              <div className="font-mono font-semibold text-white mt-0.5 tabular-nums">
                {formatNumber(plot.permissibleBuaSqFt)} sq.ft.
              </div>
            </div>
          </div>

          {/* Estimated Value Callout */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-emerald-950/35 border border-emerald-500/30 p-4">
            <div>
              <div className="text-xs text-emerald-300/90">{t.plotModal.estValue}</div>
              <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
                {formatINRCompact(estValue, lang)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">{t.plotModal.rateLabel}</div>
              <div className="font-mono font-semibold text-emerald-300 tabular-nums mt-0.5">
                ₹{formatNumber(rate)} {t.plotModal.perSqFt}
              </div>
            </div>
          </div>

          {liveRecord?.notes && (
            <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 text-xs text-slate-300">
              <span className="text-slate-400 font-semibold">{t.plotModal.notesLabel}: </span>
              {liveRecord.notes}
            </div>
          )}

          {/* Direct Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              {t.plotModal.whatsappBtn}
              <ExternalLink className="w-3.5 h-3.5 opacity-75" />
            </a>
            <a
              href={`tel:${cleanPhoneForHref(settings.phoneNumber)}`}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-700 transition-colors"
            >
              <Phone className="w-4 h-4 text-emerald-400" />
              {t.plotModal.callBtn}
            </a>
          </div>

          {/* Expandable Callback / Site Visit Form */}
          <div className="border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-emerald-400/70 text-sm font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-emerald-400" />
              {t.plotModal.scheduleVisitBtn}
            </button>

            {showForm && (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3 bg-[#070d1a] border border-slate-800 rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">{t.plotModal.formName} *</label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">{t.plotModal.formPhone} *</label>
                    <input
                      type="tel"
                      required
                      maxLength={24}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 9XXXXXXXXX"
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">{t.plotModal.formDate}</label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">{t.plotModal.formMessage}</label>
                  <textarea
                    rows={2}
                    maxLength={800}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                {formError && (
                  <div className="flex items-center gap-2 text-xs text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {formError}
                  </div>
                )}
                {submitState === 'success' && (
                  <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {t.plotModal.leadSuccess}
                  </div>
                )}
                {submitState === 'error' && (
                  <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {t.plotModal.leadError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  {submitting ? t.plotModal.submitting : t.plotModal.submitLead}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
