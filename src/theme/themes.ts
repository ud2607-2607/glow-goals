// Color tokens for every Glow theme (from CLAUDE.md).
// Components should read these tokens, never hard-coded hex colors.

export type ThemeTokens = {
  bg: string;
  accent: string;
  soft: string;
  ink: string;
  muted: string;
};

export const themes = {
  blossom: { bg: '#FBEAF0', accent: '#D4537E', soft: '#F4C0D1', ink: '#4B1528', muted: '#993556' },
  ocean: { bg: '#E6F1FB', accent: '#378ADD', soft: '#B5D4F4', ink: '#042C53', muted: '#185FA5' },
  matcha: { bg: '#EAF3DE', accent: '#639922', soft: '#C0DD97', ink: '#173404', muted: '#3B6D11' },
  lavender: { bg: '#EEEDFE', accent: '#7F77DD', soft: '#CECBF6', ink: '#26215C', muted: '#534AB7' },
  sunset: { bg: '#FAECE7', accent: '#D85A30', soft: '#F5C4B3', ink: '#4A1B0C', muted: '#993C1D' },
  midnight: { bg: '#1A1A1F', accent: '#8AB4F8', soft: '#2E2E36', ink: '#F1F1F4', muted: '#A0A0AA' },
} satisfies Record<string, ThemeTokens>;

export type ThemeName = keyof typeof themes;

export const DEFAULT_THEME: ThemeName = 'blossom';
