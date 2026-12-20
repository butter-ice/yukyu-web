import React from 'react';
import { AppSettings, YearlySummary } from '../types';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import { formatGrantSummary } from '../utils/leaveLogic';
import {
  EvaHazardStripeBar,
  FfSlotIndicator,
  GreenAppleIndicatorIcon,
  MikuLevelMeterBar,
  ThemedCard,
} from './ThemeCanvasLayers';

interface DashboardHeroCardProps {
  settings: AppSettings;
  yearly: YearlySummary;
  compLeaveBalance: number;
  tokens: ThemeTokens;
}

export const DashboardHeroCard: React.FC<DashboardHeroCardProps> = ({
  settings,
  yearly,
  compLeaveBalance,
  tokens,
}) => {
  const isEVA = tokens.themeStyle === 'EVA_WARNING';
  const isMGA = tokens.themeStyle === 'MRS_GREEN_APPLE';
  const isMIKU = tokens.themeStyle === 'MIKU_SOUND';
  const isFF = tokens.themeStyle === 'FF7_CYBER_HUD';
  const isSTD = tokens.themeStyle === 'STANDARD';

  const hasLowAlert =
    settings.remainingFullDays <= 1 ||
    settings.remaining35Count <= 1 ||
    settings.remaining45Count <= 1;

  let heroTitle = '有給休暇の残数（3枠管理）';
  if (isEVA) {
    heroTitle = hasLowAlert ? '有給残数モニター［残数警告］' : '有給残数モニター［正常］';
  } else if (isFF) {
    heroTitle = tokens.ffEdition.heroTitle;
  } else if (isMIKU) {
    heroTitle = '有給サウンドレベル（3枠）';
  } else if (isMGA) {
    heroTitle = '有給ステータス（3枠・グリーンアップル）';
  }

  const grantSummary = formatGrantSummary(
    settings.renewGrantFullDays,
    settings.renewGrant35Count,
    settings.renewGrant45Count,
  );

  // Hero text colors (STANDARD & MIKU hero card always have dark rich background)
  const heroTextMain = isSTD || isMIKU || isMGA || isEVA ? '#FFFFFF' : tokens.textPrimary;
  const heroTextSub =
    isSTD ? 'rgba(255,255,255,0.82)' : isMIKU ? '#A7F3EC' : tokens.textSecondary;

  const slots = [
    {
      label: '1日有給',
      count: settings.remainingFullDays,
      unit: '日',
      mikuColor: '#39C5BB',
      ffColor: tokens.ffEdition.slotColors[0],
    },
    {
      label: '3.5H',
      count: settings.remaining35Count,
      unit: '回',
      mikuColor: '#5CE1E6',
      ffColor: tokens.ffEdition.slotColors[1],
    },
    {
      label: '4.5H',
      count: settings.remaining45Count,
      unit: '回',
      mikuColor: '#E22A7A',
      ffColor: tokens.ffEdition.slotColors[2],
    },
  ];

  return (
    <ThemedCard tokens={tokens} isHero evaAlert={isEVA && hasLowAlert}>
      {isMGA && (
        <>
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(92,230,92,0.24) 0%, rgba(92,230,92,0) 70%)',
            }}
          />
          <div
            className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(247,211,88,0.20) 0%, rgba(247,211,88,0) 70%)',
            }}
          />
        </>
      )}

      {isEVA && <EvaHazardStripeBar alert={hasLowAlert} />}

      <div className="p-4">
        {/* Top Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              className="text-sm leading-snug"
              style={{
                color: heroTextMain,
                fontWeight: tokens.heroTitleWeight,
                textShadow: tokens.heroDropShadow !== 'none' ? tokens.heroDropShadow : undefined,
              }}
            >
              {heroTitle}
            </h2>
            <p className="mt-0.5 text-[11px]" style={{ color: heroTextSub }}>
              1日は1日枠を優先消化（0日時は3.5H+4.5H）
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span
              className="tabular-nums shrink-0 px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: isSTD
                  ? 'rgba(255,255,255,0.16)'
                  : isMIKU
                    ? 'rgba(57,197,187,0.2)'
                    : tokens.subBoxBackground,
                color: isMGA ? '#F7D358' : isMIKU ? '#39C5BB' : heroTextMain,
                borderRadius: isEVA ? '3px' : isFF ? `${tokens.btnRadiusPx}px` : '9999px',
                border: isEVA
                  ? `1px solid ${hasLowAlert ? '#E60012' : '#FF7A00'}`
                  : isMGA
                    ? '1px solid rgba(247,211,88,0.45)'
                    : undefined,
              }}
            >
              毎年{settings.renewMonth}/{settings.renewDay}更新
            </span>
            <span
              className="tabular-nums shrink-0 px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor:
                  compLeaveBalance < 0
                    ? 'rgba(239,68,68,0.28)'
                    : isSTD
                      ? 'rgba(255,255,255,0.14)'
                      : tokens.subBoxBackground,
                color:
                  compLeaveBalance < 0
                    ? '#FCA5A5'
                    : isEVA
                      ? '#C4B5FD'
                      : isSTD || isMIKU || isMGA
                        ? '#DDD6FE'
                        : tokens.badges.COMP_LEAVE.fg,
                borderRadius: isEVA ? '3px' : isFF ? `${tokens.btnRadiusPx}px` : '9999px',
                border: `1px solid ${compLeaveBalance < 0 ? 'rgba(248,113,113,0.5)' : 'rgba(196,181,253,0.35)'}`,
              }}
            >
              代休残: {compLeaveBalance}日
            </span>
          </div>
        </div>

        {/* 3 Slots Row */}
        <div className="mt-3 grid grid-cols-3 gap-[6px]">
          {slots.map((slot) => {
            const isSlotAlert = isEVA && slot.count <= 1;
            const slotNumberColor = isEVA
              ? isSlotAlert
                ? '#E60012'
                : '#00E676'
              : isFF
                ? slot.ffColor
                : isMIKU
                  ? '#FFFFFF'
                  : heroTextMain;

            let boxBorder = '1px solid rgba(255,255,255,0.16)';
            let boxBg = 'rgba(255,255,255,0.12)';

            if (isMGA) {
              boxBg = tokens.subBoxBackground;
              boxBorder = slot.count > 0 ? '1.5px solid transparent' : '1.5px solid #64748B';
            } else if (isEVA) {
              boxBg = isSlotAlert ? '#2B0609' : '#1E1E26';
              boxBorder = `1.5px solid ${isSlotAlert ? '#E60012' : '#FF7A00'}`;
            } else if (isFF) {
              boxBg = tokens.subBoxBackground;
              boxBorder = `1px solid ${hexToRgba(slot.ffColor, 0.45)}`;
            } else if (isMIKU) {
              boxBg = 'rgba(255,255,255,0.08)';
              boxBorder = `1px solid ${hexToRgba(slot.mikuColor, 0.55)}`;
            }

            const innerContent = (
              <div className="flex h-full flex-col justify-between p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="truncate text-[11px] font-semibold"
                    style={{ color: isEVA ? '#FFB266' : heroTextSub }}
                  >
                    {slot.label}
                  </span>
                  {isFF && (
                    <FfSlotIndicator
                      indicator={tokens.ffEdition.indicator}
                      color={slot.ffColor}
                      active={slot.count > 0}
                    />
                  )}
                  {isMGA && <GreenAppleIndicatorIcon active={slot.count > 0} />}
                  {isEVA && isSlotAlert && (
                    <span className="rounded-[2px] bg-[#E60012] px-1 py-0.5 text-[9px] font-extrabold text-white">
                      残数警告
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-baseline gap-0.5">
                  {!isEVA && (
                    <span className="text-[11px]" style={{ color: heroTextSub }}>
                      あと
                    </span>
                  )}
                  <span
                    className="tabular-nums leading-none"
                    style={{
                      fontSize: isEVA ? '26px' : '24px',
                      fontWeight: isEVA ? 900 : 800,
                      color: slotNumberColor,
                      textShadow:
                        tokens.heroDropShadow !== 'none' ? tokens.heroDropShadow : undefined,
                    }}
                  >
                    {slot.count}
                  </span>
                  <span
                    className="text-xs font-bold"
                    style={{
                      color: isMGA ? '#F7D358' : isEVA ? '#FFB266' : heroTextSub,
                    }}
                  >
                    {slot.unit}
                  </span>
                </div>

                {isMIKU && (
                  <MikuLevelMeterBar count={slot.count} accentColor={slot.mikuColor} />
                )}
              </div>
            );

            if (isMGA && slot.count > 0) {
              return (
                <div
                  key={slot.label}
                  style={{
                    borderRadius: '14px',
                    padding: '1.5px',
                    background: 'linear-gradient(135deg, #5CE65C 0%, #F7D358 100%)',
                  }}
                >
                  <div
                    className="h-full"
                    style={{
                      borderRadius: '12.5px',
                      background: boxBg,
                    }}
                  >
                    {innerContent}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={slot.label}
                style={{
                  background: boxBg,
                  border: boxBorder,
                  borderRadius: isEVA ? '3px' : isFF ? `${tokens.btnRadiusPx}px` : '14px',
                }}
              >
                {innerContent}
              </div>
            );
          })}
        </div>

        {/* Footer Band */}
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]"
          style={{
            borderColor: isSTD ? 'rgba(255,255,255,0.18)' : hexToRgba(tokens.outline, 0.5),
            color: heroTextSub,
          }}
        >
          <span className="tabular-nums font-medium">
            更新: {settings.renewMonth}/{settings.renewDay}({grantSummary})
          </span>
          <div className="tabular-nums flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold"
              style={{
                backgroundColor: isSTD ? 'rgba(255,255,255,0.14)' : tokens.subBoxBackground,
                color: heroTextMain,
              }}
            >
              <span className="text-[#FCD34D]">●</span>早退{yearly.earlyLeaveCount}
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold"
              style={{
                backgroundColor: isSTD ? 'rgba(255,255,255,0.14)' : tokens.subBoxBackground,
                color: heroTextMain,
              }}
            >
              <span className="text-[#FB923C]">●</span>遅刻{yearly.lateCount}
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold"
              style={{
                backgroundColor: isSTD ? 'rgba(255,255,255,0.14)' : tokens.subBoxBackground,
                color: heroTextMain,
              }}
            >
              <span className="text-[#F87171]">●</span>欠勤{yearly.absenceCount}
            </span>
          </div>
        </div>
      </div>

      {isEVA && <EvaHazardStripeBar alert={hasLowAlert} />}
    </ThemedCard>
  );
};
