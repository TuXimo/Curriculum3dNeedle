export interface View {
  position: string;
  target: string;
  rotate: boolean;
  autoRotate: boolean;
  speed: number;
  azimuth?: number;
}

export interface Target {
  node: string;
  highlight: string[];
}

export interface Item {
  title: string;
  view: View;
  targets: Target[];
}

export interface Section extends Item {
  id: string;
  items: Item[];
}

export interface Screen {
  node: string;
  kind: string;
  size: number[];
  center: number[];
  color: number[];
  depth: number;
  text?: string;
  subtitle?: string;
  fontSize?: number;
  alignment?: number;
  bold?: boolean;
  image?: string;
}

export interface PortfolioConfig {
  model: string;
  environment: string[];
  camera: {
    fov: number;
    near: number;
    far: number;
    transitionSeconds: number;
  };
  lighting: {
    skyColor: number[];
    groundColor: number[];
    ambientIntensity: number;
    lightIntensityScale: number;
    environmentIntensity: number;
    exposure: number;
    bloom: { strength: number; radius: number; threshold: number };
  };
  home: View;
  sections: Section[];
  easterEgg: Item & { reveal: string };
  dismissPlay: { targets: Target[]; hide: string };
  exitTargets: Target[];
  hiddenNodes: string[];
  screens: Screen[];
}
