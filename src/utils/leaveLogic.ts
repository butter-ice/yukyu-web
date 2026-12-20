import {
  AppSettings,
  ClosingPeriod,
  HistoryRecord,
  HolidayWorkUnit,
  LEAVE_RECORD_TYPE_META,
  LeaveRecordType,
  MonthlySummary,
  YearlySummary,
} from '../types';
import {
  calculateEarlyLeaveDeduction,
  calculateHolidayWorkMinutes,
  calculateLateDeduction,
  calculateOutingDeduction,
  effectiveRenewalDateIso,
  formatDurationJapanese,
  formatHoursDecimal1,
  getHolidayWorkUnitPreset,
  getNowHHmm,
  getPaidLeavePeriodLabel,
  getTodayIso,
  PAID_LEAVE_TIME_PRESETS,
  parseHHmmToMinutes,
  parseIsoDate,
  toIsoDate,
} from './dateTime';

export function createDefaultSettings(): AppSettings {
  return {
    id: 1,
    remainingFullDays: 0,
    remaining35Count: 0,
    remaining45Count: 0,
    initialCompLeaveDays: 0,
    renewMonth: 4,
    renewDay: 1,
    renewGrantFullDays: 20,
    renewGrant35Count: 0,
    renewGrant45Count: 0,
    lastAutoRenewYear: new Date().getFullYear(),
    themeStyle: 'STANDARD',
    ffEdition: 'FF7_REMAKE',
    useCustomWallpaper: false,
    wallpaperDarkness: 0.45,
    wallpaperUpdatedAt: 0,
  };
}

export function computeCompLeaveBalance(
  settings: Pick<AppSettings, 'initialCompLeaveDays'>,
  history: HistoryRecord[],
): number {
  let balance = settings.initialCompLeaveDays ?? 0;
  for (const r of history) {
    if (r.type === 'HOLIDAY_WORK' && r.grantCompLeave === true) {
      balance += 1;
    } else if (r.type === 'COMP_LEAVE') {
      balance -= 1;
    }
  }
  return balance;
}

export function sortHistoryRecords(records: HistoryRecord[]): HistoryRecord[] {
  return [...records].sort((a, b) => {
    if (a.recordDate !== b.recordDate) {
      return b.recordDate.localeCompare(a.recordDate);
    }
    if (a.createdAt !== b.createdAt) {
      return b.createdAt - a.createdAt;
    }
    return b.id - a.id;
  });
}

export interface DeltaResult {
  ok: true;
  deltaFullDays: number;
  delta35Count: number;
  delta45Count: number;
}

export interface DeltaError {
  ok: false;
  error: string;
}

export function computeConsumptionDelta(
  full: number,
  c35: number,
  c45: number,
  type: LeaveRecordType,
  mode: 'create' | 'edit' = 'create',
): DeltaResult | DeltaError {
  const actionWord = mode === 'create' ? '使用' : 'へ変更';
  if (type === 'FULL_DAY') {
    if (full >= 1) {
      return { ok: true, deltaFullDays: -1, delta35Count: 0, delta45Count: 0 };
    }
    if (full === 0 && c35 >= 1 && c45 >= 1) {
      return { ok: true, deltaFullDays: 0, delta35Count: -1, delta45Count: -1 };
    }
    return {
      ok: false,
      error: `残数不足のため「1日」${mode === 'create' ? 'を使用' : actionWord}できません（1日枠、または3.5Hと4.5Hの両方が1回以上必要です）`,
    };
  }
  if (type === 'HOURS_3_5') {
    if (c35 >= 1) {
      return { ok: true, deltaFullDays: 0, delta35Count: -1, delta45Count: 0 };
    }
    if (c35 === 0 && full >= 1) {
      return { ok: true, deltaFullDays: -1, delta35Count: 0, delta45Count: 1 };
    }
    return {
      ok: false,
      error: `残数不足のため「3.5H」${mode === 'create' ? 'を使用' : actionWord}できません（3.5H枠、または1日枠が1回以上必要です）`,
    };
  }
  if (type === 'HOURS_4_5') {
    if (c45 >= 1) {
      return { ok: true, deltaFullDays: 0, delta35Count: 0, delta45Count: -1 };
    }
    if (c45 === 0 && full >= 1) {
      return { ok: true, deltaFullDays: -1, delta35Count: 1, delta45Count: 0 };
    }
    return {
      ok: false,
      error: `残数不足のため「4.5H」${mode === 'create' ? 'を使用' : actionWord}できません（4.5H枠、または1日枠が1回以上必要です）`,
    };
  }
  return { ok: true, deltaFullDays: 0, delta35Count: 0, delta45Count: 0 };
}

