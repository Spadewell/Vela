/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

// Vela palette: warm cream and espresso with a muted gold accent.
// Vela palette: warm cream and espresso with a muted gold accent.
export const Colors = {
  light: {
    text: '#1A1714',
    background: '#FBF8F4',
    backgroundElement: '#F1ECE5',
    backgroundSelected: '#E6DED3',
    textSecondary: '#6E655C',
    accent: '#8C6A3A',
    accentText: '#FFFFFF',
    border: '#E4DCD2',
    danger: '#B3261E',
  },
  dark: {
    text: '#F5EFE8',
    background: '#121110',
    backgroundElement: '#1E1C1A',
    backgroundSelected: '#2A2724',
    textSecondary: '#B5ADA3',
    accent: '#C9A46A',
    accentText: '#121110',
    border: '#2E2A26',
    danger: '#F2B8B5',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
