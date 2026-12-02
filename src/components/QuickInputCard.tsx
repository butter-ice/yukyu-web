import React, { useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { AppSettings, LEAVE_RECORD_TYPE_META, LeaveRecordType } from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import {
  addDaysIso,
  calculateEarlyLeaveDeduction,
  calculateLateDeduction,
  calculateOutingDeduction,
  formatDurationJapanese,
  formatEarlyLeaveRoundedRange,
  formatJapaneseDate,
  formatLateRoundedRange,
  formatOutingRoundedRange,
  getDefaultOutingTimes,
  getNowHHmm,
  getTodayIso,
  parseHHmmToMinutes,
} from '../utils/dateTime';
import { ThemedCard } from './ThemeCanvasLayers';

interface QuickInputCardProps {
  settings: AppSettings;
  tokens: ThemeTokens;
  onRegister: (params: {
    date: string;
    type: LeaveRecordType;
    startTime: string;
    endTime: string;
    memo: string;
  }) => boolean;
  onOpenDatePicker: (currentDate: string, onSelect: (next: string) => void) => void;
  onOpenTimePicker: (
    title: string,
    currentTime: string,
    onSelect: (next: string) => void,
  ) => void;
}

export const QuickInputCard: React.FC<QuickInputCardProps> = ({
  settings,
  tokens,
  onRegister,
  onOpenDatePicker,
  onOpenTimePicker,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [selectedType, setSelectedType] = useState<LeaveRecordType | null>(null);
  const [singleTime, setSingleTime] = useState<string>(() => getNowHHmm());
  const [outingStart, setOutingStart] = useState<string>(() => getDefaultOutingTimes().start);
  const [outingEnd, setOutingEnd] = useState<string>(() => getDefaultOutingTimes().end);
  const [memo, setMemo] = useState<string>('');

  const today = getTodayIso();
  const isToday = selectedDate === today;

  const handleSelectType = (t: LeaveRecordType) => {
    if (selectedType === t) {
      setSelectedType(null);
      return;
    }
    setSelectedType(t);
    if (t === 'LATE' || t === 'EARLY_LEAVE') {
      setSingleTime(getNowHHmm());
    } else if (t === 'OUTING_PAIRED') {
      const def = getDefaultOutingTimes();
      setOutingStart(def.start);
      setOutingEnd(def.end);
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

  const paidLeaveOptions: Array<{ type: LeaveRecordType; title: string; sub: string }> = [
    { type: 'FULL_DAY', title: '1日', sub: fullSub },
    { type: 'HOURS_3_5', title: '3.5H', sub: h35Sub },
    { type: 'HOURS_4_5', title: '4.5H', sub: h45Sub },
  ];

  const attendanceOptions: Array<{ type: LeaveRecordType; title: string }> = [
    { type: 'EARLY_LEAVE', title: '早退' },
    { type: 'LATE', title: '遅刻' },
    { type: 'OUTING_PAIRED', title: '外出' },
    { type: 'ABSENCE', title: '欠勤' },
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

  const canSubmit =
    selectedType !== null && (selectedType !== 'OUTING_PAIRED' || isOutingValid);

  const handleSubmit = () => {
    if (!selectedType || !canSubmit) return;
    const ok = onRegister({
      date: selectedDate,
      type: selectedType,
      startTime: selectedType === 'OUTING_PAIRED' ? outingStart : singleTime,
      endTime: selectedType === 'OUTING_PAIRED' ? outingEnd : '',
      memo,
    });
    if (ok) {
      setSelectedType(null);
      setMemo('');
    }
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
            onClick={() => setSelectedDate((d) => addDaysIso(d, -1))}
            className="flex h-12 w-12 shrink-0 items-center justify-center transition active:scale-95"
            style={{ color: tokens.textPrimary }}
            aria-label="前日"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDatePicker(selectedDate, setSelectedDate)}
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
                onClick={() => setSelectedDate(today)}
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
            onClick={() => setSelectedDate((d) => addDaysIso(d, 1))}
            className="flex h-12 w-12 shrink-0 items-center justify-center transition active:scale-95"
            style={{ color: tokens.textPrimary }}
            aria-label="翌日"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* 2. Group 1: Paid Leave */}
        <div className="mt-3.5">
          <p className="mb-1.5 text-xs font-bold" style={{ color: tokens.textSecondary }}>
            有給消費（残り回数が減る）
          </p>
          <div className="grid grid-cols-3 gap-2">
            {paidLeaveOptions.map((opt) => {
              const selected = selectedType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => handleSelectType(opt.type)}
                  className="relative flex min-h-[58px] flex-col items-center justify-center border px-1.5 py-2 transition active:scale-[0.98]"
                  style={{
                    backgroundColor: selected
                      ? tokens.primaryContainer
                      : tokens.optionUnselectedBg,
                    borderColor: selected ? tokens.primary : tokens.outline,
                    borderWidth: selected ? '2px' : '1px',
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                >
                  {selected && (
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
                      color: selected ? tokens.onPrimaryContainer : tokens.textPrimary,
                    }}
                  >
                    {opt.title}
                  </span>
                  <span
                    className="tabular-nums mt-0.5 text-[10px] font-medium"
                    style={{
                      color: selected ? tokens.onPrimaryContainer : tokens.textSecondary,
                    }}
                  >
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Group 2: Attendance */}
        <div className="mt-3.5">
          <p className="mb-1.5 text-xs font-bold" style={{ color: tokens.textSecondary }}>
            勤怠記録（残数は減らない）
          </p>
          <div className="grid grid-cols-4 gap-2">
            {attendanceOptions.map((opt) => {
              const selected = selectedType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => handleSelectType(opt.type)}
                  className="relative flex min-h-[48px] items-center justify-center border px-1 py-2 text-xs font-bold transition active:scale-[0.98]"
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
                </button>
              );
            })}
          </div>
        </div>

        {/* Conditional Time Area */}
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

            <span
              className="tabular-nums text-xs font-bold"
              style={{ color: tokens.primary }}
            >
              控除 {formatDurationJapanese(singleDeduction)} ({singleRange})
            </span>
          </div>
        )}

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
                onClick={() =>
                  onOpenTimePicker('出た時刻を選択', outingStart, setOutingStart)
                }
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
                onClick={() =>
                  onOpenTimePicker('戻った時刻を選択', outingEnd, setOutingEnd)
                }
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
          {selectedType
            ? `「${LEAVE_RECORD_TYPE_META[selectedType].label}」を登録する`
            : '種類を選んで「登録する」'}
        </button>
      </div>
    </ThemedCard>
  );
};