export function applyDeltaToSettings(
  settings: AppSettings,
  dFull: number,
  d35: number,
  d45: number,
): AppSettings {
  return {
    ...settings,
    remainingFullDays: Math.max(0, settings.remainingFullDays + dFull),
    remaining35Count: Math.max(0, settings.remaining35Count + d35),
    remaining45Count: Math.max(0, settings.remaining45Count + d45),
  };
}

export function reverseEntryFromSettings(
  settings: AppSettings,
  entry: Pick<HistoryRecord, 'deltaFullDays' | 'delta35Count' | 'delta45Count'>,
): AppSettings {
  return {
    ...settings,
    remainingFullDays: Math.max(0, settings.remainingFullDays - entry.deltaFullDays),
    remaining35Count: Math.max(0, settings.remaining35Count - entry.delta35Count),
    remaining45Count: Math.max(0, settings.remaining45Count - entry.delta45Count),
  };
}

export function formatGrantSummary(
  grantFull: number,
  grant35: number,
  grant45: number,
): string {
  const parts: string[] = [];
  if (grantFull > 0) parts.push(`1日:+${grantFull}日`);
  if (grant35 > 0) parts.push(`3.5H:+${grant35}回`);
  if (grant45 > 0) parts.push(`4.5H:+${grant45}回`);
  return parts.length > 0 ? parts.join(' / ') : '付与なし';
}

export function formatHistoryBadge(record: HistoryRecord): string {
  if (record.type === 'FULL_DAY') {
    if (record.deltaFullDays < 0) return '1日（1日枠より消化）';
    if (record.delta35Count < 0 && record.delta45Count < 0) return '1日（3.5H+4.5Hより消化）';
    return '1日';
  }
  if (record.type === 'HOURS_3_5') {
    if (record.deltaFullDays < 0 && record.delta45Count > 0) return '3.5H（1日枠より使用・4.5H+1）';
    return '3.5H';
  }
  if (record.type === 'HOURS_4_5') {
    if (record.deltaFullDays < 0 && record.delta35Count > 0) return '4.5H（1日枠より使用・3.5H+1）';
    return '4.5H';
  }
  if (record.type === 'AUTO_RENEWAL') {
    return '自動更新';
  }
  return LEAVE_RECORD_TYPE_META[record.type].shortBadge;
}

export function formatDeltaImpact(record: HistoryRecord): string {
  const parts: string[] = [];
  if (record.deltaFullDays !== 0) {
    parts.push(`1日枠 ${record.deltaFullDays > 0 ? `+${record.deltaFullDays}` : record.deltaFullDays}日`);
  }
  if (record.delta35Count !== 0) {
    parts.push(`3.5H ${record.delta35Count > 0 ? `+${record.delta35Count}` : record.delta35Count}回`);
  }
  if (record.delta45Count !== 0) {
    parts.push(`4.5H ${record.delta45Count > 0 ? `+${record.delta45Count}` : record.delta45Count}回`);
  }
  return parts.length > 0 ? parts.join(' / ') : '残数変動なし';
}

export function formatMonthlyUsedSummary(summary: MonthlySummary): {
  mainLine: string;
  subLine: string | null;
} {
  const parts: string[] = [];
  if (summary.usedFullSlotDays > 0) parts.push(`1日枠 × ${summary.usedFullSlotDays}日`);
  if (summary.used35Count > 0) parts.push(`3.5H × ${summary.used35Count}回`);
  if (summary.used45Count > 0) parts.push(`4.5H × ${summary.used45Count}回`);
  const mainLine = parts.length > 0 ? parts.join(' / ') : '0回';
  const subLine =
    summary.usedFullDayEvents > summary.usedFullSlotDays
      ? `（1日有給 計${summary.usedFullDayEvents}日取得）`
      : null;
  return { mainLine, subLine };
}

