import * as THREE from "three";
import { buildShape, type ShapeName, type Shape } from "./shapes";

const vertex = /* glsl */ `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aRoleFrom;
attribute float aRoleTo;
attribute float aSeed;
uniform float uT, uTime, uSize, uMotion;
uniform vec2 uMouse;
uniform vec3 uC0, uC1, uC2;
varying vec3 vCol;
varying float vFade;

vec3 roleColour(float k) { return k < .5 ? uC0 : k < 1.5 ? uC1 : uC2; }

void main() {
  float d = clamp(uT * 1.6 - aSeed * .6, 0., 1.);
  d = d * d * (3. - 2. * d);
  vec3 p = mix(aFrom, aTo, d);
  float transit = sin(d * 3.14159);
  p += transit * .55 * vec3(sin(aSeed * 40. + uTime), cos(aSeed * 31.), sin(aSeed * 17.));
  p += uMotion * .035 * vec3(sin(uTime * .8 + aSeed * 20.), cos(uTime * .7 + aSeed * 13.), 0.);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vec4 clip = projectionMatrix * mv;
  vec2 dir = clip.xy / clip.w - uMouse;
  float push = smoothstep(.22, 0., length(dir)) * .07 * uMotion;
  clip.xy += normalize(dir + 1e-5) * push * clip.w;
  gl_Position = clip;
  gl_PointSize = uSize / -mv.z;
  vCol = mix(roleColour(aRoleFrom), roleColour(aRoleTo), d);
  vFade = clamp(1.25 - (-mv.z - 7.) * .18, .35, 1.);
}`;

const fragment = /* glsl */ `
varying vec3 vCol;
varying float vFade;
uniform float uOpacity;
void main() {
  float r = length(gl_PointCoord - .5);
  if (r > .5) discard;
  gl_FragColor = vec4(vCol, smoothstep(.5, .32, r) * vFade * uOpacity);
}`;

export type Palette = { neutral: string; accent: string; signal: string };

export class Scene {
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  private scene = new THREE.Scene();
  private group = new THREE.Group();
  private geometry = new THREE.BufferGeometry();
  private material: THREE.ShaderMaterial;
  private shapes = new Map<ShapeName, Shape>();
  private current: ShapeName = "clusters";
  private morphStart = -1;
  private drag = { active: false, x: 0, y: 0, rx: 0.25, ry: -0.5, vx: 0, vy: 0 };
  private offset = new THREE.Vector2();
  private scale = 0.92;
  private clock = new THREE.Timer();
  private reduced: boolean;

