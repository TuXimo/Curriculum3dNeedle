import * as THREE from 'three';
import type { World } from './world';

export function createAmbientMotion(world: World) {
  const ship = world.node('Ovni');
  const ring = world.node('Anillo');
  const restZ = ship.position.z;
  const rocks = world.node('Stones').children.filter(node => node.name.startsWith('GeoSphere'));

  // The terminal and waterfall share a material in the export. Only pulse the terminal.
  let neon: THREE.MeshStandardMaterial | undefined;
  world.node('Sign').traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
    if (node.material.name !== 'Water') return;
    neon ??= node.material.clone();
    neon.emissiveIntensity = 1.42;
    node.material = neon;
  });

  let time = 0;
  return (delta: number) => {
    time += delta;
    world.skyTime.value = time;
    // This part of the GLB uses local Z for altitude and is scaled by 25.
    ship.position.z = restZ + 0.009 * Math.sin(time * 0.85);
    ring.rotateZ(delta * 0.16);
    rocks.forEach((rock, i) => {
      rock.rotateY(delta * (i % 2 ? -1 : 1) * (0.018 + i * 0.006));
    });
    if (neon) neon.emissiveIntensity = 1.42 + 0.06 * Math.sin(time * 1.6);
  };
}