export function createClosingPeriod(year: number, month: number): ClosingPeriod {
  const startYear = month === 1 ? year - 1 : year;
  const startMonth = month === 1 ? 12 : month - 1;
  const startDate = toIsoDate(startYear, startMonth, 21);
  const endDate = toIsoDate(year, month, 20);
  const shortRangeLabel = `${startMonth}/21〜${month}/20`;
  const titleLabel = `${year}年${month}月度（${shortRangeLabel}）`;
  return {
    year,
    month,
    startDate,
    endDate,
    titleLabel,
    shortRangeLabel,
  };
}

export function getClosingPeriodForDate(isoDate: string): ClosingPeriod {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) {
    const now = new Date();
    return getClosingPeriodForDate(toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate()));
  }
  if (parsed.day <= 20) {
    return createClosingPeriod(parsed.year, parsed.month);
  }
  if (parsed.month === 12) {
    return createClosingPeriod(parsed.year + 1, 1);
  }
  return createClosingPeriod(parsed.year, parsed.month + 1);
}

export function shiftClosingPeriod(period: ClosingPeriod, deltaMonths: number): ClosingPeriod {
  const zeroBased = period.year * 12 + (period.month - 1) + deltaMonths;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = ((zeroBased % 12) + 12) % 12 + 1;
  return createClosingPeriod(nextYear, nextMonth);
}

export function computeMonthlySummary(records: HistoryRecord[], period: ClosingPeriod): MonthlySummary {
  const summary: MonthlySummary = {
    usedFullDayEvents: 0,
    usedFullSlotDays: 0,
    used35Count: 0,
    used45Count: 0,
    absenceCount: 0,
    earlyLeaveCount: 0,
    earlyLeaveDeductionMinutes: 0,
    lateCount: 0,
    lateDeductionMinutes: 0,
    outingCount: 0,
    outingUnpairedCount: 0,
    outingDeductionMinutes: 0,
    totalNonWorkingDeductionMinutes: 0,
    holidayWorkCount: 0,
    holidayWorkMinutes: 0,
    compLeaveCount: 0,
  };

  for (const r of records) {
    if (r.recordDate < period.startDate || r.recordDate > period.endDate) continue;
    switch (r.type) {
      case 'FULL_DAY':
        summary.usedFullDayEvents += 1;
        summary.usedFullSlotDays += Math.max(0, -r.deltaFullDays);
        summary.used35Count += Math.max(0, -r.delta35Count);
        summary.used45Count += Math.max(0, -r.delta45Count);
        break;
      case 'HOURS_3_5':
        summary.used35Count += r.delta35Count < 0 ? -r.delta35Count : 1;
        break;
      case 'HOURS_4_5':
        summary.used45Count += r.delta45Count < 0 ? -r.delta45Count : 1;
        break;
      case 'ABSENCE':
        summary.absenceCount += 1;
        break;
      case 'EARLY_LEAVE':
        summary.earlyLeaveCount += 1;
        summary.earlyLeaveDeductionMinutes += Math.max(0, r.deductionMinutes);
        break;
      case 'LATE':
        summary.lateCount += 1;
        summary.lateDeductionMinutes += Math.max(0, r.deductionMinutes);
        break;
      case 'OUTING_PAIRED':
        summary.outingCount += 1;
        summary.outingDeductionMinutes += Math.max(0, r.deductionMinutes);
        break;
      case 'OUTING_OUT':
      case 'OUTING_RETURN':
        summary.outingUnpairedCount += 1;
        break;
      case 'HOLIDAY_WORK': {
        summary.holidayWorkCount += 1;
        const workMin =
          typeof r.holidayWorkMinutes === 'number'
            ? r.holidayWorkMinutes
            : calculateHolidayWorkMinutes(r.recordTime, r.endTime);
        summary.holidayWorkMinutes += Math.max(0, workMin);
        break;
      }
      case 'COMP_LEAVE':
        summary.compLeaveCount += 1;
        break;
      case 'AUTO_RENEWAL':
        break;
    }
  }

  summary.totalNonWorkingDeductionMinutes =
    summary.earlyLeaveDeductionMinutes +
    summary.lateDeductionMinutes +
    summary.outingDeductionMinutes;

  return summary;
}

export function computeYearlySummary(records: HistoryRecord[], year: number): YearlySummary {
  const prefix = `${year}-`;
  let earlyLeaveCount = 0;
  let lateCount = 0;
  let absenceCount = 0;
  for (const r of records) {
    if (!r.recordDate.startsWith(prefix)) continue;
    if (r.type === 'EARLY_LEAVE') earlyLeaveCount += 1;
    else if (r.type === 'LATE') lateCount += 1;
    else if (r.type === 'ABSENCE') absenceCount += 1;
  }
  return { earlyLeaveCount, lateCount, absenceCount };
}

