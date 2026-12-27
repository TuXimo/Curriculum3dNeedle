import * as THREE from 'three';

// Evaluate in 3D direction space so the dust lanes cross cube edges seamlessly.
const clouds = /* glsl */ `
  varying vec3 direction;

  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f*f*(3.0-2.0*f);
    vec3 x = vec3(1,0,0), y = x.zxy, z = x.yzx;
    return mix(
      mix(mix(hash(i), hash(i+x), f.x), mix(hash(i+y), hash(i+x+y), f.x), f.y),
      mix(mix(hash(i+z), hash(i+z+x), f.x), mix(hash(i+z+y), hash(i+z+x+y), f.x), f.y),
      f.z) - 0.5;
  }

  float dust(vec3 p) {
    float sum = 0.0, gain = 0.55;
    for(int i = 0; i < 7; i++) {
      sum += gain * noise(p);
      gain *= 0.61;
      p = p.yzx * 2.08 + vec3(11.7, 5.2, 3.1);
    }
    return sum;
  }

  void main() {
    vec3 d = normalize(direction);
    float warp = dust(d * 3.6);
    float detail = dust(d * 13.0 + warp * 2.1);
    float latitude = dot(d, normalize(vec3(-0.18, 1.0, -0.31))) + 0.31 * warp;
    float band = exp(-22.0 * latitude * latitude);
    float ridge = latitude + 0.14 * detail;
    float core = exp(-140.0 * ridge * ridge);
    float veil = smoothstep(-0.18, 0.36, detail + warp * 0.7);
    float lane = dust(d * 30.0 + detail * 2.3);
    vec3 gas = mix(vec3(0.012, 0.14, 0.25), vec3(0.14, 0.036, 0.32),
                   smoothstep(-0.45, 0.45, d.z + warp));
    vec3 sky = vec3(0.0006, 0.0011, 0.008) + vec3(0.002, 0.006, 0.033) * band;
    sky += gas * band * (0.12 + core) * veil * (0.38 + lane);
    sky += vec3(0.11, 0.19, 0.31) * core * pow(veil, 3.0) * max(0.0, lane + 0.12);
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createSky(renderer: THREE.WebGLRenderer, scene: THREE.Scene, time: { value: number }): void {
  // Bake once; the animated scene only pays for a cubemap lookup.
  const size = Math.min(window.innerWidth, window.innerHeight) < 600 ? 512 : 768;
  const target = new THREE.WebGLCubeRenderTarget(size, { colorSpace: THREE.SRGBColorSpace });
  const camera = new THREE.CubeCamera(0.1, 5, target);
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: clouds,
  }));
  const sky = new THREE.Scene();
  sky.add(box);
  camera.update(renderer, sky);
  box.geometry.dispose();
  box.material.dispose();
  scene.background = target.texture;

  // Render stars separately to keep tiny points sharp at any camera angle.
  const positions = [];
  const magnitudes = [];
  let seed = 1093;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 14500; i++) {
    const y = random() * 2 - 1;
    const r = Math.sqrt(1 - y * y);
    const angle = random() * 2 * Math.PI;
    positions.push(r * Math.cos(angle), y, r * Math.sin(angle));
    magnitudes.push(random(), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('star', new THREE.Float32BufferAttribute(magnitudes, 2));

  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { time, pixelRatio: { value: renderer.getPixelRatio() } },
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec2 star;
      uniform float pixelRatio;
      varying vec2 light;
      void main() {
        vec3 ray = mat3(viewMatrix) * position;
        gl_Position = (projectionMatrix * vec4(ray, 1.0)).xyww;
        light = vec2(pow(star.x, 12.0), star.y);
        gl_PointSize = (4.0 + 14.0 * light.x) * pixelRatio;
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 light;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = dot(p,p);
        float pulse = 1.0 + 0.14 * sin(time * (0.7 + light.y) + light.y * 100.0);
        vec3 tint = mix(vec3(0.38,0.63,1.0), vec3(1.0,0.84,0.7), light.y);
        float intensity = (0.12 + 1.7 * light.x) * pulse;
        float glow = exp(-d * mix(64.0, 240.0, sqrt(light.x))) + light.x * 0.06 * exp(-d * 26.0);
        glow += smoothstep(0.81, 1.0, light.x) * 0.25 * exp(-min(abs(p.x),abs(p.y)) * 46.0 - d * 14.0);
        gl_FragColor = vec4(tint * intensity * glow, 1.0);
      }
    `,
  }));
  stars.frustumCulled = false;
  stars.raycast = () => {};
  stars.renderOrder = -1;
  scene.add(stars);
}
