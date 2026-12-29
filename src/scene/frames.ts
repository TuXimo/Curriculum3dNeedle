import * as THREE from 'three';
import type { World } from './world';

export function addDeskFrames(world: World) {
  const edge = new THREE.MeshStandardMaterial({ color: 0x302633, roughness: 0.88 });
  const trim = new THREE.MeshBasicMaterial({ color: 0xbc955d });
  const paper = new THREE.MeshBasicMaterial({ color: 0xe5dfd1 });

  function frame(name: string, holder: string, printId: string, squareSize?: number) {
    const print = world.node(printId);
    const size = print.getWorldScale(new THREE.Vector3());
    if (squareSize) size.x = size.y = squareSize;
    const group = new THREE.Group();
    group.name = name;
    print.getWorldPosition(group.position);
    print.getWorldQuaternion(group.quaternion);
    group.position.y = 3.32;
    group.translateZ(-0.035);
    world.scene.add(group);
    world.nodes.set(name, group);

    // Reuse the original UVs and maps, without reflections or the blue room light.
    world.node(holder).visible = false;
    group.add(print);
    print.position.set(0, 0, 0);
    print.quaternion.identity();
    print.scale.copy(size);
    print.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const material = mesh.material;
      if (!(material instanceof THREE.MeshStandardMaterial) || !material.map) return;
      material.map.anisotropy = Math.min(8, world.renderer.capabilities.getMaxAnisotropy());
      mesh.material = new THREE.MeshBasicMaterial({
        map: material.map, side: material.side, color: 0xf0eee9, toneMapped: false,
      });
    });

    // The printed face points along local -Z. Stack the backing behind it.
    function layer(border: number, depth: number, offset: number, material: THREE.Material) {
      const box = new THREE.BoxGeometry(size.x + border * 2, size.y + border * 2, depth);
      const mesh = new THREE.Mesh(box, material);
      mesh.position.z = offset + depth / 2;
      group.add(mesh);
    }
    layer(0.071, 0.012, 0.002, paper);
    layer(0.085, 0.018, 0.014, trim);
    layer(0.138, 0.065, 0.032, edge);
  }

  frame('DiplomaFrame', 'Degree', 'Quad-325');
  frame('PortraitFrame', 'ClipBoard', 'Quad-278', 0.86);
}
