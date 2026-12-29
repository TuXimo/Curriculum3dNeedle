import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { config } from '../config';
import type { View } from '../config/types';
import type { World } from '../scene/world';

interface Transition {
  from: THREE.Vector3;
  fromTarget: THREE.Vector3;
  to: THREE.Vector3;
  toTarget: THREE.Vector3;
  time: number;
  view: View;
}

export class CameraNavigation {
  readonly camera = new THREE.PerspectiveCamera(config.camera.fov, 1, config.camera.near, config.camera.far);
  readonly controls: OrbitControls;
  readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private autoRotate = false;
  private homeTime = 0;
  private currentView = config.home;
  private atHome = false;
  private homeOffset = 0;
  private transition?: Transition;

  constructor(private world: World) {
    this.controls = new OrbitControls(this.camera, world.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.1;
    this.goTo(config.home, true);
  }

  private apply(view: View): void {
    this.currentView = view;
    this.controls.enableRotate = view.rotate;
    this.autoRotate = view.autoRotate;
    this.atHome = view === config.home;
    this.homeTime = 0;
    this.controls.autoRotateSpeed = view.speed;
    this.controls.enabled = true;
  }

  get moving(): boolean {
    return this.transition !== undefined;
  }

  goTo(view: View, immediate = false): void {
    const to = this.world.position(view.position);
    const toTarget = this.world.position(view.target);
    this.frameDesk(view, to, toTarget);
    if (view.azimuth) to.sub(toTarget).applyAxisAngle(new THREE.Vector3(0, 1, 0), view.azimuth).add(toTarget);
    if (view === config.home) this.dolly(to, toTarget, this.homeOffset);
    if (immediate || this.reducedMotion.matches) {
      this.transition = undefined;
      this.camera.position.copy(to);
      this.controls.target.copy(toTarget);
      this.controls.update();
      this.apply(view);
      return;
    }
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.transition = {
      from: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      to,
      toTarget,
      time: 0,
      view,
    };
  }

  update(delta: number): void {
    const t = this.transition;
    if (!t) {
      this.controls.autoRotate = this.autoRotate && !this.reducedMotion.matches;
      // Reverse gently before either sign leaves the frame.
      if (this.atHome && this.controls.autoRotate) {
        this.homeTime += delta;
        this.controls.autoRotateSpeed = -config.home.speed * Math.sin(this.homeTime * 0.05);
      }
      this.controls.update(delta);
      return;
    }
    t.time += delta;
    const progress = Math.min(t.time / config.camera.transitionSeconds, 1);
    const eased = progress * progress * (3 - 2 * progress);
    this.camera.position.lerpVectors(t.from, t.to, eased);
    this.controls.target.lerpVectors(t.fromTarget, t.toTarget, eased);
    this.camera.lookAt(this.controls.target);
    if (progress === 1) {
      this.transition = undefined;
      this.controls.update();
      this.apply(t.view);
    }
  }

  private frameDesk(view: View, eye: THREE.Vector3, target: THREE.Vector3): void {
    const aspect = this.camera.aspect;
    const tangent = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    if (view.position === 'Laptop-View') {
      const screen = this.world.node(view.target);
      const width = 337.76 * screen.getWorldScale(new THREE.Vector3()).x;
      const distance = width / (2 * tangent * Math.min(0.84 * aspect, 1.026));
      screen.getWorldDirection(eye).multiplyScalar(-distance).add(target);
    } else if (view.target === 'DiplomaFrame' || view.target === 'PortraitFrame') {
      const frame = this.world.node(view.target);
      const size = new THREE.Box3().setFromObject(frame).getSize(new THREE.Vector3());
      const distance = Math.max(size.x / (aspect * 0.87), size.y / 0.64) / (2 * tangent);
      frame.getWorldDirection(eye).multiplyScalar(-distance).add(target);
    } else if (view.position === 'About-Me-View') {
      target.set(14.44, 2.44, -14.45);
      eye.set(-0.21, 0.48, -1).setLength(Math.max(4.16, 2.65 / (aspect * tangent))).add(target);
    }
  }

  private dolly(position: THREE.Vector3, target: THREE.Vector3, distance: number): void {
    const radius = position.distanceTo(target);
    position.sub(target).setLength(radius + distance).add(target);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.fov = config.camera.fov + Math.max(0, 1 - this.camera.aspect) * 40;
    this.camera.updateProjectionMatrix();

    if (this.transition) {
      this.frameDesk(this.transition.view, this.transition.to, this.transition.toTarget);
    } else {
      this.frameDesk(this.currentView, this.camera.position, this.controls.target);
    }

    // The two signs span about 36 world units at a depth of 21 from the home anchor.
    const halfWidth = this.camera.aspect * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const offset = THREE.MathUtils.clamp(18 / halfWidth - 21, 2.6, 36);
    if (this.transition?.view === config.home) {
      this.dolly(this.transition.to, this.transition.toTarget, offset - this.homeOffset);
    } else if (!this.transition && this.atHome) {
      this.dolly(this.camera.position, this.controls.target, offset - this.homeOffset);
    }
    this.homeOffset = offset;
  }
}
