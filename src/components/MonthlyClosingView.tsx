import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HistoryRecord } from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import { formatDurationJapanese, formatHoursDecimal1, getTodayIso } from '../utils/dateTime';
import {
  computeMonthlySummary,
  formatMonthlyUsedSummary,
  getClosingPeriodForDate,
  shiftClosingPeriod,
} from '../utils/leaveLogic';
import { HistorySection } from './HistorySection';
import { EvaHazardStripeBar, ThemedCard } from './ThemeCanvasLayers';

interface MonthlyClosingViewProps {
  history: HistoryRecord[];
  tokens: ThemeTokens;
  onEdit: (record: HistoryRecord) => void;
  onDelete: (record: HistoryRecord) => void;
}

export const MonthlyClosingView: React.FC<MonthlyClosingViewProps> = ({
  history,
  tokens,
  onEdit,
  onDelete,
}) => {
  const [period, setPeriod] = useState(() => getClosingPeriodForDate(getTodayIso()));

  const periodHistory = useMemo(
    () =>
      history.filter(
        (r) => r.recordDate >= period.startDate && r.recordDate <= period.endDate,
      ),
    [history, period],
  );

  const summary = useMemo(
    () => computeMonthlySummary(history, period),
    [history, period],
  );

  const usedSummary = formatMonthlyUsedSummary(summary);
  const isSTD = tokens.themeStyle === 'STANDARD';
  const isMIKU = tokens.themeStyle === 'MIKU_SOUND';
  const isEVA = tokens.themeStyle === 'EVA_WARNING';
  const isMGA = tokens.themeStyle === 'MRS_GREEN_APPLE';

  const heroMainColor = isSTD || isMIKU || isMGA || isEVA ? '#FFFFFF' : tokens.textPrimary;
  const heroSubColor = isSTD
    ? 'rgba(255,255,255,0.82)'
    : isMIKU
      ? '#A7F3EC'
      : tokens.textSecondary;

  const badgeShape =
    isEVA ? '3px' : tokens.themeStyle === 'FF7_CYBER_HUD' ? `${tokens.btnRadiusPx}px` : '6px';

  return (
    <div className="space-y-4">
      {/* 1) Period Switcher Card */}
      <ThemedCard tokens={tokens}>
        <div className="flex items-center justify-between gap-2 px-2 py-2.5">
          <button
            type="button"
            onClick={() => setPeriod((p) => shiftClosingPeriod(p, -1))}
            className="flex h-12 w-12 shrink-0 items-center justify-center transition active:scale-90"
            style={{ color: tokens.textPrimary }}
            aria-label="前月度"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 text-center">
            <p className="text-[11px] font-semibold" style={{ color: tokens.textSecondary }}>
              毎月20日締め 月次まとめ
            </p>
            <p
              className="tabular-nums mt-0.5 text-sm font-extrabold"
              style={{ color: tokens.textPrimary }}
            >
              {period.titleLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPeriod((p) => shiftClosingPeriod(p, 1))}
            className="flex h-12 w-12 shrink-0 items-center justify-center transition active:scale-90"
            style={{ color: tokens.textPrimary }}
            aria-label="次月度"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </ThemedCard>

      {/* 2) Hero Summary Card */}
      <ThemedCard tokens={tokens} isHero>
        {isEVA && <EvaHazardStripeBar alert={false} />}
        <div className="p-4">
          <p className="text-xs font-semibold" style={{ color: heroSubColor }}>
            不就労控除合計（早退＋遅刻＋外出）
          </p>
          <p
            className="tabular-nums mt-1 text-3xl font-black tracking-tight"
            style={{
              color: isEVA ? '#FF7A00' : heroMainColor,
              textShadow: tokens.heroDropShadow !== 'none' ? tokens.heroDropShadow : undefined,
            }}
          >
            {formatDurationJapanese(summary.totalNonWorkingDeductionMinutes)}
          </p>

          <div
            className="my-3 h-[1px] w-full"
            style={{
              backgroundColor: isSTD
                ? 'rgba(255,255,255,0.2)'
                : hexToRgba(tokens.outline, 0.45),
            }}
          />

          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-semibold" style={{ color: heroSubColor }}>
              有給使用合計
            </span>
            <div className="tabular-nums text-right text-sm font-extrabold" style={{ color: isMGA ? '#F7D358' : heroMainColor }}>
              <div>{usedSummary.mainLine}</div>
              {usedSummary.subLine && (
                <div className="mt-0.5 text-xs font-bold opacity-90">{usedSummary.subLine}</div>
              )}
            </div>
          </div>
        </div>
        {isEVA && <EvaHazardStripeBar alert={false} />}
      </ThemedCard>

      {/* 3) Breakdown Card */}
      <ThemedCard tokens={tokens}>
        <div className="p-4">
          <h3 className="mb-3 text-sm font-bold" style={{ color: tokens.textPrimary }}>
            項目別集計
          </h3>

          <div className="divide-y" style={{ borderColor: hexToRgba(tokens.outline, 0.4) }}>
            {/* Row 1: Paid Leave */}
            <div
              className="flex items-center justify-between gap-2 py-2.5"
              style={{ borderColor: hexToRgba(tokens.outline, 0.35) }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.badges.FULL_DAY.bg,
                    color: tokens.badges.FULL_DAY.fg,
                    borderRadius: badgeShape,
                  }}
                >
                  有給
                </span>
                <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                  有給使用合計
                </span>
              </div>
              <div className="tabular-nums text-right text-xs font-bold" style={{ color: tokens.textPrimary }}>
                <div>{usedSummary.mainLine}</div>
                {usedSummary.subLine && (
                  <div className="text-[11px]" style={{ color: tokens.textSecondary }}>
                    {usedSummary.subLine}
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Absence */}
            <div
              className="flex items-center justify-between gap-2 py-2.5"
              style={{ borderColor: hexToRgba(tokens.outline, 0.35) }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.badges.ABSENCE.bg,
                    color: tokens.badges.ABSENCE.fg,
                    borderRadius: badgeShape,
                  }}
                >
                  欠勤
                </span>
                <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                  欠勤
                </span>
              </div>
              <span className="tabular-nums text-xs font-bold" style={{ color: tokens.textPrimary }}>
                {summary.absenceCount}日 / {summary.absenceCount}回
              </span>
            </div>

            {/* Row 3: Early Leave */}
            <div
              className="flex items-center justify-between gap-2 py-2.5"
              style={{ borderColor: hexToRgba(tokens.outline, 0.35) }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.badges.EARLY_LEAVE.bg,
                    color: tokens.badges.EARLY_LEAVE.fg,
                    borderRadius: badgeShape,
                  }}
                >
                  早退
                </span>
                <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                  早退
                </span>
              </div>
              <span className="tabular-nums text-xs font-bold" style={{ color: tokens.textPrimary }}>
                {summary.earlyLeaveCount}回 / 合計控除{' '}
                {formatDurationJapanese(summary.earlyLeaveDeductionMinutes)}
              </span>
            </div>

            {/* Row 4: Late */}
            <div
              className="flex items-center justify-between gap-2 py-2.5"
              style={{ borderColor: hexToRgba(tokens.outline, 0.35) }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.badges.LATE.bg,
                    color: tokens.badges.LATE.fg,
                    borderRadius: badgeShape,
                  }}
                >
                  遅刻
                </span>
                <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                  遅刻
                </span>
              </div>
              <span className="tabular-nums text-xs font-bold" style={{ color: tokens.textPrimary }}>
                {summary.lateCount}回 / 合計控除{' '}
                {formatDurationJapanese(summary.lateDeductionMinutes)}
              </span>
            </div>

            {/* Row 5: Outing */}
            <div
              className="flex items-center justify-between gap-2 py-2.5"
              style={{ borderColor: hexToRgba(tokens.outline, 0.35) }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.badges.OUTING_PAIRED.bg,
                    color: tokens.badges.OUTING_PAIRED.fg,
                    borderRadius: badgeShape,
                  }}
                >
                  外出
                </span>
                <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                  外出
                </span>
              </div>
              <span className="tabular-nums text-xs font-bold" style={{ color: tokens.textPrimary }}>
                {summary.outingCount}回
                {summary.outingUnpairedCount > 0 ? `（未完了 ${summary.outingUnpairedCount}件）` : ''} / 合計控除{' '}
                {formatDurationJapanese(summary.outingDeductionMinutes)}
              </span>
            </div>

            {/* Row 6: Holiday Work & Comp Leave */}
            <div
              className="flex items-center justify-between gap-2 py-2.5"
              style={{ borderColor: hexToRgba(tokens.outline, 0.35) }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: tokens.badges.HOLIDAY_WORK.bg,
                    color: tokens.badges.HOLIDAY_WORK.fg,
                    borderRadius: badgeShape,
                  }}
                >
                  休出
                </span>
                <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                  休出・代休
                </span>
              </div>
              <span className="tabular-nums text-right text-xs font-bold" style={{ color: tokens.textPrimary }}>
                休出: {summary.holidayWorkCount}回（計 {formatHoursDecimal1(summary.holidayWorkMinutes)}） / 代休: {summary.compLeaveCount}日
              </span>
            </div>

            {/* Total Row */}
            <div className="flex items-center justify-between gap-2 pt-3">
              <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
                不就労控除合計
              </span>
              <span
                className="tabular-nums text-sm font-extrabold"
                style={{ color: tokens.primary }}
              >
                {formatDurationJapanese(summary.totalNonWorkingDeductionMinutes)}
              </span>
            </div>
          </div>
        </div>
      </ThemedCard>

      {/* 4) Period History */}
      <HistorySection
        title="この締め期間内の履歴"
        records={periodHistory}
        emptyText={`この締め期間（${period.shortRangeLabel}）の記録はありません`}
        tokens={tokens}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  );
};
