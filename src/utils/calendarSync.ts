import { ClosingPeriod, CompanyCalendarDay, HistoryRecord } from '../types';
import {
  canSetWorkday,
  getJapaneseHolidayName,
  groupCompanyCalendarDays,
  upsertCompanyCalendarDays,
} from './companyCalendar';
import {
  addDaysIso,
  calculateHolidayWorkMinutes,
  formatDurationJapanese,
  formatHoursDecimal1,
  getHolidayWorkUnitPreset,
  getPaidLeavePeriodLabel,
  pad2,
  parseHHmmToMinutes,
  parseIsoDate,
  toIsoDate,
} from './dateTime';

const APP_EXPORT_PREFIXES = [
  '【有給】',
  '【休出】',
  '【代休】',
  '【外出】',
  '【遅刻】',
  '【早退】',
  '【欠勤】',
  '【会社休日】',
  '【会社出勤】',
];

function toCompactDate(iso: string): string {
  return iso.replaceAll('-', '');
}

function toCompactDateTime(iso: string, hhmm: string): string {
  const cleanDate = iso.replaceAll('-', '');
  const min = parseHHmmToMinutes(hhmm);
  const h = min !== null ? Math.floor(min / 60) : 0;
  const m = min !== null ? min % 60 : 0;
  return `${cleanDate}T${pad2(h)}${pad2(m)}00`;
}

function escapeIcsText(text: string): string {
  return text
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\\n')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;');
}

function unescapeIcsText(text: string): string {
  return text
    .replaceAll('\\n', '\n')
    .replaceAll('\\N', '\n')
    .replaceAll('\\,', ',')
    .replaceAll('\\;', ';')
    .replaceAll('\\\\', '\\');
}

function formatUtcStamp(date = new Date()): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

function getRecordEventContent(record: HistoryRecord): {
  title: string;
  description: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
} {
  const periodLabel = getPaidLeavePeriodLabel(record.type, record.recordTime, record.endTime);
  const lines: string[] = [];
  let title = '';
  let allDay = false;
  let startTime = record.recordTime || '08:30';
  let endTime = record.endTime || '17:30';

  switch (record.type) {
    case 'FULL_DAY':
      title = '【有給】1日有給';
      startTime = record.recordTime || '08:30';
      endTime = record.endTime || '17:30';
      lines.push(`時間帯: ${startTime}〜${endTime}`);
      break;
    case 'HOURS_3_5':
      title = periodLabel ? `【有給】3.5H（${periodLabel}）` : '【有給】3.5H';
      startTime = record.recordTime || '08:30';
      endTime = record.endTime || '12:00';
      lines.push(`時間帯: ${startTime}〜${endTime}`);
      break;
    case 'HOURS_4_5':
      title = periodLabel ? `【有給】4.5H（${periodLabel}）` : '【有給】4.5H';
      startTime = record.recordTime || '08:30';
      endTime = record.endTime || '13:50';
      lines.push(`時間帯: ${startTime}〜${endTime}`);
      break;
    case 'HOLIDAY_WORK': {
      const unitInfo = getHolidayWorkUnitPreset(record.holidayWorkUnit ?? 'FULL_DAY');
      startTime = record.recordTime || unitInfo.start;
      endTime = record.endTime || unitInfo.end;
      const workMin =
        typeof record.holidayWorkMinutes === 'number'
          ? record.holidayWorkMinutes
          : calculateHolidayWorkMinutes(startTime, endTime);
      title = `【休出】${unitInfo.shortLabel} ${startTime}〜${endTime}`;
      lines.push(`実働時間: ${formatHoursDecimal1(workMin)}（${formatDurationJapanese(workMin)}）`);
      lines.push(`代休付与: ${record.grantCompLeave ? 'あり（+1日）' : 'なし'}`);
      break;
    }
    case 'COMP_LEAVE':
      title = '【代休】1日代休';
      startTime = record.recordTime || '08:30';
      endTime = record.endTime || '17:30';
      lines.push(`時間帯: ${startTime}〜${endTime}`);
      break;
    case 'OUTING_PAIRED':
      startTime = record.recordTime || '09:00';
      endTime = record.endTime || '10:00';
      title = `【外出】${startTime}〜${endTime}`;
      lines.push(`控除時間: ${formatDurationJapanese(record.deductionMinutes)}`);
      break;
    case 'OUTING_OUT':
      startTime = record.recordTime || '09:00';
      endTime = record.recordTime || '09:30';
      title = `【外出】${startTime}〜（戻り待ち）`;
      break;
    case 'OUTING_RETURN':
      startTime = record.recordTime || '10:00';
      endTime = record.recordTime || '10:30';
      title = `【外出】〜${startTime}（出た時刻未入力）`;
      break;
    case 'LATE':
      startTime = '08:30';
      endTime = record.recordTime || '09:00';
      title = `【遅刻】08:30〜${endTime}`;
      lines.push(`控除時間: ${formatDurationJapanese(record.deductionMinutes)}`);
      break;
    case 'EARLY_LEAVE':
      startTime = record.recordTime || '16:00';
      endTime = '17:30';
      title = `【早退】${startTime}〜17:30`;
      lines.push(`控除時間: ${formatDurationJapanese(record.deductionMinutes)}`);
      break;
    case 'ABSENCE':
      title = '【欠勤】欠勤';
      allDay = true;
      break;
    case 'AUTO_RENEWAL':
      title = '有給自動更新';
      allDay = true;
      break;
  }

  if (record.memo.trim()) {
    lines.push(`メモ: ${record.memo.trim()}`);
  }

  // Timed event safety: ensure endTime > startTime
  if (!allDay) {
    const sMin = parseHHmmToMinutes(startTime) ?? 510;
    const eMin = parseHHmmToMinutes(endTime) ?? sMin + 30;
    if (eMin <= sMin) {
      const fixedEnd = Math.min(23 * 60 + 59, sMin + 30);
      endTime = `${pad2(Math.floor(fixedEnd / 60))}:${pad2(fixedEnd % 60)}`;
    }
  }

  return {
    title,
    description: lines.join('\n'),
    allDay,
    startTime,
    endTime,
  };
}

