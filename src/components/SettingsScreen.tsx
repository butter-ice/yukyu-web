import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Image as ImageIcon,
  Minus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppSettings, FfEditionId, ThemeStyleId } from '../types';
import { FF_EDITIONS, FF_EDITION_LIST, FF_ERA_GROUPS } from '../themes/ffEditions';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';
import { effectiveRenewalDateIso, getTodayIso } from '../utils/dateTime';
import { formatGrantSummary } from '../utils/leaveLogic';
import { PWAInstallButton } from './PWAInstallBanner';
import { ThemedCard } from './ThemeCanvasLayers';

interface SettingsScreenProps {
  settings: AppSettings;
  wallpaperUrl: string | null;
  tokens: ThemeTokens;
  onBack: () => void;
  onSaveRemaining: (full: number, c35: number, c45: number) => void;
  onSaveAutoRenew: (params: {
    renewMonth: number;
    renewDay: number;
    grantFull: number;
    grant35: number;
    grant45: number;
    triggerNow: boolean;
  }) => void;
  onSelectTheme: (themeStyle: ThemeStyleId) => void;
  onSelectFfEdition: (ffEdition: FfEditionId) => void;
  onToggleCustomWallpaper: (enabled: boolean) => void;
  onPickWallpaperFile: (file: File) => void;
  onPreviewWallpaperDarkness: (darkness: number) => void;
  onCommitWallpaperDarkness: (darkness: number) => void;
  onClearWallpaper: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
}

const StepperRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  tokens: ThemeTokens;
}> = ({ label, value, min, max, onChange, tokens }) => {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-bold" style={{ color: tokens.textPrimary }}>
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          className="flex h-12 w-12 items-center justify-center border transition active:scale-90"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.outline,
            color: tokens.textPrimary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
          aria-label={`${label}を減らす`}
        >
          <Minus className="h-4 w-4" />
        </button>

        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = parseInt(e.target.value, 10);
            onChange(Number.isNaN(n) ? min : clamp(n));
          }}
          className="tabular-nums h-12 w-16 border text-center text-base font-extrabold outline-none"
          style={{
            backgroundColor: tokens.surfaceVariant,
            borderColor: tokens.outline,
            color: tokens.textPrimary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
        />

        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          className="flex h-12 w-12 items-center justify-center border transition active:scale-90"
          style={{
            backgroundColor: tokens.subBoxBackground,
            borderColor: tokens.outline,
            color: tokens.textPrimary,
            borderRadius: `${tokens.btnRadiusPx}px`,
          }}
          aria-label={`${label}を増やす`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  wallpaperUrl,
  tokens,
  onBack,
  onSaveRemaining,
  onSaveAutoRenew,
  onSelectTheme,
  onSelectFfEdition,
  onToggleCustomWallpaper,
  onPickWallpaperFile,
  onPreviewWallpaperDarkness,
  onCommitWallpaperDarkness,
  onClearWallpaper,
  onExportBackup,
  onImportBackupFile,
}) => {
  // Section 1 local state
  const [fullDays, setFullDays] = useState(settings.remainingFullDays);
  const [count35, setCount35] = useState(settings.remaining35Count);
  const [count45, setCount45] = useState(settings.remaining45Count);

  // Section 2 local state
  const [renewMonth, setRenewMonth] = useState(settings.renewMonth);
  const [renewDay, setRenewDay] = useState(settings.renewDay);
  const [grantFull, setGrantFull] = useState(settings.renewGrantFullDays);
  const [grant35, setGrant35] = useState(settings.renewGrant35Count);
  const [grant45, setGrant45] = useState(settings.renewGrant45Count);
  const [triggerNow, setTriggerNow] = useState(false);

  // Section 3 local state
  const [ffPickerOpen, setFfPickerOpen] = useState(
    settings.themeStyle === 'FF7_CYBER_HUD',
  );
  const [localDarkness, setLocalDarkness] = useState(settings.wallpaperDarkness);

  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const todayIso = getTodayIso();
  const currentYear = new Date().getFullYear();
  const effectiveRenewIso = effectiveRenewalDateIso(currentYear, renewMonth, renewDay);
  const hasGrant = grantFull > 0 || grant35 > 0 || grant45 > 0;
  const alreadyAppliedThisYear = settings.lastAutoRenewYear >= currentYear;
  const datePassed = effectiveRenewIso <= todayIso;
  const grantSummary = formatGrantSummary(grantFull, grant35, grant45);

  let renewStatusMessage = '';
  if (alreadyAppliedThisYear) {
    renewStatusMessage = `${currentYear}年の自動更新：実行済み（次回は${currentYear + 1}年）`;
  } else if (datePassed) {
    renewStatusMessage = `${currentYear}年の更新日を過ぎているため、保存時に自動加算されます`;
  } else {
    renewStatusMessage = `${currentYear}年の更新日（${renewMonth}月${renewDay}日）を迎えると自動加算されます`;
  }

  const showTriggerNowSwitch = alreadyAppliedThisYear && datePassed && hasGrant;

  const currentFf = FF_EDITIONS[settings.ffEdition] ?? FF_EDITIONS.FF7_REMAKE;

  const themeOptions: Array<{
    id: ThemeStyleId;
    title: string;
    subtitle: string;
    dots: [string, string, string];
  }> = [
    {
      id: 'STANDARD',
      title: '標準（シンプル）',
      subtitle: '清潔感があり見やすい落ち着いたデザイン',
      dots: ['#F4F7F6', '#09726D', '#E06D44'],
    },
    {
      id: 'MRS_GREEN_APPLE',
      title: 'Mrs. GREEN APPLE モード',
      subtitle: 'アップルグリーン×シャンパンゴールドのライブ＆ボタニカル演出',
      dots: ['#091E14', '#5CE65C', '#F7D358'],
    },
    {
      id: 'FF7_CYBER_HUD',
      title:
        settings.themeStyle === 'FF7_CYBER_HUD'
          ? `FF風（ファイナルファンタジー）・${currentFf.shortLabel}`
          : 'FF風（ファイナルファンタジー）',
      subtitle:
        settings.themeStyle === 'FF7_CYBER_HUD'
          ? currentFf.subtitle
          : 'FF1〜FF16・FF7リメイクの全17作品から選択',
      dots: [currentFf.bgTop, currentFf.primary, currentFf.secondary],
    },
    {
      id: 'MIKU_SOUND',
      title: '初音ミク風（電子の歌姫スタイル）',
      subtitle: 'ターコイズ＆ピンクの波形スペクトラム・ミキサー風',
      dots: ['#F5FFFD', '#39C5BB', '#E22A7A'],
    },
    {
      id: 'EVA_WARNING',
      title: 'エヴァンゲリオン風（緊急警告モニタースタイル）',
      subtitle: '漆黒×アンバー・ハニカム＆警告ストライプ演出',
      dots: ['#0B0B0E', '#FF7A00', '#00E676'],
    },
  ];

  const darknessPct = Math.round(localDarkness * 100);

  return (
    <div className="min-h-screen pb-10">
      {/* Top Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          paddingTop: 'max(8px, env(safe-area-inset-top, 0px))',
          paddingBottom: '8px',
          backgroundColor: tokens.navBarBackground,
          borderColor: tokens.outline,
        }}
      >
        <div className="mx-auto flex w-full max-w-[720px] items-center gap-2 px-3">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[48px] items-center gap-1.5 px-2.5 text-sm font-bold transition active:scale-95"
            style={{ color: tokens.primary }}
          >
            <ArrowLeft className="h-5 w-5" />
            <span>戻る</span>
          </button>
          <h1
            className="text-lg font-extrabold"
            style={{ color: tokens.textPrimary }}
          >
            設定
          </h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] space-y-4 px-4 pt-4">
        {/* Section 1: Manual Remaining Days */}
        <ThemedCard tokens={tokens}>
          <div className="space-y-3 p-4">
            <h2 className="text-sm font-extrabold" style={{ color: tokens.textPrimary }}>
              1. 現在の有給残数 手動設定・修正
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
              「1日」「3.5H」「4.5H」の現在の残り枠を個別に設定・修正できます。
            </p>

            <div
              className="border p-3"
              style={{
                backgroundColor: tokens.subBoxBackground,
                borderColor: tokens.outline,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              <p className="text-[11px] font-bold" style={{ color: tokens.textSecondary }}>
                設定後の残数
              </p>
              <p
                className="tabular-nums mt-0.5 text-sm font-extrabold"
                style={{ color: tokens.primary }}
              >
                1日：{fullDays}日 ／ 3.5H：{count35}回 ／ 4.5H：{count45}回
              </p>
            </div>

            <div className="space-y-2.5">
              <StepperRow
                label="1日有給の残日数（〇日）"
                value={fullDays}
                min={0}
                max={999}
                onChange={setFullDays}
                tokens={tokens}
              />
              <StepperRow
                label="3.5Hの残り回数（〇回）"
                value={count35}
                min={0}
                max={999}
                onChange={setCount35}
                tokens={tokens}
              />
              <StepperRow
                label="4.5Hの残り回数（〇回）"
                value={count45}
                min={0}
                max={999}
                onChange={setCount45}
                tokens={tokens}
              />
            </div>

            <button
              type="button"
              onClick={() => onSaveRemaining(fullDays, count35, count45)}
              className="flex min-h-[48px] w-full items-center justify-center font-extrabold transition active:scale-[0.98]"
              style={{
                backgroundColor: tokens.primary,
                color: tokens.primaryTextOnPrimary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              残数を保存
            </button>
          </div>
        </ThemedCard>

        {/* Section 2: Auto Renewal */}
        <ThemedCard tokens={tokens}>
          <div className="space-y-3 p-4">
            <h2 className="text-sm font-extrabold" style={{ color: tokens.textPrimary }}>
              2. 自動更新（有給付与）設定
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
              毎年指定した月日を迎えると、設定した「1日」「3.5H」「4.5H」の各枠が1年に1回自動加算されます。
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <StepperRow
                label="更新月（1〜12月）"
                value={renewMonth}
                min={1}
                max={12}
                onChange={setRenewMonth}
                tokens={tokens}
              />
              <StepperRow
                label="更新日（1〜31日）"
                value={renewDay}
                min={1}
                max={31}
                onChange={setRenewDay}
                tokens={tokens}
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <StepperRow
                label="更新時付与：1日（+〇日）"
                value={grantFull}
                min={0}
                max={99}
                onChange={setGrantFull}
                tokens={tokens}
              />
              <div className="flex flex-wrap gap-1.5">
                {[10, 12, 15, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGrantFull(preset)}
                    className="tabular-nums min-h-[40px] border px-3 text-xs font-bold transition active:scale-95"
                    style={{
                      backgroundColor:
                        grantFull === preset
                          ? tokens.primaryContainer
                          : tokens.subBoxBackground,
                      borderColor:
                        grantFull === preset ? tokens.primary : tokens.outline,
                      color:
                        grantFull === preset
                          ? tokens.onPrimaryContainer
                          : tokens.textPrimary,
                      borderRadius: `${tokens.btnRadiusPx}px`,
                    }}
                  >
                    1日:+{preset}日
                  </button>
                ))}
              </div>

              <StepperRow
                label="更新時付与：3.5H（+〇回）"
                value={grant35}
                min={0}
                max={99}
                onChange={setGrant35}
                tokens={tokens}
              />
              <StepperRow
                label="更新時付与：4.5H（+〇回）"
                value={grant45}
                min={0}
                max={99}
                onChange={setGrant45}
                tokens={tokens}
              />
            </div>

            {/* Status Box */}
            <div
              className="space-y-1.5 border p-3 text-xs"
              style={{
                backgroundColor: tokens.subBoxBackground,
                borderColor: tokens.outline,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              <p className="tabular-nums font-bold" style={{ color: tokens.textPrimary }}>
                設定内容：毎年 {renewMonth}月{renewDay}日に {grantSummary}
              </p>
              <p className="tabular-nums" style={{ color: tokens.textSecondary }}>
                {renewStatusMessage}
              </p>

              {showTriggerNowSwitch && (
                <label className="mt-2 flex min-h-[48px] cursor-pointer items-center justify-between gap-3 border-t pt-2" style={{ borderColor: hexToRgba(tokens.outline, 0.4) }}>
                  <span className="font-bold" style={{ color: tokens.textPrimary }}>
                    {currentYear}年分を今すぐ加算する
                  </span>
                  <input
                    type="checkbox"
                    checked={triggerNow}
                    onChange={(e) => setTriggerNow(e.target.checked)}
                    className="h-5 w-5 accent-teal-600"
                  />
                </label>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onSaveAutoRenew({
                  renewMonth,
                  renewDay,
                  grantFull,
                  grant35,
                  grant45,
                  triggerNow,
                });
                setTriggerNow(false);
              }}
              className="flex min-h-[48px] w-full items-center justify-center font-extrabold transition active:scale-[0.98]"
              style={{
                backgroundColor: tokens.primary,
                color: tokens.primaryTextOnPrimary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              自動更新設定を保存
            </button>
          </div>
        </ThemedCard>

        {/* Section 3: Theme & Wallpaper */}
        <ThemedCard tokens={tokens}>
          <div className="space-y-4 p-4">
            <h2 className="text-sm font-extrabold" style={{ color: tokens.textPrimary }}>
              3. テーマ・背景壁紙設定
            </h2>

            {/* ① Layout & Design Theme */}
            <div className="space-y-2">
              <p className="text-xs font-bold" style={{ color: tokens.textSecondary }}>
                ① レイアウト・デザインテーマ
              </p>

              <div className="space-y-2">
                {themeOptions.map((opt) => {
                  const selected = settings.themeStyle === opt.id;
                  const isFf = opt.id === 'FF7_CYBER_HUD';
                  return (
                    <div key={opt.id} className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTheme(opt.id);
                          if (isFf) {
                            setFfPickerOpen((prev) =>
                              settings.themeStyle === 'FF7_CYBER_HUD' ? !prev : true,
                            );
                          }
                        }}
                        className="flex min-h-[56px] w-full items-center justify-between gap-3 border px-3 py-2.5 text-left transition active:scale-[0.99]"
                        style={{
                          backgroundColor: selected
                            ? tokens.primaryContainer
                            : tokens.subBoxBackground,
                          borderColor: selected ? tokens.primary : tokens.outline,
                          borderWidth: selected ? '2px' : '1px',
                          borderRadius: `${tokens.btnRadiusPx}px`,
                        }}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
                            style={{
                              borderColor: selected ? tokens.primary : tokens.outline,
                              backgroundColor: selected ? tokens.primary : 'transparent',
                            }}
                          >
                            {selected && (
                              <Check
                                className="h-3 w-3 stroke-[3]"
                                style={{ color: tokens.primaryTextOnPrimary }}
                              />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p
                              className="truncate text-xs font-extrabold"
                              style={{
                                color: selected
                                  ? tokens.onPrimaryContainer
                                  : tokens.textPrimary,
                              }}
                            >
                              {opt.title}
                            </p>
                            <p
                              className="mt-0.5 text-[11px] leading-snug"
                              style={{
                                color: selected
                                  ? tokens.onPrimaryContainer
                                  : tokens.textSecondary,
                              }}
                            >
                              {opt.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {opt.dots.map((d, idx) => (
                            <span
                              key={idx}
                              className="h-4 w-4 rounded-full border border-white/30 shadow-sm"
                              style={{ backgroundColor: d }}
                            />
                          ))}
                          {isFf && (
                            <span className="ml-1" style={{ color: tokens.textSecondary }}>
                              {ffPickerOpen ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </span>
                          )}
                        </div>
                      </button>

                      {/* FF 17-Edition Accordion Picker */}
                      {isFf && selected && ffPickerOpen && (
                        <div
                          className="space-y-3 border p-3"
                          style={{
                            backgroundColor: tokens.subBoxBackground,
                            borderColor: tokens.primary,
                            borderRadius: `${tokens.btnRadiusPx}px`,
                          }}
                        >
                          <p className="text-xs font-extrabold" style={{ color: tokens.textPrimary }}>
                            シリーズ作品デザインを選択（全17種類）
                          </p>
                          {FF_ERA_GROUPS.map((era) => {
                            const items = FF_EDITION_LIST.filter((e) => e.era === era);
                            return (
                              <div key={era} className="space-y-1.5">
                                <p
                                  className="text-[11px] font-bold"
                                  style={{ color: tokens.textSecondary }}
                                >
                                  {era}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {items.map((item) => {
                                    const isActive = settings.ffEdition === item.id;
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onSelectFfEdition(item.id)}
                                        className="flex min-h-[40px] items-center gap-1.5 border px-2.5 py-1.5 text-xs font-bold transition active:scale-95"
                                        style={{
                                          backgroundColor: isActive
                                            ? item.cardTop
                                            : tokens.optionUnselectedBg,
                                          borderColor: isActive
                                            ? item.primary
                                            : tokens.outline,
                                          borderWidth: isActive ? '2px' : '1px',
                                          color: isActive ? item.textPrimary : tokens.textPrimary,
                                          borderRadius: `${item.btnCornerSize}px`,
                                        }}
                                      >
                                        <span
                                          className="h-2.5 w-2.5 rounded-full"
                                          style={{ backgroundColor: item.primary }}
                                        />
                                        <span>{item.displayTitle}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ② Custom Wallpaper */}
            <div
              className="space-y-3 border-t pt-4"
              style={{ borderColor: hexToRgba(tokens.outline, 0.45) }}
            >
              <p className="text-xs font-bold" style={{ color: tokens.textSecondary }}>
                ② 背景壁紙の設定
              </p>

              <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold" style={{ color: tokens.textPrimary }}>
                    背景にカスタム壁紙を使う
                  </span>
                  <p className="text-[11px]" style={{ color: tokens.textSecondary }}>
                    {settings.useCustomWallpaper
                      ? wallpaperUrl
                        ? 'オン（現在のテーマと合成表示中）'
                        : 'オン（画像を選ぶと背景に表示されます）'
                      : 'オフ（テーマ標準の背景を使用中）'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.useCustomWallpaper}
                  onClick={() => onToggleCustomWallpaper(!settings.useCustomWallpaper)}
                  className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                  style={{
                    backgroundColor: settings.useCustomWallpaper
                      ? tokens.primary
                      : tokens.surfaceVariant,
                    border: `1px solid ${tokens.outline}`,
                  }}
                >
                  <span
                    className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                    style={{
                      transform: settings.useCustomWallpaper
                        ? 'translateX(22px)'
                        : 'translateX(3px)',
                    }}
                  />
                </button>
              </label>

              {/* 104px Preview Frame */}
              <div
                className="relative flex h-[104px] w-full items-center justify-center overflow-hidden border"
                style={{
                  borderColor: tokens.outline,
                  backgroundColor: tokens.subBoxBackground,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                {wallpaperUrl ? (
                  <>
                    <img
                      src={wallpaperUrl}
                      alt="カスタム壁紙プレビュー"
                      className="h-full w-full object-cover"
                    />
                    <div
                      className="absolute inset-0 bg-black"
                      style={{ opacity: localDarkness }}
                    />
                    <span className="tabular-nums relative z-10 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                      {settings.useCustomWallpaper
                        ? `使用中・背景の暗さ ${darknessPct}%`
                        : `保存済み壁紙（スイッチをオンにすると適用・暗さ ${darknessPct}%）`}
                    </span>
                  </>
                ) : (
                  <p
                    className="px-4 text-center text-xs"
                    style={{ color: tokens.textSecondary }}
                  >
                    まだ画像が選ばれていません（「画像を選ぶ」から設定）
                  </p>
                )}
              </div>

              <input
                ref={wallpaperInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onPickWallpaperFile(file);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => wallpaperInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 border font-bold transition active:scale-[0.98]"
                style={{
                  backgroundColor: tokens.primaryContainer,
                  borderColor: tokens.primary,
                  color: tokens.onPrimaryContainer,
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <ImageIcon className="h-4 w-4" />
                <span>{wallpaperUrl ? '画像を選ぶ（変更）' : '画像を選ぶ'}</span>
              </button>

              {/* Darkness Slider */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold" style={{ color: tokens.textPrimary }}>
                    背景の暗さ（文字の読みやすさ調整）
                  </span>
                  <span className="tabular-nums font-bold" style={{ color: tokens.primary }}>
                    {darknessPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={1}
                  value={darknessPct}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setLocalDarkness(next);
                    onPreviewWallpaperDarkness(next);
                  }}
                  onMouseUp={(e) => {
                    const next = Number((e.target as HTMLInputElement).value) / 100;
                    onCommitWallpaperDarkness(next);
                  }}
                  onTouchEnd={(e) => {
                    const next = Number((e.target as HTMLInputElement).value) / 100;
                    onCommitWallpaperDarkness(next);
                  }}
                  onBlur={(e) => {
                    const next = Number((e.target as HTMLInputElement).value) / 100;
                    onCommitWallpaperDarkness(next);
                  }}
                  className="yukyu-slider w-full cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, ${tokens.primary} ${(darknessPct / 80) * 100}%, ${tokens.surfaceVariant} ${(darknessPct / 80) * 100}%)`,
                  }}
                />
              </div>

              <button
                type="button"
                onClick={onClearWallpaper}
                className="flex min-h-[48px] w-full items-center justify-center gap-1.5 border font-bold transition active:scale-[0.98]"
                style={{
                  borderColor: tokens.error,
                  color: tokens.error,
                  backgroundColor: 'transparent',
                  borderRadius: `${tokens.btnRadiusPx}px`,
                }}
              >
                <Trash2 className="h-4 w-4" />
                <span>壁紙をクリア</span>
              </button>
            </div>
          </div>
        </ThemedCard>

        {/* Section 4: Backup & Restore */}
        <ThemedCard tokens={tokens}>
          <div className="space-y-3 p-4">
            <h2 className="text-sm font-extrabold" style={{ color: tokens.textPrimary }}>
              4. 機種変更・データバックアップ
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
              現在の有給残数・自動更新設定・テーマ設定・全履歴をJSONファイルとして保存し、新しい端末へ引き継げます。
            </p>

            <button
              type="button"
              onClick={onExportBackup}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 font-extrabold transition active:scale-[0.98]"
              style={{
                backgroundColor: tokens.primary,
                color: tokens.primaryTextOnPrimary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              <Download className="h-4 w-4" />
              <span>バックアップを書き出す（JSON保存）</span>
            </button>

            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackupFile(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 border font-extrabold transition active:scale-[0.98]"
              style={{
                backgroundColor: tokens.subBoxBackground,
                borderColor: tokens.outline,
                color: tokens.textPrimary,
                borderRadius: `${tokens.btnRadiusPx}px`,
              }}
            >
              <Upload className="h-4 w-4" style={{ color: tokens.primary }} />
              <span>バックアップから復元する（JSON読み込み）</span>
            </button>
          </div>
        </ThemedCard>

        {/* PWA Install Helper (auto-hidden when already running as standalone PWA) */}
        <PWAInstallButton tokens={tokens} />
      </main>
    </div>
  );
};
