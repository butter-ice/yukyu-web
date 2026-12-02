export type LeaveRecordType =
  | 'FULL_DAY'
  | 'HOURS_3_5'
  | 'HOURS_4_5'
  | 'EARLY_LEAVE'
  | 'LATE'
  | 'ABSENCE'
  | 'AUTO_RENEWAL'
  | 'OUTING_OUT'
  | 'OUTING_RETURN'
  | 'OUTING_PAIRED';

export interface LeaveRecordTypeMeta {
  type: LeaveRecordType;
  label: string;
  shortBadge: string;
  isPaidLeave: boolean;
  isAttendance: boolean;
  isAutoRenewal: boolean;
  isOutingType: boolean;
  supportsTimeEdit: boolean;
}

export const LEAVE_RECORD_TYPE_META: Record<LeaveRecordType, LeaveRecordTypeMeta> = {
  FULL_DAY: {
    type: 'FULL_DAY',
    label: '1日有給',
    shortBadge: '1日',
    isPaidLeave: true,
    isAttendance: false,
    isAutoRenewal: false,
    isOutingType: false,
    supportsTimeEdit: false,
  },
  HOURS_3_5: {
    type: 'HOURS_3_5',
    label: '3.5H',
    shortBadge: '3.5H',
    isPaidLeave: true,
    isAttendance: false,
    isAutoRenewal: false,
    isOutingType: false,
    supportsTimeEdit: false,
  },
  HOURS_4_5: {
    type: 'HOURS_4_5',
    label: '4.5H',
    shortBadge: '4.5H',
    isPaidLeave: true,
    isAttendance: false,
    isAutoRenewal: false,
    isOutingType: false,
    supportsTimeEdit: false,
  },
  EARLY_LEAVE: {
    type: 'EARLY_LEAVE',
    label: '早退',
    shortBadge: '早退',
    isPaidLeave: false,
    isAttendance: true,
    isAutoRenewal: false,
    isOutingType: false,
    supportsTimeEdit: true,
  },
  LATE: {
    type: 'LATE',
    label: '遅刻',
    shortBadge: '遅刻',
    isPaidLeave: false,
    isAttendance: true,
    isAutoRenewal: false,
    isOutingType: false,
    supportsTimeEdit: true,
  },
  ABSENCE: {
    type: 'ABSENCE',
    label: '欠勤',
    shortBadge: '欠勤',
    isPaidLeave: false,
    isAttendance: true,
    isAutoRenewal: false,
    isOutingType: false,
    supportsTimeEdit: false,
  },
  AUTO_RENEWAL: {
    type: 'AUTO_RENEWAL',
    label: '自動更新',
    shortBadge: '自動更新',
    isPaidLeave: false,
    isAttendance: false,
    isAutoRenewal: true,
    isOutingType: false,
    supportsTimeEdit: false,
  },
  OUTING_OUT: {
    type: 'OUTING_OUT',
    label: '外出（出た）',
    shortBadge: '外出・出た',
    isPaidLeave: false,
    isAttendance: false,
    isAutoRenewal: false,
    isOutingType: true,
    supportsTimeEdit: true,
  },
  OUTING_RETURN: {
    type: 'OUTING_RETURN',
    label: '外出（戻った）',
    shortBadge: '外出・戻った',
    isPaidLeave: false,
    isAttendance: false,
    isAutoRenewal: false,
    isOutingType: true,
    supportsTimeEdit: true,
  },
  OUTING_PAIRED: {
    type: 'OUTING_PAIRED',
    label: '外出',
    shortBadge: '外出',
    isPaidLeave: false,
    isAttendance: false,
    isAutoRenewal: false,
    isOutingType: true,
    supportsTimeEdit: true,
  },
};

export const VALID_LEAVE_RECORD_TYPES: LeaveRecordType[] = [
  'FULL_DAY',
  'HOURS_3_5',
  'HOURS_4_5',
  'EARLY_LEAVE',
  'LATE',
  'ABSENCE',
  'AUTO_RENEWAL',
  'OUTING_OUT',
  'OUTING_RETURN',
  'OUTING_PAIRED',
];

export type ThemeStyleId =
  | 'STANDARD'
  | 'MRS_GREEN_APPLE'
  | 'FF7_CYBER_HUD'
  | 'MIKU_SOUND'
  | 'EVA_WARNING';

export type FfEditionId =
  | 'FF1'
  | 'FF2'
  | 'FF3'
  | 'FF4'
  | 'FF5'
  | 'FF6'
  | 'FF7_CLASSIC'
  | 'FF7_REMAKE'
  | 'FF8'
  | 'FF9'
  | 'FF10'
  | 'FF11'
  | 'FF12'
  | 'FF13'
  | 'FF14'
  | 'FF15'
  | 'FF16';

export interface AppSettings {
  id: number;
  remainingFullDays: number;
  remaining35Count: number;
  remaining45Count: number;
  renewMonth: number;
  renewDay: number;
  renewGrantFullDays: number;
  renewGrant35Count: number;
  renewGrant45Count: number;
  lastAutoRenewYear: number;
  themeStyle: ThemeStyleId;
  ffEdition: FfEditionId;
  useCustomWallpaper: boolean;
  wallpaperDarkness: number;
  wallpaperUpdatedAt: number;
}

export interface HistoryRecord {
  id: number;
  recordDate: string; // YYYY-MM-DD
  recordTime: string; // HH:mm or ""
  endTime: string; // HH:mm or ""
  deductionMinutes: number;
  type: LeaveRecordType;
  deltaFullDays: number;
  delta35Count: number;
  delta45Count: number;
  memo: string;
  createdAt: number; // Unix epoch ms
}

export interface ClosingPeriod {
  year: number;
  month: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  titleLabel: string;
  shortRangeLabel: string; // M/D〜M/D
}

export interface MonthlySummary {
  usedFullDayEvents: number;
  usedFullSlotDays: number;
  used35Count: number;
  used45Count: number;
  absenceCount: number;
  earlyLeaveCount: number;
  earlyLeaveDeductionMinutes: number;
  lateCount: number;
  lateDeductionMinutes: number;
  outingCount: number;
  outingUnpairedCount: number;
  outingDeductionMinutes: number;
  totalNonWorkingDeductionMinutes: number;
}

export interface YearlySummary {
  earlyLeaveCount: number;
  lateCount: number;
  absenceCount: number;
}

export interface ParsedBackupData {
  exportedAt: string;
  exportedAtMillis: number;
  settings: AppSettings;
  history: Omit<HistoryRecord, 'id'>[];
}
