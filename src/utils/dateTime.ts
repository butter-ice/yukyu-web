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
