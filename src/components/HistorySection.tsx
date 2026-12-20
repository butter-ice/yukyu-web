import React from 'react';
import { CalendarPlus, ClipboardList, Pencil, Trash2 } from 'lucide-react';
import { HistoryRecord } from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import { buildGoogleCalendarUrl } from '../utils/calendarSync';
import {
  calculateHolidayWorkMinutes,
  formatDurationJapanese,
  formatEarlyLeaveRoundedRange,
  formatHoursDecimal1,
  formatJapaneseDate,
  formatLateRoundedRange,
  formatOutingRoundedRange,
  getPaidLeavePeriodLabel,
} from '../utils/dateTime';
import { formatDeltaImpact, formatHistoryBadge } from '../utils/leaveLogic';
import { ThemedCard } from './ThemeCanvasLayers';

interface HistorySectionProps {
  title: string;
  records: HistoryRecord[];
  emptyText?: string;
  tokens: ThemeTokens;
  onEdit: (record: HistoryRecord) => void;
  onDelete: (record: HistoryRecord) => void;
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  title,
  records,
  emptyText = 'まだ記録がありません\n上のボタンから有給や勤怠を登録できます',
  tokens,
  onEdit,
  onDelete,
}) => {
  return (
    <section className="space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold" style={{ color: tokens.textPrimary }}>
          {title}
        </h2>
        <span
          className="tabular-nums px-2.5 py-0.5 text-xs font-bold"
          style={{
            backgroundColor: tokens.subBoxBackground,
            color: tokens.textSecondary,
            border: `1px solid ${tokens.outline}`,
            borderRadius:
              tokens.themeStyle === 'EVA_WARNING'
                ? '3px'
                : tokens.themeStyle === 'FF7_CYBER_HUD'
                  ? `${tokens.btnRadiusPx}px`
                  : '9999px',
          }}
        >
          全 {records.length}件
        </span>
      </div>

      {/* Empty State */}
      {records.length === 0 ? (
        <ThemedCard tokens={tokens}>
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <ClipboardList
              className="h-9 w-9 opacity-60"
              style={{ color: tokens.textSecondary }}
            />
            <p
              className="mt-2.5 text-sm font-bold"
              style={{ color: tokens.textPrimary }}
            >
              記録がありません
            </p>
            <p
              className="mt-1 whitespace-pre-line text-xs leading-relaxed"
              style={{ color: tokens.textSecondary }}
            >
              {emptyText}
            </p>
          </div>
        </ThemedCard>
      ) : (
        <div className="space-y-2">
          {records.map((rec) => {
            const badgeStyle = tokens.badges[rec.type];
            const badgeText = formatHistoryBadge(rec);
            const periodLabel = getPaidLeavePeriodLabel(rec.type, rec.recordTime, rec.endTime);

            let timeDisplay = '';
            if (rec.type === 'OUTING_PAIRED') {
              timeDisplay = `${rec.recordTime} 〜 ${rec.endTime}`;
            } else if (rec.type === 'OUTING_OUT') {
              timeDisplay = `${rec.recordTime} 〜（戻り待ち）`;
            } else if (rec.type === 'OUTING_RETURN') {
              timeDisplay = `〜 ${rec.recordTime}（出た時刻未入力）`;
            } else if (rec.type === 'LATE') {
              timeDisplay = `出社 ${rec.recordTime}`;
            } else if (rec.type === 'EARLY_LEAVE') {
              timeDisplay = `退社 ${rec.recordTime}`;
            } else if (rec.type === 'FULL_DAY' || rec.type === 'COMP_LEAVE') {
              timeDisplay =
                rec.recordTime && rec.endTime
                  ? `${rec.recordTime} 〜 ${rec.endTime}`
                  : '08:30 〜 17:30';
            } else if (rec.type === 'HOURS_3_5' || rec.type === 'HOURS_4_5') {
              if (rec.recordTime && rec.endTime) {
                timeDisplay = `${rec.recordTime} 〜 ${rec.endTime}${periodLabel ? `（${periodLabel}）` : ''}`;
              }
            } else if (rec.type === 'HOLIDAY_WORK') {
              timeDisplay = `${rec.recordTime || '08:30'} 〜 ${rec.endTime || '17:30'}`;
            }

            let deductionChip: string | null = null;
            if (rec.type === 'OUTING_PAIRED') {
              deductionChip = `控除 ${formatDurationJapanese(rec.deductionMinutes)}（${formatOutingRoundedRange(rec.recordTime, rec.endTime)}）`;
            } else if (rec.type === 'LATE') {
              deductionChip = `控除 ${formatDurationJapanese(rec.deductionMinutes)}（${formatLateRoundedRange(rec.recordTime)}）`;
            } else if (rec.type === 'EARLY_LEAVE') {
              deductionChip = `控除 ${formatDurationJapanese(rec.deductionMinutes)}（${formatEarlyLeaveRoundedRange(rec.recordTime)}）`;
            } else if (rec.type === 'HOLIDAY_WORK') {
              const workMin =
                typeof rec.holidayWorkMinutes === 'number'
                  ? rec.holidayWorkMinutes
                  : calculateHolidayWorkMinutes(rec.recordTime, rec.endTime);
              deductionChip = `実働 ${formatHoursDecimal1(workMin)}${rec.grantCompLeave ? '・代休付与+1日' : '・代休なし'}`;
            } else if (rec.type === 'COMP_LEAVE') {
              deductionChip = '代休残 -1日';
            }

            const deltaText = formatDeltaImpact(rec);
            const netDelta =
              rec.deltaFullDays + rec.delta35Count + rec.delta45Count;
            const deltaColor =
              rec.type === 'AUTO_RENEWAL' || netDelta > 0
                ? '#10B981'
                : rec.deltaFullDays < 0 ||
                    rec.delta35Count < 0 ||
                    rec.delta45Count < 0
                  ? tokens.primary
                  : tokens.textSecondary;

            const showCalendarLink = rec.type !== 'AUTO_RENEWAL';

            return (
              <ThemedCard key={rec.id} tokens={tokens}>
                <div className="flex items-start justify-between gap-2 px-3.5 py-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="shrink-0 px-2 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: badgeStyle.bg,
                          color: badgeStyle.fg,
                          borderRadius:
                            tokens.themeStyle === 'EVA_WARNING'
                              ? '3px'
                              : tokens.themeStyle === 'FF7_CYBER_HUD'
                                ? `${tokens.btnRadiusPx}px`
                                : '6px',
                        }}
                      >
                        {badgeText}
                      </span>
                      <span
                        className="tabular-nums text-xs font-bold"
                        style={{ color: tokens.textPrimary }}
                      >
                        {formatJapaneseDate(rec.recordDate)}
                      </span>
                      {timeDisplay && (
                        <span
                          className="tabular-nums text-xs font-semibold"
                          style={{ color: tokens.textSecondary }}
                        >
                          {timeDisplay}
                        </span>
                      )}
                    </div>

                    {/* Bottom Row */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {deductionChip ? (
                        <span
                          className="tabular-nums px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor:
                              rec.type === 'HOLIDAY_WORK'
                                ? hexToRgba('#F59E0B', 0.16)
                                : rec.type === 'COMP_LEAVE'
                                  ? hexToRgba('#8B5CF6', 0.16)
                                  : hexToRgba(tokens.secondary, 0.14),
                            color: tokens.textPrimary,
                            borderRadius: '6px',
                          }}
                        >
                          {deductionChip}
                        </span>
                      ) : (
                        <span
                          className="tabular-nums font-semibold"
                          style={{ color: deltaColor }}
                        >
                          {deltaText}
                        </span>
                      )}

                      {rec.memo && rec.type !== 'AUTO_RENEWAL' && (
                        <span
                          className="truncate"
                          style={{ color: tokens.textSecondary }}
                        >
                          ・{rec.memo}
                        </span>
                      )}
                    </div>

                    {/* Google Calendar Link */}
                    {showCalendarLink && (
                      <div className="pt-0.5">
                        <a
                          href={buildGoogleCalendarUrl(rec)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[28px] items-center gap-1 border px-2 py-0.5 text-[10px] font-bold transition active:scale-95"
                          style={{
                            backgroundColor: tokens.subBoxBackground,
                            borderColor: tokens.outline,
                            color: tokens.primary,
                            borderRadius: '6px',
                          }}
                        >
                          <CalendarPlus className="h-3 w-3" />
                          <span>カレンダーに追加</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons (48px touch targets) */}
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => onEdit(rec)}
                      className="flex h-12 w-12 items-center justify-center transition active:scale-90"
                      style={{ color: tokens.textSecondary }}
                      aria-label="編集"
                    >
                      <Pencil className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(rec)}
                      className="flex h-12 w-12 items-center justify-center transition active:scale-90"
                      style={{ color: tokens.error }}
                      aria-label="削除"
                    >
                      <Trash2 className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </div>
              </ThemedCard>
            );
          })}
        </div>
      )}
    </section>
  );
};
