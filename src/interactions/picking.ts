import * as THREE from 'three';
import type { Target } from '../config/types';
import { isRenderable, isVisible, type World } from '../scene/world';
import type { CameraNavigation } from '../camera/navigation';

export interface Action {
  title: string;
  target: Target;
  run: () => void;
}

interface BoundAction extends Action {
  object: THREE.Object3D;
}

export class Picking {
  private readonly raycaster = new THREE.Raycaster();
  private readonly position = new THREE.Vector2();
  private actions: BoundAction[] = [];
  private hovered?: BoundAction;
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

  setActions(actions: Action[]): void {
    this.actions = actions.map(action => ({ ...action, object: this.world.node(action.target.node) }));
    this.select(undefined);
  }

  private readonly move = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' || this.pointerDown || this.camera.moving) {
      this.select(undefined);
      return;
    }
    this.select(this.pick(event));
  };

  private pick(event: PointerEvent): BoundAction | undefined {
    const rect = this.world.renderer.domElement.getBoundingClientRect();
    this.position.set(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1,
    );
    this.raycaster.setFromCamera(this.position, this.camera.camera);
    const active = new Map<THREE.Object3D, BoundAction>();
    for (const action of this.actions) {
      if (!isVisible(action.object)) continue;
      active.set(action.object, action);
      for (const id of action.target.highlight) active.set(this.world.node(id), action);
    }
    const intersections = this.raycaster.intersectObjects(this.world.scene.children, true);
    for (const hit of intersections) {
      if (!isVisible(hit.object)) continue;
      for (let object: THREE.Object3D | null = hit.object; object; object = object.parent) {
        const action = active.get(object);
        if (action) return action;
      }

      // Opaque scenery blocks clicks through it, while invisible interaction surfaces do not.
      if (hit.object instanceof THREE.Mesh && isRenderable(hit.object)) return;
    }
    return undefined;
  }

  private select(action?: BoundAction): void {
    if (this.hovered === action) return;
    this.hovered = action;
    this.world.renderer.domElement.style.cursor = action ? 'pointer' : '';
    if (!action) {
      this.onHover('', []);
      return;
    }

    const selection: THREE.Object3D[] = [];
    const roots = action.target.highlight.length
      ? action.target.highlight.map(id => this.world.node(id))
      : [action.object];
    for (const root of roots) {
      root.traverse(object => {
        if (object instanceof THREE.Mesh && isRenderable(object)) selection.push(object);
      });
    }
    // Some original highlight objects are transparent shells around the real geometry.
    if (!selection.length) {
      (action.object.parent ?? action.object).traverse(object => {
        if (object instanceof THREE.Mesh && isRenderable(object)) selection.push(object);
      });
    }
    this.onHover(action.title, selection);
  }
}
