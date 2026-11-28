import {
  Component,
  DOCUMENT,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { profile } from '../profile';
import { repos } from '../projects/repos';
import { Theme } from '../theme';

interface Command {
  id: string;
  group: string;
  icon: string;
  label: string;
  hint?: string;
  /** Extra text that's searched but not shown. */
  keywords?: string;
  run: () => void;
}

interface Match {
  command: Command;
  index: number; // position in the flat result list, for keyboard selection
}

const GROUPS = ['Navigate', 'Contact & links', 'Theme', 'Projects'];

/** Substring matches rank by position; otherwise the letters just have to appear in order. -1 = no match. */
function score(text: string, query: string): number {
  const t = text.toLowerCase();
  const at = t.indexOf(query);
  if (at !== -1) return 100 - at;
  let from = 0;
  for (const ch of query) {
    from = t.indexOf(ch, from);
    if (from === -1) return -1;
    from++;
  }
  return 1;
}

@Component({
  selector: 'app-command-palette',
  templateUrl: './command-palette.html',
  styleUrl: './command-palette.scss',
  host: { '(document:keydown)': 'onGlobalKey($event)' },
})
export class CommandPalette {
  private readonly doc = inject(DOCUMENT);
  private readonly theme = inject(Theme);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly query = signal('');
  protected readonly active = signal(0);
  protected readonly toast = signal('');
  /** Rendered as ⌘ on the server; swapped for "Ctrl " on non-Apple devices once in the browser. */
  protected readonly modKey = signal('⌘');
  private readonly commands = signal<Command[]>([]);
  private toastTimer?: ReturnType<typeof setTimeout>;

  protected readonly groups = computed(() => {
    const q = this.query().trim().toLowerCase();
    let index = 0;
    return GROUPS.map((name) => {
      const inGroup = this.commands().filter((c) => c.group === name);
      const ranked = q
        ? inGroup
            .map((command) => {
              const s = score(command.label, q);
              const k = command.keywords?.toLowerCase().includes(q) ? 0.5 : -1;
              return { command, s: Math.max(s, k) };
            })
            .filter((r) => r.s >= 0)
            .sort((a, b) => b.s - a.s)
            .map((r) => r.command)
        : inGroup;
      return { name, matches: ranked.map((command): Match => ({ command, index: index++ })) };
    }).filter((g) => g.matches.length);
  });

  private readonly flat = computed(() => this.groups().flatMap((g) => g.matches.map((m) => m.command)));
  protected readonly activeId = computed(() => {
    const c = this.flat()[this.active()];
    return c ? `cmd-${c.id}` : null;
  });

  constructor() {
    afterNextRender(() => {
      const platform = (navigator as Navigator & { userAgentData?: { platform: string } }).userAgentData?.platform;
      if (!/mac|iphone|ipad/i.test(platform ?? navigator.userAgent)) this.modKey.set('Ctrl ');
    });
  }

  protected onGlobalKey(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (this.dialog().nativeElement.open) this.close();
      else this.open();
    } else if (e.key === '/' && !this.dialog().nativeElement.open && !this.isTyping(e.target)) {
      e.preventDefault();
      this.open();
    }
  }

  protected open() {
    this.commands.set(this.buildCommands());
    this.query.set('');
    this.active.set(0);
    this.dialog().nativeElement.showModal();
  }

  protected close() {
    this.dialog().nativeElement.close();
  }

  protected onInput(value: string) {
    this.query.set(value);
    this.active.set(0);
  }

  protected onInputKey(e: KeyboardEvent) {
    const count = this.flat().length;
    if (!count) return;
    switch (e.key) {
      case 'ArrowDown':
        this.select((this.active() + 1) % count);
        break;
      case 'ArrowUp':
        this.select((this.active() - 1 + count) % count);
        break;
      case 'Home':
        this.select(0);
        break;
      case 'End':
        this.select(count - 1);
        break;
      case 'Enter':
        this.run(this.flat()[this.active()]);
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  protected select(index: number) {
    this.active.set(index);
    const id = this.activeId();
    if (id) this.doc.getElementById(id)?.scrollIntoView({ block: 'nearest' });
  }

  protected run(command: Command | undefined) {
    if (!command) return;
    this.close();
    command.run();
  }

  /** Clicks on the dimmed area outside the panel land on the <dialog> itself. */
  protected onDialogClick(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.close();
  }

  private buildCommands(): Command[] {
    const win = this.doc.defaultView!;
    const go = (id: string) => () =>
      this.doc.getElementById(id)?.scrollIntoView({
        behavior: this.theme.matches('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth',
      });
    const openUrl = (url: string) => () => win.open(url, '_blank', 'noopener');
    const github = `https://github.com/${profile.githubUser}`;
    const commands: Command[] = [
      { id: 'top', group: 'Navigate', icon: '#', label: 'Home', hint: 'Section', keywords: 'top intro', run: go('top') },
      { id: 'experience', group: 'Navigate', icon: '#', label: 'Experience', hint: 'Section', keywords: 'jobs work history career', run: go('experience') },
      { id: 'projects', group: 'Navigate', icon: '#', label: 'Projects', hint: 'Section', keywords: 'repos code portfolio', run: go('projects') },
      { id: 'skills', group: 'Navigate', icon: '#', label: 'Skills', hint: 'Section', keywords: 'languages tools stack', run: go('skills') },
    ];

    if (profile.email) {
      const email = profile.email;
      commands.push(
        { id: 'email', group: 'Contact & links', icon: '@', label: 'Send an email', hint: email, keywords: 'contact mail hire', run: () => (win.location.href = `mailto:${email}`) },
        { id: 'copy-email', group: 'Contact & links', icon: '⧉', label: 'Copy email address', hint: email, keywords: 'contact clipboard', run: () => this.copy(email) },
      );
    }
    if (profile.resumeUrl) {
      commands.push({ id: 'resume', group: 'Contact & links', icon: '↓', label: 'Open résumé', hint: 'PDF', keywords: 'resume cv', run: openUrl(profile.resumeUrl) });
    }
    commands.push({ id: 'github', group: 'Contact & links', icon: '↗', label: 'GitHub profile', hint: 'github.com', keywords: 'code', run: openUrl(github) });
    if (profile.linkedin) {
      commands.push({ id: 'linkedin', group: 'Contact & links', icon: '↗', label: 'LinkedIn profile', hint: 'linkedin.com', run: openUrl(profile.linkedin) });
    }
    commands.push({ id: 'source', group: 'Contact & links', icon: '↗', label: 'View this site’s source', hint: 'github.com', keywords: 'code angular repo', run: openUrl(`${github}/portfolio`) });

    const other = this.theme.effective() === 'dark' ? 'light' : 'dark';
    commands.push({ id: 'theme-toggle', group: 'Theme', icon: '◐', label: `Switch to ${other} theme`, keywords: 'dark light mode color appearance', run: () => this.theme.set(other) });
    if (this.theme.choice() !== 'system') {
      commands.push({ id: 'theme-system', group: 'Theme', icon: '◐', label: 'Use system theme', keywords: 'dark light mode color appearance auto os', run: () => this.theme.set('system') });
    }

    for (const repo of repos) {
      commands.push({
        id: `repo-${repo.name}`,
        group: 'Projects',
        icon: '{}',
        label: repo.name,
        hint: repo.language ?? undefined,
        keywords: [repo.description, ...repo.topics].join(' '),
        run: openUrl(repo.html_url),
      });
    }
    return commands;
  }

  private async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast('Email address copied');
    } catch {
      this.showToast('Couldn’t copy — ' + text);
    }
  }

  private showToast(message: string) {
    clearTimeout(this.toastTimer);
    this.toast.set(message);
    this.toastTimer = setTimeout(() => this.toast.set(''), 2500);
  }

  private isTyping(target: EventTarget | null) {
    const el = target as HTMLElement | null;
    return !!el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName));
  }
}
