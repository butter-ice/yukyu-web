import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Check, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import {
  AppSettings,
  HolidayWorkUnit,
  LEAVE_RECORD_TYPE_META,
  LeaveRecordType,
} from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import {
  addDaysIso,
  buildValidWorkTimeOptions30m,
  calculateEarlyLeaveDeduction,
  calculateHolidayWorkMinutes,
  calculateLateDeduction,
  calculateOutingDeduction,
  formatDurationJapanese,
  formatEarlyLeaveRoundedRange,
  formatHoursDecimal1,
  formatJapaneseDate,
  formatLateRoundedRange,
  formatOutingRoundedRange,
  getDefaultOutingTimes,
  getHolidayWorkUnitPreset,
  getNowHHmm,
  getPaidLeavePresetForChoice,
  getTodayIso,
  PAID_LEAVE_TIME_PRESETS,
  PaidLeaveSlotChoice,
  parseHHmmToMinutes,
  roundToNearestValid30m,
} from '../utils/dateTime';
import { ThemedCard } from './ThemeCanvasLayers';

interface QuickInputCardProps {
  settings: AppSettings;
  compLeaveBalance: number;
  selectedDate: string;
  onChangeSelectedDate: (date: string) => void;
  tokens: ThemeTokens;
  onRegister: (params: {
    date: string;
    type: LeaveRecordType;
    startTime: string;
    endTime: string;
    memo: string;
    grantCompLeave?: boolean;
    holidayWorkUnit?: HolidayWorkUnit;
    holidayWorkMinutes?: number;
  }) => boolean;
  onOpenDatePicker: (currentDate: string, onSelect: (next: string) => void) => void;
  onOpenTimePicker: (
    title: string,
    currentTime: string,
    onSelect: (next: string) => void,
  ) => void;
}

const HOLIDAY_WORK_UNITS: HolidayWorkUnit[] = [
  'FULL_DAY',
  'HALF_3_5_AM',
  'HALF_3_5_PM',
  'HALF_4_5_AM',
  'HALF_4_5_PM',
  'CUSTOM_30M',
];

