import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { World } from './world';

// Generate a small, repeatable height map once, not in the animation loop.
function regolith(): THREE.DataTexture {
  const noise = new ImprovedNoise();
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / 32;
    const y = Math.floor(i / size) / 32;
    let value = 0;
    for (let f = 1; f <= 16; f *= 2) value += noise.noise(x * f, y * f, 0.42) / Math.sqrt(f);
    const gray = THREE.MathUtils.clamp(190 + 58 * value, 0, 255);
    pixels.fill(gray, 4 * i, 4 * i + 3);
    pixels[4 * i + 3] = 255;
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function shadeTerrain(world: World, landing: THREE.Group): void {
  const terrain = world.node('Montaña') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const positions = terrain.geometry.getAttribute('position');
  const uv = new THREE.BufferAttribute(new Float32Array(positions.count * 2), 2);
  const colors = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
  const point = new THREE.Vector3();
  const terminal = landing.worldToLocal(world.position('Sign'));
  const board = landing.worldToLocal(world.position('Billboard'));
  landing.updateMatrixWorld();
  const toLanding = landing.matrixWorld.clone().invert().multiply(terrain.matrixWorld);
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i).applyMatrix4(toLanding);
    const { x, z } = point;
    uv.setXY(i, x / 8, z / 8);
    const platform = Math.hypot(x, z) - 12.6;
    const stairs = Math.max(Math.abs(x) - 3.2, z - 18.3, -z);
    const sign = Math.hypot(x - terminal.x, z - terminal.z) - 2.3;
    const posts = Math.hypot(x - board.x, z - board.z) - 1.5;
    const shade = 0.18 + 0.82 * THREE.MathUtils.smoothstep(Math.min(platform, stairs, sign, posts), -0.6, 2.4);
    colors.setXYZ(i, shade, shade, shade);
  }
  terrain.geometry.setAttribute('uv', uv);
  terrain.geometry.setAttribute('color', colors);
  terrain.material = terrain.material.clone();
  terrain.material.vertexColors = true;
  terrain.material.map = terrain.material.bumpMap = regolith();
  terrain.material.color.multiplyScalar(1.2);
  terrain.material.bumpScale = 0.12;
  // Project the same grain in local space so it rotates with each asteroid.
  world.node('Island-Environment').traverse(node => {
    if (!(node instanceof THREE.Mesh) || node.material.name !== 'Material #35') return;
    const geometry = node.geometry;
    if (!geometry.hasAttribute('uv')) {
      geometry.computeBoundingSphere();
      const vertices = geometry.getAttribute('position');
      const coords = new THREE.BufferAttribute(new Float32Array(vertices.count * 2), 2);
      const radius = geometry.boundingSphere.radius;
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i);
        coords.setXY(i, (point.x + point.y * 0.4) / radius, point.z / radius);
      }
      geometry.setAttribute('uv', coords);
    }
    node.material.map = terrain.material.map;
  });
  terrain.material.roughness = 0.9;
  terrain.material.metalness = 0.74;
}

export function addLanding(world: World): void {
  // The floor also parents the interior furniture. Replace only the slab.
  const floor = world.node('Floor') as THREE.Mesh;
  floor.material = new THREE.MeshBasicMaterial({ visible: false });
  const landing = new THREE.Group();
  landing.name = 'Station landing';
  landing.position.copy(world.position('yuvarlaküs')).setY(0);
  landing.rotation.y = -1.49;
  world.scene.add(landing);
  shadeTerrain(world, landing);

  const deck = new THREE.MeshStandardMaterial({ color: 0x686d83, roughness: 0.65, metalness: 0.36 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x30364c, roughness: 0.48, metalness: 0.48 });
  const light = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.07, 1.55, 2.3) });

  const base = world.node('Base') as THREE.Mesh;
  const dimensions = base.getWorldScale(new THREE.Vector3());
  base.geometry = new RoundedBoxGeometry(dimensions.x, dimensions.y, 3.6, 4, 0.62)
    .translate(0, 0, (dimensions.z - 3.6) / 2)
    .scale(1 / dimensions.x, 1 / dimensions.y, 1 / dimensions.z);

  // Ground the terminal and both billboard legs on the uneven terrain.
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.15, 1.55, 64), frame);
  pedestal.position.copy(world.position('Sign')).setY(-3.39);
  world.scene.add(pedestal);
  for (const [x, z] of [[0.25, -8.8], [2.5, -5.8]]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 1.2, 1.1, 32), frame);
    foot.position.set(x, -2.35, z);
    world.scene.add(foot);
  }

  // Profiles are [distance from station axis, elevation] in world units.
  function revolve(profile: number[][], material: THREE.Material) {
    const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
    landing.add(new THREE.Mesh(new THREE.LatheGeometry(points, 144), material));
  }

  revolve([[12.6, -4.6], [12.6, -0.42], [12.4, -0.25]], frame);
  revolve([[12.45,-0.46], [12.8,-0.34], [12.95,-0.18], [12.95,0.09],
    [12.88,0.2], [12.74,0.245], [12.5,0.245], [0,0.245]], deck);
  revolve([[12.62,-0.64], [12.62,-0.53]], light);

  const steps = [];
  const markers = [];
  const halfArc = 0.195;
  for (let i = 0; i < 10; i++) {
    const radius = 13.45 + i * 0.53;
    const y = 0.245 - (i + 1) * 0.29;
    const tread = new THREE.Shape();
    tread.absarc(0, 0, radius, -halfArc, halfArc, false);
    tread.absarc(0, 0, radius - 0.53, halfArc, -halfArc, true);
    const step = new THREE.ExtrudeGeometry(tread, {
      depth: y + 4.3, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 8,
    });
    steps.push(step.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, -4.3, 0));
    for (const side of [-1, 1]) {
      const marker = new THREE.BoxGeometry(0.34, 0.06, 0.08);
      markers.push(marker.translate(0, y - 0.13, radius).rotateY(side * 0.165));
    }
  }
  landing.add(new THREE.Mesh(mergeGeometries(steps), frame), new THREE.Mesh(mergeGeometries(markers), light));
}
