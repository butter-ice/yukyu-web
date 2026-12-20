import {
  CompanyCalendarDay,
  CompanyCalendarOverrideType,
  GroupedCompanyCalendarRange,
  ResolvedDayInfo,
} from '../types';
import {
  addDaysIso,
  getWeekdayIndex,
  getWeekdayLabel,
  parseIsoDate,
  toIsoDate,
} from './dateTime';

const LS_COMPANY_CALENDAR_KEY = 'yukyu_techo_company_calendar_v1';
const LS_CALENDAR_COLLAPSED_KEY = 'yukyu_techo_calendar_collapsed_v1';
const LS_ICS_WORK_KEYWORDS_KEY = 'yukyu_techo_ics_work_keywords_v1';
const LS_ICS_HOLIDAY_KEYWORDS_KEY = 'yukyu_techo_ics_holiday_keywords_v1';

export const DEFAULT_ICS_WORK_KEYWORDS = '出勤,土曜出勤,会社出勤';
export const DEFAULT_ICS_HOLIDAY_KEYWORDS = '夏季休暇,冬季休暇,年末年始,GW,会社休日,公休,創立記念';

export const FORCED_HOLIDAY_WORKDAY_ERROR = '日曜・祝日は必ず休日のため、出勤日には設定できません';

function nthWeekdayOfMonth(year: number, month: number, targetWeekday: number, nth: number): number {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const offset = (targetWeekday - firstDow + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

// 春分の日（1980〜2099年の略算式）
function getVernalEquinoxDay(year: number): number {
  if (year >= 1980 && year <= 2099) {
    return Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  }
  return 20;
}

// 秋分の日（1980〜2099年の略算式）
function getAutumnalEquinoxDay(year: number): number {
  if (year >= 1980 && year <= 2099) {
    return Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  }
  return 23;
}

// 年ごとの祝日マップを構築してキャッシュ（振替休日・国民の休日も含めて厳密計算）
const yearHolidayCache = new Map<number, Map<string, string>>();

function buildYearHolidays(year: number): Map<string, string> {
  const cached = yearHolidayCache.get(year);
  if (cached) return cached;

  const base = new Map<string, string>();
  const add = (m: number, d: number, name: string) => {
    base.set(toIsoDate(year, m, d), name);
  };

  // 固定祝日
  add(1, 1, '元日');
  add(2, 11, '建国記念の日');
  if (year >= 2020) {
    add(2, 23, '天皇誕生日');
  } else if (year >= 1989 && year <= 2018) {
    add(12, 23, '天皇誕生日');
  }
  add(4, 29, year >= 2007 ? '昭和の日' : 'みどりの日');
  add(5, 3, '憲法記念日');
  add(5, 4, year >= 2007 ? 'みどりの日' : '国民の休日');
  add(5, 5, 'こどもの日');
  if (year >= 2016) {
    if (year === 2020) add(8, 10, '山の日');
    else if (year === 2021) add(8, 8, '山の日');
    else add(8, 11, '山の日');
  }
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');

  // 2019年特例
  if (year === 2019) {
    add(5, 1, '天皇の即位の日');
    add(10, 22, '即位礼正殿の儀');
  }

  // ハッピーマンデー
  add(1, nthWeekdayOfMonth(year, 1, 1, 2), '成人の日');
  if (year === 2020) {
    add(7, 23, '海の日');
    add(7, 24, 'スポーツの日');
  } else if (year === 2021) {
    add(7, 22, '海の日');
    add(7, 23, 'スポーツの日');
  } else {
    add(7, nthWeekdayOfMonth(year, 7, 1, 3), '海の日');
    add(10, nthWeekdayOfMonth(year, 10, 1, 2), year >= 2020 ? 'スポーツの日' : '体育の日');
  }
  add(9, nthWeekdayOfMonth(year, 9, 1, 3), '敬老の日');

  // 春分の日・秋分の日
  add(3, getVernalEquinoxDay(year), '春分の日');
  add(9, getAutumnalEquinoxDay(year), '秋分の日');

  const all = new Map<string, string>(base);

  // 1) 国民の休日（祝日に挟まれた平日・祝日でなく日曜でもない日）
  const sortedBaseDates = Array.from(base.keys()).sort();
  for (let i = 0; i < sortedBaseDates.length - 1; i++) {
    const curr = sortedBaseDates[i];
    const next = sortedBaseDates[i + 1];
    const middle = addDaysIso(curr, 1);
    if (addDaysIso(middle, 1) === next && !base.has(middle)) {
      const dow = getWeekdayIndex(middle);
      if (dow !== 0) {
        all.set(middle, '国民の休日');
      }
    }
  }

  // 2) 振替休日（祝日が日曜の場合、その日以降で最も近い祝日でない日。連休チェーン対応）
  const sortedForSub = Array.from(all.keys()).sort();
  for (const d of sortedForSub) {
    if (!base.has(d)) continue;
    if (getWeekdayIndex(d) === 0) {
      let candidate = addDaysIso(d, 1);
      while (all.has(candidate) && candidate.startsWith(`${year}-`)) {
        candidate = addDaysIso(candidate, 1);
      }
      if (candidate.startsWith(`${year}-`)) {
        all.set(candidate, '振替休日');
      }
    }
  }

  yearHolidayCache.set(year, all);
  return all;
}

export function getJapaneseHolidayName(dateIso: string): string | null {
  const parsed = parseIsoDate(dateIso);
  if (!parsed) return null;
  const map = buildYearHolidays(parsed.year);
  return map.get(dateIso) ?? null;
}

export function canSetWorkday(dateIso: string): { ok: boolean; error?: string } {
  const dow = getWeekdayIndex(dateIso);
  const holiday = getJapaneseHolidayName(dateIso);
  if (dow === 0 || holiday) {
    return { ok: false, error: FORCED_HOLIDAY_WORKDAY_ERROR };
  }
  return { ok: true };
}

export function getShortHolidayTag(name: string): string {
  const clean = name.trim();
  if (!clean) return '休';
  if (clean === '振替休日') return '振';
  if (clean === '国民の休日') return '国';
  if (clean.includes('冬季')) return '冬';
  if (clean.includes('夏季')) return '夏';
  if (clean.toUpperCase().includes('GW')) return 'G';
  if (clean.includes('年末年始')) return '年';
  if (clean.includes('創立')) return '創';
  return clean.slice(0, 1);
}

export function resolveDayInfo(
  dateIso: string,
  overrides: CompanyCalendarDay[] | Map<string, CompanyCalendarDay>,
): ResolvedDayInfo {
  const weekdayIndex = getWeekdayIndex(dateIso);
  const weekdayLabel = getWeekdayLabel(weekdayIndex);
  const isSunday = weekdayIndex === 0;
  const isSaturday = weekdayIndex === 6;
  const nationalHolidayName = getJapaneseHolidayName(dateIso);
  const companyOverride =
    overrides instanceof Map
      ? (overrides.get(dateIso) ?? null)
      : (overrides.find((o) => o.date === dateIso) ?? null);

  const isForcedHoliday = isSunday || nationalHolidayName !== null;
  const overrideType = companyOverride?.overrideType ?? null;
  const overrideLabel = companyOverride?.label?.trim() || (overrideType === 'WORKDAY' ? '会社出勤' : '会社休日');

  let isHoliday = false;
  let isSaturdayWorkday = false;
  let isCompanyHoliday = false;
  let isOverlapHoliday = false;
  let displayLabel = '平日';
  let shortMarker = '';
  let statusText = '出勤日';

  if (isForcedHoliday) {
    isHoliday = true;
    const baseHolidayName =
      nationalHolidayName && isSunday
        ? `日曜・${nationalHolidayName}`
        : nationalHolidayName ?? '日曜';

    if (overrideType === 'COMPANY_HOLIDAY') {
      isCompanyHoliday = true;
      isOverlapHoliday = true;
      const primaryName = nationalHolidayName ?? '日曜';
      displayLabel = `${primaryName} ／ ${overrideLabel}`;
      shortMarker = `${getShortHolidayTag(primaryName)}/${getShortHolidayTag(overrideLabel)}`;
      statusText = `休み：${displayLabel}`;
    } else {
      displayLabel = baseHolidayName;
      shortMarker = nationalHolidayName ? getShortHolidayTag(nationalHolidayName) : '';
      statusText = `休み：${displayLabel}`;
    }
  } else if (overrideType === 'COMPANY_HOLIDAY') {
    isHoliday = true;
    isCompanyHoliday = true;
    if (isSaturday) {
      isOverlapHoliday = true;
      displayLabel = `土曜 ／ ${overrideLabel}`;
      shortMarker = `土/${getShortHolidayTag(overrideLabel)}`;
      statusText = `休み：${displayLabel}`;
    } else {
      displayLabel = overrideLabel;
      shortMarker = getShortHolidayTag(overrideLabel);
      statusText = `休み：${displayLabel}`;
    }
  } else if (overrideType === 'WORKDAY') {
    isHoliday = false;
    isSaturdayWorkday = isSaturday;
    displayLabel = companyOverride?.label?.trim() || (isSaturday ? '土曜出勤' : '会社出勤');
    shortMarker = isSaturday ? '出' : '';
    statusText = `出勤日：${displayLabel}`;
  } else if (isSaturday) {
    isHoliday = true;
    displayLabel = '土曜';
    shortMarker = '';
    statusText = '休み：土曜';
  } else {
    isHoliday = false;
    displayLabel = '平日';
    shortMarker = '';
    statusText = '出勤日';
  }

  return {
    date: dateIso,
    weekdayIndex,
    weekdayLabel,
    isSunday,
    isSaturday,
    nationalHolidayName,
    companyOverride,
    isHoliday,
    isForcedHoliday,
    isSaturdayWorkday,
    isCompanyHoliday,
    isOverlapHoliday,
    displayLabel,
    shortMarker,
    statusText,
  };
}

export function enumerateDateRange(startIso: string, endIso: string): string[] {
  if (!parseIsoDate(startIso) || !parseIsoDate(endIso)) return [];
  const [from, to] = startIso <= endIso ? [startIso, endIso] : [endIso, startIso];
  const result: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 400) {
    result.push(cursor);
    cursor = addDaysIso(cursor, 1);
    guard += 1;
  }
  return result;
}

export function upsertCompanyCalendarDays(
  existing: CompanyCalendarDay[],
  incoming: CompanyCalendarDay[],
  respectManual = false,
): CompanyCalendarDay[] {
  const map = new Map<string, CompanyCalendarDay>();
  for (const d of existing) {
    map.set(d.date, d);
  }
  for (const item of incoming) {
    if (!parseIsoDate(item.date)) continue;
    // 日曜・祝日にWORKDAYは絶対に登録しない
    if (item.overrideType === 'WORKDAY' && !canSetWorkday(item.date).ok) {
      continue;
    }
    const prev = map.get(item.date);
    if (respectManual && prev && prev.source === 'MANUAL') {
      continue;
    }
    map.set(item.date, {
      date: item.date,
      overrideType: item.overrideType,
      label: item.label.trim() || (item.overrideType === 'WORKDAY' ? '会社出勤' : '会社休日'),
      source: item.source,
    });
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function removeCompanyCalendarDates(
  existing: CompanyCalendarDay[],
  datesToRemove: string[],
): CompanyCalendarDay[] {
  const removeSet = new Set(datesToRemove);
  return existing.filter((d) => !removeSet.has(d.date));
}

export function groupCompanyCalendarDays(days: CompanyCalendarDay[]): GroupedCompanyCalendarRange[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const groups: GroupedCompanyCalendarRange[] = [];

  for (const d of sorted) {
    const label = d.label.trim() || (d.overrideType === 'WORKDAY' ? '会社出勤' : '会社休日');
    const last = groups[groups.length - 1];
    const isConsecutive = last ? addDaysIso(last.endDate, 1) === d.date : false;
    const national = getJapaneseHolidayName(d.date);
    const parsed = parseIsoDate(d.date);
    const overlapTag =
      d.overrideType === 'COMPANY_HOLIDAY' && national && parsed
        ? `${parsed.month}/${parsed.day} ${national}`
        : null;

    if (
      last &&
      isConsecutive &&
      last.overrideType === d.overrideType &&
      last.label === label &&
      last.source === d.source
    ) {
      last.endDate = d.date;
      last.dayCount += 1;
      last.dates.push(d.date);
      if (overlapTag) last.overlappingHolidays.push(overlapTag);
    } else {
      groups.push({
        id: `${d.overrideType}_${d.date}_${label}`,
        startDate: d.date,
        endDate: d.date,
        dayCount: 1,
        overrideType: d.overrideType,
        label,
        source: d.source,
        dates: [d.date],
        overlappingHolidays: overlapTag ? [overlapTag] : [],
      });
    }
  }

  return groups;
}

export function sanitizeCompanyCalendarDays(raw: unknown): CompanyCalendarDay[] {
  if (!Array.isArray(raw)) return [];
  const items: CompanyCalendarDay[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.date !== 'string' || !parseIsoDate(e.date)) continue;
    const overrideType: CompanyCalendarOverrideType | null =
      e.overrideType === 'WORKDAY' || e.overrideType === 'COMPANY_HOLIDAY'
        ? e.overrideType
        : null;
    if (!overrideType) continue;
    if (overrideType === 'WORKDAY' && !canSetWorkday(e.date).ok) continue;
    const label =
      typeof e.label === 'string' && e.label.trim()
        ? e.label.trim()
        : overrideType === 'WORKDAY'
          ? '会社出勤'
          : '会社休日';
    const source = e.source === 'ICS_IMPORT' ? 'ICS_IMPORT' : 'MANUAL';
    items.push({ date: e.date, overrideType, label, source });
  }
  return upsertCompanyCalendarDays([], items, false);
}

// LocalStorage persistence helpers
export function loadCompanyCalendarDays(): CompanyCalendarDay[] {
  try {
    const raw = localStorage.getItem(LS_COMPANY_CALENDAR_KEY);
    if (!raw) return [];
    return sanitizeCompanyCalendarDays(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCompanyCalendarDays(days: CompanyCalendarDay[]): void {
  try {
    localStorage.setItem(LS_COMPANY_CALENDAR_KEY, JSON.stringify(days));
  } catch {
    // ignore quota
  }
}

export function loadCalendarCollapsed(): boolean {
  try {
    return localStorage.getItem(LS_CALENDAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveCalendarCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(LS_CALENDAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // ignore
  }
}

export function loadIcsKeywords(): { workKeywords: string; holidayKeywords: string } {
  try {
    const workKeywords = localStorage.getItem(LS_ICS_WORK_KEYWORDS_KEY) ?? DEFAULT_ICS_WORK_KEYWORDS;
    const holidayKeywords =
      localStorage.getItem(LS_ICS_HOLIDAY_KEYWORDS_KEY) ?? DEFAULT_ICS_HOLIDAY_KEYWORDS;
    return { workKeywords, holidayKeywords };
  } catch {
    return {
      workKeywords: DEFAULT_ICS_WORK_KEYWORDS,
      holidayKeywords: DEFAULT_ICS_HOLIDAY_KEYWORDS,
    };
  }
}

export function saveIcsKeywords(workKeywords: string, holidayKeywords: string): void {
  try {
    localStorage.setItem(LS_ICS_WORK_KEYWORDS_KEY, workKeywords);
    localStorage.setItem(LS_ICS_HOLIDAY_KEYWORDS_KEY, holidayKeywords);
  } catch {
    // ignore
  }
}
