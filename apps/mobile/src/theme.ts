export const rentraTheme = {
  colors: {
    background: '#F2E8DA',
    surface: '#FFFAF3',
    surfaceMuted: '#F2E8DA',
    border: '#DACAB6',
    borderStrong: '#BEA88F',
    text: '#3B2418',
    textMuted: '#684E3C',
    textSubtle: '#896F5C',
    primary: '#3B2418',
    primaryPressed: '#2B1A12',
    green: '#16A34A',
    greenSoft: '#DCFCE7',
    blue: '#2563EB',
    blueSoft: '#EAF2FF',
    danger: '#BE363A',
    dangerSoft: '#FCEDED',
    white: '#FFFFFF',
    adminNavy: '#101D3B',
  },
  radius: { small: 10, medium: 16, large: 24, pill: 999 },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
} as const;

export type RentraTheme = typeof rentraTheme;
