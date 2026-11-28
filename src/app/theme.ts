import { DOCUMENT, Injectable, inject } from '@angular/core';

export type ThemeChoice = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';

/**
 * Light/dark theme, applied as `data-theme` on <html>. With no attribute the site follows the OS.
 * The stored choice is applied before first paint by the inline script in index.html.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly doc = inject(DOCUMENT);

  /** What the visitor explicitly picked, or 'system'. */
  choice(): ThemeChoice {
    const t = this.doc.documentElement.dataset['theme'];
    return t === 'light' || t === 'dark' ? t : 'system';
  }

  /** What's actually on screen right now. */
  effective(): 'light' | 'dark' {
    const choice = this.choice();
    if (choice !== 'system') return choice;
    return this.matches('(prefers-color-scheme: dark)') ? 'dark' : 'light';
  }

  toggle(origin?: { x: number; y: number }) {
    this.set(this.effective() === 'dark' ? 'light' : 'dark', origin);
  }

  /** Switch theme, revealing the new one as a circle growing from `origin` (screen center by default). */
  set(choice: ThemeChoice, origin?: { x: number; y: number }) {
    const apply = () => {
      const root = this.doc.documentElement;
      if (choice === 'system') delete root.dataset['theme'];
      else root.dataset['theme'] = choice;
      try {
        if (choice === 'system') localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, choice);
      } catch {
        // Private mode or blocked storage: the choice just won't persist
      }
    };

    const win = this.doc.defaultView;
    if (!win || !this.doc.startViewTransition || this.matches('(prefers-reduced-motion: reduce)')) {
      apply();
      return;
    }

    const x = origin?.x ?? win.innerWidth / 2;
    const y = origin?.y ?? win.innerHeight / 2;
    const radius = Math.hypot(Math.max(x, win.innerWidth - x), Math.max(y, win.innerHeight - y));

    this.doc.startViewTransition(apply).ready.then(() => {
      this.doc.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  }

  matches(query: string) {
    return this.doc.defaultView?.matchMedia?.(query).matches ?? false;
  }
}
