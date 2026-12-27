import { billboardTexture } from './billboard';
import * as THREE from 'three';
import { config, asset } from '../config';
import type { Screen } from '../config/types';
import type { World } from './world';

function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r/g, '').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? line + ' ' + word : word;
      if (line && ctx.measureText(candidate).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

function textTexture(screen: Screen): THREE.CanvasTexture {
  const [width, height] = screen.size;
  const canvas = document.createElement('canvas');
  const resolution = Math.min(4, 2048 / Math.max(width, height));
  canvas.width = Math.max(1, Math.ceil(width * resolution));
  canvas.height = Math.max(1, Math.ceil(height * resolution));
  const ctx = canvas.getContext('2d')!;
  ctx.scale(resolution, resolution);
  const text = screen.text ?? '';
  const fontSize = screen.fontSize ?? 12;
  ctx.font = (screen.bold || text.includes('<b>') ? 'bold ' : '') + fontSize + 'px Arial, sans-serif';
  const color = new THREE.Color().fromArray(screen.color).getStyle(THREE.SRGBColorSpace);
  ctx.fillStyle = color;
  ctx.globalAlpha = screen.color[3];
  const alignment = screen.alignment ?? 4;
  ctx.textAlign = (['left', 'center', 'right'] as const)[alignment % 3];
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, text.replace(/<\/?b>/g, ''), width);
  const lineHeight = fontSize * 1.15;
  const contentHeight = lines.length * lineHeight;
  const y = Math.floor(alignment / 3) === 0 ? 0 : Math.floor(alignment / 3) === 1 ? (height - contentHeight) / 2 : height - contentHeight;
  const x = ctx.textAlign === 'left' ? 0 : ctx.textAlign === 'right' ? width : width / 2;
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function loadScreenTextures(): Promise<Map<string, THREE.Texture>> {
  const loader = new THREE.TextureLoader();
  const textures = new Map<string, Promise<THREE.Texture>>();
  for (const element of config.screens) {
    if (element.image && !textures.has(element.image)) {
      textures.set(element.image, loader.loadAsync(asset(element.image)));
    }
  }

  return new Map(await Promise.all(Array.from(textures, async ([path, texture]) => [path, await texture] as const)));
}

export function addScreens(world: World, textures: Map<string, THREE.Texture>): void {
  for (const element of config.screens) {
    const [width, height] = element.size;
    const [x, y] = element.center;
    const isText = element.kind === 'text';
    const isSign = element.kind === 'billboard';
    let texture: THREE.Texture | null = isSign ? billboardTexture(element) : isText ? textTexture(element) : null;
    if (element.image) texture = textures.get(element.image)!;
    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, world.renderer.capabilities.getMaxAnisotropy());
    }
    const material = new THREE.MeshBasicMaterial({
      color: isText ? 0xffffff : new THREE.Color().fromArray(element.color),
      map: texture,
      opacity: isText ? 1 : element.color[3],
      transparent: !isSign,
      depthWrite: isSign,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    // The source canvases face -Z and their horizontal coordinates were mirrored on export.
    panel.rotation.y = Math.PI;
    panel.position.set(-x, y, -element.depth * 0.02);
    panel.renderOrder = 10 + element.depth;
    panel.name = element.node + '-surface';
    world.node(element.node).add(panel);
  }
}
