import { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Colors taken from the globe logo: neon lime and glass gray on soft black.
// accent fills buttons; accentText is for text and lines, where lime is unreadable on white.
const DARK = {
  background: '#161819',
  backgroundEnd: '#161819',
  surface: '#212327',
  input: '#1C1E21',
  accent: '#DDF40F',
  accentText: '#DDF40F',
  accentSoft: '#2A2F0C',
  onAccent: '#0B0C0F',
  text: '#F4F5F0',
  subtext: '#A6A9A3',
  muted: '#7E8187',
  placeholder: '#A1A7A2',
  line: '#34373C',
  warning: '#F1D94B',
  error: '#FF8A80',
  errorBorder: '#FF5A4F',
  errorSurface: '#2A1413',
};
const LIGHT = {
  background: '#FFFFFF',
  backgroundEnd: '#F2F2F4',
  surface: '#FFFFFF',
  input: '#FFFFFF',
  accent: '#D3EA12',
  accentText: '#15161A',
  accentSoft: '#F4F4F5',
  onAccent: '#0B0C0F',
  text: '#15161A',
  subtext: '#6B6B70',
  muted: '#8A8A8E',
  placeholder: '#9A9AA0',
  line: '#EBEBED',
  warning: '#7A6000',
  error: '#B3261E',
  errorBorder: '#D5352B',
  errorSurface: '#FDECEA',
};

const STORAGE_KEY = 'gyohwanjeom:theme';
const rebuilders = [];
const listeners = new Set();
let mode = 'light';

// Same object for the whole run; its values change with the mode.
export const COLORS = { ...LIGHT };

// Use instead of StyleSheet.create for any style that contains COLORS.
export function themedStyles(build) {
  const sheet = { ...StyleSheet.create(build()) };
  rebuilders.push(() => Object.assign(sheet, StyleSheet.create(build())));
  return sheet;
}

function apply(next) {
  mode = next === 'light' ? 'light' : 'dark';
  Object.assign(COLORS, mode === 'light' ? LIGHT : DARK);
  rebuilders.forEach((rebuild) => rebuild());
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.style.backgroundColor = COLORS.background;
    document.body.style.backgroundColor = COLORS.background;
    document.documentElement.style.colorScheme = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS.background);
  }
  listeners.forEach((notify) => notify(mode));
}

export function setThemeMode(next) {
  apply(next);
  AsyncStorage.setItem(STORAGE_KEY, mode).catch((e) => console.warn('Could not save the theme', e));
}

export const getThemeMode = () => mode;

// Re-renders its component when the mode changes. ready turns true once the saved choice is known.
export function useThemeMode() {
  const [current, setCurrent] = useState(mode);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    listeners.add(setCurrent);
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => { if (saved && saved !== mode) apply(saved); else apply(mode); })
      .catch((e) => console.warn('Could not read the theme', e))
      .finally(() => setReady(true));
    return () => { listeners.delete(setCurrent); };
  }, []);
  return { mode: current, ready };
}
