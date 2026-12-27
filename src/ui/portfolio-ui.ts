import type { Section } from '../config/types';

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing interface element ' + id);
  return node as T;
}

export class PortfolioUI {
  readonly loading = element<HTMLDivElement>('loading');
  readonly progress = element<HTMLProgressElement>('progress');
  readonly viewport = element<HTMLDivElement>('viewport');
  private readonly header = element<HTMLElement>('top-bar');
  private readonly home = element<HTMLElement>('home-nav');
  private readonly menu = element<HTMLButtonElement>('menu-toggle');
  private readonly details = element<HTMLElement>('detail-nav');
  private readonly back = element<HTMLButtonElement>('back');
  private readonly previous = element<HTMLButtonElement>('previous');
  private readonly next = element<HTMLButtonElement>('next');
  private readonly sectionName = element<HTMLElement>('section-name');
  private readonly viewName = element<HTMLElement>('view-name');
  private readonly count = element<HTMLElement>('object-count');
  private readonly hover = element<HTMLElement>('hover-title');

  constructor(
    sections: Section[],
    open: (index: number) => void,
    goBack: () => void,
    step: (direction: number) => void,
  ) {
    this.menu.addEventListener('click', () => {
      this.menu.setAttribute('aria-expanded', String(!this.menuOpen));
    });
    this.viewport.addEventListener('pointerdown', () => this.closeMenu());
    sections.forEach((section, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = section.title;
      button.addEventListener('click', () => open(index));
      this.home.append(button);
    });
    this.back.addEventListener('click', goBack);
    this.previous.addEventListener('click', () => step(-1));
    this.next.addEventListener('click', () => step(1));

    const fullscreen = element<HTMLButtonElement>('fullscreen');
    if (!document.fullscreenEnabled) fullscreen.hidden = true;
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        // The fullscreen API may be denied on embedded pages.
      }
    });
    document.addEventListener('fullscreenchange', () => {
      fullscreen.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
    });
  }

  ready(): void {
    this.loading.hidden = true;
    this.header.hidden = false;
  }

  private get menuOpen(): boolean {
    return this.menu.getAttribute('aria-expanded') === 'true';
  }

  closeMenu(): boolean {
    if (!this.menuOpen) return false;
    this.menu.setAttribute('aria-expanded', 'false');
    if (this.home.contains(document.activeElement)) this.menu.focus();
    return true;
  }

  showHome(): void {
    this.menu.hidden = false;
    this.home.hidden = false;
    this.details.hidden = true;
    this.back.hidden = true;
    this.sectionName.textContent = 'Game Developer';
    this.viewName.textContent = 'Máximo Brunetti';
  }

  showView(title: string, item: string | undefined, index: number, total: number): void {
    this.closeMenu();
    this.menu.hidden = true;
    this.home.hidden = true;
    this.back.hidden = false;
    this.details.hidden = total === 0;
    this.sectionName.textContent = item ? title : '';
    this.viewName.textContent = item ?? title;
    this.count.textContent = item ? (index + 1) + ' / ' + total : total + (total === 1 ? ' object' : ' objects');
    this.setHover('');
  }

  setHover(title: string): void {
    this.hover.textContent = title;
  }

  error(message: string): void {
    this.loading.hidden = false;
    this.loading.querySelector('p')!.textContent = message;
    this.progress.hidden = true;
    const retry = element<HTMLButtonElement>('retry');
    retry.hidden = false;
    retry.onclick = () => window.location.reload();
  }
}
