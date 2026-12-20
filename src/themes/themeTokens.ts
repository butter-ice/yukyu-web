import { FfEditionId, LeaveRecordType, ThemeStyleId } from '../types';
import { FF_EDITIONS, FfEditionSpec } from './ffEditions';

export interface BadgeColorPair {
  bg: string;
  fg: string;
}

export interface ThemeTokens {
  themeStyle: ThemeStyleId;
  ffEdition: FfEditionSpec;
  isWallpaperActive: boolean;
  isDarkTheme: boolean;
  primary: string;
  primaryTextOnPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  secondaryContainer: string;
  tertiary: string;
  tertiaryContainer: string;
  background: string;
  bgGradient: string;
  surface: string;
  cardBackground: string;
  surfaceVariant: string;
  subBoxBackground: string;
  optionUnselectedBg: string;
  navBarBackground: string;
  outline: string;
  textPrimary: string;
  textSecondary: string;
  error: string;
  errorSoft: string;
  cardRadiusPx: number;
  btnRadiusPx: number;
  fontFamily: string;
  letterSpacing: string;
  headerFontWeight: number;
  heroTitleWeight: number;
  heroDropShadow: string;
  badges: Record<LeaveRecordType, BadgeColorPair>;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveThemeTokens(
  themeStyle: ThemeStyleId,
  ffEditionId: FfEditionId,
  useCustomWallpaper: boolean,
  hasWallpaperImage: boolean,
  osDark: boolean,
): ThemeTokens {
  const ff = FF_EDITIONS[ffEditionId] ?? FF_EDITIONS.FF7_REMAKE;
  const isWallpaperActive = useCustomWallpaper && hasWallpaperImage;

  const glassBadges: Record<LeaveRecordType, BadgeColorPair> = {
    FULL_DAY: { bg: 'rgba(0,0,0,0.38)', fg: '#5EEAD4' },
    HOURS_3_5: { bg: 'rgba(0,0,0,0.38)', fg: '#7DD3FC' },
    HOURS_4_5: { bg: 'rgba(0,0,0,0.38)', fg: '#F9A8D4' },
    AUTO_RENEWAL: { bg: 'rgba(0,0,0,0.38)', fg: '#5EEAD4' },
    EARLY_LEAVE: { bg: 'rgba(0,0,0,0.38)', fg: '#FCD34D' },
    LATE: { bg: 'rgba(0,0,0,0.38)', fg: '#FDBA74' },
    ABSENCE: { bg: 'rgba(0,0,0,0.38)', fg: '#FDA4AF' },
    OUTING_OUT: { bg: 'rgba(0,0,0,0.38)', fg: '#7DD3FC' },
    OUTING_PAIRED: { bg: 'rgba(0,0,0,0.38)', fg: '#7DD3FC' },
    OUTING_RETURN: { bg: 'rgba(0,0,0,0.38)', fg: '#5EEAD4' },
    HOLIDAY_WORK: { bg: 'rgba(0,0,0,0.38)', fg: '#FBBF24' },
    COMP_LEAVE: { bg: 'rgba(0,0,0,0.38)', fg: '#C4B5FD' },
  };

  if (themeStyle === 'MRS_GREEN_APPLE') {
    const cardAlpha = isWallpaperActive ? 0.51 : 0.95;
    return {
      themeStyle,
      ffEdition: ff,
      isWallpaperActive,
      isDarkTheme: true,
      primary: '#5CE65C',
      primaryTextOnPrimary: '#062111',
      primaryContainer: '#133B28',
      onPrimaryContainer: '#D9F7E4',
      secondary: '#F7D358',
      secondaryContainer: '#2B240C',
      tertiary: '#A7F3D0',
      tertiaryContainer: '#133B28',
      background: '#091E14',
      bgGradient: 'linear-gradient(180deg, #091E14 0%, #133A27 100%)',
      surface: '#0E3020',
      cardBackground: `linear-gradient(180deg, ${hexToRgba('#0E3020', cardAlpha)} 0%, ${hexToRgba('#081D13', cardAlpha)} 100%)`,
      surfaceVariant: '#133B28',
      subBoxBackground: isWallpaperActive ? 'rgba(8,27,18,0.45)' : 'rgba(7,26,17,0.72)',
      optionUnselectedBg: isWallpaperActive ? 'rgba(7,26,17,0.55)' : '#071A11',
      navBarBackground: isWallpaperActive ? 'rgba(8,27,18,0.82)' : 'rgba(9,30,20,0.95)',
      outline: 'rgba(92,230,92,0.45)',
      textPrimary: '#FFFFFF',
      textSecondary: '#D9F7E4',
      error: '#FDA4AF',
      errorSoft: 'rgba(136,19,55,0.45)',
      cardRadiusPx: 18,
      btnRadiusPx: 14,
      fontFamily: 'var(--font-sans)',
      letterSpacing: '0em',
      headerFontWeight: 700,
      heroTitleWeight: 800,
      heroDropShadow: '0 2px 6px rgba(0,0,0,0.72)',
      badges: {
        FULL_DAY: { bg: 'rgba(22,163,74,0.28)', fg: '#A7F3D0' },
        HOURS_3_5: { bg: 'rgba(92,230,92,0.22)', fg: '#D9F7E4' },
        HOURS_4_5: { bg: 'rgba(247,211,88,0.2)', fg: '#FDE68A' },
        AUTO_RENEWAL: { bg: 'rgba(22,163,74,0.32)', fg: '#5CE65C' },
        EARLY_LEAVE: { bg: 'rgba(247,211,88,0.2)', fg: '#F7D358' },
        LATE: { bg: 'rgba(251,146,60,0.22)', fg: '#FDBA74' },
        ABSENCE: { bg: 'rgba(244,63,94,0.24)', fg: '#FDA4AF' },
        OUTING_OUT: { bg: 'rgba(56,189,248,0.22)', fg: '#BAE6FD' },
        OUTING_PAIRED: { bg: 'rgba(56,189,248,0.22)', fg: '#BAE6FD' },
        OUTING_RETURN: { bg: 'rgba(92,230,92,0.22)', fg: '#A7F3D0' },
        HOLIDAY_WORK: { bg: 'rgba(245,158,11,0.24)', fg: '#FDE68A' },
        COMP_LEAVE: { bg: 'rgba(167,139,250,0.24)', fg: '#DDD6FE' },
      },
    };
  }

  if (themeStyle === 'MIKU_SOUND') {
    const dark = isWallpaperActive;
    return {
      themeStyle,
      ffEdition: ff,
      isWallpaperActive,
      isDarkTheme: dark,
      primary: '#39C5BB',
      primaryTextOnPrimary: '#FFFFFF',
      primaryContainer: dark ? 'rgba(57,197,187,0.22)' : '#DDF7F5',
      onPrimaryContainer: dark ? '#D5F5F2' : '#0E877F',
      secondary: dark ? '#FF6BA9' : '#E22A7A',
      secondaryContainer: dark ? 'rgba(255,107,169,0.22)' : '#FCE7F3',
      tertiary: '#5CE1E6',
      tertiaryContainer: dark ? 'rgba(92,225,230,0.2)' : '#E0FAFC',
      background: dark ? '#0A141A' : '#F5FFFD',
      bgGradient: dark ? '#0A141A' : '#F5FFFD',
      surface: dark ? '#0E1B24' : '#FFFFFF',
      cardBackground: dark ? 'rgba(12,24,33,0.60)' : '#FFFFFF',
      surfaceVariant: dark ? 'rgba(20,38,48,0.65)' : '#E8FBF9',
      subBoxBackground: dark ? 'rgba(10,20,26,0.58)' : '#EFFDFB',
      optionUnselectedBg: dark ? 'rgba(14,27,36,0.55)' : '#F5FFFD',
      navBarBackground: dark ? 'rgba(10,20,26,0.88)' : 'rgba(255,255,255,0.94)',
      outline: dark ? 'rgba(57,197,187,0.72)' : 'rgba(57,197,187,0.50)',
      textPrimary: dark ? '#FFFFFF' : '#0F292C',
      textSecondary: dark ? '#D5F5F2' : '#4A6B6E',
      error: dark ? '#FDA4AF' : '#E11D48',
      errorSoft: dark ? 'rgba(225,29,72,0.24)' : '#FFE4E6',
      cardRadiusPx: 18,
      btnRadiusPx: 12,
      fontFamily: 'var(--font-sans)',
      letterSpacing: '0em',
      headerFontWeight: 700,
      heroTitleWeight: 800,
      heroDropShadow: 'none',
      badges: dark
        ? {
            FULL_DAY: { bg: 'rgba(0,0,0,0.42)', fg: '#39C5BB' },
            HOURS_3_5: { bg: 'rgba(0,0,0,0.42)', fg: '#5CE1E6' },
            HOURS_4_5: { bg: 'rgba(0,0,0,0.42)', fg: '#FF6BA9' },
            AUTO_RENEWAL: { bg: 'rgba(0,0,0,0.42)', fg: '#5EEAD4' },
            EARLY_LEAVE: { bg: 'rgba(0,0,0,0.42)', fg: '#FCD34D' },
            LATE: { bg: 'rgba(0,0,0,0.42)', fg: '#FDBA74' },
            ABSENCE: { bg: 'rgba(0,0,0,0.42)', fg: '#FDA4AF' },
            OUTING_OUT: { bg: 'rgba(0,0,0,0.42)', fg: '#7DD3FC' },
            OUTING_PAIRED: { bg: 'rgba(0,0,0,0.42)', fg: '#7DD3FC' },
            OUTING_RETURN: { bg: 'rgba(0,0,0,0.42)', fg: '#39C5BB' },
            HOLIDAY_WORK: { bg: 'rgba(0,0,0,0.42)', fg: '#FBBF24' },
            COMP_LEAVE: { bg: 'rgba(0,0,0,0.42)', fg: '#C4B5FD' },
          }
        : {
            FULL_DAY: { bg: '#DDF7F5', fg: '#0E877F' },
            HOURS_3_5: { bg: '#E0F7FA', fg: '#00838F' },
            HOURS_4_5: { bg: '#FCE7F3', fg: '#BE185D' },
            AUTO_RENEWAL: { bg: '#D1FAE5', fg: '#047857' },
            EARLY_LEAVE: { bg: '#FEF3C7', fg: '#B45309' },
            LATE: { bg: '#FFEDD5', fg: '#C2410C' },
            ABSENCE: { bg: '#FEE2E2', fg: '#B91C1C' },
            OUTING_OUT: { bg: '#E0F2FE', fg: '#0369A1' },
            OUTING_PAIRED: { bg: '#E0F2FE', fg: '#0369A1' },
            OUTING_RETURN: { bg: '#CCFBF1', fg: '#0F766E' },
            HOLIDAY_WORK: { bg: '#FEF3C7', fg: '#92400E' },
            COMP_LEAVE: { bg: '#EDE9FE', fg: '#6D28D9' },
          },
    };
  }

  if (themeStyle === 'EVA_WARNING') {
    const cardAlpha = isWallpaperActive ? 0.72 : 1.0;
    return {
      themeStyle,
      ffEdition: ff,
      isWallpaperActive,
      isDarkTheme: true,
      primary: '#FF7A00',
      primaryTextOnPrimary: '#0B0B0E',
      primaryContainer: '#2B1705',
      onPrimaryContainer: '#FFB266',
      secondary: '#00E676',
      secondaryContainer: '#082214',
      tertiary: '#E60012',
      tertiaryContainer: '#2B0609',
      background: '#0B0B0E',
      bgGradient: '#0B0B0E',
      surface: '#141419',
      cardBackground: hexToRgba('#141419', cardAlpha),
      surfaceVariant: '#1E1E26',
      subBoxBackground: isWallpaperActive ? 'rgba(30,30,38,0.68)' : '#1E1E26',
      optionUnselectedBg: isWallpaperActive ? 'rgba(20,20,25,0.68)' : '#1E1E26',
      navBarBackground: isWallpaperActive ? 'rgba(11,11,14,0.88)' : '#141419',
      outline: '#FF7A00',
      textPrimary: '#F8FAFC',
      textSecondary: '#FFB266',
      error: '#E60012',
      errorSoft: '#2B0609',
      cardRadiusPx: 4,
      btnRadiusPx: 3,
      fontFamily: 'var(--font-sans)',
      letterSpacing: '-0.03em',
      headerFontWeight: 900,
      heroTitleWeight: 900,
      heroDropShadow: 'none',
      badges: {
        FULL_DAY: { bg: '#2B1705', fg: '#FF7A00' },
        HOURS_3_5: { bg: '#2B1705', fg: '#FFB266' },
        HOURS_4_5: { bg: '#082214', fg: '#00E676' },
        AUTO_RENEWAL: { bg: '#082214', fg: '#00E676' },
        EARLY_LEAVE: { bg: '#2B1705', fg: '#FF7A00' },
        LATE: { bg: '#2B1705', fg: '#FFB266' },
        ABSENCE: { bg: '#2B0609', fg: '#E60012' },
        OUTING_OUT: { bg: '#1E1E26', fg: '#F8FAFC' },
        OUTING_PAIRED: { bg: '#1E1E26', fg: '#FFB266' },
        OUTING_RETURN: { bg: '#082214', fg: '#00E676' },
        HOLIDAY_WORK: { bg: '#2B1705', fg: '#FACC15' },
        COMP_LEAVE: { bg: '#1F1533', fg: '#C4B5FD' },
      },
    };
  }

  if (themeStyle === 'FF7_CYBER_HUD') {
    const cardAlpha = isWallpaperActive ? 0.62 : 1.0;
    const angle = ff.cardDiagonal ? '135deg' : '180deg';
    const fontFamily =
      ff.fontType === 'Monospace'
        ? 'var(--font-mono)'
        : ff.fontType === 'Serif'
          ? 'var(--font-serif)'
          : 'var(--font-sans)';

    return {
      themeStyle,
      ffEdition: ff,
      isWallpaperActive,
      isDarkTheme: true,
      primary: ff.primary,
      primaryTextOnPrimary: '#08101A',
      primaryContainer: hexToRgba(ff.primary, 0.2),
      onPrimaryContainer: ff.textPrimary,
      secondary: ff.secondary,
      secondaryContainer: hexToRgba(ff.secondary, 0.2),
      tertiary: ff.tertiary,
      tertiaryContainer: hexToRgba(ff.tertiary, 0.2),
      background: ff.bgTop,
      bgGradient: `linear-gradient(180deg, ${ff.bgTop} 0%, ${ff.bgBottom} 100%)`,
      surface: ff.cardTop,
      cardBackground: `linear-gradient(${angle}, ${hexToRgba(ff.cardTop, cardAlpha)} 0%, ${hexToRgba(ff.cardBottom, cardAlpha)} 100%)`,
      surfaceVariant: ff.subBg,
      subBoxBackground: hexToRgba(ff.subBg, isWallpaperActive ? 0.62 : 0.92),
      optionUnselectedBg: hexToRgba(ff.subBg, isWallpaperActive ? 0.52 : 0.78),
      navBarBackground: hexToRgba(ff.bgBottom, isWallpaperActive ? 0.88 : 0.96),
      outline: ff.outerBorderStart,
      textPrimary: ff.textPrimary,
      textSecondary: ff.textSecondary,
      error: ff.warn,
      errorSoft: hexToRgba(ff.warn, 0.22),
      cardRadiusPx: ff.cardCornerSize,
      btnRadiusPx: ff.btnCornerSize,
      fontFamily,
      letterSpacing: `${ff.letterSpacingPx}px`,
      headerFontWeight: ff.headerWeight,
      heroTitleWeight: ff.headerWeight,
      heroDropShadow: '0 1px 4px rgba(0,0,0,0.65)',
      badges: {
        FULL_DAY: { bg: hexToRgba(ff.slotColors[0], 0.18), fg: ff.slotColors[0] },
        HOURS_3_5: { bg: hexToRgba(ff.slotColors[1], 0.18), fg: ff.slotColors[1] },
        HOURS_4_5: { bg: hexToRgba(ff.slotColors[2], 0.18), fg: ff.slotColors[2] },
        AUTO_RENEWAL: { bg: hexToRgba(ff.primary, 0.22), fg: ff.primary },
        EARLY_LEAVE: { bg: 'rgba(250,204,21,0.18)', fg: '#FACC15' },
        LATE: { bg: 'rgba(251,146,60,0.2)', fg: '#FB923C' },
        ABSENCE: { bg: hexToRgba(ff.warn, 0.22), fg: ff.warn },
        OUTING_OUT: { bg: hexToRgba(ff.secondary, 0.18), fg: ff.secondary },
        OUTING_PAIRED: { bg: hexToRgba(ff.secondary, 0.18), fg: ff.secondary },
        OUTING_RETURN: { bg: hexToRgba(ff.primary, 0.18), fg: ff.primary },
        HOLIDAY_WORK: { bg: 'rgba(245,158,11,0.22)', fg: '#FCD34D' },
        COMP_LEAVE: { bg: 'rgba(167,139,250,0.22)', fg: '#DDD6FE' },
      },
    };
  }

  // STANDARD
  if (isWallpaperActive) {
    return {
      themeStyle: 'STANDARD',
      ffEdition: ff,
      isWallpaperActive: true,
      isDarkTheme: true,
      primary: '#5EEAD4',
      primaryTextOnPrimary: '#053835',
      primaryContainer: 'rgba(94,234,212,0.22)',
      onPrimaryContainer: '#5EEAD4',
      secondary: '#7DD3FC',
      secondaryContainer: 'rgba(125,211,252,0.2)',
      tertiary: '#F9A8D4',
      tertiaryContainer: 'rgba(249,168,212,0.2)',
      background: '#0A0E14',
      bgGradient: '#0A0E14',
      surface: '#0F141B',
      cardBackground: 'rgba(0,0,0,0.55)',
      surfaceVariant: 'rgba(0,0,0,0.38)',
      subBoxBackground: 'rgba(0,0,0,0.38)',
      optionUnselectedBg: 'rgba(0,0,0,0.38)',
      navBarBackground: 'rgba(7,10,15,0.88)',
      outline: 'rgba(255,255,255,0.25)',
      textPrimary: '#FFFFFF',
      textSecondary: '#CBD5E1',
      error: '#FDA4AF',
      errorSoft: 'rgba(225,29,72,0.25)',
      cardRadiusPx: 18,
      btnRadiusPx: 12,
      fontFamily: 'var(--font-sans)',
      letterSpacing: '0em',
      headerFontWeight: 700,
      heroTitleWeight: 800,
      heroDropShadow: 'none',
      badges: glassBadges,
    };
  }

  if (osDark) {
    return {
      themeStyle: 'STANDARD',
      ffEdition: ff,
      isWallpaperActive: false,
      isDarkTheme: true,
      primary: '#5CDAD1',
      primaryTextOnPrimary: '#003734',
      primaryContainer: '#084F4B',
      onPrimaryContainer: '#BAF4EE',
      secondary: '#7DD3FC',
      secondaryContainer: '#212B29',
      tertiary: '#F9A8D4',
      tertiaryContainer: '#212B29',
      background: '#0E1413',
      bgGradient: '#0E1413',
      surface: '#161E1D',
      cardBackground: '#161E1D',
      surfaceVariant: '#212B29',
      subBoxBackground: '#212B29',
      optionUnselectedBg: '#212B29',
      navBarBackground: 'rgba(22,30,29,0.94)',
      outline: '#33423F',
      textPrimary: '#EAF1EF',
      textSecondary: '#A0B3AF',
      error: '#F87171',
      errorSoft: 'rgba(248,113,113,0.18)',
      cardRadiusPx: 18,
      btnRadiusPx: 12,
      fontFamily: 'var(--font-sans)',
      letterSpacing: '0em',
      headerFontWeight: 700,
      heroTitleWeight: 800,
      heroDropShadow: 'none',
      badges: {
        FULL_DAY: { bg: '#084F4B', fg: '#BAF4EE' },
        HOURS_3_5: { bg: '#0C4A6E', fg: '#BAE6FD' },
        HOURS_4_5: { bg: '#312E81', fg: '#C7D2FE' },
        AUTO_RENEWAL: { bg: '#064E3B', fg: '#6EE7B7' },
        EARLY_LEAVE: { bg: '#78350F', fg: '#FDE68A' },
        LATE: { bg: '#7C2D12', fg: '#FED7AA' },
        ABSENCE: { bg: '#7F1D1D', fg: '#FECACA' },
        OUTING_OUT: { bg: '#0C4A6E', fg: '#BAE6FD' },
        OUTING_PAIRED: { bg: '#0C4A6E', fg: '#BAE6FD' },
        OUTING_RETURN: { bg: '#134E4A', fg: '#99F6E4' },
        HOLIDAY_WORK: { bg: '#78350F', fg: '#FCD34D' },
        COMP_LEAVE: { bg: '#3B0764', fg: '#DDD6FE' },
      },
    };
  }

  // STANDARD Light
  return {
    themeStyle: 'STANDARD',
    ffEdition: ff,
    isWallpaperActive: false,
    isDarkTheme: false,
    primary: '#09726D',
    primaryTextOnPrimary: '#FFFFFF',
    primaryContainer: '#D5F0EC',
    onPrimaryContainer: '#053835',
    secondary: '#435B58',
    secondaryContainer: '#E1EAE8',
    tertiary: '#E06D44',
    tertiaryContainer: '#FFE5DC',
    background: '#F4F7F6',
    bgGradient: '#F4F7F6',
    surface: '#FFFFFF',
    cardBackground: '#FFFFFF',
    surfaceVariant: '#E9F0EE',
    subBoxBackground: '#E9F0EE',
    optionUnselectedBg: '#E9F0EE',
    navBarBackground: 'rgba(255,255,255,0.94)',
    outline: '#D4DFDC',
    textPrimary: '#131D1B',
    textSecondary: '#516360',
    error: '#DC2626',
    errorSoft: '#FEE2E2',
    cardRadiusPx: 18,
    btnRadiusPx: 12,
    fontFamily: 'var(--font-sans)',
    letterSpacing: '0em',
    headerFontWeight: 700,
    heroTitleWeight: 800,
    heroDropShadow: 'none',
    badges: {
      FULL_DAY: { bg: '#D7F2EE', fg: '#085C57' },
      HOURS_3_5: { bg: '#DCF0FA', fg: '#0369A1' },
      HOURS_4_5: { bg: '#E6E8FC', fg: '#3730A3' },
      AUTO_RENEWAL: { bg: '#D1FAE5', fg: '#047857' },
      EARLY_LEAVE: { bg: '#FEF3C7', fg: '#B45309' },
      LATE: { bg: '#FFEDD5', fg: '#C2410C' },
      ABSENCE: { bg: '#FEE2E2', fg: '#B91C1C' },
      OUTING_OUT: { bg: '#E0F2FE', fg: '#0369A1' },
      OUTING_PAIRED: { bg: '#E0F2FE', fg: '#0369A1' },
      OUTING_RETURN: { bg: '#CCFBF1', fg: '#0F766E' },
      HOLIDAY_WORK: { bg: '#FEF3C7', fg: '#92400E' },
      COMP_LEAVE: { bg: '#EDE9FE', fg: '#6D28D9' },
    },
  };
}
