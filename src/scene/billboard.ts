import * as THREE from 'three';
import type { Screen } from '../config/types';

// Paint the entire sign on one opaque surface, including its lettering.
export function billboardTexture(screen: Screen): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 764;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(4, 4);
  const background = ctx.createLinearGradient(10, 160, 310, 20);
  background.addColorStop(0, '#030c1d');
  background.addColorStop(0.6, '#081c3c');
  background.addColorStop(1, '#153977');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 320, 191);

  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillStyle = '#f5fbff';
  screen.text?.split('\n').forEach((line, i) => ctx.fillText(line, 20, 56 + 52 * i, 277));
  ctx.fillStyle = '#2e83ab';
  ctx.fillRect(23, 127, 274, 1.5);
  ctx.fillStyle = '#68faff';
  ctx.fillRect(23, 126, 44, 3);
  ctx.font = 'bold 24px monospace';
  ctx.fillText(screen.subtitle ?? '', 22, 167, 228);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#255987', '#2cadd7', '#7cffff'][i];
    ctx.fillRect(264 + i * 12, 159 - i * 5, 7, 8 + i * 5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
