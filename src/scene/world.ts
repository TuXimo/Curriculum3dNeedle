import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { config, asset } from '../config';
import { addScreens } from './screens';

export class World {
  readonly scene = new THREE.Scene();
  readonly renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  readonly nodes = new Map<string, THREE.Object3D>();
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
    draco.setWorkerLimit(2);
    const loader = new GLTFLoader().setDRACOLoader(draco);

    try {
      const gltf = await loader.loadAsync(asset(config.model), event => onProgress(event.loaded, event.total));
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
            if (material.name === 'Interaction surface' || material.name.startsWith('Interaction surface_')) {
              material.transparent = true;
              material.opacity = 0;
              material.depthWrite = false;
            }
          }
        }
      });

      for (const name of config.hiddenNodes) this.node(name).visible = false;
      this.scene.updateMatrixWorld(true);
      await addScreens(this);
      await this.addLighting();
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
    this.scene.background = sky;
    this.scene.backgroundBlurriness = 0.05;
    this.scene.backgroundIntensity = 0.91;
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