export function buildGoogleCalendarUrl(record: HistoryRecord): string {
  const { title, description, allDay, startTime, endTime } = getRecordEventContent(record);
  const dates = allDay
    ? `${toCompactDate(record.recordDate)}/${toCompactDate(addDaysIso(record.recordDate, 1))}`
    : `${toCompactDateTime(record.recordDate, startTime)}/${toCompactDateTime(record.recordDate, endTime)}`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates,
    ctz: 'Asia/Tokyo',
  });
  if (description) {
    params.set('details', description);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildMonthlyRecordsIcs(
  records: HistoryRecord[],
  period: ClosingPeriod,
): { filename: string; content: string } {
  const dtstamp = formatUtcStamp();
  const filtered = records.filter(
    (r) =>
      r.type !== 'AUTO_RENEWAL' &&
      r.recordDate >= period.startDate &&
      r.recordDate <= period.endDate,
  );

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//YukyuTecho//JP',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`有給手帳 ${period.year}年${period.month}月度`)}`,
    'X-WR-TIMEZONE:Asia/Tokyo',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Tokyo',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0900',
    'TZOFFSETTO:+0900',
    'TZNAME:JST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  for (const rec of filtered) {
    const { title, description, allDay, startTime, endTime } = getRecordEventContent(rec);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:yukyu-rec-${rec.id}-${rec.createdAt}@yukyu-techo.local`);
    lines.push(`DTSTAMP:${dtstamp}`);
    if (allDay) {
      lines.push(`DTSTART;VALUE=DATE:${toCompactDate(rec.recordDate)}`);
      lines.push(`DTEND;VALUE=DATE:${toCompactDate(addDaysIso(rec.recordDate, 1))}`);
    } else {
      lines.push(`DTSTART;TZID=Asia/Tokyo:${toCompactDateTime(rec.recordDate, startTime)}`);
      lines.push(`DTEND;TZID=Asia/Tokyo:${toCompactDateTime(rec.recordDate, endTime)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(title)}`);
    if (description) {
      lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const filename = `yukyu_records_${period.year}${pad2(period.month)}.ics`;
  return { filename, content: lines.join('\r\n') + '\r\n' };
}

export function buildCompanyCalendarIcs(days: CompanyCalendarDay[]): {
  filename: string;
  content: string;
} {
  const dtstamp = formatUtcStamp();
  const now = new Date();
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//YukyuTecho//CompanyCalendar//JP',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:有給手帳 会社カレンダー',
    'X-WR-TIMEZONE:Asia/Tokyo',
  ];

  for (const d of sorted) {
    const national = getJapaneseHolidayName(d.date);
    const label = d.label.trim() || (d.overrideType === 'WORKDAY' ? '会社出勤' : '会社休日');
    const summary =
      d.overrideType === 'COMPANY_HOLIDAY'
        ? national
          ? `【会社休日】${national} ／ ${label}`
          : `【会社休日】${label}`
        : `【会社出勤】${label}`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:yukyu-cal-${d.date}-${d.overrideType}@yukyu-techo.local`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;VALUE=DATE:${toCompactDate(d.date)}`);
    lines.push(`DTEND;VALUE=DATE:${toCompactDate(addDaysIso(d.date, 1))}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(
      `DESCRIPTION:${escapeIcsText(d.overrideType === 'COMPANY_HOLIDAY' ? '有給手帳 会社休日' : '有給手帳 会社出勤日')}`,
    );
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const filename = `yukyu_company_calendar_${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.ics`;
  return { filename, content: lines.join('\r\n') + '\r\n' };
}

function parseIcsDateValue(rawValue: string): { iso: string; isDateOnly: boolean } | null {
  const val = rawValue.trim();
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(val);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]);
    const d = Number(dateOnly[3]);
    const iso = toIsoDate(y, m, d);
    return parseIsoDate(iso) ? { iso, isDateOnly: true } : null;
  }
  const dateTime = /^(\d{4})(\d{2})(\d{2})T\d{6}Z?$/.exec(val);
  if (dateTime) {
    const y = Number(dateTime[1]);
    const m = Number(dateTime[2]);
    const d = Number(dateTime[3]);
    const iso = toIsoDate(y, m, d);
    return parseIsoDate(iso) ? { iso, isDateOnly: false } : null;
  }
  return null;
}

