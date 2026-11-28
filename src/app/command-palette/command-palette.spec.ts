import { TestBed } from '@angular/core/testing';
import { CommandPalette } from './command-palette';

describe('CommandPalette', () => {
  function setup() {
    // jsdom has no <dialog> modal support
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
    const fixture = TestBed.createComponent(CommandPalette);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('dialog')!;
    const input = el.querySelector('input')!;
    const labels = () => [...el.querySelectorAll('[role=option] .label')].map((n) => n.textContent?.trim());
    const press = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
      fixture.detectChanges();
    };
    const type = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { fixture, el, dialog, input, labels, press, type };
  }

  it('opens with Cmd/Ctrl+K and closes with it again', () => {
    const { dialog, press } = setup();
    press(document, 'k', { metaKey: true });
    expect(dialog.open).toBe(true);
    press(document, 'k', { ctrlKey: true });
    expect(dialog.open).toBe(false);
  });

  it('opens with / unless the visitor is typing somewhere', () => {
    const { dialog, press } = setup();
    const field = document.body.appendChild(document.createElement('input'));
    press(field, '/');
    expect(dialog.open).toBe(false);
    press(document.body, '/');
    expect(dialog.open).toBe(true);
    field.remove();
  });

  it('lists sections and links, and filters by label and keywords', () => {
    const { el, labels, type, press } = setup();
    press(document, 'k', { metaKey: true });
    expect(labels()).toEqual(expect.arrayContaining(['Home', 'Experience', 'Projects', 'Skills', 'GitHub profile']));

    type('cv'); // keyword for the résumé
    expect(labels()).toEqual(['Open résumé']);

    type('zzzz');
    expect(labels()).toEqual([]);
    expect(el.querySelector('.empty')?.textContent).toContain('zzzz');
  });

  it('moves the selection with arrow keys and runs it with Enter', () => {
    const { dialog, input, el, type, press } = setup();
    const target = document.body.appendChild(Object.assign(document.createElement('section'), { id: 'skills' }));
    const scrolled = vi.fn();
    target.scrollIntoView = scrolled;
    Element.prototype.scrollIntoView ??= () => {};

    press(document, 'k', { metaKey: true });
    type('e'); // Home, Experience, Projects… all match
    const selected = () => el.querySelector('[aria-selected=true] .label')?.textContent?.trim();
    const first = selected();
    press(input, 'ArrowDown');
    expect(selected()).not.toBe(first);
    press(input, 'ArrowUp');
    expect(selected()).toBe(first);

    type('skills');
    expect(input.getAttribute('aria-activedescendant')).toBe('cmd-skills');
    press(input, 'Enter');
    expect(dialog.open).toBe(false);
    expect(scrolled).toHaveBeenCalled();
    target.remove();
  });
});