export const QuickInputCard: React.FC<QuickInputCardProps> = ({
  settings,
  compLeaveBalance,
  selectedDate,
  onChangeSelectedDate,
  tokens,
  onRegister,
  onOpenDatePicker,
  onOpenTimePicker,
}) => {
  const [selectedType, setSelectedType] = useState<LeaveRecordType | null>(null);
  const [selectedPaidChoice, setSelectedPaidChoice] = useState<PaidLeaveSlotChoice | null>(null);
  const [singleTime, setSingleTime] = useState<string>(() => getNowHHmm());
  const [outingStart, setOutingStart] = useState<string>(() => getDefaultOutingTimes().start);
  const [outingEnd, setOutingEnd] = useState<string>(() => getDefaultOutingTimes().end);
  const [hwUnit, setHwUnit] = useState<HolidayWorkUnit>('FULL_DAY');
  const [hwStart, setHwStart] = useState<string>('08:30');
  const [hwEnd, setHwEnd] = useState<string>('17:30');
  const [hwGrantComp, setHwGrantComp] = useState<boolean>(true);
  const [memo, setMemo] = useState<string>('');

  const timeOptions30m = useMemo(() => buildValidWorkTimeOptions30m(), []);

  const today = getTodayIso();
  const isToday = selectedDate === today;

  const handleSelectPaidChoice = (choice: PaidLeaveSlotChoice) => {
    if (selectedPaidChoice === choice) {
      setSelectedPaidChoice(null);
      setSelectedType(null);
      return;
    }
    const preset = getPaidLeavePresetForChoice(choice);
    setSelectedPaidChoice(choice);
    setSelectedType(preset.type);
  };

  const handleSelectAttendanceType = (t: LeaveRecordType) => {
    if (selectedType === t) {
      setSelectedType(null);
      setSelectedPaidChoice(null);
      return;
    }
    setSelectedPaidChoice(null);
    setSelectedType(t);
    if (t === 'LATE' || t === 'EARLY_LEAVE') {
      setSingleTime(getNowHHmm());
    } else if (t === 'OUTING_PAIRED') {
      const def = getDefaultOutingTimes();
      setOutingStart(def.start);
      setOutingEnd(def.end);
    } else if (t === 'HOLIDAY_WORK') {
      const preset = getHolidayWorkUnitPreset('FULL_DAY');
      setHwUnit('FULL_DAY');
      setHwStart(preset.start);
      setHwEnd(preset.end);
      setHwGrantComp(calculateHolidayWorkMinutes(preset.start, preset.end) >= 480);
    }
  };

  const handleSelectHwUnit = (unit: HolidayWorkUnit) => {
    setHwUnit(unit);
    if (unit !== 'CUSTOM_30M') {
      const preset = getHolidayWorkUnitPreset(unit);
      setHwStart(preset.start);
      setHwEnd(preset.end);
      setHwGrantComp(calculateHolidayWorkMinutes(preset.start, preset.end) >= 480);
    } else {
      const mins = calculateHolidayWorkMinutes(hwStart, hwEnd);
      setHwGrantComp(mins >= 480);
    }
  };

  const handleHwStartChange = (val: string) => {
    setHwStart(val);
    const mins = calculateHolidayWorkMinutes(val, hwEnd);
    setHwGrantComp(mins >= 480);
  };

  const handleHwEndChange = (val: string) => {
    setHwEnd(val);
    const mins = calculateHolidayWorkMinutes(hwStart, val);
    setHwGrantComp(mins >= 480);
  };

  const handleRoundNowToHw = () => {
    const rounded = roundToNearestValid30m(getNowHHmm());
    const startMin = parseHHmmToMinutes(hwStart) ?? 510;
    const nowMin = parseHHmmToMinutes(rounded) ?? 1050;
    if (nowMin <= startMin) {
      handleHwStartChange(rounded);
    } else {
      handleHwEndChange(rounded);
    }
  };

  // Subtitles for Group 1
  const fullSub =
    settings.remainingFullDays > 0
      ? `あと${settings.remainingFullDays}日`
      : settings.remaining35Count > 0 && settings.remaining45Count > 0
        ? '3.5+4.5で消化'
        : 'あと0日';

  const h35Sub =
    settings.remaining35Count > 0
      ? `あと${settings.remaining35Count}回`
      : settings.remainingFullDays > 0
        ? '1日枠で消化'
        : 'あと0回';

  const h45Sub =
    settings.remaining45Count > 0
      ? `あと${settings.remaining45Count}回`
      : settings.remainingFullDays > 0
        ? '1日枠で消化'
        : 'あと0回';

  const attendanceOptions: Array<{ type: LeaveRecordType; title: string; badge?: string }> = [
    { type: 'EARLY_LEAVE', title: '早退' },
    { type: 'LATE', title: '遅刻' },
    { type: 'OUTING_PAIRED', title: '外出' },
    { type: 'ABSENCE', title: '欠勤' },
    { type: 'HOLIDAY_WORK', title: '休日出勤' },
    { type: 'COMP_LEAVE', title: '代休', badge: `残${compLeaveBalance}日` },
  ];

  // Validation & Preview
  const outStartMin = parseHHmmToMinutes(outingStart);
  const outEndMin = parseHHmmToMinutes(outingEnd);
  const isOutingValid =
    outStartMin !== null && outEndMin !== null && outEndMin > outStartMin;

  const outingDeduction = isOutingValid ? calculateOutingDeduction(outingStart, outingEnd) : 0;
  const outingRange = isOutingValid ? formatOutingRoundedRange(outingStart, outingEnd) : '';

  const singleDeduction =
    selectedType === 'LATE'
      ? calculateLateDeduction(singleTime)
      : selectedType === 'EARLY_LEAVE'
        ? calculateEarlyLeaveDeduction(singleTime)
        : 0;
  const singleRange =
    selectedType === 'LATE'
      ? formatLateRoundedRange(singleTime)
      : selectedType === 'EARLY_LEAVE'
        ? formatEarlyLeaveRoundedRange(singleTime)
        : '';

  const hwStartMin = parseHHmmToMinutes(hwStart);
  const hwEndMin = parseHHmmToMinutes(hwEnd);
  const isHwValid = hwStartMin !== null && hwEndMin !== null && hwEndMin > hwStartMin;
  const hwWorkMinutes = isHwValid ? calculateHolidayWorkMinutes(hwStart, hwEnd) : 0;

  const canSubmit =
    selectedType !== null &&
    (selectedType !== 'OUTING_PAIRED' || isOutingValid) &&
    (selectedType !== 'HOLIDAY_WORK' || isHwValid);

  const submitLabel = selectedType
    ? selectedPaidChoice
      ? `「${getPaidLeavePresetForChoice(selectedPaidChoice).displayLabel}」を登録する`
      : `「${LEAVE_RECORD_TYPE_META[selectedType].label}」を登録する`
    : '種類を選んで「登録する」';

  const handleSubmit = () => {
    if (!selectedType || !canSubmit) return;

    let startTime = '';
    let endTime = '';
    let grantCompLeave: boolean | undefined = undefined;
    let holidayWorkUnit: HolidayWorkUnit | undefined = undefined;
    let holidayWorkMinutes: number | undefined = undefined;

    if (selectedPaidChoice) {
      const preset = getPaidLeavePresetForChoice(selectedPaidChoice);
      startTime = preset.start;
      endTime = preset.end;
    } else if (selectedType === 'OUTING_PAIRED') {
      startTime = outingStart;
      endTime = outingEnd;
    } else if (selectedType === 'LATE' || selectedType === 'EARLY_LEAVE') {
      startTime = singleTime;
    } else if (selectedType === 'HOLIDAY_WORK') {
      startTime = hwStart;
      endTime = hwEnd;
      grantCompLeave = hwGrantComp;
      holidayWorkUnit = hwUnit;
      holidayWorkMinutes = hwWorkMinutes;
    } else if (selectedType === 'COMP_LEAVE') {
      startTime = PAID_LEAVE_TIME_PRESETS.COMP_LEAVE.start;
      endTime = PAID_LEAVE_TIME_PRESETS.COMP_LEAVE.end;
    }

    const ok = onRegister({
      date: selectedDate,
      type: selectedType,
      startTime,
      endTime,
      memo,
      grantCompLeave,
      holidayWorkUnit,
      holidayWorkMinutes,
    });
    if (ok) {
      setSelectedType(null);
      setSelectedPaidChoice(null);
      setMemo('');
    }
  };

  const renderPaidSplitBtn = (
    choice: PaidLeaveSlotChoice,
    label: string,
    timeHint: string,
    sub?: string,
  ) => {
    const selected = selectedPaidChoice === choice;
    return (
      <button
        type="button"
        onClick={() => handleSelectPaidChoice(choice)}
        className="relative flex min-h-[42px] w-full flex-col items-center justify-center border px-1 py-1 transition active:scale-[0.98]"
        style={{
          backgroundColor: selected ? tokens.primaryContainer : tokens.optionUnselectedBg,
          borderColor: selected ? tokens.primary : tokens.outline,
          borderWidth: selected ? '2px' : '1px',
          borderRadius: `${Math.max(tokens.btnRadiusPx - 2, 4)}px`,
        }}
      >
        {selected && (
          <span
            className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full"
            style={{
              backgroundColor: tokens.primary,
              color: tokens.primaryTextOnPrimary,
            }}
          >
            <Check className="h-2.5 w-2.5 stroke-[3]" />
          </span>
        )}
        <span
          className="text-[11px] font-extrabold leading-tight"
          style={{ color: selected ? tokens.onPrimaryContainer : tokens.textPrimary }}
        >
          {label}
        </span>
        <span
          className="tabular-nums mt-0.5 text-[9px] font-semibold leading-none"
          style={{ color: selected ? tokens.onPrimaryContainer : tokens.textSecondary }}
        >
          {timeHint}
        </span>
        {sub && (
          <span
            className="tabular-nums text-[9px] font-medium leading-tight opacity-85"
            style={{ color: selected ? tokens.onPrimaryContainer : tokens.textSecondary }}
          >
            {sub}
          </span>
        )}
      </button>
    );
  };

  return (
    <ThemedCard tokens={tokens}>
      <div className="p-4">
        {/* 1. Date selector bar */}
        <div
          className="flex items-center justify-between gap-1 border p-1"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.outline,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          <button
            type="button"
            onClick={() => onChangeSelectedDate(addDaysIso(selectedDate, -1))}
            className="flex h-12 w-12 shrink-0 items-center justify-center transition active:scale-95"
            style={{ color: tokens.textPrimary }}
            aria-label="前日"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDatePicker(selectedDate, onChangeSelectedDate)}
              className="tabular-nums flex min-h-[48px] items-center gap-1.5 truncate px-2 text-sm font-bold"
              style={{ color: tokens.textPrimary }}
            >
              <Calendar className="h-4 w-4 shrink-0" style={{ color: tokens.primary }} />
              <span className="truncate">
                {formatJapaneseDate(selectedDate)}
                {isToday ? '（今日）' : ''}
              </span>
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => onChangeSelectedDate(today)}
                className="min-h-[36px] shrink-0 px-2.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: tokens.primaryContainer,
                  color: tokens.onPrimaryContainer,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                今日
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onChangeSelectedDate(addDaysIso(selectedDate, 1))}
            className="flex h-12 w-12 shrink-0 items-center justify-center transition active:scale-95"
            style={{ color: tokens.textPrimary }}
            aria-label="翌日"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* 2. Group 1: Paid Leave (3 columns with AM/PM split for 3.5H & 4.5H) */}
        <div className="mt-3.5">
          <p className="mb-1.5 text-xs font-bold" style={{ color: tokens.textSecondary }}>
            有給消費（残り回数が減る）
          </p>
          <div className="grid grid-cols-3 gap-2">
            {/* Left: 1日 */}
            <button
              type="button"
              onClick={() => handleSelectPaidChoice('FULL_DAY')}
              className="relative flex min-h-[90px] flex-col items-center justify-center border px-1.5 py-2 transition active:scale-[0.98]"
              style={{
                backgroundColor:
                  selectedPaidChoice === 'FULL_DAY'
                    ? tokens.primaryContainer
                    : tokens.optionUnselectedBg,
                borderColor:
                  selectedPaidChoice === 'FULL_DAY' ? tokens.primary : tokens.outline,
                borderWidth: selectedPaidChoice === 'FULL_DAY' ? '2px' : '1px',
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              {selectedPaidChoice === 'FULL_DAY' && (
                <span
                  className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: tokens.primary,
                    color: tokens.primaryTextOnPrimary,
                  }}
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <span
                className="text-sm font-extrabold"
                style={{
                  color:
                    selectedPaidChoice === 'FULL_DAY'
                      ? tokens.onPrimaryContainer
                      : tokens.textPrimary,
                }}
              >
                1日
              </span>
              <span
                className="tabular-nums mt-0.5 text-[9px] font-semibold"
                style={{
                  color:
                    selectedPaidChoice === 'FULL_DAY'
                      ? tokens.onPrimaryContainer
                      : tokens.textSecondary,
                }}
              >
                08:30〜17:30
              </span>
              <span
                className="tabular-nums mt-0.5 text-[10px] font-medium"
                style={{
                  color:
                    selectedPaidChoice === 'FULL_DAY'
                      ? tokens.onPrimaryContainer
                      : tokens.textSecondary,
                }}
              >
                {fullSub}
              </span>
            </button>

            {/* Middle: 3.5H AM/PM stacked */}
            <div className="flex flex-col gap-1.5">
              {renderPaidSplitBtn('HOURS_3_5_AM', '3.5H 午前', '08:30〜12:00')}
              {renderPaidSplitBtn('HOURS_3_5_PM', '3.5H 午後', '13:50〜17:30')}
            </div>

            {/* Right: 4.5H AM/PM stacked */}
            <div className="flex flex-col gap-1.5">
              {renderPaidSplitBtn('HOURS_4_5_AM', '4.5H 午前', '08:30〜13:50')}
              {renderPaidSplitBtn('HOURS_4_5_PM', '4.5H 午後', '12:50〜17:30')}
            </div>
          </div>

          <div
            className="tabular-nums mt-1 grid grid-cols-3 gap-2 text-center text-[10px] font-semibold"
            style={{ color: tokens.textSecondary }}
          >
            <span />
            <span>3.5H：{h35Sub}</span>
            <span>4.5H：{h45Sub}</span>
          </div>
        </div>

        {/* 3. Group 2: Attendance + Holiday Work + Comp Leave */}
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-bold" style={{ color: tokens.textSecondary }}>
            勤怠・休日出勤・代休（有給残数は減らない）
          </p>
          <div className="grid grid-cols-3 gap-2">
            {attendanceOptions.map((opt) => {
              const selected = selectedType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => handleSelectAttendanceType(opt.type)}
                  className="relative flex min-h-[48px] flex-col items-center justify-center border px-1.5 py-1.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: selected
                      ? tokens.primaryContainer
                      : tokens.optionUnselectedBg,
                    borderColor: selected ? tokens.primary : tokens.outline,
                    borderWidth: selected ? '2px' : '1px',
                    color: selected ? tokens.onPrimaryContainer : tokens.textPrimary,
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                >
                  {selected && (
                    <span
                      className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: tokens.primary,
                        color: tokens.primaryTextOnPrimary,
                      }}
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                  <span>{opt.title}</span>
                  {opt.badge && (
                    <span
                      className="tabular-nums text-[9px] font-semibold opacity-85"
                      style={{
                        color:
                          compLeaveBalance <= 0 && !selected
                            ? tokens.error
                            : selected
                              ? tokens.onPrimaryContainer
                              : tokens.textSecondary,
                      }}
                    >
                      {opt.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conditional Time Area: LATE / EARLY_LEAVE */}
        {(selectedType === 'LATE' || selectedType === 'EARLY_LEAVE') && (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 border p-2.5"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <button
              type="button"
              onClick={() =>
                onOpenTimePicker(
                  selectedType === 'LATE' ? '出社時刻を選択' : '退社時刻を選択',
                  singleTime,
                  setSingleTime,
                )
              }
              className="tabular-nums flex min-h-[48px] items-center gap-1.5 border px-3 text-sm font-bold"
              style={{
                backgroundColor: tokens.surface,
                borderColor: tokens.primary,
                color: tokens.textPrimary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              <Clock className="h-4 w-4" style={{ color: tokens.primary }} />
              <span>
                {selectedType === 'LATE' ? '出社時刻: ' : '退社時刻: '}
                {singleTime}
              </span>
            </button>

            <span className="tabular-nums text-xs font-bold" style={{ color: tokens.primary }}>
              控除 {formatDurationJapanese(singleDeduction)} ({singleRange})
            </span>
          </div>
        )}

        {/* Conditional Time Area: OUTING_PAIRED */}
        {selectedType === 'OUTING_PAIRED' && (
          <div
            className="mt-3 space-y-2 border p-2.5"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenTimePicker('出た時刻を選択', outingStart, setOutingStart)}
                className="tabular-nums flex min-h-[48px] items-center justify-center gap-1.5 border px-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.surface,
                  borderColor: tokens.outline,
                  color: tokens.textPrimary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <Clock className="h-3.5 w-3.5" style={{ color: tokens.secondary }} />
                <span>出た時刻 {outingStart}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenTimePicker('戻った時刻を選択', outingEnd, setOutingEnd)}
                className="tabular-nums flex min-h-[48px] items-center justify-center gap-1.5 border px-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.surface,
                  borderColor: tokens.outline,
                  color: tokens.textPrimary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <Clock className="h-3.5 w-3.5" style={{ color: tokens.primary }} />
                <span>戻った時刻 {outingEnd}</span>
              </button>
            </div>

            {isOutingValid ? (
              <div
                className="tabular-nums px-2.5 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: hexToRgba(tokens.primary, 0.14),
                  color: tokens.textPrimary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                自動計算される控除：{formatDurationJapanese(outingDeduction)}（対象区間{' '}
                {outingRange}・休憩除外）
                {outingDeduction === 0 ? '（休憩時間帯のみ）' : ''}
              </div>
            ) : (
              <div
                className="px-2.5 py-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.errorSoft,
                  color: tokens.error,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                戻った時刻は出た時刻より後の時刻を指定してください
              </div>
            )}
          </div>
        )}

        {/* Conditional Area: HOLIDAY_WORK */}
        {selectedType === 'HOLIDAY_WORK' && (
          <div
            className="mt-3 space-y-2.5 border p-2.5"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <div className="flex flex-wrap gap-1.5">
              {HOLIDAY_WORK_UNITS.map((unit) => {
                const preset = getHolidayWorkUnitPreset(unit);
                const active = hwUnit === unit;
                return (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => handleSelectHwUnit(unit)}
                    className="min-h-[34px] border px-2.5 text-[11px] font-bold transition active:scale-95"
                    style={{
                      backgroundColor: active ? tokens.primary : tokens.surface,
                      borderColor: active ? tokens.primary : tokens.outline,
                      color: active ? tokens.primaryTextOnPrimary : tokens.textPrimary,
                      borderRadius: '8px',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {hwUnit === 'CUSTOM_30M' ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] font-bold">
                    <span style={{ color: tokens.textSecondary }}>出社時刻（30分刻み）</span>
                    <select
                      value={hwStart}
                      onChange={(e) => handleHwStartChange(e.target.value)}
                      className="tabular-nums h-11 w-full border px-2 text-base font-bold outline-none"
                      style={{
                        backgroundColor: tokens.surface,
                        borderColor: tokens.outline,
                        color: tokens.textPrimary,
                        borderRadius: `${tokens.btnRadiusPx}px`,
                      }}
                    >
                      {timeOptions30m.map((t) => (
                        <option key={`hw-s-${t}`} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-bold">
                    <span style={{ color: tokens.textSecondary }}>退社時刻（30分刻み）</span>
                    <select
                      value={hwEnd}
                      onChange={(e) => handleHwEndChange(e.target.value)}
                      className="tabular-nums h-11 w-full border px-2 text-base font-bold outline-none"
                      style={{
                        backgroundColor: tokens.surface,
                        borderColor: tokens.outline,
                        color: tokens.textPrimary,
                        borderRadius: `${tokens.btnRadiusPx}px`,
                      }}
                    >
                      {timeOptions30m.map((t) => (
                        <option key={`hw-e-${t}`} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleRoundNowToHw}
                  className="flex min-h-[38px] w-full items-center justify-center gap-1.5 border text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: tokens.surface,
                    borderColor: tokens.primary,
                    color: tokens.primary,
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>現在時刻を丸めてセット</span>
                </button>
              </div>
            ) : (
              <div
                className="tabular-nums px-2.5 py-1.5 text-xs font-bold"
                style={{ color: tokens.textPrimary }}
              >
                時間帯：{hwStart} 〜 {hwEnd}
              </div>
            )}

            {isHwValid ? (
              <div
                className="tabular-nums px-2.5 py-2 text-xs font-bold"
                style={{
                  backgroundColor: hexToRgba(tokens.primary, 0.14),
                  color: tokens.textPrimary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                実働時間：{formatHoursDecimal1(hwWorkMinutes)}（{formatDurationJapanese(hwWorkMinutes)}・休憩除外）
              </div>
            ) : (
              <div
                className="px-2.5 py-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.errorSoft,
                  color: tokens.error,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                退社時刻は出社時刻より後の時刻を指定してください
              </div>
            )}

            <label
              className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 px-1"
              style={{ color: tokens.textPrimary }}
            >
              <span className="text-xs font-bold">代休を付与する（+1日）</span>
              <input
                type="checkbox"
                checked={hwGrantComp}
                onChange={(e) => setHwGrantComp(e.target.checked)}
                className="h-5 w-5 accent-teal-600"
              />
            </label>
          </div>
        )}

        {/* Conditional Area: COMP_LEAVE */}
        {selectedType === 'COMP_LEAVE' && (
          <div
            className="mt-3 space-y-1.5 border p-2.5 text-xs"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <p className="tabular-nums font-bold" style={{ color: tokens.textPrimary }}>
              1日単位：08:30〜17:30（代休残 {compLeaveBalance}日 → {compLeaveBalance - 1}日）
            </p>
            {compLeaveBalance <= 0 && (
              <p
                className="flex items-center gap-1 font-bold"
                style={{ color: tokens.error }}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>代休残数が0日以下のため、登録するとマイナス残高になります</span>
              </p>
            )}
          </div>
        )}

        {/* Memo Input */}
        <div className="mt-3">
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="メモ（任意：通院・電車遅延など）"
            className="min-h-[48px] w-full border px-3.5 py-2 text-base outline-none transition"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          />
        </div>

        {/* Submit Button */}
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center px-4 py-3 text-sm font-extrabold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            backgroundColor: canSubmit ? tokens.primary : tokens.surfaceVariant,
            color: canSubmit ? tokens.primaryTextOnPrimary : tokens.textSecondary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          {submitLabel}
        </button>
      </div>
    </ThemedCard>
  );
};