export function parseCompanyCalendarIcs(
  icsText: string,
  existing: CompanyCalendarDay[],
  keywords: { work: string[]; holiday: string[] },
): {
  updated: CompanyCalendarDay[];
  addedCount: number;
  skippedCount: number;
  addedGroupsCount: number;
} {
  // Unfold RFC 5545 folded lines
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const rawLines = unfolded.split(/\r?\n/);

  const workWords = keywords.work.map((k) => k.trim()).filter(Boolean);
  const holidayWords = keywords.holiday.map((k) => k.trim()).filter(Boolean);

  const manualDates = new Set(existing.filter((d) => d.source === 'MANUAL').map((d) => d.date));
  const incoming: CompanyCalendarDay[] = [];
  let skippedCount = 0;

  let inEvent = false;
  let summary = '';
  let dtStartRaw = '';
  let dtEndRaw = '';
  let dtStartIsDate = false;
  let dtEndIsDate = false;

  const flushEvent = () => {
    const cleanSummary = unescapeIcsText(summary).trim();
    if (!cleanSummary || !dtStartRaw) return;

    // 自身が書き出したプレフィックスはスキップ
    if (APP_EXPORT_PREFIXES.some((p) => cleanSummary.startsWith(p))) {
      skippedCount += 1;
      return;
    }

    const startParsed = parseIcsDateValue(dtStartRaw);
    if (!startParsed) {
      skippedCount += 1;
      return;
    }

    const isHolidayMatch = holidayWords.some((kw) => cleanSummary.includes(kw));
    const isWorkMatch = !isHolidayMatch && workWords.some((kw) => cleanSummary.includes(kw));

    if (!isHolidayMatch && !isWorkMatch) {
      skippedCount += 1;
      return;
    }

    const overrideType = isHolidayMatch ? 'COMPANY_HOLIDAY' : 'WORKDAY';
    const isDateOnly = dtStartIsDate || startParsed.isDateOnly;

    let endInclusive = startParsed.iso;
    if (dtEndRaw) {
      const endParsed = parseIcsDateValue(dtEndRaw);
      if (endParsed) {
        if (isDateOnly || dtEndIsDate) {
          const prevDay = addDaysIso(endParsed.iso, -1);
          endInclusive = prevDay >= startParsed.iso ? prevDay : startParsed.iso;
        } else {
          endInclusive = endParsed.iso >= startParsed.iso ? endParsed.iso : startParsed.iso;
        }
      }
    }

    let cursor = startParsed.iso;
    let guard = 0;
    while (cursor <= endInclusive && guard < 180) {
      // 日曜・祝日は出勤日にしない / MANUALを上書きしない
      if (manualDates.has(cursor)) {
        skippedCount += 1;
      } else if (overrideType === 'WORKDAY' && !canSetWorkday(cursor).ok) {
        skippedCount += 1;
      } else {
        incoming.push({
          date: cursor,
          overrideType,
          label: cleanSummary,
          source: 'ICS_IMPORT',
        });
      }
      cursor = addDaysIso(cursor, 1);
      guard += 1;
    }
  };

  for (const line of rawLines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      summary = '';
      dtStartRaw = '';
      dtEndRaw = '';
      dtStartIsDate = false;
      dtEndIsDate = false;
      continue;
    }
    if (line === 'END:VEVENT') {
      if (inEvent) flushEvent();
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx < 0) continue;
    const keyPart = line.slice(0, colonIdx);
    const valuePart = line.slice(colonIdx + 1);
    const upperKey = keyPart.toUpperCase();

    if (upperKey === 'SUMMARY' || upperKey.startsWith('SUMMARY;')) {
      summary = valuePart;
    } else if (upperKey === 'DTSTART' || upperKey.startsWith('DTSTART;')) {
      dtStartRaw = valuePart;
      dtStartIsDate = upperKey.includes('VALUE=DATE');
    } else if (upperKey === 'DTEND' || upperKey.startsWith('DTEND;')) {
      dtEndRaw = valuePart;
      dtEndIsDate = upperKey.includes('VALUE=DATE');
    }
  }

  const uniqueIncomingDates = new Set(incoming.map((d) => d.date));
  const updated = upsertCompanyCalendarDays(existing, incoming, true);
  const addedGroupsCount = groupCompanyCalendarDays(incoming).length;

  return {
    updated,
    addedCount: uniqueIncomingDates.size,
    skippedCount,
    addedGroupsCount,
  };
}

export function triggerTextFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