export function checkAndApplyAutoRenewal(
  settings: AppSettings,
  todayIso: string = getTodayIso(),
): {
  updated: boolean;
  newSettings: AppSettings;
  newRecord: Omit<HistoryRecord, 'id'> | null;
  snackbarMessage: string | null;
} {
  const hasGrant =
    settings.renewGrantFullDays > 0 ||
    settings.renewGrant35Count > 0 ||
    settings.renewGrant45Count > 0;
  if (!hasGrant) {
    return { updated: false, newSettings: settings, newRecord: null, snackbarMessage: null };
  }
  const todayParsed = parseIsoDate(todayIso);
  if (!todayParsed) {
    return { updated: false, newSettings: settings, newRecord: null, snackbarMessage: null };
  }
  const currentYear = todayParsed.year;
  if (settings.lastAutoRenewYear >= currentYear) {
    return { updated: false, newSettings: settings, newRecord: null, snackbarMessage: null };
  }
  const renewalDateIso = effectiveRenewalDateIso(
    currentYear,
    settings.renewMonth,
    settings.renewDay,
  );
  if (renewalDateIso > todayIso) {
    return { updated: false, newSettings: settings, newRecord: null, snackbarMessage: null };
  }

  const grantSummary = formatGrantSummary(
    settings.renewGrantFullDays,
    settings.renewGrant35Count,
    settings.renewGrant45Count,
  );
  const newSettings: AppSettings = {
    ...settings,
    remainingFullDays: settings.remainingFullDays + settings.renewGrantFullDays,
    remaining35Count: settings.remaining35Count + settings.renewGrant35Count,
    remaining45Count: settings.remaining45Count + settings.renewGrant45Count,
    lastAutoRenewYear: currentYear,
  };
  const newRecord: Omit<HistoryRecord, 'id'> = {
    recordDate: renewalDateIso,
    recordTime: '',
    endTime: '',
    deductionMinutes: 0,
    type: 'AUTO_RENEWAL',
    deltaFullDays: settings.renewGrantFullDays,
    delta35Count: settings.renewGrant35Count,
    delta45Count: settings.renewGrant45Count,
    memo: `自動更新（${grantSummary}）`,
    createdAt: Date.now(),
  };
  return {
    updated: true,
    newSettings,
    newRecord,
    snackbarMessage: `今年の有給休暇が自動更新されました（${grantSummary}）`,
  };
}

export function buildManualRegisterMessage(
  type: LeaveRecordType,
  delta: { deltaFullDays: number; delta35Count: number; delta45Count: number },
  startTime: string,
  endTime: string,
  deductionMinutes: number,
  isMgaMode: boolean,
  extra?: {
    grantCompLeave?: boolean;
    holidayWorkMinutes?: number;
  },
): string {
  let msg = '';
  const periodLabel = getPaidLeavePeriodLabel(type, startTime, endTime);
  const periodSuffix = periodLabel ? `（${periodLabel}）` : '';

  if (type === 'FULL_DAY') {
    if (delta.deltaFullDays < 0) {
      msg = '1日有給を登録しました（1日枠より -1日消化）';
    } else {
      msg = '1日有給を登録しました（3.5H+4.5H枠より各 -1回消化）';
    }
  } else if (type === 'HOURS_3_5') {
    if (delta.deltaFullDays < 0 && delta.delta45Count > 0) {
      msg = `3.5H${periodSuffix}有給を登録しました（1日枠より -1日消化・4.5H +1回追加）`;
    } else {
      msg = `3.5H${periodSuffix}有給を登録しました（3.5H枠より -1回消化）`;
    }
  } else if (type === 'HOURS_4_5') {
    if (delta.deltaFullDays < 0 && delta.delta35Count > 0) {
      msg = `4.5H${periodSuffix}有給を登録しました（1日枠より -1日消化・3.5H +1回追加）`;
    } else {
      msg = `4.5H${periodSuffix}有給を登録しました（4.5H枠より -1回消化）`;
    }
  } else if (type === 'OUTING_PAIRED') {
    msg = `外出（${startTime}〜${endTime}・控除 ${formatDurationJapanese(deductionMinutes)}）を記録しました`;
  } else if (type === 'LATE' || type === 'EARLY_LEAVE') {
    const shortBadge = LEAVE_RECORD_TYPE_META[type].shortBadge;
    msg = `${shortBadge}（${startTime}・控除 ${formatDurationJapanese(deductionMinutes)}）を記録しました`;
  } else if (type === 'ABSENCE') {
    msg = '欠勤を記録しました';
  } else if (type === 'HOLIDAY_WORK') {
    const workMin =
      typeof extra?.holidayWorkMinutes === 'number'
        ? extra.holidayWorkMinutes
        : calculateHolidayWorkMinutes(startTime, endTime);
    const grantText = extra?.grantCompLeave ? '・代休+1日付与' : '';
    msg = `休日出勤（${startTime}〜${endTime}・${formatHoursDecimal1(workMin)}${grantText}）を記録しました`;
  } else if (type === 'COMP_LEAVE') {
    msg = '代休（08:30〜17:30・代休残 -1日）を登録しました';
  }

  if (isMgaMode && msg) {
    const isPaid = LEAVE_RECORD_TYPE_META[type].isPaidLeave;
    msg += isPaid ? '・記録完了！ケセラセラ♪' : '・お疲れさまです！登録しました♪';
  }
  return msg;
}