  constructor(private canvas: HTMLCanvasElement, private count: number, palette: Palette) {
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.camera.position.set(0, 0, 9.5);
    const first = this.shape("clusters");
    const seeds = new Float32Array(count).map(() => Math.random());
    this.geometry.setAttribute("position", new THREE.BufferAttribute(first.pos.slice(), 3));
    this.geometry.setAttribute("aFrom", new THREE.BufferAttribute(first.pos.slice(), 3));
    this.geometry.setAttribute("aTo", new THREE.BufferAttribute(first.pos.slice(), 3));
    this.geometry.setAttribute("aRoleFrom", new THREE.BufferAttribute(first.role.slice(), 1));
    this.geometry.setAttribute("aRoleTo", new THREE.BufferAttribute(first.role.slice(), 1));
    this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
      uniforms: {
        uT: { value: 1 }, uTime: { value: 0 }, uSize: { value: 30 }, uMotion: { value: this.reduced ? 0 : 1 },
        uMouse: { value: new THREE.Vector2(9, 9) }, uOpacity: { value: 1 },
        uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      },
    });
    this.setPalette(palette);
    const points = new THREE.Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.group.add(points);
    this.scene.add(this.group);
    this.bindPointer();
    addEventListener("resize", () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  setPalette(p: Palette) {
    const u = this.material.uniforms;
    u.uC0.value.set(p.neutral); u.uC1.value.set(p.accent); u.uC2.value.set(p.signal);
  }

  /** Where the scene sits in the viewport, in world units. */
  setOffset(x: number, y: number) { this.offset.set(x, y); }

  setScale(s: number) { this.scale = s; }

  morphTo(name: ShapeName) {
    if (name === this.current) return;
    const target = this.shape(name);
    const a = this.geometry.attributes;
    // Start from wherever the points are now, so quick scrolling never jumps.
    const t = this.reduced ? 1 : this.progress();
    const from = a.aFrom.array as Float32Array, to = a.aTo.array as Float32Array;
    const seeds = a.aSeed.array as Float32Array;
    const roleFrom = a.aRoleFrom.array as Float32Array, roleTo = a.aRoleTo.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      let d = Math.min(1, Math.max(0, t * 1.6 - seeds[i] * 0.6));
      d = d * d * (3 - 2 * d);
      for (let k = 0; k < 3; k++) from[i * 3 + k] += (to[i * 3 + k] - from[i * 3 + k]) * d;
      roleFrom[i] = d > 0.5 ? roleTo[i] : roleFrom[i];
    }
    to.set(target.pos); roleTo.set(target.role);
    for (const k of ["aFrom", "aTo", "aRoleFrom", "aRoleTo"]) a[k].needsUpdate = true;
    this.current = name;
    this.morphStart = this.clock.getElapsed();
    this.material.uniforms.uT.value = this.reduced ? 1 : 0;
  }

  private progress() {
    return this.morphStart < 0 ? 1 : Math.min(1, (this.clock.getElapsed() - this.morphStart) / 1.8);
  }

  private shape(name: ShapeName) {
    if (!this.shapes.has(name)) this.shapes.set(name, buildShape(name, this.count));
    return this.shapes.get(name)!;
  }

  private bindPointer() {
    const m = this.material.uniforms.uMouse.value as THREE.Vector2;
    addEventListener("pointermove", (e) => {
      m.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      if (!this.drag.active) return;
      this.drag.vy = (e.clientX - this.drag.x) * 0.006;
      this.drag.vx = (e.clientY - this.drag.y) * 0.004;
      this.drag.ry += this.drag.vy; this.drag.rx += this.drag.vx;
      this.drag.x = e.clientX; this.drag.y = e.clientY;
    });
    // Drag anywhere that is not text, a link or a button.
    addEventListener("pointerdown", (e) => {
      const el = e.target as HTMLElement;
      if (e.pointerType !== "mouse" || el.closest("a,button,p,h1,h2,h3,li,dd,dt,figcaption,.panel")) return;
      this.drag.active = true; this.drag.x = e.clientX; this.drag.y = e.clientY;
      document.body.classList.add("dragging");
    });
    addEventListener("pointerup", () => { this.drag.active = false; document.body.classList.remove("dragging"); });
    document.addEventListener("pointerleave", () => m.set(9, 9));
  }

  private resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.material.uniforms.uSize.value = 34 * Math.min(devicePixelRatio, 2) * Math.min(1.25, Math.max(.75, h / 900));
  }

  private frame() {
    if (document.hidden) return;
    this.clock.update();
    const time = this.clock.getElapsed(), u = this.material.uniforms;
    u.uTime.value = time;
    u.uT.value = this.reduced ? 1 : this.progress();
    const d = this.drag;
    if (!d.active) {
      d.vy *= 0.94; d.vx *= 0.94;
      d.ry += d.vy + (this.reduced ? 0 : 0.0014);
      d.rx += d.vx + (0.25 - d.rx) * 0.02;
    }
    d.rx = Math.max(-0.9, Math.min(0.9, d.rx));
    this.group.rotation.set(d.rx, d.ry, 0);
    this.group.position.x += (this.offset.x - this.group.position.x) * 0.06;
    this.group.position.y += (this.offset.y - this.group.position.y) * 0.06;
    this.group.scale.setScalar(this.group.scale.x + (this.scale - this.group.scale.x) * 0.06);
    this.renderer.render(this.scene, this.camera);
  }
}
