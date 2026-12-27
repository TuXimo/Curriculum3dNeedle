import { createAmbientMotion } from './scene/ambient';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { config } from './config';
import type { Item } from './config/types';
import { World } from './scene/world';
import { CameraNavigation } from './camera/navigation';
import { Picking, type Action } from './interactions/picking';
import { PortfolioUI } from './ui/portfolio-ui';
import './style.css';

async function start(): Promise<void> {
  let sectionIndex = -1;
  let itemIndex = -1;
  let egg = false;
  let camera: CameraNavigation;
  let picking: Picking;
  let navigateSection: (index: number) => void = () => {};
  let navigateBack: () => void = () => {};
  let navigateStep: (direction: number) => void = () => {};
  const openSection = (index: number) => navigateSection(index);
  const back = () => navigateBack();
  const step = (direction: number) => navigateStep(direction);

  const ui = new PortfolioUI(config.sections, openSection, back, step);
  try {
    const world = new World(ui.viewport);
    await world.load((loaded, total) => {
      if (total) ui.progress.value = loaded / total * 100;
    });

    camera = new CameraNavigation(world);
    const composer = new EffectComposer(world.renderer);
    // The scene is drawn into HDR targets, so canvas antialiasing alone has no effect.
    const gl = world.renderer.getContext() as WebGL2RenderingContext;
    const samples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array;
    const msaa = samples.find(count => count <= 4) ?? 0;
    composer.addPass(new RenderPass(world.scene, camera.camera));
    const outline = new OutlinePass(new THREE.Vector2(1, 1), world.scene, camera.camera);
    outline.edgeStrength = 4;
    outline.edgeGlow = 0.3;
    outline.edgeThickness = 1;
    outline.visibleEdgeColor.set(0xffffff);
    outline.hiddenEdgeColor.set(0x202038);
    composer.addPass(outline);
    const bloom = config.lighting.bloom;
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), bloom.strength, bloom.radius, bloom.threshold));
    composer.addPass(new OutputPass());

    picking = new Picking(world, camera, (title, selection) => {
      ui.setHover(title);
      outline.selectedObjects = selection;
    });
    function resize(): void {
      const width = ui.viewport.clientWidth;
      const height = ui.viewport.clientHeight;
      world.renderer.setSize(width, height);
      const useMSAA = world.renderer.getPixelRatio() === 1 && width * height <= 3840 * 1080;
      composer.renderTarget1.samples = composer.renderTarget2.samples = useMSAA ? msaa : 0;
      composer.setSize(width, height);
      camera.resize(width, height);
    }
    new ResizeObserver(resize).observe(ui.viewport);
    resize();

    function actionsFor(item: Item, run: () => void): Action[] {
      return item.targets.map(target => ({ title: item.title, target, run }));
    }

    function update(): void {
      if (egg) {
        ui.showView(config.easterEgg.title, undefined, -1, 0);
        picking.setActions([]);
      } else if (sectionIndex === -1) {
        ui.showHome();
        picking.setActions([
          ...config.sections.flatMap((section, index) => actionsFor(section, () => openSection(index))),
          ...actionsFor(config.easterEgg, () => {
            egg = true;
            world.node(config.easterEgg.reveal).visible = true;
            camera.goTo(config.easterEgg.view);
            update();
          }),
          ...config.dismissPlay.targets.map(target => ({
            title: 'Play', target,
            run: () => {
              world.node(config.dismissPlay.hide).visible = false;
              update();
            },
          })),
        ]);
      } else {
        const section = config.sections[sectionIndex];
        ui.showView(section.title, section.items[itemIndex]?.title, itemIndex, section.items.length);
        picking.setActions([
          ...section.items.flatMap((item, index) => actionsFor(item, () => openItem(index))),
          ...(section.id === 'about' ? config.exitTargets.map(target => ({
            title: 'Exit', target, run: goHome,
          })) : []),
        ]);
      }
    }

    function goHome(): void {
      sectionIndex = itemIndex = -1;
      egg = false;
      camera.goTo(config.home);
      update();
    }

    function openItem(index: number): void {
      const section = config.sections[sectionIndex];
      if (!section?.items[index]) return;
      itemIndex = index;
      camera.goTo(section.items[index].view);
      update();
    }

    // Navigation callbacks are installed only after the scene and anchors have loaded.
    navigateSection = index => {
      if (!config.sections[index]) return;
      sectionIndex = index;
      itemIndex = -1;
      egg = false;
      camera.goTo(config.sections[index].view);
      update();
    };
    navigateBack = () => {
      if (egg || itemIndex === -1) {
        goHome();
      } else {
        itemIndex = -1;
        camera.goTo(config.sections[sectionIndex].view);
        update();
      }
    };
    navigateStep = direction => {
      const section = config.sections[sectionIndex];
      if (!section?.items.length || egg) return;
      const count = section.items.length;
      openItem(itemIndex === -1 ? (direction < 0 ? count - 1 : 0) : (itemIndex + direction + count) % count);
    };

    window.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target instanceof HTMLButtonElement && event.code === 'Space') return;
      if (['ArrowLeft', 'KeyQ', 'ArrowRight', 'KeyE', 'Escape'].includes(event.code)) event.preventDefault();
      if (event.code === 'ArrowLeft' || event.code === 'KeyQ') step(-1);
      if (event.code === 'ArrowRight' || event.code === 'KeyE') step(1);
      if (event.code === 'Escape' && !ui.closeMenu()) back();
    });

    ui.ready();
    update();
    const clock = new THREE.Clock();
    const animate = createAmbientMotion(world);
    world.renderer.setAnimationLoop(() => {
      const delta = Math.min(clock.getDelta(), 0.1);
      camera.update(delta);
      if (!camera.reducedMotion.matches) animate(delta);
      composer.render();
    });
  } catch (error) {
    console.error(error);
    ui.error('Unable to load the 3D portfolio. Please try again.');
  }
}

void start();
