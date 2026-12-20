import {
  AppSettings,
  CompanyCalendarDay,
  FfEditionId,
  HistoryRecord,
  HolidayWorkUnit,
  LeaveRecordType,
  ParsedBackupData,
  ThemeStyleId,
  VALID_LEAVE_RECORD_TYPES,
} from '../types';
import { sanitizeCompanyCalendarDays } from './companyCalendar';
import { formatExportTimestamp, pad2, parseHHmmToMinutes, parseIsoDate } from './dateTime';
import { createDefaultSettings, sortHistoryRecords } from './leaveLogic';

const VALID_HOLIDAY_WORK_UNITS: HolidayWorkUnit[] = [
  'FULL_DAY',
  'HALF_3_5_AM',
  'HALF_3_5_PM',
  'HALF_4_5_AM',
  'HALF_4_5_PM',
  'CUSTOM_30M',
];

const VALID_THEMES: ThemeStyleId[] = [
  'STANDARD',
  'MRS_GREEN_APPLE',
  'FF7_CYBER_HUD',
  'MIKU_SOUND',
  'EVA_WARNING',
];

const VALID_FF_EDITIONS: FfEditionId[] = [
  'FF1',
  'FF2',
  'FF3',
  'FF4',
  'FF5',
  'FF6',
  'FF7_CLASSIC',
  'FF7_REMAKE',
  'FF8',
  'FF9',
  'FF10',
  'FF11',
  'FF12',
  'FF13',
  'FF14',
  'FF15',
  'FF16',
];

export function buildBackupJson(
  settings: AppSettings,
  history: HistoryRecord[],
  companyCalendarDays: CompanyCalendarDay[] = [],
  calendarCollapsed = false,
): {
  filename: string;
  jsonString: string;
} {
  const now = new Date();
  const millis = now.getTime();
  const filename = `yukyu_backup_${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.json`;

  const sorted = sortHistoryRecords(history);
  const payload = {
    appTag: 'yukyu_techo_backup',
    appName: '有給手帳',
    schemaVersion: 2,
    exportedAt: formatExportTimestamp(millis),
    exportedAtMillis: millis,
    settings: {
      remainingFullDays: settings.remainingFullDays,
      remaining35Count: settings.remaining35Count,
      remaining45Count: settings.remaining45Count,
      initialCompLeaveDays: settings.initialCompLeaveDays ?? 0,
      renewMonth: settings.renewMonth,
      renewDay: settings.renewDay,
      renewGrantFullDays: settings.renewGrantFullDays,
      renewGrant35Count: settings.renewGrant35Count,
      renewGrant45Count: settings.renewGrant45Count,
      lastAutoRenewYear: settings.lastAutoRenewYear,
      themeStyle: settings.themeStyle,
      ffEdition: settings.ffEdition,
      useCustomWallpaper: settings.useCustomWallpaper,
      wallpaperDarkness: Number(settings.wallpaperDarkness.toFixed(2)),
    },
    calendarCollapsed,
    companyCalendarDays,
    history: sorted.map((h) => ({
      recordDate: h.recordDate,
      recordTime: h.recordTime,
      endTime: h.endTime,
      deductionMinutes: h.deductionMinutes,
      type: h.type,
      typeLabel: getExportTypeLabel(h.type),
      deltaFullDays: h.deltaFullDays,
      delta35Count: h.delta35Count,
      delta45Count: h.delta45Count,
      memo: h.memo,
      createdAt: h.createdAt,
      ...(typeof h.grantCompLeave === 'boolean' ? { grantCompLeave: h.grantCompLeave } : {}),
      ...(h.holidayWorkUnit ? { holidayWorkUnit: h.holidayWorkUnit } : {}),
      ...(typeof h.holidayWorkMinutes === 'number'
        ? { holidayWorkMinutes: h.holidayWorkMinutes }
        : {}),
    })),
  };

  return {
    filename,
    jsonString: JSON.stringify(payload, null, 2),
  };
}

function getExportTypeLabel(type: LeaveRecordType): string {
  switch (type) {
    case 'FULL_DAY':
      return '1日有給';
    case 'HOURS_3_5':
      return '3.5H';
    case 'HOURS_4_5':
      return '4.5H';
    case 'EARLY_LEAVE':
      return '早退';
    case 'LATE':
      return '遅刻';
    case 'ABSENCE':
      return '欠勤';
    case 'AUTO_RENEWAL':
      return '自動更新';
    case 'OUTING_OUT':
      return '外出（出た）';
    case 'OUTING_RETURN':
      return '外出（戻った）';
    case 'OUTING_PAIRED':
      return '外出';
    case 'HOLIDAY_WORK':
      return '休日出勤';
    case 'COMP_LEAVE':
      return '代休';
  }
}

function isNonNegativeInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0;
}

