import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'knp_bussines_theme';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly mode = signal<ThemeMode>(this.readInitialTheme());
  readonly isDark = signal<boolean>(this.mode() === 'dark');

  constructor() {
    effect(() => {
      const current = this.mode();
      this.isDark.set(current === 'dark');
      const root = this.document.documentElement;
      root.setAttribute('data-theme', current);
      try {
        localStorage.setItem(STORAGE_KEY, current);
      } catch {
        // Ignora indisponibilidade de localStorage
      }
    });
  }

  toggle(): void {
    this.mode.update((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  setMode(next: ThemeMode): void {
    this.mode.set(next);
  }

  private readInitialTheme(): ThemeMode {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignora indisponibilidade de localStorage
    }
    return 'light';
  }
}
