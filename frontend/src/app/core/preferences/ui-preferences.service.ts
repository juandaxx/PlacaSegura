import { Injectable, signal } from '@angular/core';

export type UiTheme = 'light' | 'dark';
export type UiFontSize = 'small' | 'medium' | 'large';
export type UiAccent = 'blue' | 'emerald' | 'violet' | 'rose';

export interface UiPreferences {
  readonly theme: UiTheme;
  readonly fontSize: UiFontSize;
  readonly accent: UiAccent;
}

const STORAGE_KEY = 'placasegura-ui-preferences';
const DEFAULT_PREFERENCES: UiPreferences = { theme: 'light', fontSize: 'medium', accent: 'blue' };

@Injectable({ providedIn: 'root' })
export class UiPreferencesService {
  readonly preferences = signal<UiPreferences>({ ...DEFAULT_PREFERENCES });

  initialize(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) this.preferences.set(this.validPreferences(JSON.parse(saved)));
      } catch {
        this.preferences.set({ ...DEFAULT_PREFERENCES });
      }
    }
    this.apply(this.preferences());
  }

  update(changes: Partial<UiPreferences>): void {
    const updated = this.validPreferences({ ...this.preferences(), ...changes });
    this.preferences.set(updated);
    this.apply(updated);
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(updated)); } catch { /* Preferences still apply for this session. */ }
    }
  }

  private validPreferences(value: unknown): UiPreferences {
    const candidate = value && typeof value === 'object' ? value as Partial<UiPreferences> : {};
    return {
      theme: candidate.theme === 'dark' ? 'dark' : 'light',
      fontSize: candidate.fontSize === 'small' || candidate.fontSize === 'large' ? candidate.fontSize : 'medium',
      accent: candidate.accent === 'emerald' || candidate.accent === 'violet' || candidate.accent === 'rose' ? candidate.accent : 'blue',
    };
  }

  private apply(preferences: UiPreferences): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset['theme'] = preferences.theme;
    root.dataset['fontSize'] = preferences.fontSize;
    root.dataset['accent'] = preferences.accent;
  }
}
