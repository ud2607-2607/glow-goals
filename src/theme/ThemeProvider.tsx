import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_THEME, THEME_NAMES, themes, type ThemeName, type ThemeTokens } from './themes';

// What every component gets back from useTheme().
type ThemeContextValue = {
  colors: ThemeTokens; // the current theme's tokens
  themeName: ThemeName;
  setThemeName: (name: ThemeName) => void;
  cycleTheme: () => void; // jump to the next theme in THEME_NAMES (temporary, for testing)
};

// 1. Create the context: an empty "channel" components can read from.
//    It starts as null so we can detect a component used outside the provider.
const ThemeContext = createContext<ThemeContextValue | null>(null);

// 2. The provider owns the state (which theme is active) and broadcasts it
//    to every component below it in the tree.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeName] = useState<ThemeName>(DEFAULT_THEME);

  // useMemo keeps the same object between renders unless themeName changes,
  // so components using the theme only re-render when the theme really changes.
  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: themes[themeName],
      themeName,
      setThemeName,
      cycleTheme: () =>
        setThemeName((current) => {
          const next = (THEME_NAMES.indexOf(current) + 1) % THEME_NAMES.length;
          return THEME_NAMES[next];
        }),
    }),
    [themeName],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// 3. The hook components call to read the current theme.
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useTheme() must be used inside <ThemeProvider>');
  }
  return value;
}
