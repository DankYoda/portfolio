import { Component, inject } from '@angular/core';
import { Theme } from './theme';

@Component({
  selector: 'app-theme-toggle',
  template: `
    <button type="button" aria-label="Toggle light and dark theme" (click)="toggle($event)">
      <!-- Which icon shows is driven by CSS tokens in styles.scss, so it's right before Angular even loads -->
      <svg class="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg class="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  `,
  styles: `
    button {
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      padding: 0;
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      background: var(--surface);
      color: var(--muted);
      cursor: pointer;
      transition: border-color 0.15s, color 0.15s;

      &:hover {
        border-color: var(--accent);
        color: var(--text);
      }

      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
    }
    svg {
      width: 1rem;
      height: 1rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .sun {
      display: var(--sun-display);
    }
    .moon {
      display: var(--moon-display);
    }
  `,
})
export class ThemeToggle {
  private readonly theme = inject(Theme);

  protected toggle(e: MouseEvent) {
    // Keyboard "clicks" report 0,0 — grow the circle from the button instead
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const fromPointer = e.clientX || e.clientY;
    this.theme.toggle({
      x: fromPointer ? e.clientX : box.left + box.width / 2,
      y: fromPointer ? e.clientY : box.top + box.height / 2,
    });
  }
}