export function performQuickStampLogic(
  action: 'OUTING_OUT' | 'OUTING_RETURN' | 'LATE' | 'EARLY_LEAVE',
  history: HistoryRecord[],
  isMgaMode: boolean,
): {
  mode: 'insert' | 'update';
  record: Omit<HistoryRecord, 'id'> | HistoryRecord;
  message: string;
} {
  const today = getTodayIso();
  const nowTime = getNowHHmm();
  const nowMs = Date.now();
  const suffix = isMgaMode ? '・お疲れさまです！登録しました♪' : '';

  if (action === 'OUTING_OUT') {
    return {
      mode: 'insert',
      record: {
        recordDate: today,
        recordTime: nowTime,
        endTime: '',
        deductionMinutes: 0,
        type: 'OUTING_OUT',
        deltaFullDays: 0,
        delta35Count: 0,
        delta45Count: 0,
        memo: '',
        createdAt: nowMs,
      },
      message: `${nowTime} に「外出（出た）」を記録しました${suffix}`,
    };
  }

  if (action === 'OUTING_RETURN') {
    const latestOut = sortHistoryRecords(
      history.filter((h) => h.recordDate === today && h.type === 'OUTING_OUT'),
    )[0];

    if (latestOut) {
      const deduction = calculateOutingDeduction(latestOut.recordTime, nowTime);
      const updatedRecord: HistoryRecord = {
        ...latestOut,
        type: 'OUTING_PAIRED',
        endTime: nowTime,
        deductionMinutes: deduction,
      };
      return {
        mode: 'update',
        record: updatedRecord,
        message: `${latestOut.recordTime}〜${nowTime} の外出を記録（控除 ${formatDurationJapanese(deduction)}）${suffix}`,
      };
    }

    return {
      mode: 'insert',
      record: {
        recordDate: today,
        recordTime: nowTime,
        endTime: '',
        deductionMinutes: 0,
        type: 'OUTING_RETURN',
        deltaFullDays: 0,
        delta35Count: 0,
        delta45Count: 0,
        memo: '',
        createdAt: nowMs,
      },
      message: `${nowTime} に「外出（戻った）」を記録しました（出た時刻は履歴から入力可）${suffix}`,
    };
  }

  if (action === 'LATE') {
    const deduction = calculateLateDeduction(nowTime);
    return {
      mode: 'insert',
      record: {
        recordDate: today,
        recordTime: nowTime,
        endTime: '',
        deductionMinutes: deduction,
        type: 'LATE',
        deltaFullDays: 0,
        delta35Count: 0,
        delta45Count: 0,
        memo: '',
        createdAt: nowMs,
      },
      message: `${nowTime} に遅刻を記録しました（控除 ${formatDurationJapanese(deduction)}）${suffix}`,
    };
  }

  const deduction = calculateEarlyLeaveDeduction(nowTime);
  return {
    mode: 'insert',
    record: {
      recordDate: today,
      recordTime: nowTime,
      endTime: '',
      deductionMinutes: deduction,
      type: 'EARLY_LEAVE',
      deltaFullDays: 0,
      delta35Count: 0,
      delta45Count: 0,
      memo: '',
      createdAt: nowMs,
    },
    message: `${nowTime} に早退を記録しました（控除 ${formatDurationJapanese(deduction)}）${suffix}`,
  };
}

