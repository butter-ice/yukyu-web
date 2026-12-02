import React, { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import {
  HistoryRecord,
  LEAVE_RECORD_TYPE_META,
  LeaveRecordType,
  ParsedBackupData,
} from '../types';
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
  pad2,
  parseHHmmToMinutes,
} from '../utils/dateTime';
import { formatHistoryBadge } from '../utils/leaveLogic';

export const DatePickerModal: React.FC<{
  open: boolean;
  initialDate: string;
  tokens: ThemeTokens;
  onSelect: (date: string) => void;
  onClose: () => void;
}> = ({ open, initialDate, tokens, onSelect, onClose }) => {
  const [val, setVal] = useState(initialDate);
  useEffect(() => {
    if (open) setVal(initialDate);
  }, [open, initialDate]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-xs border p-5 shadow-2xl"
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.outline,
          color: tokens.textPrimary,
          borderRadius: `${tokens.cardRadiusPx}px`,
        }}
      >
        <h3 className="text-base font-extrabold">日付を選択</h3>
        <input
          type="date"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="tabular-nums mt-4 min-h-[48px] w-full border px-3 text-base font-bold outline-none"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.primary,
            color: tokens.textPrimary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        />
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] flex-1 items-center justify-center border font-bold"
            style={{
              borderColor: tokens.outline,
              color: tokens.textSecondary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => {
              if (val) onSelect(val);
              onClose();
            }}
            className="flex min-h-[48px] flex-1 items-center justify-center font-extrabold"
            style={{
              backgroundColor: tokens.primary,
              color: tokens.primaryTextOnPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            決定
          </button>
        </div>
      </div>
    </div>
  );
};

export const TimePickerModal: React.FC<{
  open: boolean;
  title: string;
  initialTime: string;
  tokens: ThemeTokens;
  onSelect: (time: string) => void;
  onClose: () => void;
}> = ({ open, title, initialTime, tokens, onSelect, onClose }) => {
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);

  useEffect(() => {
    if (open) {
      const m = parseHHmmToMinutes(initialTime);
      if (m !== null) {
        setHour(Math.floor(m / 60));
        setMinute(m % 60);
      } else {
        const now = parseHHmmToMinutes(getNowHHmm()) ?? 540;
        setHour(Math.floor(now / 60));
        setMinute(now % 60);
      }
    }
  }, [open, initialTime]);

  if (!open) return null;

  const formatted = `${pad2(hour)}:${pad2(minute)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-xs border p-5 shadow-2xl"
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.outline,
          color: tokens.textPrimary,
          borderRadius: `${tokens.cardRadiusPx}px`,
        }}
      >
        <h3 className="text-base font-extrabold">{title}</h3>

        {/* Native 24h time input + quick wheel selectors for seamless iOS experience */}
        <div className="mt-4 flex items-center justify-center gap-3">
          <select
            value={hour}
            onChange={(e) => setHour(Number(e.target.value))}
            aria-label="時"
            className="tabular-nums h-12 flex-1 border px-2 text-center text-lg font-extrabold outline-none"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            {Array.from({ length: 24 }).map((_, h) => (
              <option key={h} value={h}>
                {pad2(h)}時
              </option>
            ))}
          </select>

          <span className="text-xl font-black">:</span>

          <select
            value={minute}
            onChange={(e) => setMinute(Number(e.target.value))}
            aria-label="分"
            className="tabular-nums h-12 flex-1 border px-2 text-center text-lg font-extrabold outline-none"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            {Array.from({ length: 60 }).map((_, m) => (
              <option key={m} value={m}>
                {pad2(m)}分
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {['08:30', '09:00', '12:00', '13:00', '17:00', '17:30'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                const pm = parseHHmmToMinutes(preset);
                if (pm !== null) {
                  setHour(Math.floor(pm / 60));
                  setMinute(pm % 60);
                }
              }}
              className="tabular-nums min-h-[36px] border px-2.5 text-xs font-bold"
              style={{
                backgroundColor:
                  formatted === preset ? tokens.primaryContainer : tokens.subBoxBackground,
                borderColor: formatted === preset ? tokens.primary : tokens.outline,
                color: formatted === preset ? tokens.onPrimaryContainer : tokens.textPrimary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] flex-1 items-center justify-center border font-bold"
            style={{
              borderColor: tokens.outline,
              color: tokens.textSecondary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => {
              onSelect(formatted);
              onClose();
            }}
            className="flex min-h-[48px] flex-1 items-center justify-center font-extrabold"
            style={{
              backgroundColor: tokens.primary,
              color: tokens.primaryTextOnPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            決定
          </button>
        </div>
      </div>
    </div>
  );
};

export const RecordTimeEditDialog: React.FC<{
  record: HistoryRecord | null;
  tokens: ThemeTokens;
  onSave: (
    existing: HistoryRecord,
    params: {
      newDate: string;
      newType: LeaveRecordType;
      newStartTime: string;
      newEndTime: string;
      newMemo: string;
    },
  ) => void;
  onClose: () => void;
  onOpenDatePicker: (currentDate: string, onSelect: (next: string) => void) => void;
  onOpenTimePicker: (
    title: string,
    currentTime: string,
    onSelect: (next: string) => void,
  ) => void;
}> = ({
  record,
  tokens,
  onSave,
  onClose,
  onOpenDatePicker,
  onOpenTimePicker,
}) => {
  const [date, setDate] = useState('');
  const [type, setType] = useState<LeaveRecordType>('FULL_DAY');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [memo, setMemo] = useState('');

  useEffect(() => {
    if (!record) return;
    setDate(record.recordDate);
    setType(record.type);
    if (record.type === 'OUTING_OUT') {
      setStartTime(record.recordTime);
      setEndTime('');
    } else if (record.type === 'OUTING_RETURN') {
      setStartTime('');
      setEndTime(record.recordTime);
    } else if (record.type === 'OUTING_PAIRED') {
      setStartTime(record.recordTime);
      setEndTime(record.endTime);
    } else {
      setStartTime(record.recordTime);
      setEndTime('');
    }
    setMemo(record.memo);
  }, [record]);

  if (!record) return null;

  const isAutoRenewal = record.type === 'AUTO_RENEWAL';
  const baseChips: LeaveRecordType[] = [
    'FULL_DAY',
    'HOURS_3_5',
    'HOURS_4_5',
    'EARLY_LEAVE',
    'LATE',
    'OUTING_PAIRED',
    'ABSENCE',
  ];
  const chips: LeaveRecordType[] = isAutoRenewal
    ? ['AUTO_RENEWAL']
    : [
        ...baseChips,
        ...(record.type === 'OUTING_OUT' ? (['OUTING_OUT'] as LeaveRecordType[]) : []),
        ...(record.type === 'OUTING_RETURN' ? (['OUTING_RETURN'] as LeaveRecordType[]) : []),
      ];

  const handleSelectChip = (nextType: LeaveRecordType) => {
    if (isAutoRenewal) return;
    setType(nextType);
    const nextIsOuting = LEAVE_RECORD_TYPE_META[nextType].isOutingType;
    if (nextType === 'LATE' || nextType === 'EARLY_LEAVE') {
      if (!startTime) setStartTime(getNowHHmm());
    } else if (nextIsOuting && !startTime && !endTime) {
      const def = getDefaultOutingTimes();
      setStartTime(def.start);
      setEndTime(def.end);
    }
  };

  const oldIsOuting = LEAVE_RECORD_TYPE_META[record.type].isOutingType;
  const newIsOuting = LEAVE_RECORD_TYPE_META[type].isOutingType;
  const isSameGroup = record.type === type || (oldIsOuting && newIsOuting);

  const sMin = parseHHmmToMinutes(startTime);
  const eMin = parseHHmmToMinutes(endTime);
  const bothOutingTimes = Boolean(startTime && endTime);
  const outingValid =
    !newIsOuting ||
    (bothOutingTimes
      ? sMin !== null && eMin !== null && eMin > sMin
      : Boolean(startTime || endTime));

  const previewDeduction =
    type === 'LATE'
      ? calculateLateDeduction(startTime)
      : type === 'EARLY_LEAVE'
        ? calculateEarlyLeaveDeduction(startTime)
        : newIsOuting && bothOutingTimes && outingValid
          ? calculateOutingDeduction(startTime, endTime)
          : 0;

  const previewRange =
    type === 'LATE'
      ? formatLateRoundedRange(startTime)
      : type === 'EARLY_LEAVE'
        ? formatEarlyLeaveRoundedRange(startTime)
        : newIsOuting && bothOutingTimes && outingValid
          ? formatOutingRoundedRange(startTime, endTime)
          : '';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto border p-5 shadow-2xl"
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.outline,
          color: tokens.textPrimary,
          borderRadius: `${tokens.cardRadiusPx}px`,
        }}
      >
        <h3 className="text-base font-extrabold">履歴の編集（日付・区分・時刻）</h3>

        {/* Date Edit Row */}
        <div
          className="mt-4 flex items-center justify-between border p-1"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.outline,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          <button
            type="button"
            onClick={() => setDate((d) => addDaysIso(d, -1))}
            className="flex h-12 w-12 items-center justify-center"
            aria-label="前日"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenDatePicker(date, setDate)}
            className="tabular-nums flex min-h-[48px] items-center gap-1.5 text-sm font-bold"
          >
            <Calendar className="h-4 w-4" style={{ color: tokens.primary }} />
            <span>{formatJapaneseDate(date)}</span>
          </button>
          <button
            type="button"
            onClick={() => setDate((d) => addDaysIso(d, 1))}
            className="flex h-12 w-12 items-center justify-center"
            aria-label="翌日"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Category Chips */}
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-bold" style={{ color: tokens.textSecondary }}>
            区分
          </p>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => {
              const selected = type === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={isAutoRenewal}
                  onClick={() => handleSelectChip(c)}
                  className="min-h-[40px] border px-3 text-xs font-bold transition"
                  style={{
                    backgroundColor: selected
                      ? tokens.primaryContainer
                      : tokens.subBoxBackground,
                    borderColor: selected ? tokens.primary : tokens.outline,
                    borderWidth: selected ? '2px' : '1px',
                    color: selected ? tokens.onPrimaryContainer : tokens.textPrimary,
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                >
                  {LEAVE_RECORD_TYPE_META[c].label}
                </button>
              );
            })}
          </div>
        </div>

        {!isSameGroup && !isAutoRenewal && (
          <p
            className="mt-2.5 border p-2 text-xs font-semibold"
            style={{
              backgroundColor: hexToRgba(tokens.secondary, 0.14),
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            区分を変更すると、元の残数を戻してから新しい区分で再計算して反映します。
          </p>
        )}

        {/* Time Pickers */}
        {newIsOuting && (
          <div className="mt-4 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenTimePicker('出た時刻', startTime || getNowHHmm(), setStartTime)
                }
                className="tabular-nums flex min-h-[48px] items-center justify-center gap-1.5 border px-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.subBoxBackground,
                  borderColor: tokens.outline,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <Clock className="h-3.5 w-3.5" style={{ color: tokens.secondary }} />
                <span>出た時刻 {startTime || '未設定'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenTimePicker('戻った時刻', endTime || getNowHHmm(), setEndTime)
                }
                className="tabular-nums flex min-h-[48px] items-center justify-center gap-1.5 border px-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.subBoxBackground,
                  borderColor: tokens.outline,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <Clock className="h-3.5 w-3.5" style={{ color: tokens.primary }} />
                <span>戻った時刻 {endTime || '未設定'}</span>
              </button>
            </div>

            {bothOutingTimes && !outingValid ? (
              <div
                className="p-2 text-xs font-bold"
                style={{
                  backgroundColor: tokens.errorSoft,
                  color: tokens.error,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                戻った時刻は出た時刻より後の時刻を指定してください
              </div>
            ) : (
              <div
                className="tabular-nums p-2 text-xs font-semibold"
                style={{
                  backgroundColor: tokens.subBoxBackground,
                  color: tokens.textSecondary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                {bothOutingTimes
                  ? `控除予定：${formatDurationJapanese(previewDeduction)}（${previewRange}）`
                  : '片側時刻のみの場合は戻り待ち／未完了として保存されます'}
              </div>
            )}
          </div>
        )}

        {(type === 'LATE' || type === 'EARLY_LEAVE') && (
          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() =>
                onOpenTimePicker(
                  type === 'LATE' ? '出社時刻' : '退社時刻',
                  startTime || getNowHHmm(),
                  setStartTime,
                )
              }
              className="tabular-nums flex min-h-[48px] w-full items-center justify-between border px-3 text-sm font-bold"
              style={{
                backgroundColor: tokens.subBoxBackground,
                borderColor: tokens.primary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              <span>{type === 'LATE' ? '出社時刻' : '退社時刻'}</span>
              <span>{startTime || getNowHHmm()}</span>
            </button>

            <div
              className="tabular-nums p-2 text-xs font-semibold"
              style={{
                backgroundColor: tokens.subBoxBackground,
                color: tokens.primary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              控除予定：{formatDurationJapanese(previewDeduction)}（{previewRange}）
            </div>
          </div>
        )}

        {/* Memo */}
        <div className="mt-4">
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="メモ（任意）"
            className="min-h-[48px] w-full border px-3 text-base outline-none"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          />
        </div>

        {/* Actions */}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] flex-1 items-center justify-center border font-bold"
            style={{
              borderColor: tokens.outline,
              color: tokens.textSecondary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            キャンセル
          </button>
          <button
            type="button"
            disabled={!outingValid}
            onClick={() =>
              onSave(record, {
                newDate: date,
                newType: type,
                newStartTime: startTime,
                newEndTime: endTime,
                newMemo: memo,
              })
            }
            className="flex min-h-[48px] flex-1 items-center justify-center font-extrabold disabled:opacity-45"
            style={{
              backgroundColor: tokens.primary,
              color: tokens.primaryTextOnPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            更新する
          </button>
        </div>
      </div>
    </div>
  );
};

export const DeleteConfirmDialog: React.FC<{
  record: HistoryRecord | null;
  tokens: ThemeTokens;
  onConfirm: (record: HistoryRecord) => void;
  onClose: () => void;
}> = ({ record, tokens, onConfirm, onClose }) => {
  if (!record) return null;

  let restoreDesc = '有給残数への影響はありません。';
  if (record.type === 'FULL_DAY') {
    if (record.deltaFullDays < 0) {
      restoreDesc = '削除すると、1日有給枠が +1日 復元されます。';
    } else if (record.delta35Count < 0 && record.delta45Count < 0) {
      restoreDesc = '削除すると、3.5H枠・4.5H枠がそれぞれ +1回 復元されます。';
    }
  } else if (record.type === 'HOURS_3_5') {
    if (record.deltaFullDays < 0 && record.delta45Count > 0) {
      restoreDesc =
        '削除すると、崩した1日枠が +1日 戻り、自動追加された4.5H枠が -1回（最小0）差し引かれます。';
    } else {
      restoreDesc = '削除すると、3.5H枠が +1回 復元されます。';
    }
  } else if (record.type === 'HOURS_4_5') {
    if (record.deltaFullDays < 0 && record.delta35Count > 0) {
      restoreDesc =
        '削除すると、崩した1日枠が +1日 戻り、自動追加された3.5H枠が -1回（最小0）差し引かれます。';
    } else {
      restoreDesc = '削除すると、4.5H枠が +1回 復元されます。';
    }
  } else if (record.type === 'AUTO_RENEWAL') {
    restoreDesc = '削除すると、この自動更新で付与された分が現在の残数から差し引かれます。';
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-sm border p-5 shadow-2xl"
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.outline,
          color: tokens.textPrimary,
          borderRadius: `${tokens.cardRadiusPx}px`,
        }}
      >
        <h3 className="text-base font-extrabold">履歴を削除しますか？</h3>

        <div
          className="mt-3 space-y-1 border p-3 text-xs"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.outline,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          <p className="tabular-nums font-bold">
            {formatJapaneseDate(record.recordDate)}{' '}
            {record.recordTime ? `${record.recordTime}${record.endTime ? `〜${record.endTime}` : ''}` : ''}
          </p>
          <p className="font-semibold" style={{ color: tokens.primary }}>
            区分：{formatHistoryBadge(record)}
          </p>
          {record.memo && <p style={{ color: tokens.textSecondary }}>メモ：{record.memo}</p>}
        </div>

        <p className="mt-3 text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
          {restoreDesc}
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] flex-1 items-center justify-center border font-bold"
            style={{
              borderColor: tokens.outline,
              color: tokens.textSecondary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => onConfirm(record)}
            className="flex min-h-[48px] flex-1 items-center justify-center bg-[#DC2626] font-extrabold text-white"
            style={{ borderRadius: `${tokens.btnRadiusPx}px` }}
          >
            削除する
          </button>
        </div>
      </div>
    </div>
  );
};

export const RestoreConfirmDialog: React.FC<{
  backup: ParsedBackupData | null;
  tokens: ThemeTokens;
  onConfirm: (backup: ParsedBackupData) => void;
  onClose: () => void;
}> = ({ backup, tokens, onConfirm, onClose }) => {
  if (!backup) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-sm border p-5 shadow-2xl"
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.outline,
          color: tokens.textPrimary,
          borderRadius: `${tokens.cardRadiusPx}px`,
        }}
      >
        <h3 className="text-base font-extrabold">バックアップを復元しますか？</h3>

        <div
          className="mt-3 space-y-1.5 border p-3 text-xs"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.outline,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          <p className="tabular-nums">
            <span style={{ color: tokens.textSecondary }}>バックアップ作成日時：</span>
            <span className="font-bold">{backup.exportedAt}</span>
          </p>
          <p className="tabular-nums">
            <span style={{ color: tokens.textSecondary }}>履歴データ件数：</span>
            <span className="font-bold">{backup.history.length}件</span>
          </p>
          <p className="tabular-nums">
            <span style={{ color: tokens.textSecondary }}>復元後の残数：</span>
            <span className="font-bold">
              1日:{backup.settings.remainingFullDays}日 / 3.5H:
              {backup.settings.remaining35Count}回 / 4.5H:
              {backup.settings.remaining45Count}回
            </span>
          </p>
          <p>
            <span style={{ color: tokens.textSecondary }}>テーマ設定：</span>
            <span className="font-bold">
              {backup.settings.themeStyle}（カスタム壁紙:{' '}
              {backup.settings.useCustomWallpaper ? 'オン' : 'オフ'}）
            </span>
          </p>
        </div>

        <p className="mt-3 text-xs font-bold text-[#EF4444]">
          現在のデータはすべて上書きされます。復元しますか？
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] flex-1 items-center justify-center border font-bold"
            style={{
              borderColor: tokens.outline,
              color: tokens.textSecondary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => onConfirm(backup)}
            className="flex min-h-[48px] flex-1 items-center justify-center font-extrabold"
            style={{
              backgroundColor: tokens.primary,
              color: tokens.primaryTextOnPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            復元する
          </button>
        </div>
      </div>
    </div>
  );
};

export const RestoreErrorDialog: React.FC<{
  open: boolean;
  tokens: ThemeTokens;
  onClose: () => void;
}> = ({ open, tokens, onClose }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="w-full max-w-sm border p-5 shadow-2xl"
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.error,
          color: tokens.textPrimary,
          borderRadius: `${tokens.cardRadiusPx}px`,
        }}
      >
        <h3 className="text-base font-extrabold" style={{ color: tokens.error }}>
          復元に失敗しました
        </h3>
        <p className="mt-2.5 text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
          正しいバックアップファイルではありません。現在のデータはそのまま保護されています。
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex min-h-[48px] w-full items-center justify-center font-extrabold"
          style={{
            backgroundColor: tokens.primary,
            color: tokens.primaryTextOnPrimary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          OK
        </button>
      </div>
    </div>
  );
};
