const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getNowHHmm(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const maxDay = getDaysInMonth(year, month);
  if (day > maxDay) return null;
  return { year, month, day };
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function effectiveRenewalDateIso(year: number, renewMonth: number, renewDay: number): string {
  const m = Math.max(1, Math.min(12, renewMonth));
  const maxDay = getDaysInMonth(year, m);
  const d = Math.max(1, Math.min(maxDay, renewDay));
  return toIsoDate(year, m, d);
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return getTodayIso();
  const date = new Date(parsed.year, parsed.month - 1, parsed.day + deltaDays);
  return toIsoDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function formatJapaneseDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const d = new Date(parsed.year, parsed.month - 1, parsed.day);
  const weekday = WEEKDAYS_JA[d.getDay()];
  return `${parsed.year}年${parsed.month}月${parsed.day}日 (${weekday})`;
}

export function parseHHmmToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function minutesToHHmm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function getDefaultOutingTimes(): { start: string; end: string } {
  const nowMin = parseHHmmToMinutes(getNowHHmm()) ?? 600;
  if (nowMin >= 9 * 60 + 30) {
    return {
      start: minutesToHHmm(nowMin - 60),
      end: minutesToHHmm(nowMin),
    };
  }
  return { start: '09:00', end: '10:00' };
}

// 30分刻み丸め・休憩除外計算エンジン
export const WORK_START_MIN = 8 * 60 + 30; // 510 (08:30)
export const WORK_END_MIN = 17 * 60 + 30; // 1050 (17:30)
export const BREAK1_START = 12 * 60; // 720 (12:00)
export const BREAK1_END = 12 * 60 + 50; // 770 (12:50)
export const BREAK2_START = 14 * 60 + 50; // 890 (14:50)
export const BREAK2_END = 15 * 60; // 900 (15:00)

export function floorWorkTime(min: number): number {
  const m = Math.max(0, min);
  if (m < BREAK1_START) {
    return Math.floor(m / 30) * 30;
  }
  if (m < BREAK1_END) {
    return BREAK1_END; // 770 (12:50)
  }
  if (m < BREAK2_START) {
    return BREAK1_END + Math.floor((m - BREAK1_END) / 30) * 30;
  }
  if (m < BREAK2_END) {
    return BREAK2_END; // 900 (15:00)
  }
  return Math.floor(m / 30) * 30;
}

export function ceilWorkTime(min: number): number {
  const m = Math.max(0, min);
  if (m <= BREAK1_START) {
    return Math.floor((m + 29) / 30) * 30;
  }
  if (m <= BREAK1_END) {
    return BREAK1_START; // 720 (12:00)
  }
  if (m <= BREAK2_START) {
    return BREAK1_END + Math.floor((m - BREAK1_END + 29) / 30) * 30;
  }
  if (m <= BREAK2_END) {
    return BREAK2_START; // 890 (14:50)
  }
  return Math.floor((m + 29) / 30) * 30;
}

export function calculateNetDeductionMinutes(rawStartMin: number, rawEndMin: number): number {
  const start = floorWorkTime(rawStartMin);
  const end = ceilWorkTime(rawEndMin);
  if (end <= start) return 0;
  const rawDuration = end - start;
  const overlap1 = Math.max(0, Math.min(end, BREAK1_END) - Math.max(start, BREAK1_START));
  const overlap2 = Math.max(0, Math.min(end, BREAK2_END) - Math.max(start, BREAK2_START));
  return Math.max(0, rawDuration - overlap1 - overlap2);
}

export function calculateOutingDeduction(outTime: string, returnTime: string): number {
  const outMin = parseHHmmToMinutes(outTime);
  const retMin = parseHHmmToMinutes(returnTime);
  if (outMin === null || retMin === null) return 0;
  if (retMin <= outMin) return 0;
  return calculateNetDeductionMinutes(outMin, retMin);
}

export function calculateLateDeduction(arrivalTime: string): number {
  const arrMin = parseHHmmToMinutes(arrivalTime);
  if (arrMin === null) return 0;
  if (arrMin <= WORK_START_MIN) return 0;
  return calculateNetDeductionMinutes(WORK_START_MIN, arrMin);
}

export function calculateEarlyLeaveDeduction(leaveTime: string): number {
  const leaveMin = parseHHmmToMinutes(leaveTime);
  if (leaveMin === null) return 0;
  if (leaveMin >= WORK_END_MIN) return 0;
  return calculateNetDeductionMinutes(leaveMin, WORK_END_MIN);
}

export function formatOutingRoundedRange(outTime: string, returnTime: string): string {
  const outMin = parseHHmmToMinutes(outTime);
  const retMin = parseHHmmToMinutes(returnTime);
  if (outMin === null || retMin === null) return '';
  return `${minutesToHHmm(floorWorkTime(outMin))}〜${minutesToHHmm(ceilWorkTime(retMin))}`;
}

export function formatLateRoundedRange(arrivalTime: string): string {
  const arrMin = parseHHmmToMinutes(arrivalTime);
  if (arrMin === null) return '08:30〜08:30';
  if (arrMin <= WORK_START_MIN) return '08:30〜08:30';
  return `08:30〜${minutesToHHmm(ceilWorkTime(arrMin))}`;
}

export function formatEarlyLeaveRoundedRange(leaveTime: string): string {
  const leaveMin = parseHHmmToMinutes(leaveTime);
  if (leaveMin === null) return '17:30〜17:30';
  if (leaveMin >= WORK_END_MIN) return '17:30〜17:30';
  return `${minutesToHHmm(floorWorkTime(leaveMin))}〜17:30`;
}

export function formatDurationJapanese(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}時間${pad2(m)}分`;
}

export function formatExportTimestamp(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function formatShortDateWithWeekday(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const d = new Date(parsed.year, parsed.month - 1, parsed.day);
  const weekday = WEEKDAYS_JA[d.getDay()];
  return `${parsed.month}/${parsed.day}（${weekday}）`;
}

export function getWeekdayIndex(iso: string): number {
  const parsed = parseIsoDate(iso);
  if (!parsed) return 0;
  return new Date(parsed.year, parsed.month - 1, parsed.day).getDay();
}

export function getWeekdayLabel(weekdayIndex: number): string {
  return WEEKDAYS_JA[((weekdayIndex % 7) + 7) % 7];
}

// 有給・代休・休日出勤の定時プリセット
export const PAID_LEAVE_TIME_PRESETS = {
  FULL_DAY: { start: '08:30', end: '17:30' },
  HOURS_3_5_AM: { start: '08:30', end: '12:00' },
  HOURS_3_5_PM: { start: '13:50', end: '17:30' },
  HOURS_4_5_AM: { start: '08:30', end: '13:50' },
  HOURS_4_5_PM: { start: '12:50', end: '17:30' },
  COMP_LEAVE: { start: '08:30', end: '17:30' },
} as const;

export type PaidLeaveSlotChoice =
  | 'FULL_DAY'
  | 'HOURS_3_5_AM'
  | 'HOURS_3_5_PM'
  | 'HOURS_4_5_AM'
  | 'HOURS_4_5_PM';

export function getPaidLeavePresetForChoice(choice: PaidLeaveSlotChoice): {
  type: 'FULL_DAY' | 'HOURS_3_5' | 'HOURS_4_5';
  start: string;
  end: string;
  period: 'AM' | 'PM' | null;
  displayLabel: string;
} {
  switch (choice) {
    case 'FULL_DAY':
      return {
        type: 'FULL_DAY',
        start: '08:30',
        end: '17:30',
        period: null,
        displayLabel: '1日有給',
      };
    case 'HOURS_3_5_AM':
      return {
        type: 'HOURS_3_5',
        start: '08:30',
        end: '12:00',
        period: 'AM',
        displayLabel: '3.5H（午前）',
      };
    case 'HOURS_3_5_PM':
      return {
        type: 'HOURS_3_5',
        start: '13:50',
        end: '17:30',
        period: 'PM',
        displayLabel: '3.5H（午後）',
      };
    case 'HOURS_4_5_AM':
      return {
        type: 'HOURS_4_5',
        start: '08:30',
        end: '13:50',
        period: 'AM',
        displayLabel: '4.5H（午前）',
      };
    case 'HOURS_4_5_PM':
      return {
        type: 'HOURS_4_5',
        start: '12:50',
        end: '17:30',
        period: 'PM',
        displayLabel: '4.5H（午後）',
      };
  }
}

export function getPaidLeavePeriodLabel(
  type: string,
  recordTime: string,
  endTime: string,
): '午前' | '午後' | null {
  if (type === 'HOURS_3_5') {
    if (recordTime === '08:30' && endTime === '12:00') return '午前';
    if (recordTime === '13:50' && endTime === '17:30') return '午後';
  }
  if (type === 'HOURS_4_5') {
    if (recordTime === '08:30' && endTime === '13:50') return '午前';
    if (recordTime === '12:50' && endTime === '17:30') return '午後';
  }
  return null;
}

export function getHolidayWorkUnitPreset(
  unit:
    | 'FULL_DAY'
    | 'HALF_3_5_AM'
    | 'HALF_3_5_PM'
    | 'HALF_4_5_AM'
    | 'HALF_4_5_PM'
    | 'CUSTOM_30M',
): { label: string; shortLabel: string; start: string; end: string } {
  switch (unit) {
    case 'FULL_DAY':
      return { label: '1日', shortLabel: '1日', start: '08:30', end: '17:30' };
    case 'HALF_3_5_AM':
      return { label: '3.5H午前', shortLabel: '3.5H午前', start: '08:30', end: '12:00' };
    case 'HALF_3_5_PM':
      return { label: '3.5H午後', shortLabel: '3.5H午後', start: '13:50', end: '17:30' };
    case 'HALF_4_5_AM':
      return { label: '4.5H午前', shortLabel: '4.5H午前', start: '08:30', end: '13:50' };
    case 'HALF_4_5_PM':
      return { label: '4.5H午後', shortLabel: '4.5H午後', start: '12:50', end: '17:30' };
    case 'CUSTOM_30M':
      return { label: '30分刻み', shortLabel: '自由入力', start: '08:30', end: '17:30' };
  }
}

// 休日出勤・自由入力用の30分刻み選択可能リスト（05:00〜23:30）
// - 12:00まで：:00 / :30
// - 12:01〜12:49：休憩中のため除外
// - 12:50〜14:50：12:50基準の:20 / :50（12:50, 13:20, 13:50, 14:20, 14:50）
// - 14:51〜14:59：休憩中のため除外
// - 15:00以降：:00 / :30
export function buildValidWorkTimeOptions30m(): string[] {
  const options: string[] = [];
  // 05:00 (300) .. 12:00 (720)
  for (let m = 5 * 60; m <= BREAK1_START; m += 30) {
    options.push(minutesToHHmm(m));
  }
  // 12:50 (770) .. 14:50 (890)
  for (let m = BREAK1_END; m <= BREAK2_START; m += 30) {
    options.push(minutesToHHmm(m));
  }
  // 15:00 (900) .. 23:30 (1410)
  for (let m = BREAK2_END; m <= 23 * 60 + 30; m += 30) {
    options.push(minutesToHHmm(m));
  }
  return options;
}

export function roundToNearestValid30m(hhmm: string): string {
  const options = buildValidWorkTimeOptions30m();
  const min = parseHHmmToMinutes(hhmm);
  if (min === null) return '08:30';
  let best = options[0];
  let bestDiff = Infinity;
  for (const opt of options) {
    const om = parseHHmmToMinutes(opt) ?? 0;
    const diff = Math.abs(om - min);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = opt;
    }
  }
  return best;
}

export function calculateHolidayWorkMinutes(startTime: string, endTime: string): number {
  const start = parseHHmmToMinutes(startTime);
  const end = parseHHmmToMinutes(endTime);
  if (start === null || end === null || end <= start) return 0;
  const rawDuration = end - start;
  const overlap1 = Math.max(0, Math.min(end, BREAK1_END) - Math.max(start, BREAK1_START));
  const overlap2 = Math.max(0, Math.min(end, BREAK2_END) - Math.max(start, BREAK2_START));
  return Math.max(0, rawDuration - overlap1 - overlap2);
}

export function formatHoursDecimal1(minutes: number): string {
  const hours = Math.max(0, minutes) / 60;
  return `${hours.toFixed(1)}H`;
}