export function applyHistoryEditLogic(
  existing: HistoryRecord,
  currentSettings: AppSettings,
  params: {
    newDate: string;
    newType: LeaveRecordType;
    newStartTime: string;
    newEndTime: string;
    newMemo: string;
    newGrantCompLeave?: boolean;
    newHolidayWorkUnit?: HolidayWorkUnit;
  },
): { ok: true; updatedRecord: HistoryRecord; updatedSettings: AppSettings } | { ok: false; error: string } {
  const {
    newDate,
    newType,
    newStartTime,
    newEndTime,
    newMemo,
    newGrantCompLeave,
    newHolidayWorkUnit,
  } = params;
  const oldType = existing.type;

  if (oldType === 'AUTO_RENEWAL') {
    return {
      ok: true,
      updatedRecord: {
        ...existing,
        recordDate: newDate,
        memo: newMemo.trim() !== '' ? newMemo.trim() : existing.memo,
      },
      updatedSettings: currentSettings,
    };
  }

  const oldIsOuting = LEAVE_RECORD_TYPE_META[oldType].isOutingType;
  const newIsOuting = LEAVE_RECORD_TYPE_META[newType].isOutingType;
  const isSameCategoryGroup = oldType === newType || (oldIsOuting && newIsOuting);

  let nextSettings = currentSettings;
  let nextDeltaFull = existing.deltaFullDays;
  let nextDelta35 = existing.delta35Count;
  let nextDelta45 = existing.delta45Count;

  if (!isSameCategoryGroup) {
    const baseSettings = reverseEntryFromSettings(currentSettings, existing);
    const deltaRes = computeConsumptionDelta(
      baseSettings.remainingFullDays,
      baseSettings.remaining35Count,
      baseSettings.remaining45Count,
      newType,
      'edit',
    );
    if (!deltaRes.ok) {
      return { ok: false, error: deltaRes.error };
    }
    nextDeltaFull = deltaRes.deltaFullDays;
    nextDelta35 = deltaRes.delta35Count;
    nextDelta45 = deltaRes.delta45Count;
    nextSettings = applyDeltaToSettings(
      baseSettings,
      nextDeltaFull,
      nextDelta35,
      nextDelta45,
    );
  }

  let resolvedType: LeaveRecordType = newType;
  let resolvedStart = '';
  let resolvedEnd = '';
  let resolvedDeduction = 0;
  let resolvedGrantCompLeave: boolean | undefined = undefined;
  let resolvedHolidayWorkUnit: HolidayWorkUnit | undefined = undefined;
  let resolvedHolidayWorkMinutes: number | undefined = undefined;

  if (newIsOuting) {
    const s = newStartTime.trim();
    const e = newEndTime.trim();
    if (s && e) {
      const sMin = parseHHmmToMinutes(s);
      const eMin = parseHHmmToMinutes(e);
      if (sMin === null || eMin === null || eMin <= sMin) {
        return {
          ok: false,
          error: '戻った時刻は出た時刻より後の時刻を指定してください',
        };
      }
      resolvedType = 'OUTING_PAIRED';
      resolvedStart = s;
      resolvedEnd = e;
      resolvedDeduction = calculateOutingDeduction(s, e);
    } else if (s) {
      resolvedType = 'OUTING_OUT';
      resolvedStart = s;
      resolvedEnd = '';
      resolvedDeduction = 0;
    } else if (e) {
      resolvedType = 'OUTING_RETURN';
      resolvedStart = e;
      resolvedEnd = '';
      resolvedDeduction = 0;
    } else {
      return {
        ok: false,
        error: '出た時刻または戻った時刻を少なくとも1つ指定してください',
      };
    }
  } else if (newType === 'LATE') {
    resolvedStart = newStartTime.trim() || getNowHHmm();
    resolvedEnd = '';
    resolvedDeduction = calculateLateDeduction(resolvedStart);
  } else if (newType === 'EARLY_LEAVE') {
    resolvedStart = newStartTime.trim() || getNowHHmm();
    resolvedEnd = '';
    resolvedDeduction = calculateEarlyLeaveDeduction(resolvedStart);
  } else if (newType === 'FULL_DAY') {
    resolvedStart = PAID_LEAVE_TIME_PRESETS.FULL_DAY.start;
    resolvedEnd = PAID_LEAVE_TIME_PRESETS.FULL_DAY.end;
    resolvedDeduction = 0;
  } else if (newType === 'HOURS_3_5') {
    const s = newStartTime.trim();
    const e = newEndTime.trim();
    if (
      (s === PAID_LEAVE_TIME_PRESETS.HOURS_3_5_AM.start &&
        e === PAID_LEAVE_TIME_PRESETS.HOURS_3_5_AM.end) ||
      (s === PAID_LEAVE_TIME_PRESETS.HOURS_3_5_PM.start &&
        e === PAID_LEAVE_TIME_PRESETS.HOURS_3_5_PM.end)
    ) {
      resolvedStart = s;
      resolvedEnd = e;
    } else {
      resolvedStart = PAID_LEAVE_TIME_PRESETS.HOURS_3_5_AM.start;
      resolvedEnd = PAID_LEAVE_TIME_PRESETS.HOURS_3_5_AM.end;
    }
    resolvedDeduction = 0;
  } else if (newType === 'HOURS_4_5') {
    const s = newStartTime.trim();
    const e = newEndTime.trim();
    if (
      (s === PAID_LEAVE_TIME_PRESETS.HOURS_4_5_AM.start &&
        e === PAID_LEAVE_TIME_PRESETS.HOURS_4_5_AM.end) ||
      (s === PAID_LEAVE_TIME_PRESETS.HOURS_4_5_PM.start &&
        e === PAID_LEAVE_TIME_PRESETS.HOURS_4_5_PM.end)
    ) {
      resolvedStart = s;
      resolvedEnd = e;
    } else {
      resolvedStart = PAID_LEAVE_TIME_PRESETS.HOURS_4_5_AM.start;
      resolvedEnd = PAID_LEAVE_TIME_PRESETS.HOURS_4_5_AM.end;
    }
    resolvedDeduction = 0;
  } else if (newType === 'HOLIDAY_WORK') {
    const unit: HolidayWorkUnit = newHolidayWorkUnit ?? existing.holidayWorkUnit ?? 'FULL_DAY';
    const preset = getHolidayWorkUnitPreset(unit);
    const s = unit === 'CUSTOM_30M' ? newStartTime.trim() || preset.start : preset.start;
    const e = unit === 'CUSTOM_30M' ? newEndTime.trim() || preset.end : preset.end;
    const sMin = parseHHmmToMinutes(s);
    const eMin = parseHHmmToMinutes(e);
    if (sMin === null || eMin === null || eMin <= sMin) {
      return {
        ok: false,
        error: '退社時刻は出社時刻より後の時刻を指定してください',
      };
    }
    const workMin = calculateHolidayWorkMinutes(s, e);
    resolvedStart = s;
    resolvedEnd = e;
    resolvedDeduction = 0;
    resolvedHolidayWorkUnit = unit;
    resolvedHolidayWorkMinutes = workMin;
    resolvedGrantCompLeave =
      typeof newGrantCompLeave === 'boolean' ? newGrantCompLeave : workMin >= 480;
  } else if (newType === 'COMP_LEAVE') {
    resolvedStart = PAID_LEAVE_TIME_PRESETS.COMP_LEAVE.start;
    resolvedEnd = PAID_LEAVE_TIME_PRESETS.COMP_LEAVE.end;
    resolvedDeduction = 0;
  } else {
    resolvedStart = '';
    resolvedEnd = '';
    resolvedDeduction = 0;
  }

  return {
    ok: true,
    updatedRecord: {
      ...existing,
      recordDate: newDate,
      type: resolvedType,
      recordTime: resolvedStart,
      endTime: resolvedEnd,
      deductionMinutes: resolvedDeduction,
      deltaFullDays: nextDeltaFull,
      delta35Count: nextDelta35,
      delta45Count: nextDelta45,
      memo: newMemo.trim(),
      grantCompLeave: resolvedGrantCompLeave,
      holidayWorkUnit: resolvedHolidayWorkUnit,
      holidayWorkMinutes: resolvedHolidayWorkMinutes,
    },
    updatedSettings: nextSettings,
  };
}
