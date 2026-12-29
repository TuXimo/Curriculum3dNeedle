import type { CameraNavigation } from '../camera/navigation';

export function createLaptop(viewport: HTMLElement) {
  const panel = document.createElement('div');
  panel.id = 'laptop';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="web-tools">
      <button type="button" aria-pressed="false">Expand</button>
      <a href="https://maximobrunetti.com.ar/" target="_blank" rel="noopener">Open site ↗</a>
    </div>
    <iframe title="Máximo Brunetti — Portfolio"></iframe>`;
  viewport.append(panel);
  const frame = panel.querySelector('iframe')!;
  const expand = panel.querySelector('button')!;
  const link = panel.querySelector('a')!;
  function setExpanded(value: boolean) {
    panel.classList.toggle('expanded', value);
    expand.textContent = value ? 'Restore' : 'Expand';
    expand.setAttribute('aria-pressed', String(value));
  }
  // Keep the desktop layout of the preview inside the physical display.
  new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    const scale = width >= 560 && !panel.classList.contains('expanded') ? Math.min(1, width / 1280) : 1;
    frame.style.width = frame.style.height = `${100 / scale}%`;
    frame.style.transform = `scale(${scale})`;
  }).observe(panel);
  expand.onclick = () => setExpanded(!panel.classList.contains('expanded'));
  frame.onload = () => {
    if (frame.hasAttribute('src')) frame.classList.add('ready');
  };

  return (active: boolean, camera: CameraNavigation) => {
    if (!active || camera.moving) {
      if (!panel.hidden) {
        panel.hidden = true;
        frame.classList.remove('ready');
        frame.removeAttribute('src');
        setExpanded(false);
      }
      return;
    }
    if (!panel.hidden) return;
    panel.hidden = false;
    frame.src = link.href;
  };
}
