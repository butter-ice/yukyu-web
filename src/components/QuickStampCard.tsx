import React from 'react';
import { Clock, LogIn, LogOut, Timer } from 'lucide-react';
import { HistoryRecord } from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import { getTodayIso } from '../utils/dateTime';
import { sortHistoryRecords } from '../utils/leaveLogic';
import { ThemedCard } from './ThemeCanvasLayers';

interface QuickStampCardProps {
  history: HistoryRecord[];
  tokens: ThemeTokens;
  onQuickStamp: (action: 'OUTING_OUT' | 'OUTING_RETURN' | 'LATE' | 'EARLY_LEAVE') => void;
}

export const QuickStampCard: React.FC<QuickStampCardProps> = ({
  history,
  tokens,
  onQuickStamp,
}) => {
  const today = getTodayIso();
  const latestOutingToday = sortHistoryRecords(
    history.filter(
      (h) =>
        h.recordDate === today &&
        (h.type === 'OUTING_OUT' || h.type === 'OUTING_RETURN' || h.type === 'OUTING_PAIRED'),
    ),
  )[0];

  let statusBadge = '定時 8:30〜17:30';
  let isCurrentlyOut = false;

  if (latestOutingToday) {
    if (latestOutingToday.type === 'OUTING_OUT') {
      statusBadge = `外出中 ${latestOutingToday.recordTime}〜`;
      isCurrentlyOut = true;
    } else if (latestOutingToday.type === 'OUTING_PAIRED') {
      statusBadge = `外出済 ${latestOutingToday.recordTime}〜${latestOutingToday.endTime}`;
    } else if (latestOutingToday.type === 'OUTING_RETURN') {
      statusBadge = `戻り ${latestOutingToday.recordTime}`;
    }
  }

  return (
    <ThemedCard tokens={tokens}>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <h3
            className="text-sm font-bold"
            style={{ color: tokens.textPrimary }}
          >
            クイック打刻（今すぐ記録）
          </h3>
          <span
            className="tabular-nums shrink-0 px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: isCurrentlyOut
                ? tokens.primaryContainer
                : tokens.subBoxBackground,
              color: isCurrentlyOut ? tokens.primary : tokens.textSecondary,
              border: `1px solid ${isCurrentlyOut ? tokens.primary : tokens.outline}`,
              borderRadius:
                tokens.themeStyle === 'EVA_WARNING'
                  ? '3px'
                  : tokens.themeStyle === 'FF7_CYBER_HUD'
                    ? `${tokens.btnRadiusPx}px`
                    : '9999px',
            }}
          >
            {statusBadge}
          </span>
        </div>

        {/* Row 1: Outing Out / Return */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onQuickStamp('OUTING_OUT')}
            className="flex min-h-[48px] items-center justify-center gap-1.5 border px-2 py-2.5 text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <LogOut className="h-4 w-4 shrink-0" style={{ color: tokens.secondary }} />
            <span>外出（出た）</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickStamp('OUTING_RETURN')}
            className="flex min-h-[48px] items-center justify-center gap-1.5 border px-2 py-2.5 text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: isCurrentlyOut ? tokens.primary : tokens.subBoxBackground,
              borderColor: isCurrentlyOut ? tokens.primary : tokens.outline,
              color: isCurrentlyOut ? tokens.primaryTextOnPrimary : tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
              boxShadow: isCurrentlyOut
                ? `0 4px 14px ${hexToRgba(tokens.primary, 0.35)}`
                : undefined,
            }}
          >
            <LogIn
              className="h-4 w-4 shrink-0"
              style={{ color: isCurrentlyOut ? tokens.primaryTextOnPrimary : tokens.primary }}
            />
            <span>外出（戻った）</span>
          </button>
        </div>

        {/* Row 2: Late / Early Leave */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onQuickStamp('LATE')}
            className="flex min-h-[48px] items-center justify-center gap-1.5 border px-2 py-2.5 text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <Clock className="h-4 w-4 shrink-0 text-[#FB923C]" />
            <span>遅刻（今すぐ打刻）</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickStamp('EARLY_LEAVE')}
            className="flex min-h-[48px] items-center justify-center gap-1.5 border px-2 py-2.5 text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: tokens.subBoxBackground,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.btnRadiusPx}px`,
            }}
          >
            <Timer className="h-4 w-4 shrink-0 text-[#FCD34D]" />
            <span>早退（今すぐ打刻）</span>
          </button>
        </div>
      </div>
    </ThemedCard>
  );
};
