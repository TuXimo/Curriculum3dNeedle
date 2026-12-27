import { createSky } from './sky';
import { addLanding } from './island';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { config, asset } from '../config';
import { addScreens, loadScreenTextures } from './screens';

export class World {
  readonly scene = new THREE.Scene();
  readonly renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  readonly nodes = new Map<string, THREE.Object3D>();
  readonly skyTime = { value: 0 };
  private root?: THREE.Object3D;

  constructor(viewport: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = config.lighting.exposure;
    viewport.append(this.renderer.domElement);
  }

  async load(onProgress: (loaded: number, total: number) => void): Promise<void> {
    this.scene.background = new THREE.Color(0x101020);
    const draco = new DRACOLoader().setDecoderPath(asset('draco/'));
    draco.setWorkerLimit(2).preload();
    const loader = new GLTFLoader().setDRACOLoader(draco);

    try {
      const [gltf, textures] = await Promise.all([
        loader.loadAsync(asset(config.model), event => onProgress(event.loaded, event.total)),
        loadScreenTextures(),
        this.addLighting(),
      ]);
      this.root = gltf.scene;
      this.scene.add(this.root);
      this.root.traverse(object => {
        const id = object.userData.portfolioId ?? object.name;
        if (id && !this.nodes.has(id)) this.nodes.set(id, object);
        if (object instanceof THREE.Light) {
          object.intensity *= config.lighting.lightIntensityScale;
        }
        if (object instanceof THREE.Mesh) {
          for (const material of materials(object)) {
            // Water already uses alpha blending and has IOR 1. Skip the extra opaque scene pass.
            if (material.name === 'Water' && material instanceof THREE.MeshPhysicalMaterial) {
              material.transmission = 0;
            }
            if (material.name === 'Interaction surface' || material.name.startsWith('Interaction surface_')) {
              // Keep raycasting active without writing invisible hit boxes to the outline depth pass.
              material.visible = false;
            }
          }
        }
      });

      for (const name of config.hiddenNodes) this.node(name).visible = false;
      this.scene.updateMatrixWorld(true);
      addLanding(this);
      addScreens(this, textures);
      this.scene.updateMatrixWorld(true);
    } finally {
      draco.dispose();
    }
  }

  node(id: string): THREE.Object3D {
    const result = this.nodes.get(id);
    if (!result) throw new Error('Missing model anchor "' + id + '"');
    return result;
  }

  position(id: string): THREE.Vector3 {
    return this.node(id).getWorldPosition(new THREE.Vector3());
  }

  private async addLighting(): Promise<void> {
    const { skyColor, groundColor, ambientIntensity, environmentIntensity } = config.lighting;
    const hemi = new THREE.HemisphereLight(
      new THREE.Color().fromArray(skyColor),
      new THREE.Color().fromArray(groundColor),
      ambientIntensity,
    );
    this.scene.add(hemi);
    const sky = await new THREE.CubeTextureLoader().loadAsync(
      config.environment.map(face => asset('sky/SkyMidNight_' + face + '.png')),
    );
    sky.colorSpace = THREE.SRGBColorSpace;
    createSky(this.renderer, this.scene, this.skyTime);
    this.scene.environment = sky;
    this.scene.environmentIntensity = environmentIntensity;
  }
}

export function materials(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

export function isVisible(object: THREE.Object3D): boolean {
  for (let current: THREE.Object3D | null = object; current; current = current.parent) {
    if (!current.visible) return false;
  }
  return true;
}

export function isRenderable(mesh: THREE.Mesh): boolean {
  return isVisible(mesh) && materials(mesh).some(material => material.visible && material.opacity > 0.001);
}
