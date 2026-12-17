import { DEFAULT_THEME, themes, type ThemeTokens } from './themes';

// Returns the current theme's color tokens.
// For now it always returns the default theme. Later a ThemeProvider will
// supply the user's chosen theme, and only this hook will need to change.
export function useTheme(): ThemeTokens {
  return themes[DEFAULT_THEME];
}
