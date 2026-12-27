import * as THREE from 'three';
import type { Target } from '../config/types';
import { isRenderable, isVisible, type World } from '../scene/world';
import type { CameraNavigation } from '../camera/navigation';

export interface Action {
  title: string;
  target: Target;
  outlineTarget?: Target;
  run: () => void;
}

export class Picking {
  private readonly raycaster = new THREE.Raycaster();
  private readonly position = new THREE.Vector2();
  private readonly active = new Map<THREE.Object3D, Action>();
  private readonly candidates: THREE.Mesh[] = [];
  private hovered?: Action;
  private pinned: THREE.Object3D[] = [];
  private pointerDown?: { x: number; y: number; id: number };

  constructor(
    private world: World,
    private camera: CameraNavigation,
    private onHover: (title: string, selection: THREE.Object3D[]) => void,
  ) {
    const canvas = world.renderer.domElement;
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerleave', () => this.select(undefined));
    canvas.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.button === 0) {
        this.pointerDown = { x: event.clientX, y: event.clientY, id: event.pointerId };
      }
    });
    canvas.addEventListener('pointercancel', () => { this.pointerDown = undefined; });
    canvas.addEventListener('pointerup', event => {
      const start = this.pointerDown;
      this.pointerDown = undefined;
      if (!start || start.id !== event.pointerId || Math.hypot(start.x - event.clientX, start.y - event.clientY) > 8) return;
      if (this.camera.moving) return;
      this.pick(event)?.run();
    });
  }

  setActions(actions: Action[], selected: Target[] = []): void {
    // Visibility changes together with navigation. Keep occluders and invisible hit surfaces.
    this.active.clear();
    this.candidates.length = 0;
    for (const action of actions) {
      const object = this.world.node(action.target.node);
      if (!isVisible(object)) continue;
      this.active.set(object, action);
      for (const id of action.target.highlight) this.active.set(this.world.node(id), action);
    }
    this.world.scene.traverseVisible(object => {
      if (object instanceof THREE.Mesh) this.candidates.push(object);
    });
    this.hovered = undefined;
    this.world.renderer.domElement.style.cursor = '';
    this.pinned = this.highlight(selected);
    this.onHover('', this.pinned);
  }

  private readonly move = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' || this.pointerDown || this.camera.moving) {
      this.select(undefined);
      return;
    }
    this.select(this.pick(event));
  };

  private pick(event: PointerEvent): Action | undefined {
    if (!this.active.size) return;
    const rect = this.world.renderer.domElement.getBoundingClientRect();
    this.position.set(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1,
    );
    this.raycaster.setFromCamera(this.position, this.camera.camera);
    const intersections = this.raycaster.intersectObjects(this.candidates, false);
    for (const hit of intersections) {
      for (let object: THREE.Object3D | null = hit.object; object; object = object.parent) {
        const action = this.active.get(object);
        if (action) return action;
      }

      // Opaque scenery blocks clicks through it, while invisible interaction surfaces do not.
      if (hit.object instanceof THREE.Mesh && isRenderable(hit.object)) return;
    }
    return undefined;
  }

  private select(action?: Action): void {
    if (this.hovered === action) return;
    this.hovered = action;
    this.world.renderer.domElement.style.cursor = action?.title ? 'pointer' : '';
    if (this.pinned.length || !action?.title) {
      this.onHover('', this.pinned);
      return;
    }
    this.onHover(action.title, this.highlight([action.outlineTarget ?? action.target]));
  }

  private highlight(targets: Target[]): THREE.Object3D[] {
    const meshes = new Set<THREE.Object3D>();
    const collect = (object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh && isRenderable(object)) meshes.add(object);
    };
    for (const target of targets) {
      const roots = target.highlight.length ? target.highlight : [target.node];
      for (const id of roots) this.world.node(id).traverse(collect);
      // Some interaction shells, such as Coup, have only visible siblings.
      if (targets.length === 1 && !meshes.size) this.world.node(target.node).parent?.traverse(collect);
    }
    return [...meshes];
  }
}
