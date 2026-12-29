import { addDeskFrames } from './frames';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Action } from '../interactions/picking';
import type { World } from './world';

export function createDesk(world: World, redraw: () => void) {
  addDeskFrames(world);
  const actions: Action[] = [];
  function interact(node: string, title: string, run: () => void) {
    actions.push({ title, target: { node, highlight: [] }, run() { run(); redraw(); } });
  }
  function prop(name: string, x: number, z: number) {
    const group = new THREE.Group();
    group.position.set(x, 1.4024, z);
    world.scene.add(group);
    world.nodes.set(name, group);
    return group;
  }

  const lamp = prop('desk-lamp', 13.12, -14.08);
  // Include the gap between the base and shade for touch users.
  const hitArea = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.86, 0.42),
    new THREE.MeshBasicMaterial({ visible: false }));
  hitArea.position.set(0.15, 0.43, 0);
  lamp.add(hitArea);
  const brass = new THREE.MeshStandardMaterial({ color: 0xf2ad51, metalness: 0.55, roughness: 0.36 });
  const enamel = new THREE.MeshStandardMaterial({ color: 0x148a87, roughness: 0.32 });
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffedaa });
  function cylinder(top: number, bottom: number, height: number, material: THREE.Material, x: number, y: number) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 32), material);
    mesh.position.set(x, y, 0);
    lamp.add(mesh);
    return mesh;
  }
  cylinder(0.17, 0.19, 0.055, enamel, 0, 0.028);
  cylinder(0.07, 0.09, 0.05, brass, 0, 0.07);
  cylinder(0.022, 0.022, 0.56, brass, 0, 0.36);
  cylinder(0.022, 0.022, 0.37, brass, 0.14, 0.74).rotation.z = -0.96;
  cylinder(0.09, 0.2, 0.21, enamel, 0.3, 0.75);
  cylinder(0.2, 0.2, 0.018, brass, 0.3, 0.645);
  cylinder(0.18, 0.18, 0.02, bulb, 0.3, 0.632);
  const light = new THREE.PointLight(0xffc67e, 0.47, 1.65);
  light.position.set(0.3, 0.56, 0);
  lamp.add(light);
  interact('desk-lamp', 'Desk lamp', () => {
    light.visible = !light.visible;
    bulb.color.set(light.visible ? 0xffedaa : 0x514639);
  });

  const die = prop('desk-die', 14.98, -14.83);
  die.position.y += 0.14;
  die.add(new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.28, 0.28, 3, 0.035),
    new THREE.MeshStandardMaterial({ color: 0xe45339 })));
  const dot = new THREE.CircleGeometry(0.021, 16);
  const ivory = new THREE.MeshBasicMaterial({ color: 0xfff5de });
  const faces = [[4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8]];
  const normals = [ [0,1,0], [1,0,0], [0,0,1], [0,0,-1], [-1,0,0], [0,-1,0] ];
  faces.forEach((dots, i) => {
    const face = new THREE.Group();
    face.lookAt(new THREE.Vector3(...normals[i]));
    die.add(face);
    for (const index of dots) {
      const pip = new THREE.Mesh(dot, ivory);
      pip.position.set((index % 3 - 1) * 0.071, (Math.floor(index / 3) - 1) * 0.071, 0.141);
      face.add(pip);
    }
  });
  let roll = 1;
  const landing = new THREE.Quaternion();
  interact('desk-die', 'Roll die', () => {
    roll = 0;
    const normal = normals[Math.floor(Math.random() * 6)];
    landing.setFromUnitVectors(new THREE.Vector3(...normal), new THREE.Vector3(0, 1, 0));
  });

  const drawers = ['Cube-007', 'Cube-011'].map(id => {
    const drawer = world.node(id);
    const closed = drawer.position.clone();
    const open = drawer.parent!.worldToLocal(world.position(id).add(new THREE.Vector3(-0.11, 0, -0.53)));
    let extended = false;
    interact(id, 'Drawer', () => { extended = !extended; });
    return (dt: number, instant: boolean) => {
      const end = extended ? open : closed;
      drawer.position.lerp(end, instant ? 1 : 1 - Math.exp(-10 * dt));
    };
  });

  return { actions, update(dt: number, instant: boolean) {
    for (const move of drawers) move(dt, instant);
    if (roll < 1) {
      roll = instant ? 1 : Math.min(1, roll + dt * 1.6);
      die.position.y = 1.5424 + 1.5 * roll * (1 - roll);
      die.quaternion.copy(landing);
      die.rotateX(roll * Math.PI * 2);
      die.rotateZ(roll * Math.PI * 2);
    }
  } };
}
