import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react';
import { CompanyCalendarDay, CompanyCalendarOverrideType, HistoryRecord } from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import {
  canSetWorkday,
  enumerateDateRange,
  resolveDayInfo,
} from '../utils/companyCalendar';
import {
  formatShortDateWithWeekday,
  getDaysInMonth,
  getTodayIso,
  parseIsoDate,
  toIsoDate,
} from '../utils/dateTime';
import { formatHistoryBadge } from '../utils/leaveLogic';
import { ThemedCard } from './ThemeCanvasLayers';

interface CompactMonthCalendarProps {
  selectedDate: string;
  onSelectDate: (dateIso: string) => void;
  companyCalendarDays: CompanyCalendarDay[];
  history: HistoryRecord[];
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onUpsertCalendarDays: (days: CompanyCalendarDay[]) => void;
  onRemoveCalendarDates: (dates: string[]) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  tokens: ThemeTokens;
}

const WEEK_HEADERS = ['日', '月', '火', '水', '木', '金', '土'] as const;
const PRESET_HOLIDAY_LABELS = ['冬季休暇', '夏季休暇', 'GW'] as const;

export const CompactMonthCalendar: React.FC<CompactMonthCalendarProps> = ({
  selectedDate,
  onSelectDate,
  companyCalendarDays,
  history,
  collapsed,
  onToggleCollapsed,
  onUpsertCalendarDays,
  onRemoveCalendarDates,
  onNotify,
  tokens,
}) => {
  const todayIso = getTodayIso();
  const initialParsed = parseIsoDate(selectedDate) ?? parseIsoDate(todayIso)!;

  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);

  // Range mode (連休設定)
  const [rangeMode, setRangeMode] = useState(false);
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const [rangeLabel, setRangeLabel] = useState<string>('冬季休暇');
  const [customRangeLabel, setCustomRangeLabel] = useState<string>('');

  // Single-day override modal (種別変更)
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [singleCustomLabel, setSingleCustomLabel] = useState('');
  const [singleModalError, setSingleModalError] = useState<string | null>(null);

  const overrideMap = useMemo(() => {
    const map = new Map<string, CompanyCalendarDay>();
    for (const d of companyCalendarDays) {
      map.set(d.date, d);
    }
    return map;
  }, [companyCalendarDays]);

  const recordMap = useMemo(() => {
    const map = new Map<string, HistoryRecord[]>();
    for (const r of history) {
      if (r.type === 'AUTO_RENEWAL') continue;
      const list = map.get(r.recordDate) ?? [];
      list.push(r);
      map.set(r.recordDate, list);
    }
    return map;
  }, [history]);

  const shiftMonth = (delta: number) => {
    const total = viewYear * 12 + (viewMonth - 1) + delta;
    setViewYear(Math.floor(total / 12));
    setViewMonth(((total % 12) + 12) % 12 + 1);
  };

  const goToday = () => {
    const parsed = parseIsoDate(todayIso);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
    onSelectDate(todayIso);
  };

  const toggleRangeMode = () => {
    setRangeMode((prev) => {
      const next = !prev;
      if (next) {
        setRangeStart(null);
        setRangeEnd(null);
      }
      return next;
    });
  };

  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysCount = getDaysInMonth(viewYear, viewMonth);
    const cells: Array<string | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysCount; d++) {
      cells.push(toIsoDate(viewYear, viewMonth, d));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const selectedDayInfo = useMemo(
    () => resolveDayInfo(selectedDate, overrideMap),
    [selectedDate, overrideMap],
  );
  const selectedDayRecords = recordMap.get(selectedDate) ?? [];

  const rangeDates = useMemo(() => {
    if (!rangeStart) return [];
    if (!rangeEnd) return [rangeStart];
    return enumerateDateRange(rangeStart, rangeEnd);
  }, [rangeStart, rangeEnd]);

  const rangeDateSet = useMemo(() => new Set(rangeDates), [rangeDates]);

  const handleCellTap = (dateIso: string) => {
    if (rangeMode) {
      if (!rangeStart || (rangeStart && rangeEnd)) {
        setRangeStart(dateIso);
        setRangeEnd(null);
      } else {
        setRangeEnd(dateIso);
      }
      return;
    }
    onSelectDate(dateIso);
  };

  const handleSaveRange = () => {
    if (rangeDates.length === 0) {
      onNotify('開始日と終了日をタップして選択してください', true);
      return;
    }
    const label = (customRangeLabel.trim() || rangeLabel.trim() || '会社休日').trim();
    const days: CompanyCalendarDay[] = rangeDates.map((d) => ({
      date: d,
      overrideType: 'COMPANY_HOLIDAY',
      label,
      source: 'MANUAL',
    }));
    onUpsertCalendarDays(days);
    onNotify(`${rangeDates.length}日間を「${label}」として登録しました`);
    setRangeMode(false);
    setRangeStart(null);
    setRangeEnd(null);
    setCustomRangeLabel('');
  };

  const handleClearRange = () => {
    if (rangeDates.length === 0) {
      onNotify('解除する日付範囲をタップして選択してください', true);
      return;
    }
    onRemoveCalendarDates(rangeDates);
    onNotify(`選択範囲（${rangeDates.length}日間）の会社カレンダー設定を解除しました`);
    setRangeMode(false);
    setRangeStart(null);
    setRangeEnd(null);
  };

  const handleOpenDayModal = () => {
    setSingleModalError(null);
    setSingleCustomLabel(selectedDayInfo.companyOverride?.label ?? '');
    setDayModalOpen(true);
  };

  const handleApplySingleOverride = (
    overrideType: CompanyCalendarOverrideType | 'CLEAR',
    label = '',
  ) => {
    if (overrideType === 'CLEAR') {
      onRemoveCalendarDates([selectedDate]);
      onNotify(`${formatShortDateWithWeekday(selectedDate)} の設定を解除しました`);
      setDayModalOpen(false);
      return;
    }
    if (overrideType === 'WORKDAY') {
      const check = canSetWorkday(selectedDate);
      if (!check.ok) {
        setSingleModalError(check.error ?? '日曜・祝日は必ず休日のため、出勤日には設定できません');
        return;
      }
    }
    const finalLabel =
      label.trim() || (overrideType === 'WORKDAY' ? (selectedDayInfo.isSaturday ? '土曜出勤' : '会社出勤') : '会社休日');
    onUpsertCalendarDays([
      {
        date: selectedDate,
        overrideType,
        label: finalLabel,
        source: 'MANUAL',
      },
    ]);
    onNotify(`${formatShortDateWithWeekday(selectedDate)} を「${finalLabel}」に設定しました`);
    setDayModalOpen(false);
  };

  const isDark = tokens.isDarkTheme;
  const holidayTextColor = isDark ? '#FCA5A5' : '#DC2626';
  const holidayBgColor = isDark ? 'rgba(248,113,113,0.12)' : 'rgba(254,226,226,0.65)';
  const companyHolidayBg = isDark ? 'rgba(245,158,11,0.20)' : 'rgba(254,243,199,0.92)';
  const companyHolidayBorder = isDark ? 'rgba(251,191,36,0.48)' : 'rgba(217,119,6,0.38)';
  const companyHolidayText = isDark ? '#FDE68A' : '#92400E';
  const workdaySatBg = isDark ? hexToRgba(tokens.primary, 0.16) : hexToRgba(tokens.primary, 0.1);
  const rangeBg = hexToRgba(tokens.primary, isDark ? 0.3 : 0.18);

  return (
    <ThemedCard tokens={tokens}>
      <div className="px-3 py-2.5">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5">
            {!collapsed && (
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="flex h-8 w-8 items-center justify-center transition active:scale-90"
                style={{ color: tokens.textPrimary }}
                aria-label="前月"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={collapsed ? onToggleCollapsed : goToday}
              className="tabular-nums flex items-center gap-1 px-1 text-xs font-extrabold"
              style={{ color: tokens.textPrimary }}
            >
              <CalendarDays className="h-3.5 w-3.5" style={{ color: tokens.primary }} />
              <span>
                {viewYear}年{viewMonth}月
              </span>
            </button>
            {!collapsed && (
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="flex h-8 w-8 items-center justify-center transition active:scale-90"
                style={{ color: tokens.textPrimary }}
                aria-label="翌月"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {!collapsed && (
              <>
                <button
                  type="button"
                  onClick={goToday}
                  className="min-h-[28px] border px-2 text-[11px] font-bold transition active:scale-95"
                  style={{
                    backgroundColor: tokens.subBoxBackground,
                    borderColor: tokens.outline,
                    color: tokens.textPrimary,
                    borderRadius: `${Math.min(tokens.btnRadiusPx, 8)}px`,
                  }}
                >
                  今日
                </button>
                <button
                  type="button"
                  onClick={toggleRangeMode}
                  className="min-h-[28px] border px-2 text-[11px] font-bold transition active:scale-95"
                  style={{
                    backgroundColor: rangeMode ? tokens.primary : tokens.subBoxBackground,
                    borderColor: rangeMode ? tokens.primary : tokens.outline,
                    color: rangeMode ? tokens.primaryTextOnPrimary : tokens.textPrimary,
                    borderRadius: `${Math.min(tokens.btnRadiusPx, 8)}px`,
                  }}
                >
                  {rangeMode ? '選択終了' : '連休設定'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="flex h-8 w-8 items-center justify-center transition active:scale-90"
              style={{ color: tokens.textSecondary }}
              aria-label={collapsed ? 'カレンダーを展開' : 'カレンダーを折りたたむ'}
            >
              {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Collapsed 1-line summary */}
        {collapsed ? (
          <div className="mt-1 flex items-center justify-between gap-2 px-1 text-[11px]">
            <span className="tabular-nums truncate font-semibold" style={{ color: tokens.textSecondary }}>
              {formatShortDateWithWeekday(selectedDate)} {selectedDayInfo.statusText}
            </span>
            <button
              type="button"
              onClick={handleOpenDayModal}
              className="shrink-0 font-bold"
              style={{ color: tokens.primary }}
            >
              種別変更
            </button>
          </div>
        ) : (
          <div className="mt-1.5">
            {/* Range Mode Banner */}
            {rangeMode && (
              <div
                className="mb-2 space-y-2 border p-2.5 text-[11px]"
                style={{
                  backgroundColor: hexToRgba(tokens.primary, 0.1),
                  borderColor: tokens.primary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold" style={{ color: tokens.textPrimary }}>
                    開始日→終了日をタップ（月またぎ可）
                  </span>
                  {rangeDates.length > 0 && (
                    <span className="tabular-nums font-extrabold" style={{ color: tokens.primary }}>
                      {formatShortDateWithWeekday(rangeDates[0])}
                      {rangeDates.length > 1
                        ? `〜${formatShortDateWithWeekday(rangeDates[rangeDates.length - 1])}`
                        : ''}
                      （{rangeDates.length}日間）
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_HOLIDAY_LABELS.map((lbl) => {
                    const active = !customRangeLabel.trim() && rangeLabel === lbl;
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => {
                          setRangeLabel(lbl);
                          setCustomRangeLabel('');
                        }}
                        className="min-h-[30px] border px-2.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: active ? tokens.primary : tokens.surface,
                          borderColor: active ? tokens.primary : tokens.outline,
                          color: active ? tokens.primaryTextOnPrimary : tokens.textPrimary,
                          borderRadius: '6px',
                        }}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    value={customRangeLabel}
                    onChange={(e) => setCustomRangeLabel(e.target.value)}
                    placeholder="自由入力（例: 年末年始）"
                    className="h-[30px] min-w-[120px] flex-1 border px-2 text-xs outline-none"
                    style={{
                      backgroundColor: tokens.surface,
                      borderColor: tokens.outline,
                      color: tokens.textPrimary,
                      borderRadius: '6px',
                    }}
                  />
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={rangeDates.length === 0}
                    onClick={handleSaveRange}
                    className="min-h-[36px] flex-1 font-extrabold disabled:opacity-45"
                    style={{
                      backgroundColor: tokens.primary,
                      color: tokens.primaryTextOnPrimary,
                      borderRadius: `${tokens.btnRadiusPx}px`,
                    }}
                  >
                    連休を一括登録
                  </button>
                  <button
                    type="button"
                    disabled={rangeDates.length === 0}
                    onClick={handleClearRange}
                    className="min-h-[36px] border px-3 font-bold disabled:opacity-45"
                    style={{
                      borderColor: tokens.error,
                      color: tokens.error,
                      backgroundColor: 'transparent',
                      borderRadius: `${tokens.btnRadiusPx}px`,
                    }}
                  >
                    解除
                  </button>
                </div>
              </div>
            )}

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-bold">
              {WEEK_HEADERS.map((w, idx) => (
                <div
                  key={w}
                  className="py-0.5"
                  style={{
                    color: idx === 0 || idx === 6 ? holidayTextColor : tokens.textSecondary,
                  }}
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="mt-0.5 grid grid-cols-7 gap-0.5">
              {calendarCells.map((iso, idx) => {
                if (!iso) {
                  return <div key={`empty-${idx}`} className="h-[42px]" />;
                }
                const info = resolveDayInfo(iso, overrideMap);
                const dayNum = Number(iso.slice(8, 10));
                const recs = recordMap.get(iso) ?? [];
                const isToday = iso === todayIso;
                const isSelected = !rangeMode && iso === selectedDate;
                const inRange = rangeMode && rangeDateSet.has(iso);
                const isRangeEdge =
                  rangeMode && (iso === rangeStart || iso === rangeEnd);

                let bg = 'transparent';
                let borderColor = 'transparent';
                let borderWidth = '1px';
                let textColor = tokens.textPrimary;

                if (info.isCompanyHoliday) {
                  bg = companyHolidayBg;
                  borderColor = companyHolidayBorder;
                  textColor = info.isForcedHoliday || info.isSaturday ? holidayTextColor : companyHolidayText;
                } else if (info.isHoliday) {
                  bg = holidayBgColor;
                  textColor = holidayTextColor;
                } else if (info.isSaturdayWorkday) {
                  bg = workdaySatBg;
                  borderColor = hexToRgba(tokens.primary, 0.65);
                  textColor = tokens.textPrimary;
                }

                if (inRange) {
                  bg = rangeBg;
                  borderColor = isRangeEdge ? tokens.primary : hexToRgba(tokens.primary, 0.55);
                  borderWidth = isRangeEdge ? '2px' : '1px';
                }

                if (isSelected) {
                  borderColor = tokens.primary;
                  borderWidth = '2px';
                } else if (isToday && !inRange) {
                  borderColor = hexToRgba(tokens.primary, 0.75);
                  borderWidth = '1px';
                }

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleCellTap(iso)}
                    className="relative flex h-[42px] flex-col items-center justify-between px-0.5 py-1 transition active:scale-95"
                    style={{
                      backgroundColor: bg,
                      borderStyle: 'solid',
                      borderColor,
                      borderWidth,
                      borderRadius:
                        tokens.themeStyle === 'EVA_WARNING'
                          ? '2px'
                          : `${Math.min(tokens.btnRadiusPx, 8)}px`,
                    }}
                  >
                    <span
                      className="tabular-nums text-[12px] leading-none"
                      style={{
                        color: textColor,
                        fontWeight: isToday || isSelected ? 800 : 600,
                      }}
                    >
                      {dayNum}
                    </span>

                    {/* Short marker (元/冬, 出, 夏 etc.) */}
                    {info.shortMarker ? (
                      <span
                        className="max-w-full truncate text-[8px] font-bold leading-none"
                        style={{
                          color: info.isSaturdayWorkday
                            ? tokens.primary
                            : info.isOverlapHoliday
                              ? holidayTextColor
                              : info.isCompanyHoliday
                                ? companyHolidayText
                                : holidayTextColor,
                        }}
                      >
                        {info.shortMarker}
                      </span>
                    ) : (
                      <span className="h-[8px]" />
                    )}

                    {/* Record dots (max 3) */}
                    <div className="flex h-[5px] items-center justify-center gap-0.5">
                      {recs.slice(0, 3).map((rec) => {
                        const dotColor =
                          rec.type === 'HOLIDAY_WORK'
                            ? '#F59E0B'
                            : rec.type === 'COMP_LEAVE'
                              ? '#8B5CF6'
                              : tokens.badges[rec.type].fg;
                        return (
                          <span
                            key={rec.id}
                            className="h-[4px] w-[4px] rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 1-line Legend */}
            <div
              className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-[10px] font-semibold"
              style={{ color: tokens.textSecondary }}
            >
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tokens.primary }} />
                出勤
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: holidayTextColor }} />
                休日
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: companyHolidayText }} />
                会社休
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: '#F59E0B' }} />
                記録
              </span>
            </div>

            {/* Selected Day 1-line Status Bar */}
            <div
              className="mt-2 flex items-center justify-between gap-2 border-t pt-2 text-[11px]"
              style={{ borderColor: hexToRgba(tokens.outline, 0.4) }}
            >
              <span
                className="tabular-nums min-w-0 truncate font-bold"
                style={{
                  color: selectedDayInfo.isHoliday ? holidayTextColor : tokens.textPrimary,
                }}
              >
                {formatShortDateWithWeekday(selectedDate)} {selectedDayInfo.statusText}
                {selectedDayRecords.length > 0 ? `（記録${selectedDayRecords.length}件）` : ''}
              </span>
              <button
                type="button"
                onClick={handleOpenDayModal}
                className="shrink-0 border px-2 py-0.5 text-[11px] font-bold transition active:scale-95"
                style={{
                  backgroundColor: tokens.subBoxBackground,
                  borderColor: tokens.outline,
                  color: tokens.primary,
                  borderRadius: '6px',
                }}
              >
                種別変更
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Single-day Override & Records Modal */}
      {dayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            className="max-h-[90vh] w-full max-w-sm overflow-y-auto border p-5 shadow-2xl"
            style={{
              backgroundColor: tokens.surface,
              borderColor: tokens.outline,
              color: tokens.textPrimary,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="tabular-nums text-base font-extrabold">
                {formatShortDateWithWeekday(selectedDate)} の種別変更
              </h3>
              <button
                type="button"
                onClick={() => setDayModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center"
                style={{ color: tokens.textSecondary }}
                aria-label="閉じる"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-1 text-xs font-semibold" style={{ color: tokens.textSecondary }}>
              現在：{selectedDayInfo.statusText}
              {selectedDayInfo.nationalHolidayName
                ? `（祝日：${selectedDayInfo.nationalHolidayName}）`
                : ''}
            </p>

            {singleModalError && (
              <div
                className="mt-3 p-2.5 text-xs font-bold"
                style={{
                  backgroundColor: tokens.errorSoft,
                  color: tokens.error,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                {singleModalError}
              </div>
            )}

            <div className="mt-3.5 space-y-2">
              <button
                type="button"
                onClick={() =>
                  handleApplySingleOverride(
                    'WORKDAY',
                    selectedDayInfo.isSaturday ? '土曜出勤' : '会社出勤',
                  )
                }
                className="flex min-h-[44px] w-full items-center justify-between border px-3 text-xs font-bold"
                style={{
                  backgroundColor: tokens.subBoxBackground,
                  borderColor: selectedDayInfo.isForcedHoliday
                    ? hexToRgba(tokens.outline, 0.5)
                    : tokens.primary,
                  color: tokens.textPrimary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <span>{selectedDayInfo.isSaturday ? '土曜出勤に設定（単発）' : '会社出勤日に設定（単発）'}</span>
                <span className="text-[10px]" style={{ color: tokens.textSecondary }}>
                  {selectedDayInfo.isForcedHoliday ? '不可（日祝）' : '出勤'}
                </span>
              </button>

              <div className="grid grid-cols-3 gap-1.5">
                {PRESET_HOLIDAY_LABELS.map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => handleApplySingleOverride('COMPANY_HOLIDAY', lbl)}
                    className="min-h-[44px] border px-2 text-xs font-bold"
                    style={{
                      backgroundColor: companyHolidayBg,
                      borderColor: companyHolidayBorder,
                      color: companyHolidayText,
                      borderRadius: `${tokens.btnRadiusPx}px`,
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={singleCustomLabel}
                  onChange={(e) => setSingleCustomLabel(e.target.value)}
                  placeholder="自由入力（例: 創立記念日）"
                  className="min-h-[44px] min-w-0 flex-1 border px-3 text-base outline-none"
                  style={{
                    backgroundColor: tokens.subBoxBackground,
                    borderColor: tokens.outline,
                    color: tokens.textPrimary,
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    handleApplySingleOverride(
                      'COMPANY_HOLIDAY',
                      singleCustomLabel.trim() || '会社休日',
                    )
                  }
                  className="min-h-[44px] shrink-0 px-3 text-xs font-extrabold"
                  style={{
                    backgroundColor: tokens.primary,
                    color: tokens.primaryTextOnPrimary,
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                >
                  保存
                </button>
              </div>

              {selectedDayInfo.companyOverride && (
                <button
                  type="button"
                  onClick={() => handleApplySingleOverride('CLEAR')}
                  className="min-h-[44px] w-full border text-xs font-bold"
                  style={{
                    borderColor: tokens.error,
                    color: tokens.error,
                    backgroundColor: 'transparent',
                    borderRadius: `${tokens.btnRadiusPx}px`,
                  }}
                >
                  会社カレンダー設定を解除（標準に戻す）
                </button>
              )}
            </div>

            {/* Existing records on this date */}
            <div
              className="mt-4 border-t pt-3"
              style={{ borderColor: hexToRgba(tokens.outline, 0.45) }}
            >
              <p className="mb-1.5 text-xs font-bold" style={{ color: tokens.textSecondary }}>
                この日の記録（{selectedDayRecords.length}件）
              </p>
              {selectedDayRecords.length === 0 ? (
                <p className="text-xs" style={{ color: tokens.textSecondary }}>
                  記録はありません
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDayRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                      style={{
                        backgroundColor: tokens.subBoxBackground,
                        borderRadius: '8px',
                      }}
                    >
                      <span
                        className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: tokens.badges[rec.type].bg,
                          color: tokens.badges[rec.type].fg,
                          borderRadius: '4px',
                        }}
                      >
                        {formatHistoryBadge(rec)}
                      </span>
                      <span className="tabular-nums min-w-0 flex-1 truncate font-semibold">
                        {rec.recordTime
                          ? `${rec.recordTime}${rec.endTime ? `〜${rec.endTime}` : ''}`
                          : '時刻なし'}
                        {rec.memo ? `・${rec.memo}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ThemedCard>
  );
};
