import React from 'react';
import { Settings } from 'lucide-react';
import { ThemeTokens } from '../themes/themeTokens';

interface MainHeaderBarProps {
  activeTab: 'record' | 'monthly';
  tokens: ThemeTokens;
  onOpenSettings: () => void;
}

export const MainHeaderBar: React.FC<MainHeaderBarProps> = ({
  activeTab,
  tokens,
  onOpenSettings,
}) => {
  const title = activeTab === 'record' ? '有給手帳' : '有給手帳・月次まとめ';

  let subtitle = '定時 8:30〜17:30（休憩除外・30分刻み）';
  if (tokens.themeStyle === 'EVA_WARNING') {
    subtitle = 'SYSTEM ACTIVE・定時 8:30-17:30';
  } else if (tokens.themeStyle === 'FF7_CYBER_HUD') {
    subtitle = tokens.ffEdition.headerSubtitle;
  } else if (tokens.themeStyle === 'MRS_GREEN_APPLE') {
    subtitle = 'LIVE STAGE・定時 8:30-17:30（休憩除外）';
  }

  return (
    <header
      className="sticky top-0 z-30 w-full backdrop-blur-md"
      style={{
        paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
        paddingBottom: '10px',
        backgroundColor:
          tokens.themeStyle === 'STANDARD' && !tokens.isWallpaperActive
            ? tokens.isDarkTheme
              ? 'rgba(14,20,19,0.88)'
              : 'rgba(244,247,246,0.90)'
            : 'transparent',
      }}
    >
      <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className="truncate text-xl tracking-tight"
              style={{
                color: tokens.textPrimary,
                fontWeight: tokens.headerFontWeight,
                textShadow: tokens.heroDropShadow !== 'none' ? tokens.heroDropShadow : undefined,
              }}
            >
              {title}
            </h1>
            {tokens.themeStyle === 'MRS_GREEN_APPLE' && (
              <span
                className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide"
                style={{
                  backgroundColor: '#F7D358',
                  color: '#091E14',
                }}
              >
                Mrs. GREEN APPLE EDITION
              </span>
            )}
            {tokens.themeStyle === 'FF7_CYBER_HUD' && (
              <span
                className="shrink-0 border px-2 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: tokens.primaryContainer,
                  borderColor: tokens.primary,
                  color: tokens.primary,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                {tokens.ffEdition.shortLabel}
              </span>
            )}
          </div>
          <p
            className="mt-0.5 truncate text-xs"
            style={{ color: tokens.textSecondary }}
          >
            {subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[48px] shrink-0 items-center gap-1.5 border px-3.5 text-sm font-semibold transition active:scale-95"
          style={{
            backgroundColor: tokens.surfaceVariant,
            borderColor: tokens.outline,
            color: tokens.textPrimary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        >
          <Settings className="h-4 w-4" style={{ color: tokens.primary }} />
          <span>設定</span>
        </button>
      </div>
    </header>
  );
};
