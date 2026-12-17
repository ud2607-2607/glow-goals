// Color tokens for every Glow theme (from CLAUDE.md).
// Components should read these tokens (via useTheme), never hard-coded hex colors.

export type ThemeTokens = {
  bg: string; // screen background
  accent: string; // primary color: active tab, checked boxes, buttons
  soft: string; // light tint: chips, tags, borders
  ink: string; // main text
  muted: string; // secondary text, inactive icons
  card: string; // card surface (white on light themes)
  dark: boolean; // true for dark themes (flips the status bar text to light)
};

export const themes = {
  blossom: { bg: '#FBEAF0', accent: '#D4537E', soft: '#F4C0D1', ink: '#4B1528', muted: '#993556', card: '#FFFFFF', dark: false },
  ocean: { bg: '#E6F1FB', accent: '#378ADD', soft: '#B5D4F4', ink: '#042C53', muted: '#185FA5', card: '#FFFFFF', dark: false },
  matcha: { bg: '#EAF3DE', accent: '#639922', soft: '#C0DD97', ink: '#173404', muted: '#3B6D11', card: '#FFFFFF', dark: false },
  lavender: { bg: '#EEEDFE', accent: '#7F77DD', soft: '#CECBF6', ink: '#26215C', muted: '#534AB7', card: '#FFFFFF', dark: false },
  sunset: { bg: '#FAECE7', accent: '#D85A30', soft: '#F5C4B3', ink: '#4A1B0C', muted: '#993C1D', card: '#FFFFFF', dark: false },
  midnight: { bg: '#1A1A1F', accent: '#8AB4F8', soft: '#2E2E36', ink: '#F1F1F4', muted: '#A0A0AA', card: '#24242B', dark: true },
} satisfies Record<string, ThemeTokens>;

export type ThemeName = keyof typeof themes;

// Display order, used by the "Switch theme" button to cycle through them.
export const THEME_NAMES = Object.keys(themes) as ThemeName[];

export const DEFAULT_THEME: ThemeName = 'blossom';

// Star mascot colors. These stay the same in every theme: Star is always a gold star.
export const starColors = {
  body: '#FFC93C',
  bodyEdge: '#F2A900',
  glow: '#FFD966',
  sleepy: '#C9C9CF',
  sleepyEdge: '#A8A8B0',
  face: '#4A3410',
  blush: '#FF8FA3',
  eyeShine: '#FFFFFF',
};