export function parseAndValidateBackup(rawText: string): ParsedBackupData | null {
  try {
    const root = JSON.parse(rawText) as Record<string, unknown>;
    if (!root || typeof root !== 'object' || Array.isArray(root)) return null;
    if (root.appTag !== 'yukyu_techo_backup') return null;

    const s = root.settings as Record<string, unknown> | undefined;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;

    const requiredIntKeys = [
      'remainingFullDays',
      'remaining35Count',
      'remaining45Count',
      'renewMonth',
      'renewDay',
      'renewGrantFullDays',
      'renewGrant35Count',
      'renewGrant45Count',
      'lastAutoRenewYear',
    ] as const;

    for (const k of requiredIntKeys) {
      if (!isNonNegativeInt(s[k])) return null;
    }

    const renewMonth = s.renewMonth as number;
    const renewDay = s.renewDay as number;
    if (renewMonth < 1 || renewMonth > 12) return null;
    if (renewDay < 1 || renewDay > 31) return null;

    const rawThemeStyle = typeof s.themeStyle === 'string' ? s.themeStyle : 'STANDARD';
    const themeStyle: ThemeStyleId = VALID_THEMES.includes(rawThemeStyle as ThemeStyleId)
      ? (rawThemeStyle as ThemeStyleId)
      : 'STANDARD';

    const rawFf = typeof s.ffEdition === 'string' ? s.ffEdition : 'FF7_REMAKE';
    const ffEdition: FfEditionId = VALID_FF_EDITIONS.includes(rawFf as FfEditionId)
      ? (rawFf as FfEditionId)
      : 'FF7_REMAKE';

    let useCustomWallpaper = false;
    if (typeof s.useCustomWallpaper === 'boolean') {
      useCustomWallpaper = s.useCustomWallpaper;
    } else if (rawThemeStyle === 'CUSTOM_WALLPAPER') {
      useCustomWallpaper = true;
    }

    let wallpaperDarkness = 0.45;
    if (typeof s.wallpaperDarkness === 'number' && Number.isFinite(s.wallpaperDarkness)) {
      wallpaperDarkness = Math.max(0.0, Math.min(0.8, s.wallpaperDarkness));
    }

    if (!Array.isArray(root.history)) return null;

    const parsedHistory: Omit<HistoryRecord, 'id'>[] = [];
    for (const item of root.history) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const h = item as Record<string, unknown>;

      if (typeof h.recordDate !== 'string' || !parseIsoDate(h.recordDate)) return null;
      if (
        typeof h.type !== 'string' ||
        !VALID_LEAVE_RECORD_TYPES.includes(h.type as LeaveRecordType)
      ) {
        return null;
      }

      const deductionMinutes =
        typeof h.deductionMinutes === 'number' && Number.isFinite(h.deductionMinutes)
          ? Math.floor(h.deductionMinutes)
          : 0;
      if (deductionMinutes < 0) return null;

      const recordTime = typeof h.recordTime === 'string' ? h.recordTime : '';
      const endTime = typeof h.endTime === 'string' ? h.endTime : '';
      if (recordTime && parseHHmmToMinutes(recordTime) === null) return null;
      if (endTime && parseHHmmToMinutes(endTime) === null) return null;

      const deltaFullDays =
        typeof h.deltaFullDays === 'number' && Number.isInteger(h.deltaFullDays)
          ? h.deltaFullDays
          : 0;
      const delta35Count =
        typeof h.delta35Count === 'number' && Number.isInteger(h.delta35Count)
          ? h.delta35Count
          : 0;
      const delta45Count =
        typeof h.delta45Count === 'number' && Number.isInteger(h.delta45Count)
          ? h.delta45Count
          : 0;
      const memo = typeof h.memo === 'string' ? h.memo : '';
      const createdAt =
        typeof h.createdAt === 'number' && Number.isFinite(h.createdAt)
          ? h.createdAt
          : Date.now();

      const grantCompLeave =
        typeof h.grantCompLeave === 'boolean' ? h.grantCompLeave : undefined;
      const holidayWorkUnit =
        typeof h.holidayWorkUnit === 'string' &&
        VALID_HOLIDAY_WORK_UNITS.includes(h.holidayWorkUnit as HolidayWorkUnit)
          ? (h.holidayWorkUnit as HolidayWorkUnit)
          : undefined;
      const holidayWorkMinutes =
        typeof h.holidayWorkMinutes === 'number' &&
        Number.isFinite(h.holidayWorkMinutes) &&
        h.holidayWorkMinutes >= 0
          ? Math.floor(h.holidayWorkMinutes)
          : undefined;

      parsedHistory.push({
        recordDate: h.recordDate,
        recordTime,
        endTime,
        deductionMinutes,
        type: h.type as LeaveRecordType,
        deltaFullDays,
        delta35Count,
        delta45Count,
        memo,
        createdAt,
        ...(grantCompLeave !== undefined ? { grantCompLeave } : {}),
        ...(holidayWorkUnit !== undefined ? { holidayWorkUnit } : {}),
        ...(holidayWorkMinutes !== undefined ? { holidayWorkMinutes } : {}),
      });
    }

    const initialCompLeaveDays = isNonNegativeInt(s.initialCompLeaveDays)
      ? s.initialCompLeaveDays
      : 0;

    const defaults = createDefaultSettings();
    const settings: AppSettings = {
      ...defaults,
      remainingFullDays: s.remainingFullDays as number,
      remaining35Count: s.remaining35Count as number,
      remaining45Count: s.remaining45Count as number,
      initialCompLeaveDays,
      renewMonth,
      renewDay,
      renewGrantFullDays: s.renewGrantFullDays as number,
      renewGrant35Count: s.renewGrant35Count as number,
      renewGrant45Count: s.renewGrant45Count as number,
      lastAutoRenewYear: s.lastAutoRenewYear as number,
      themeStyle,
      ffEdition,
      useCustomWallpaper,
      wallpaperDarkness,
      wallpaperUpdatedAt: Date.now(),
    };

    const companyCalendarDays = sanitizeCompanyCalendarDays(root.companyCalendarDays);
    const calendarCollapsed =
      typeof root.calendarCollapsed === 'boolean' ? root.calendarCollapsed : false;

    const exportedAtMillis =
      typeof root.exportedAtMillis === 'number' && Number.isFinite(root.exportedAtMillis)
        ? root.exportedAtMillis
        : Date.now();
    const exportedAt =
      typeof root.exportedAt === 'string' && root.exportedAt
        ? root.exportedAt
        : formatExportTimestamp(exportedAtMillis);

    return {
      exportedAt,
      exportedAtMillis,
      settings,
      history: parsedHistory,
      companyCalendarDays,
      calendarCollapsed,
    };
  } catch {
    return null;
  }
}
