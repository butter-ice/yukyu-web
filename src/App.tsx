import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CalendarCheck2, CalendarPlus } from 'lucide-react';
import {
  AppSettings,
  CompanyCalendarDay,
  FfEditionId,
  HistoryRecord,
  HolidayWorkUnit,
  LeaveRecordType,
  ParsedBackupData,
  ThemeStyleId,
} from './types';
import { resolveThemeTokens } from './themes/themeTokens';
import { buildBackupJson, parseAndValidateBackup } from './utils/backup';
import {
  buildCompanyCalendarIcs,
  buildGoogleCalendarUrl,
  buildMonthlyRecordsIcs,
  parseCompanyCalendarIcs,
  triggerTextFileDownload,
} from './utils/calendarSync';
import {
  loadCalendarCollapsed,
  loadCompanyCalendarDays,
  loadIcsKeywords,
  removeCompanyCalendarDates,
  saveCalendarCollapsed,
  saveCompanyCalendarDays,
  saveIcsKeywords,
  upsertCompanyCalendarDays,
} from './utils/companyCalendar';
import {
  calculateEarlyLeaveDeduction,
  calculateHolidayWorkMinutes,
  calculateLateDeduction,
  calculateOutingDeduction,
  getTodayIso,
  PAID_LEAVE_TIME_PRESETS,
} from './utils/dateTime';
import {
  clearWallpaperDataUrl,
  deleteHistoryRecord,
  insertHistoryRecord,
  loadAllHistory,
  loadSettings,
  loadWallpaperDataUrl,
  replaceAllData,
  resizeImageFileToJpegDataUrl,
  saveSettings,
  saveWallpaperDataUrl,
  updateHistoryRecord,
} from './utils/db';
import {
  applyDeltaToSettings,
  applyHistoryEditLogic,
  buildManualRegisterMessage,
  checkAndApplyAutoRenewal,
  computeCompLeaveBalance,
  computeConsumptionDelta,
  computeYearlySummary,
  createDefaultSettings,
  getClosingPeriodForDate,
  performQuickStampLogic,
  reverseEntryFromSettings,
  sortHistoryRecords,
} from './utils/leaveLogic';
import { CompactMonthCalendar } from './components/CompactMonthCalendar';
import { DashboardHeroCard } from './components/DashboardHeroCard';
import {
  DatePickerModal,
  DeleteConfirmDialog,
  RecordTimeEditDialog,
  RestoreConfirmDialog,
  RestoreErrorDialog,
  TimePickerModal,
} from './components/Dialogs';
import { HistorySection } from './components/HistorySection';
import { MainHeaderBar } from './components/MainHeaderBar';
import { MonthlyClosingView } from './components/MonthlyClosingView';
import { OfflineIndicator } from './components/PWAInstallBanner';
import { QuickInputCard } from './components/QuickInputCard';
import { QuickStampCard } from './components/QuickStampCard';
import { SettingsScreen } from './components/SettingsScreen';
import {
  BackgroundLayerStack,
  MgaStageLightParticlesOverlay,
} from './components/ThemeCanvasLayers';

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [previewDarkness, setPreviewDarkness] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<'record' | 'monthly'>('record');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [companyCalendarDays, setCompanyCalendarDays] = useState<CompanyCalendarDay[]>(() =>
    loadCompanyCalendarDays(),
  );
  const [calendarCollapsed, setCalendarCollapsed] = useState<boolean>(() =>
    loadCalendarCollapsed(),
  );
  const [icsKeywords, setIcsKeywords] = useState(() => loadIcsKeywords());
  const [osDark, setOsDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  // Dialog states
  const [editingRecord, setEditingRecord] = useState<HistoryRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<HistoryRecord | null>(null);
  const [pendingBackup, setPendingBackup] = useState<ParsedBackupData | null>(null);
  const [restoreErrorOpen, setRestoreErrorOpen] = useState(false);

  const [datePickerState, setDatePickerState] = useState<{
    open: boolean;
    date: string;
    onSelect: ((d: string) => void) | null;
  }>({ open: false, date: getTodayIso(), onSelect: null });

  const [timePickerState, setTimePickerState] = useState<{
    open: boolean;
    title: string;
    time: string;
    onSelect: ((t: string) => void) | null;
  }>({ open: false, title: '時刻を選択', time: '09:00', onSelect: null });

  // Snackbar & MGA celebration
  const [snackbar, setSnackbar] = useState<{
    text: string;
    isError?: boolean;
    gcalUrl?: string;
    id: number;
  } | null>(null);
  const snackbarTimerRef = useRef<number | null>(null);
  const [mgaBurstKey, setMgaBurstKey] = useState(0);

  const showSnackbar = useCallback((text: string, isError = false, gcalUrl?: string) => {
    if (snackbarTimerRef.current) {
      window.clearTimeout(snackbarTimerRef.current);
    }
    setSnackbar({ text, isError, gcalUrl, id: Date.now() });
    snackbarTimerRef.current = window.setTimeout(
      () => {
        setSnackbar(null);
      },
      gcalUrl ? 6200 : 3600,
    );
  }, []);

  // OS Dark mode listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setOsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Auto-renewal runner
  const runAutoRenewalCheck = useCallback(
    async (currentSettings: AppSettings) => {
      const result = checkAndApplyAutoRenewal(currentSettings, getTodayIso());
      if (result.updated && result.newRecord) {
        await saveSettings(result.newSettings);
        const inserted = await insertHistoryRecord(result.newRecord);
        setSettings(result.newSettings);
        setHistory((prev) => sortHistoryRecords([inserted, ...prev]));
        if (result.snackbarMessage) {
          showSnackbar(result.snackbarMessage);
        }
        return true;
      }
      return false;
    },
    [showSnackbar],
  );

  // Initial load from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      const [s, h, wp] = await Promise.all([
        loadSettings(),
        loadAllHistory(),
        loadWallpaperDataUrl(),
      ]);
      if (!active) return;
      setSettings(s);
      setHistory(sortHistoryRecords(h));
      setWallpaperUrl(wp);
      setLoaded(true);
      await runAutoRenewalCheck(s);
    })();
    return () => {
      active = false;
    };
  }, [runAutoRenewalCheck]);

  // Foreground visibility check for auto-renewal
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(() => {
    if (!loaded) return;
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void runAutoRenewalCheck(settingsRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [loaded, runAutoRenewalCheck]);

  const effectiveDarkness = previewDarkness ?? settings.wallpaperDarkness;
  const tokens = useMemo(
    () =>
      resolveThemeTokens(
        settings.themeStyle,
        settings.ffEdition,
        settings.useCustomWallpaper,
        Boolean(wallpaperUrl),
        osDark,
      ),
    [
      settings.themeStyle,
      settings.ffEdition,
      settings.useCustomWallpaper,
      wallpaperUrl,
      osDark,
    ],
  );

  // Sync theme-color meta tag for iOS/browser status bar
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', tokens.background);
    }
    document.documentElement.classList.toggle('dark', tokens.isDarkTheme);
  }, [tokens.background, tokens.isDarkTheme]);

  const currentYear = new Date().getFullYear();
  const yearlySummary = useMemo(
    () => computeYearlySummary(history, currentYear),
    [history, currentYear],
  );
  const compLeaveBalance = useMemo(
    () => computeCompLeaveBalance(settings, history),
    [settings, history],
  );

  // Company calendar handlers
  const handleToggleCalendarCollapsed = useCallback(() => {
    setCalendarCollapsed((prev) => {
      const next = !prev;
      saveCalendarCollapsed(next);
      return next;
    });
  }, []);

  const handleUpsertCompanyCalendarDays = useCallback((days: CompanyCalendarDay[]) => {
    setCompanyCalendarDays((prev) => {
      const next = upsertCompanyCalendarDays(prev, days, false);
      saveCompanyCalendarDays(next);
      return next;
    });
  }, []);

  const handleRemoveCompanyCalendarDates = useCallback((dates: string[]) => {
    setCompanyCalendarDays((prev) => {
      const next = removeCompanyCalendarDates(prev, dates);
      saveCompanyCalendarDays(next);
      return next;
    });
  }, []);

  const handleUpdateCompanyCalendarGroupLabel = useCallback(
    (dates: string[], newLabel: string) => {
      const targetSet = new Set(dates);
      setCompanyCalendarDays((prev) => {
        const next = prev.map((d) =>
          targetSet.has(d.date) ? { ...d, label: newLabel } : d,
        );
        saveCompanyCalendarDays(next);
        return next;
      });
    },
    [],
  );

  const handleChangeIcsKeywords = useCallback((workKeywords: string, holidayKeywords: string) => {
    setIcsKeywords({ workKeywords, holidayKeywords });
    saveIcsKeywords(workKeywords, holidayKeywords);
  }, []);

  // Manual register handler
  const handleRegister = useCallback(
    (params: {
      date: string;
      type: LeaveRecordType;
      startTime: string;
      endTime: string;
      memo: string;
      grantCompLeave?: boolean;
      holidayWorkUnit?: HolidayWorkUnit;
      holidayWorkMinutes?: number;
    }): boolean => {
      const {
        date,
        type,
        startTime,
        endTime,
        memo,
        grantCompLeave,
        holidayWorkUnit,
        holidayWorkMinutes,
      } = params;
      const deltaRes = computeConsumptionDelta(
        settings.remainingFullDays,
        settings.remaining35Count,
        settings.remaining45Count,
        type,
        'create',
      );
      if (!deltaRes.ok) {
        showSnackbar(deltaRes.error, true);
        return false;
      }

      let recTime = '';
      let recEnd = '';
      let deduction = 0;
      let resolvedGrantComp: boolean | undefined = undefined;
      let resolvedHwUnit: HolidayWorkUnit | undefined = undefined;
      let resolvedHwMinutes: number | undefined = undefined;

      if (type === 'OUTING_PAIRED') {
        recTime = startTime;
        recEnd = endTime;
        deduction = calculateOutingDeduction(startTime, endTime);
      } else if (type === 'LATE') {
        recTime = startTime;
        deduction = calculateLateDeduction(startTime);
      } else if (type === 'EARLY_LEAVE') {
        recTime = startTime;
        deduction = calculateEarlyLeaveDeduction(startTime);
      } else if (type === 'FULL_DAY') {
        recTime = startTime || PAID_LEAVE_TIME_PRESETS.FULL_DAY.start;
        recEnd = endTime || PAID_LEAVE_TIME_PRESETS.FULL_DAY.end;
      } else if (type === 'HOURS_3_5' || type === 'HOURS_4_5') {
        recTime = startTime;
        recEnd = endTime;
      } else if (type === 'HOLIDAY_WORK') {
        recTime = startTime;
        recEnd = endTime;
        resolvedHwUnit = holidayWorkUnit ?? 'FULL_DAY';
        resolvedHwMinutes =
          typeof holidayWorkMinutes === 'number'
            ? holidayWorkMinutes
            : calculateHolidayWorkMinutes(startTime, endTime);
        resolvedGrantComp =
          typeof grantCompLeave === 'boolean' ? grantCompLeave : resolvedHwMinutes >= 480;
      } else if (type === 'COMP_LEAVE') {
        recTime = PAID_LEAVE_TIME_PRESETS.COMP_LEAVE.start;
        recEnd = PAID_LEAVE_TIME_PRESETS.COMP_LEAVE.end;
      }

      const nextSettings = applyDeltaToSettings(
        settings,
        deltaRes.deltaFullDays,
        deltaRes.delta35Count,
        deltaRes.delta45Count,
      );

      const newRec: Omit<HistoryRecord, 'id'> = {
        recordDate: date,
        recordTime: recTime,
        endTime: recEnd,
        deductionMinutes: deduction,
        type,
        deltaFullDays: deltaRes.deltaFullDays,
        delta35Count: deltaRes.delta35Count,
        delta45Count: deltaRes.delta45Count,
        memo: memo.trim(),
        createdAt: Date.now(),
        ...(resolvedGrantComp !== undefined ? { grantCompLeave: resolvedGrantComp } : {}),
        ...(resolvedHwUnit !== undefined ? { holidayWorkUnit: resolvedHwUnit } : {}),
        ...(resolvedHwMinutes !== undefined ? { holidayWorkMinutes: resolvedHwMinutes } : {}),
      };

      const isMga = settings.themeStyle === 'MRS_GREEN_APPLE';
      const msg = buildManualRegisterMessage(
        type,
        deltaRes,
        recTime,
        recEnd,
        deduction,
        isMga,
        {
          grantCompLeave: resolvedGrantComp,
          holidayWorkMinutes: resolvedHwMinutes,
        },
      );

      const previewGcalUrl = buildGoogleCalendarUrl({ ...newRec, id: 0 });

      setSettings(nextSettings);
      void saveSettings(nextSettings);
      void insertHistoryRecord(newRec).then((inserted) => {
        setHistory((prev) => sortHistoryRecords([inserted, ...prev]));
      });

      if (isMga) setMgaBurstKey((k) => k + 1);
      showSnackbar(msg, false, previewGcalUrl);
      return true;
    },
    [settings, showSnackbar],
  );

  // Quick Stamp handler
  const handleQuickStamp = useCallback(
    (action: 'OUTING_OUT' | 'OUTING_RETURN' | 'LATE' | 'EARLY_LEAVE') => {
      const isMga = settings.themeStyle === 'MRS_GREEN_APPLE';
      const res = performQuickStampLogic(action, history, isMga);
      if (res.mode === 'update') {
        const updated = res.record as HistoryRecord;
        setHistory((prev) =>
          sortHistoryRecords(prev.map((h) => (h.id === updated.id ? updated : h))),
        );
        void updateHistoryRecord(updated);
        if (isMga) setMgaBurstKey((k) => k + 1);
        showSnackbar(res.message, false, buildGoogleCalendarUrl(updated));
      } else {
        const insertedPayload = res.record as Omit<HistoryRecord, 'id'>;
        void insertHistoryRecord(insertedPayload).then((inserted) => {
          setHistory((prev) => sortHistoryRecords([inserted, ...prev]));
        });
        if (isMga) setMgaBurstKey((k) => k + 1);
        showSnackbar(res.message, false, buildGoogleCalendarUrl({ ...insertedPayload, id: 0 }));
      }
    },
    [history, settings.themeStyle, showSnackbar],
  );

  // Edit record handler
  const handleSaveEdit = useCallback(
    (
      existing: HistoryRecord,
      params: {
        newDate: string;
        newType: LeaveRecordType;
        newStartTime: string;
        newEndTime: string;
        newMemo: string;
        newGrantCompLeave?: boolean;
        newHolidayWorkUnit?: HolidayWorkUnit;
      },
    ) => {
      const res = applyHistoryEditLogic(existing, settings, params);
      if (!res.ok) {
        showSnackbar(res.error, true);
        return;
      }
      setSettings(res.updatedSettings);
      setHistory((prev) =>
        sortHistoryRecords(
          prev.map((h) => (h.id === res.updatedRecord.id ? res.updatedRecord : h)),
        ),
      );
      void saveSettings(res.updatedSettings);
      void updateHistoryRecord(res.updatedRecord);
      setEditingRecord(null);
      showSnackbar('履歴を更新しました');
    },
    [settings, showSnackbar],
  );

  // Delete record handler
  const handleConfirmDelete = useCallback(
    (record: HistoryRecord) => {
      const nextSettings = reverseEntryFromSettings(settings, record);
      setSettings(nextSettings);
      setHistory((prev) => prev.filter((h) => h.id !== record.id));
      void saveSettings(nextSettings);
      void deleteHistoryRecord(record.id);
      setDeletingRecord(null);
      showSnackbar('履歴を削除し、残数を復元しました');
    },
    [settings, showSnackbar],
  );

  // Settings handlers
  const handleSaveRemaining = useCallback(
    (full: number, c35: number, c45: number, initialComp: number) => {
      const next: AppSettings = {
        ...settings,
        remainingFullDays: full,
        remaining35Count: c35,
        remaining45Count: c45,
        initialCompLeaveDays: initialComp,
      };
      setSettings(next);
      void saveSettings(next);
      showSnackbar(
        `残数を更新しました（1日:${full} / 3.5H:${c35} / 4.5H:${c45} / 代休初期:${initialComp}）`,
      );
    },
    [settings, showSnackbar],
  );

  const handleSaveAutoRenew = useCallback(
    async (params: {
      renewMonth: number;
      renewDay: number;
      grantFull: number;
      grant35: number;
      grant45: number;
      triggerNow: boolean;
    }) => {
      const yr = new Date().getFullYear();
      const next: AppSettings = {
        ...settings,
        renewMonth: params.renewMonth,
        renewDay: params.renewDay,
        renewGrantFullDays: params.grantFull,
        renewGrant35Count: params.grant35,
        renewGrant45Count: params.grant45,
        lastAutoRenewYear: params.triggerNow ? yr - 1 : settings.lastAutoRenewYear,
      };
      setSettings(next);
      await saveSettings(next);
      const renewed = await runAutoRenewalCheck(next);
      if (!renewed) {
        showSnackbar('自動更新設定を保存しました');
      }
    },
    [settings, runAutoRenewalCheck, showSnackbar],
  );

  const handleSelectTheme = useCallback(
    (themeStyle: ThemeStyleId) => {
      const next = { ...settings, themeStyle };
      setSettings(next);
      void saveSettings(next);
    },
    [settings],
  );

  const handleSelectFfEdition = useCallback(
    (ffEdition: FfEditionId) => {
      const next = { ...settings, ffEdition };
      setSettings(next);
      void saveSettings(next);
    },
    [settings],
  );

  const handleToggleCustomWallpaper = useCallback(
    (enabled: boolean) => {
      const next = { ...settings, useCustomWallpaper: enabled };
      setSettings(next);
      void saveSettings(next);
    },
    [settings],
  );

  const handlePickWallpaperFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await resizeImageFileToJpegDataUrl(file, 1920, 0.88);
        await saveWallpaperDataUrl(dataUrl);
        setWallpaperUrl(dataUrl);
        const next: AppSettings = {
          ...settings,
          useCustomWallpaper: true,
          wallpaperUpdatedAt: Date.now(),
        };
        setSettings(next);
        await saveSettings(next);
        showSnackbar('カスタム壁紙を設定しました');
      } catch {
        showSnackbar('画像の読み込みに失敗しました', true);
      }
    },
    [settings, showSnackbar],
  );

  const handleCommitWallpaperDarkness = useCallback(
    (darkness: number) => {
      setPreviewDarkness(null);
      const clamped = Math.max(0, Math.min(0.8, darkness));
      const next = { ...settings, wallpaperDarkness: clamped };
      setSettings(next);
      void saveSettings(next);
    },
    [settings],
  );

  const handleClearWallpaper = useCallback(async () => {
    await clearWallpaperDataUrl();
    setWallpaperUrl(null);
    setPreviewDarkness(null);
    const next: AppSettings = {
      ...settings,
      useCustomWallpaper: false,
      wallpaperUpdatedAt: Date.now(),
    };
    setSettings(next);
    await saveSettings(next);
    showSnackbar('カスタム壁紙をクリアしました');
  }, [settings, showSnackbar]);

  const handleExportBackup = useCallback(() => {
    const { filename, jsonString } = buildBackupJson(
      settings,
      history,
      companyCalendarDays,
      calendarCollapsed,
    );
    triggerTextFileDownload(filename, jsonString, 'application/json;charset=utf-8');
    showSnackbar(`バックアップを書き出しました（${filename}）`);
  }, [settings, history, companyCalendarDays, calendarCollapsed, showSnackbar]);

  const handleImportBackupFile = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      if (!parsed) {
        setRestoreErrorOpen(true);
        return;
      }
      setPendingBackup(parsed);
    } catch {
      setRestoreErrorOpen(true);
    }
  }, []);

  const handleConfirmRestore = useCallback(
    async (backup: ParsedBackupData) => {
      const restoredHistory = await replaceAllData(backup.settings, backup.history);
      setSettings(backup.settings);
      setHistory(restoredHistory);
      setCompanyCalendarDays(backup.companyCalendarDays);
      saveCompanyCalendarDays(backup.companyCalendarDays);
      setCalendarCollapsed(backup.calendarCollapsed);
      saveCalendarCollapsed(backup.calendarCollapsed);
      setPendingBackup(null);
      showSnackbar('バックアップからデータを復元しました');
    },
    [showSnackbar],
  );

  // Calendar .ics handlers
  const handleExportMonthlyIcs = useCallback(() => {
    const period = getClosingPeriodForDate(getTodayIso());
    const { filename, content } = buildMonthlyRecordsIcs(history, period);
    triggerTextFileDownload(filename, content, 'text/calendar;charset=utf-8');
    showSnackbar(`${period.year}年${period.month}月度の記録を書き出しました（${filename}）`);
  }, [history, showSnackbar]);

  const handleExportCompanyCalendarIcs = useCallback(() => {
    if (companyCalendarDays.length === 0) {
      showSnackbar('書き出す会社カレンダー設定がありません', true);
      return;
    }
    const { filename, content } = buildCompanyCalendarIcs(companyCalendarDays);
    triggerTextFileDownload(filename, content, 'text/calendar;charset=utf-8');
    showSnackbar(`会社カレンダーを書き出しました（${filename}）`);
  }, [companyCalendarDays, showSnackbar]);

  const handleImportCompanyCalendarIcsFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const result = parseCompanyCalendarIcs(text, companyCalendarDays, {
          work: icsKeywords.workKeywords.split(','),
          holiday: icsKeywords.holidayKeywords.split(','),
        });
        setCompanyCalendarDays(result.updated);
        saveCompanyCalendarDays(result.updated);
        showSnackbar(
          `.ics を読み込みました（反映: ${result.addedCount}日分 / スキップ: ${result.skippedCount}件）`,
        );
      } catch {
        showSnackbar('.ics ファイルの読み込みに失敗しました', true);
      }
    },
    [companyCalendarDays, icsKeywords, showSnackbar],
  );

  const openDatePicker = useCallback(
    (currentDate: string, onSelect: (next: string) => void) => {
      setDatePickerState({ open: true, date: currentDate, onSelect });
    },
    [],
  );

  const openTimePicker = useCallback(
    (title: string, currentTime: string, onSelect: (next: string) => void) => {
      setTimePickerState({ open: true, title, time: currentTime, onSelect });
    },
    [],
  );

  return (
    <div
      className="relative min-h-screen w-full"
      style={{
        fontFamily: tokens.fontFamily,
        letterSpacing: tokens.letterSpacing,
        color: tokens.textPrimary,
      }}
    >
      {/* Background Layers 1 & 2 */}
      <BackgroundLayerStack
        tokens={tokens}
        wallpaperUrl={wallpaperUrl}
        wallpaperDarkness={effectiveDarkness}
      />

      {/* Foreground Layer 3 */}
      <div className="relative z-10 min-h-screen">
        {isSettingsOpen ? (
          <SettingsScreen
            settings={settings}
            compLeaveBalance={compLeaveBalance}
            companyCalendarDays={companyCalendarDays}
            icsWorkKeywords={icsKeywords.workKeywords}
            icsHolidayKeywords={icsKeywords.holidayKeywords}
            wallpaperUrl={wallpaperUrl}
            tokens={tokens}
            onBack={() => setIsSettingsOpen(false)}
            onSaveRemaining={handleSaveRemaining}
            onSaveAutoRenew={handleSaveAutoRenew}
            onSelectTheme={handleSelectTheme}
            onSelectFfEdition={handleSelectFfEdition}
            onToggleCustomWallpaper={handleToggleCustomWallpaper}
            onPickWallpaperFile={handlePickWallpaperFile}
            onPreviewWallpaperDarkness={setPreviewDarkness}
            onCommitWallpaperDarkness={handleCommitWallpaperDarkness}
            onClearWallpaper={handleClearWallpaper}
            onExportBackup={handleExportBackup}
            onImportBackupFile={handleImportBackupFile}
            onUpsertCompanyCalendarDays={handleUpsertCompanyCalendarDays}
            onRemoveCompanyCalendarDates={handleRemoveCompanyCalendarDates}
            onUpdateCompanyCalendarGroupLabel={handleUpdateCompanyCalendarGroupLabel}
            onExportMonthlyIcs={handleExportMonthlyIcs}
            onExportCompanyCalendarIcs={handleExportCompanyCalendarIcs}
            onImportCompanyCalendarIcsFile={handleImportCompanyCalendarIcsFile}
            onChangeIcsKeywords={handleChangeIcsKeywords}
            onNotify={showSnackbar}
          />
        ) : (
          <div className="flex min-h-screen flex-col min-[840px]:flex-row">
            {/* Desktop/Tablet Left NavigationRail (>= 840px) */}
            <aside
              className="hidden min-[840px]:flex w-20 shrink-0 flex-col items-center gap-3 border-r pt-6 backdrop-blur-md"
              style={{
                backgroundColor: tokens.navBarBackground,
                borderColor: tokens.outline,
              }}
            >
              <button
                type="button"
                onClick={() => setActiveTab('record')}
                className="flex min-h-[56px] w-16 flex-col items-center justify-center gap-1 transition"
                style={{
                  backgroundColor:
                    activeTab === 'record' ? tokens.primaryContainer : 'transparent',
                  color: activeTab === 'record' ? tokens.primary : tokens.textSecondary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <CalendarCheck2 className="h-5 w-5" />
                <span className="text-[11px] font-bold">記録</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('monthly')}
                className="flex min-h-[56px] w-16 flex-col items-center justify-center gap-1 transition"
                style={{
                  backgroundColor:
                    activeTab === 'monthly' ? tokens.primaryContainer : 'transparent',
                  color: activeTab === 'monthly' ? tokens.primary : tokens.textSecondary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <BarChart3 className="h-5 w-5" />
                <span className="text-[11px] font-bold">月次</span>
              </button>
            </aside>

            {/* Main Content Column */}
            <div className="flex min-w-0 flex-1 flex-col">
              <MainHeaderBar
                activeTab={activeTab}
                tokens={tokens}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />

              <main className="mx-auto w-full flex-1 px-4 pb-24 pt-2 min-[840px]:pb-8">
                {activeTab === 'record' ? (
                  <div className="mx-auto w-full max-w-[600px] space-y-4 min-[840px]:grid min-[840px]:max-w-[1120px] min-[840px]:grid-cols-12 min-[840px]:items-start min-[840px]:gap-5 min-[840px]:space-y-0">
                    {/* Left Column */}
                    <div className="space-y-4 min-[840px]:col-span-6">
                      <DashboardHeroCard
                        settings={settings}
                        yearly={yearlySummary}
                        compLeaveBalance={compLeaveBalance}
                        tokens={tokens}
                      />
                      <QuickStampCard
                        history={history}
                        tokens={tokens}
                        onQuickStamp={handleQuickStamp}
                      />
                      <CompactMonthCalendar
                        selectedDate={selectedDate}
                        onSelectDate={setSelectedDate}
                        companyCalendarDays={companyCalendarDays}
                        history={history}
                        collapsed={calendarCollapsed}
                        onToggleCollapsed={handleToggleCalendarCollapsed}
                        onUpsertCalendarDays={handleUpsertCompanyCalendarDays}
                        onRemoveCalendarDates={handleRemoveCompanyCalendarDates}
                        onNotify={showSnackbar}
                        tokens={tokens}
                      />
                      <QuickInputCard
                        settings={settings}
                        compLeaveBalance={compLeaveBalance}
                        selectedDate={selectedDate}
                        onChangeSelectedDate={setSelectedDate}
                        tokens={tokens}
                        onRegister={handleRegister}
                        onOpenDatePicker={openDatePicker}
                        onOpenTimePicker={openTimePicker}
                      />
                    </div>

                    {/* Right Column */}
                    <div className="min-[840px]:col-span-6">
                      <HistorySection
                        title="履歴一覧"
                        records={history}
                        tokens={tokens}
                        onEdit={setEditingRecord}
                        onDelete={setDeletingRecord}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mx-auto w-full max-w-[600px] min-[840px]:max-w-[760px]">
                    <MonthlyClosingView
                      history={history}
                      tokens={tokens}
                      onEdit={setEditingRecord}
                      onDelete={setDeletingRecord}
                    />
                  </div>
                )}
              </main>
            </div>

            {/* Mobile Bottom Navigation Bar (< 840px) */}
            <nav
              className="fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md min-[840px]:hidden"
              style={{
                backgroundColor: tokens.navBarBackground,
                borderColor: tokens.outline,
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              }}
            >
              <div className="mx-auto grid h-16 max-w-[600px] grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('record')}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition"
                  style={{
                    color: activeTab === 'record' ? tokens.primary : tokens.textSecondary,
                  }}
                >
                  <CalendarCheck2 className="h-5 w-5" />
                  <span className="text-[11px] font-bold">打刻・記録</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('monthly')}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition"
                  style={{
                    color: activeTab === 'monthly' ? tokens.primary : tokens.textSecondary,
                  }}
                >
                  <BarChart3 className="h-5 w-5" />
                  <span className="text-[11px] font-bold">月次まとめ</span>
                </button>
              </div>
            </nav>
          </div>
        )}
      </div>

      {/* MGA Celebration Particles Overlay */}
      <MgaStageLightParticlesOverlay burstKey={mgaBurstKey} />

      {/* Offline Indicator */}
      <OfflineIndicator />

      {/* Snackbar Notification */}
      {snackbar && (
        <div
          key={snackbar.id}
          className="animate-snackbar fixed left-4 right-4 z-50 mx-auto flex max-w-md flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs font-bold shadow-2xl"
          style={{
            bottom: isSettingsOpen
              ? 'max(20px, env(safe-area-inset-bottom, 0px))'
              : 'calc(72px + env(safe-area-inset-bottom, 0px))',
            backgroundColor: snackbar.isError ? '#DC2626' : '#0F172A',
            color: '#FFFFFF',
            borderRadius: `${tokens.btnRadiusPx}px`,
            border: `1px solid ${snackbar.isError ? '#FCA5A5' : tokens.primary}`,
          }}
          role="alert"
        >
          <span className="min-w-0 flex-1">{snackbar.text}</span>
          {snackbar.gcalUrl && !snackbar.isError && (
            <a
              href={snackbar.gcalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95"
              style={{
                backgroundColor: tokens.primary,
                color: tokens.primaryTextOnPrimary,
                borderRadius: '6px',
              }}
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>カレンダーに追加</span>
            </a>
          )}
        </div>
      )}

      {/* Dialogs & Pickers */}
      <RecordTimeEditDialog
        record={editingRecord}
        tokens={tokens}
        onSave={handleSaveEdit}
        onClose={() => setEditingRecord(null)}
        onOpenDatePicker={openDatePicker}
        onOpenTimePicker={openTimePicker}
      />

      <DeleteConfirmDialog
        record={deletingRecord}
        tokens={tokens}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingRecord(null)}
      />

      <RestoreConfirmDialog
        backup={pendingBackup}
        tokens={tokens}
        onConfirm={handleConfirmRestore}
        onClose={() => setPendingBackup(null)}
      />

      <RestoreErrorDialog
        open={restoreErrorOpen}
        tokens={tokens}
        onClose={() => setRestoreErrorOpen(false)}
      />

      <DatePickerModal
        open={datePickerState.open}
        initialDate={datePickerState.date}
        tokens={tokens}
        onSelect={(d) => datePickerState.onSelect?.(d)}
        onClose={() => setDatePickerState((s) => ({ ...s, open: false }))}
      />

      <TimePickerModal
        open={timePickerState.open}
        title={timePickerState.title}
        initialTime={timePickerState.time}
        tokens={tokens}
        onSelect={(t) => timePickerState.onSelect?.(t)}
        onClose={() => setTimePickerState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
