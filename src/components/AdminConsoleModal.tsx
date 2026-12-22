import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isAuthorizedAdmin,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../firebase';
import { formatNumber, PLOTS } from '../data/layoutData';
import type {
  BuyerInquiry,
  Language,
  LivePlotRecord,
  PlotStatus,
  ProjectSettings,
} from '../types';
import { STATUS_LABELS, TRANSLATIONS } from '../i18n/translations';

interface AdminConsoleModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  inventoryMap: Record<string, LivePlotRecord>;
  settings: ProjectSettings;
  lang: Language;
}

export const AdminConsoleModal: React.FC<AdminConsoleModalProps> = ({
  open,
  onClose,
  user,
  inventoryMap,
  settings,
  lang,
}) => {
  const t = TRANSLATIONS[lang];
  const [activeTab, setActiveTab] = useState<'inventory' | 'inquiries' | 'settings'>('inventory');
  const [signingIn, setSigningIn] = useState(false);
  const signInLockRef = useRef(false);
  const [authError, setAuthError] = useState('');

  // Inventory tab state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlotStatus>('all');
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [busyPlot, setBusyPlot] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Inquiries tab state
  const [inquiries, setInquiries] = useState<BuyerInquiry[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);

  // Settings tab state
  const [projName, setProjName] = useState(settings.projectName);
  const [waNum, setWaNum] = useState(settings.whatsappNumber);
  const [phoneNum, setPhoneNum] = useState(settings.phoneNumber);
  const [defRate, setDefRate] = useState(String(settings.defaultRatePerSqFt));
  const [savingSettings, setSavingSettings] = useState(false);

  const isAdmin = isAuthorizedAdmin(user);

  useEffect(() => {
    setProjName(settings.projectName);
    setWaNum(settings.whatsappNumber);
    setPhoneNum(settings.phoneNumber);
    setDefRate(String(settings.defaultRatePerSqFt));
  }, [settings]);

  useEffect(() => {
    if (!open || !isAdmin || activeTab !== 'inquiries') return;
    let active = true;
    const loadLeads = async () => {
      setLoadingLeads(true);
      try {
        const q = query(
          collection(db, 'inquiries'),
          where('createdAt', '!=', null),
          orderBy('createdAt', 'desc'),
          limit(100)
        );
        const snap = await getDocs(q);
        if (!active) return;
        setInquiries(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BuyerInquiry, 'id'>),
          }))
        );
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'inquiries');
        } catch {
          // logged
        }
      } finally {
        if (active) setLoadingLeads(false);
      }
    };
    loadLeads();
    return () => {
      active = false;
    };
  }, [open, isAdmin, activeTab]);

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PLOTS.filter((p) => {
      const st = inventoryMap[p.plotNo]?.status || p.defaultStatus;
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q && !p.plotNo.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [inventoryMap, search, statusFilter]);

  if (!open) return null;

  const handleSignIn = async () => {
    if (signInLockRef.current) return;
    signInLockRef.current = true;
    setSigningIn(true);
    setAuthError('');
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
      signInLockRef.current = false;
    }
  };

  const handleUpdatePlot = async (
    plotNo: string,
    nextStatus: PlotStatus,
    nextRate?: number,
    notes?: string
  ) => {
    if (!user?.email) return;
    setBusyPlot(plotNo);
    setFeedback('');
    const current = inventoryMap[plotNo];
    const rateVal =
      typeof nextRate === 'number' && Number.isFinite(nextRate) && nextRate >= 0 && nextRate <= 1000000
        ? nextRate
        : current?.ratePerSqFt ?? settings.defaultRatePerSqFt;
    const notesVal = (notes ?? current?.notes ?? '').slice(0, 500);

    try {
      await setDoc(doc(db, 'plots', plotNo), {
        plotNo,
        status: nextStatus,
        ratePerSqFt: rateVal,
        notes: notesVal,
        updatedAt: serverTimestamp(),
        updatedBy: user.email,
      });
      setFeedback(`Plot ${plotNo} updated to ${STATUS_LABELS[nextStatus][lang]}.`);
    } catch (err) {
      setFeedback('Update failed — check permissions or network.');
      try {
        handleFirestoreError(err, OperationType.WRITE, `plots/${plotNo}`);
      } catch {
        // logged
      }
    } finally {
      setBusyPlot(null);
    }
  };

  const handleSeedAllPlots = async () => {
    if (!user?.email) return;
    setSeeding(true);
    setFeedback('');
    try {
      const batch = writeBatch(db);
      PLOTS.forEach((p) => {
        const existing = inventoryMap[p.plotNo];
        batch.set(doc(db, 'plots', p.plotNo), {
          plotNo: p.plotNo,
          status: existing?.status || p.defaultStatus,
          ratePerSqFt: existing?.ratePerSqFt ?? settings.defaultRatePerSqFt,
          notes: existing?.notes ?? '',
          updatedAt: serverTimestamp(),
          updatedBy: user.email,
        });
      });
      await batch.commit();
      setFeedback('All 36 plots synced to Firestore.');
    } catch (err) {
      setFeedback('Failed to sync plots.');
      try {
        handleFirestoreError(err, OperationType.WRITE, 'plots');
      } catch {
        // logged
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'inquiries', id));
      setInquiries((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `inquiries/${id}`);
      } catch {
        // logged
      }
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setSavingSettings(true);
    setFeedback('');
    const numericRate = Math.max(0, Math.min(1000000, Number(defRate) || settings.defaultRatePerSqFt));
    try {
      await setDoc(doc(db, 'settings', 'main'), {
        projectName: projName.trim().slice(0, 120) || 'Dewada Green',
        whatsappNumber: waNum.trim().slice(0, 24),
        phoneNumber: phoneNum.trim().slice(0, 24),
        defaultRatePerSqFt: numericRate,
        updatedAt: serverTimestamp(),
        updatedBy: user.email,
      });
      setFeedback(t.admin.settingsSaved);
    } catch (err) {
      setFeedback('Could not save settings.');
      try {
        handleFirestoreError(err, OperationType.WRITE, 'settings/main');
      } catch {
        // logged
      }
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0b1120] border border-slate-700/80 text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#070d1a] border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                {t.admin.title}
              </h2>
              <p className="text-xs text-slate-400">{t.admin.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => signOutAdmin()}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t.admin.signOut}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate */}
        {!user ? (
          <div className="p-10 text-center max-w-md mx-auto space-y-4">
            <h3 className="font-display text-xl font-bold text-white">{t.admin.signInTitle}</h3>
            <p className="text-sm text-slate-400 leading-relaxed">{t.admin.signInDesc}</p>
            <div className="text-xs font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
              Admin: {PRIMARY_ADMIN_EMAIL}
            </div>
            {authError && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
                {authError}
              </div>
            )}
            <button
              type="button"
              disabled={signingIn}
              onClick={handleSignIn}
              className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              {signingIn ? t.admin.signingIn : t.admin.signInBtn}
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="p-10 text-center max-w-md mx-auto space-y-3">
            <h3 className="font-display text-xl font-bold text-rose-300">
              {t.admin.unauthorizedTitle}
            </h3>
            <p className="text-sm text-slate-400">{t.admin.unauthorizedDesc}</p>
            <p className="text-xs font-mono text-slate-300">{user.email}</p>
            <button
              type="button"
              onClick={() => signOutAdmin()}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
            >
              {t.admin.signOut}
            </button>
          </div>
        ) : (
          <>
            {/* Admin Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-slate-900/60 border-b border-slate-800">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                {(
                  [
                    { key: 'inventory', label: t.admin.tabInventory },
                    { key: 'inquiries', label: t.admin.tabInquiries },
                    { key: 'settings', label: t.admin.tabSettings },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.key);
                      setFeedback('');
                    }}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === tab.key
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="text-xs font-mono text-slate-400">{user.email}</div>
            </div>

            {feedback && (
              <div className="mx-6 mt-4 flex items-center gap-2 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                {feedback}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'inventory' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder={t.schedule.searchPlaceholder}
                          className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400 w-44"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                        {(['all', 'available', 'booked', 'sold'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`px-2.5 py-1 rounded text-xs cursor-pointer ${
                              statusFilter === st
                                ? 'bg-emerald-500 text-slate-950 font-semibold'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {st === 'all' ? t.schedule.all : STATUS_LABELS[st][lang]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedAllPlots}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
                      {seeding ? t.admin.seeding : t.admin.seedBtn}
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Plot</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Sq.Ft.</th>
                          <th className="px-3 py-2.5 font-semibold">Rate (₹ / sq.ft.)</th>
                          <th className="px-3 py-2.5 font-semibold">Live Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {filteredPlots.map((p) => {
                          const live = inventoryMap[p.plotNo];
                          const status = live?.status || p.defaultStatus;
                          const currentRate = live?.ratePerSqFt ?? settings.defaultRatePerSqFt;
                          const draftRate = rateDrafts[p.plotNo] ?? String(currentRate);
                          const isBusy = busyPlot === p.plotNo;

                          return (
                            <tr key={p.plotNo} className="hover:bg-slate-900/50">
                              <td className="px-3 py-2.5 font-display font-semibold text-white">
                                {p.plotNo}
                                {p.isScheduleRef && (
                                  <span className="ml-1 text-[10px] text-sky-400 font-mono">ref</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono tabular-nums text-right text-slate-300">
                                {formatNumber(p.areaSqFt, 2)}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    max={1000000}
                                    value={draftRate}
                                    onChange={(e) =>
                                      setRateDrafts((prev) => ({ ...prev, [p.plotNo]: e.target.value }))
                                    }
                                    className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-white text-xs tabular-nums focus:outline-none focus:border-emerald-400"
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleUpdatePlot(p.plotNo, status, Number(draftRate) || currentRate)
                                    }
                                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer disabled:opacity-40"
                                  >
                                    {t.admin.saveRate}
                                  </button>
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-1">
                                  {(['available', 'booked', 'sold'] as PlotStatus[]).map((btnSt) => (
                                    <button
                                      key={btnSt}
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleUpdatePlot(p.plotNo, btnSt, Number(draftRate) || currentRate)
                                      }
                                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                                        status === btnSt
                                          ? btnSt === 'available'
                                            ? 'bg-emerald-500 text-slate-950'
                                            : btnSt === 'booked'
                                            ? 'bg-amber-500 text-slate-950'
                                            : 'bg-rose-500 text-white'
                                          : 'bg-slate-800 text-slate-400 hover:text-white'
                                      }`}
                                    >
                                      {STATUS_LABELS[btnSt][lang]}
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'inquiries' && (
                <div className="space-y-3">
                  {loadingLeads ? (
                    <div className="py-10 text-center text-sm text-slate-400">Loading inquiries...</div>
                  ) : inquiries.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-400">{t.admin.noLeads}</div>
                  ) : (
                    inquiries.map((lead) => (
                      <div
                        key={lead.id}
                        className="flex flex-wrap items-start justify-between gap-4 p-4 rounded-xl bg-slate-900 border border-slate-800"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="font-display font-semibold text-sm text-white">
                              {lead.name}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-emerald-400">Plot {lead.plotNo}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-200">{lead.phone}</span>
                          </div>
                          {lead.preferredDate && (
                            <div className="text-xs text-slate-400">
                              Preferred Visit: <span className="font-mono text-slate-200">{lead.preferredDate}</span>
                            </div>
                          )}
                          {lead.message && <p className="text-xs text-slate-300 mt-1">{lead.message}</p>}
                        </div>
                        {lead.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead.id!)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {t.admin.deleteLead}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'settings' && (
                <form onSubmit={handleSaveSettings} className="max-w-lg space-y-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      {t.admin.projectNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={projName}
                      onChange={(e) => setProjName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      {t.admin.whatsappLabel}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={waNum}
                      onChange={(e) => setWaNum(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      {t.admin.phoneLabel}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={phoneNum}
                      onChange={(e) => setPhoneNum(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      {t.admin.defaultRateLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      required
                      value={defRate}
                      onChange={(e) => setDefRate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
                  >
                    {savingSettings ? '...' : t.admin.saveSettings}
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
