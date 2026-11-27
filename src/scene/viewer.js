// Der 3D-Viewer: Renderer, Kameras, Licht, Ansichten, Auswahl, Fotomodus.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { Annotations, CHECK_COLORS } from './annotations.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const VIEWS = {
  uebersicht: { label: 'Übersicht', type: 'persp' },
  vorne: { label: 'Vom Esszimmer', type: 'persp' },
  foto: { label: 'Foto-Perspektive', type: 'persp' },
  grundriss: { label: 'Grundriss', type: 'ortho' },
  rueckwand: { label: 'Ansicht Fensterwand', type: 'ortho' },
  links: { label: 'Ansicht linke Wand', type: 'ortho' },
  rechts: { label: 'Ansicht rechte Wand', type: 'ortho' },
  begehen: { label: 'Begehen', type: 'walk' },
};

export class Viewer {
  constructor(host) {
    this.host = host;
    this.R = null;
    this.dirty = true;
    this.quality = 'standard';
    this.wallMode = 'auto';
    this.viewName = 'uebersicht';
    this.listeners = {};
    this.clipPlane = null;
    this.wallFade = { back: 1, left: 1, right: 1 };
    this.wallTarget = { back: 1, left: 1, right: 1 };
    this.occ = { t: 0, pending: false };

    RectAreaLightUniformsLib.init();

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = 'gl-canvas';
    host.appendChild(renderer.domElement);
    this.renderer = renderer;

    const labels = new CSS2DRenderer();
    labels.domElement.className = 'label-layer';
    host.appendChild(labels.domElement);
    this.labelRenderer = labels;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e8e5df');
    this.scene = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();

    // Kameras
    this.persp = new THREE.PerspectiveCamera(45, 1, 0.03, 100);
    this.ortho = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 100);
    this.camera = this.persp;

    this.controlsP = new OrbitControls(this.persp, renderer.domElement);
    this.controlsP.enableDamping = true;
    this.controlsP.dampingFactor = 0.09;
    this.controlsP.maxPolarAngle = Math.PI * 0.495;
    this.controlsP.minDistance = 0.3;
    this.controlsP.maxDistance = 14;
    this.controlsP.screenSpacePanning = true;
    this.controlsO = new OrbitControls(this.ortho, renderer.domElement);
    this.controlsO.enableDamping = true;
    this.controlsO.dampingFactor = 0.12;
    this.controlsO.minZoom = 0.4;
    this.controlsO.maxZoom = 8;
    this.controlsO.screenSpacePanning = true;
    this.controlsO.enabled = false;
    this.controls = this.controlsP;
    // links = drehen, Mitte (gedrückt halten) = verschieben, rechts = verschieben, Rad = zoomen
    for (const c of [this.controlsP, this.controlsO]) {
      c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    }
    renderer.domElement.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    for (const c of [this.controlsP, this.controlsO]) {
      c.addEventListener('start', () => { this.tween = null; this.emit('interact'); });
      c.addEventListener('change', () => { this.dirty = true; });
    }

    // Licht
    this.hemi = new THREE.HemisphereLight('#fffaf0', '#b9b2a6', 0.35);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight('#fff1db', 3.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -3.5;
    sun.shadow.camera.right = 3.5;
    sun.shadow.camera.top = 3.5;
    sun.shadow.camera.bottom = -3.5;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 16;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    scene.add(sun);
    scene.add(sun.target);
    this.sun = sun;
    this.ceilingLights = [];
    for (let i = 0; i < 2; i++) {
      const p = new THREE.PointLight('#ffe8c8', 2.2, 5.5, 1.6);
      scene.add(p);
      this.ceilingLights.push(p);
    }

    // Gruppen
    this.world = new THREE.Group();
    scene.add(this.world);
    this.annotations = new Annotations();
    scene.add(this.annotations.root);
    this.overlay = new THREE.Group();
    this.overlay.name = 'overlay';
    scene.add(this.overlay);
    this.room = null;
    this.furniture = null;
    this.planCaps = null;

    // Composer (Fotomodus)
    this.composer = null;

    // Auswahl / Picking
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.downPos = null;
    this.mode = 'orbit'; // orbit | measure | walk
    this.toolHandlers = null;
    this.selection = null;
    const el = renderer.domElement;
    el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    el.addEventListener('pointerup', (e) => this.onPointerUp(e));
    el.addEventListener('pointermove', (e) => this.onPointerMove(e));

    this.timer = new THREE.Timer();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
    renderer.setAnimationLoop(() => this.tick());
  }

  on(evt, fn) {
    (this.listeners[evt] ||= []).push(fn);
  }

  emit(evt, ...args) {
    for (const fn of this.listeners[evt] || []) fn(...args);
  }

  requestRender() {
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Szene setzen
  // -------------------------------------------------------------------------
  setRoom(R, roomObj) {
    this.R = R;
    if (this.room) {
      this.world.remove(this.room.root);
      this.room.root.traverse((o) => o.geometry?.dispose?.());
    }
    this.room = roomObj;
    this.world.add(roomObj.root);
    // Licht ausrichten
    const { W, D, H } = R;
    this.sun.position.set(W / 2 + 1.6, 4.6, -3.6);
    this.sun.target.position.set(W / 2 - 0.2, 0.6, D * 0.55);
    this.ceilingLights[0].position.set(W / 2, H - 0.15, D * 0.3);
    this.ceilingLights[1].position.set(W / 2, H - 0.15, D * 0.75);
    this.updateOrthoFrustum();
    // beim (Neu-)Aufbau keine Blende-Animation
    this.updateWallTargets();
    Object.assign(this.wallFade, this.wallTarget);
    this.applyWallVisibility();
    this.dirty = true;
  }

  setFurniture(f) {
    if (this.furniture) {
      this.world.remove(this.furniture.root);
      this.furniture.root.traverse((o) => o.geometry?.dispose?.());
    }
    this.furniture = f;
    this.world.add(f.root);
    this.clearSelection();
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.labelRenderer.setSize(w, h);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.updateOrthoFrustum();
    const pr = this.renderer.getPixelRatio();
    this.annotations.setResolution(w * pr, h * pr);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    this.dirty = true;
  }

  updateOrthoFrustum(view = this.viewName, aspectOverride = null) {
    if (!this.R) return;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const aspect = aspectOverride || w / h;
    const { W, H } = this.R;
    const D = this.R.depthMax;
    let sx;
    let sy;
    if (view === 'grundriss') { sx = W + 1.6; sy = D + 1.9; }
    else if (view === 'links' || view === 'rechts') { sx = D + 1.3; sy = H + 0.9; }
    else { sx = W + 1.3; sy = H + 0.9; }
    let halfH = sy / 2;
    let halfW = halfH * aspect;
    if (halfW < sx / 2) { halfW = sx / 2; halfH = halfW / aspect; }
    Object.assign(this.ortho, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
    this.ortho.updateProjectionMatrix();
  }

  setQuality(q) {
    this.quality = q;
    if (q === 'foto' && !this.composer) this.initComposer();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'foto' ? 2 : 1.75));
    this.resize();
    this.dirty = true;
  }

  initComposer() {
    const r = this.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(this.scene, this.persp);
    this.gtao = new GTAOPass(this.scene, this.persp, size.x, size.y);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.blendIntensity = 0.85;
    this.gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 16 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.gtao);
    this.composer.addPass(new OutputPass());
  }

  /** Maße ausblenden, die in der aktuellen Ansicht keinen Sinn ergeben */
  filterAnnotations() {
    const view = this.viewName;
    const axis = { grundriss: 'y', rueckwand: 'z', links: 'x', rechts: 'x' }[view] || null;
    const plane = this.clipPlane;
    const plan = view === 'grundriss';
    const cut = plan && plane ? plane.constant : null;
    for (const cat of this.annotations.root.children) {
      if (!cat.visible) continue;
      const catName = cat.name.replace('ann-', '');
      for (const g of cat.children) {
        let vis = true;
        if (axis && g.userData.axis === axis) vis = false;
        const mid = g.userData.mid;
        if (vis && mid && plane) {
          if (plan) vis = catName === 'raum' || mid.y <= cut + 0.05;
          else vis = plane.distanceToPoint(mid) > -0.03;
        }
        g.visible = vis;
      }
    }
  }

  render() {
    this.updateWallTargets();
    this.applyWallVisibility();
    this.filterAnnotations();
    if (this.quality !== 'foto') {
      if (performance.now() - this.occ.t > 140) this.updateOcclusion();
      else this.occ.pending = true;
    }
    this.scene.environmentIntensity = this.camera === this.ortho ? 0.38 : 0.5;
    const foto = this.quality === 'foto' && this.camera === this.persp && this.composer;
    this.renderer.clippingPlanes = this.clipPlane ? [this.clipPlane] : [];
    // Fotomodus: ohne Maße, mit weichen Kontaktschatten (GTAO)
    this.annotations.root.visible = this.quality !== 'foto';
    this.overlay.visible = this.quality !== 'foto';
    if (foto) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }

  tick() {
    this.timer.update();
    const raw = this.timer.getDelta();
    const dt = Math.min(0.05, raw);
    if (this.tween) {
      this.stepTween(Math.min(0.12, raw));
      this.dirty = true;
    }
    if (this.mode === 'walk' && this.walk) {
      if (this.walk.update(dt)) this.dirty = true;
    } else if (this.controls.enabled && this.controls.update()) {
      this.dirty = true;
    }
    if (this.stepWallFade(Math.min(0.1, raw))) this.dirty = true;
    // nach dem Bewegen die Verdeckung der Beschriftungen nachziehen
    if (!this.dirty && this.occ.pending && performance.now() - this.occ.t > 140) this.dirty = true;
    if (this.dirty) {
      this.dirty = false;
      this.render();
    }
  }

  /** Welche Wände sollen sichtbar sein? (mit Hysterese, damit nichts flackert) */
  updateWallTargets() {
    if (!this.room || !this.R) return;
    const p = this.camera.position;
    const W = this.R.W;
    const out = { back: -p.z, left: -p.x, right: p.x - W }; // > 0: Kamera außerhalb der Wand
    for (const k of ['back', 'left', 'right']) {
      let t = this.wallTarget[k];
      if (this.wallMode === 'hide') t = 0;
      else if (this.wallMode === 'show') t = 1;
      else if (out[k] > 0.3) t = 0;
      else if (out[k] < 0.05) t = 1;
      this.wallTarget[k] = t;
    }
  }

  /** Wände weich ein-/ausblenden; gibt true zurück, solange sich etwas bewegt */
  stepWallFade(dt) {
    let moving = false;
    for (const k of ['back', 'left', 'right']) {
      const f = this.wallFade[k];
      const t = this.wallTarget[k];
      if (Math.abs(f - t) > 0.001) {
        const step = dt / 0.35;
        this.wallFade[k] = f < t ? Math.min(t, f + step) : Math.max(t, f - step);
        moving = true;
      }
    }
    return moving;
  }

  applyWallVisibility() {
    if (!this.room || !this.R) return;
    for (const k of ['back', 'left', 'right']) {
      const f = this.wallFade[k];
      this.room.walls[k].visible = f > 0.01;
      for (const m of this.room.fadeMats?.[k] || []) {
        const transparent = f < 0.999 || m.userData.baseTransparent;
        if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true; }
        m.opacity = (m.userData.baseOpacity ?? 1) * f;
        m.depthWrite = !m.userData.baseTransparent && f > 0.6;
      }
      this.room.ghosts[k].visible = f < 0.5 && this.wallMode !== 'show';
      this.room.ghosts[k].material.opacity = 0.55 * (1 - f);
    }
    // Decke ist einseitig: von oben automatisch unsichtbar, von unten sichtbar – kein Umschalten nötig
    this.room.ceiling.visible = this.showCeiling !== false;
  }

  /** Beschriftungen ausblenden, die hinter Möbeln/Wänden liegen (damit sie nicht „schweben“) */
  updateOcclusion() {
    this.occ.t = performance.now();
    this.occ.pending = false;
    const cam = this.camera;
    const ortho = cam === this.ortho;
    const viewDir = new THREE.Vector3();
    cam.getWorldDirection(viewDir);
    const p = new THREE.Vector3();
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const rc = this.occRaycaster || (this.occRaycaster = new THREE.Raycaster());
    const plane = this.clipPlane;
    const visibleChain = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
    const blocks = (h) => {
      if (!visibleChain(h.object)) return false;
      const m = h.object.material;
      if (m && m.transparent && m.opacity < 0.5) return false;
      if (plane && plane.distanceToPoint(h.point) < -0.001) return false;
      return true;
    };
    this.annotations.root.traverse((o) => {
      if (!o.isCSS2DObject) return;
      if (!visibleChain(o)) return;
      o.getWorldPosition(p);
      let dist;
      if (ortho) {
        origin.copy(p).addScaledVector(viewDir, -40);
        dir.copy(viewDir);
        dist = 40;
      } else {
        origin.copy(cam.position);
        dir.copy(p).sub(origin);
        dist = dir.length();
        dir.normalize();
      }
      rc.set(origin, dir);
      rc.near = 0;
      rc.far = Math.max(0, dist - 0.04);
      const hits = rc.intersectObject(this.world, true);
      o.element.classList.toggle('occluded', hits.some(blocks));
    });
  }

  setWallMode(m) {
    this.wallMode = m;
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Ansichten
  // -------------------------------------------------------------------------
  viewPreset(name) {
    const { W, H } = this.R;
    const D = this.R.depthMax; // vordere Raumkante (rechts, schräg)
    const Dm = (this.R.D + this.R.DR) / 2;
    switch (name) {
      case 'vorne':
        return { pos: [W / 2 + 0.15, 1.62, D + 2.7], target: [W / 2, 1.12, 0.7], fov: 50 };
      case 'foto':
        return { pos: [W - 0.5, 1.68, D + 2.1], target: [W * 0.33, 1.0, Dm * 0.3], fov: 52 };
      case 'grundriss':
        return { pos: [W / 2, 14, D / 2 + 0.3 + 0.0001], target: [W / 2, 0, D / 2 + 0.3], ortho: true, clip: 'plan' };
      case 'rueckwand':
        return { pos: [W / 2, H / 2, 12], target: [W / 2, H / 2, 0], ortho: true, clip: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.95) };
      case 'links':
        return { pos: [12, H / 2, D / 2], target: [0, H / 2, D / 2], ortho: true, clip: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.95) };
      case 'rechts':
        return { pos: [W - 12, H / 2, D / 2], target: [W, H / 2, D / 2], ortho: true, clip: new THREE.Plane(new THREE.Vector3(1, 0, 0), -(W - 0.95)) };
      case 'uebersicht':
      default:
        return { pos: [W * 0.86, 4.0, D + 3.4], target: [W * 0.47, 0.62, Dm * 0.52], fov: 42 };
    }
  }

  setView(name, { animate = true } = {}) {
    if (!this.R) return;
    if (this.mode === 'walk' && name !== 'begehen') this.exitWalk();
    if (name === 'begehen') {
      this.viewName = name;
      this.enterWalk();
      this.emit('view', name);
      return;
    }
    const v = this.viewPreset(name);
    this.viewName = name;
    this.tween = null;
    this.setPlanCaps(null);
    if (v.ortho) {
      this.camera = this.ortho;
      this.controls.enabled = false;
      this.controls = this.controlsO;
      this.controls.enabled = true;
      this.ortho.position.set(...v.pos);
      this.ortho.zoom = 1;
      this.updateOrthoFrustum(name);
      this.controlsO.target.set(...v.target);
      this.controlsO.enableRotate = name !== 'grundriss';
      // im Grundriss verschiebt auch die linke Maustaste
      this.controlsO.mouseButtons.LEFT = name === 'grundriss' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      this.ortho.lookAt(...v.target);
      this.controlsO.update();
      if (v.clip === 'plan') {
        const cut = this.planCutHeight();
        this.clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), cut);
        this.setPlanCaps(cut);
      } else {
        this.clipPlane = v.clip || null;
      }
    } else {
      this.clipPlane = null;
      const wasOrtho = this.camera !== this.persp;
      this.camera = this.persp;
      this.controls.enabled = false;
      this.controls = this.controlsP;
      this.controls.enabled = true;
      if (v.fov) { this.persp.fov = v.fov; this.persp.updateProjectionMatrix(); }
      if (animate && !wasOrtho) this.animateTo(v.pos, v.target);
      else {
        this.persp.position.set(...v.pos);
        this.controlsP.target.set(...v.target);
        this.controlsP.update();
      }
    }
    this.dirty = true;
    this.emit('view', name);
  }

  planCutHeight() {
    const R = this.R;
    const ub = this.layoutP ? this.layoutP.upperBottom : 1.45;
    if (ub > R.win.y0 + 0.02) return (R.win.y0 + ub) / 2;
    return Math.min(R.win.y1 - 0.05, R.win.y0 + 0.08);
  }

  setPlanCaps(cut) {
    if (this.planCaps) {
      this.overlay.remove(this.planCaps);
      this.planCaps.traverse((o) => o.geometry?.dispose?.());
      this.planCaps = null;
    }
    if (cut != null && this.planCapsBuilder) {
      this.planCaps = this.planCapsBuilder(cut);
      this.overlay.add(this.planCaps);
    }
  }

  refreshPlanCaps() {
    if (this.viewName === 'grundriss') {
      const cut = this.planCutHeight();
      this.clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), cut);
      this.setPlanCaps(cut);
    }
  }

  animateTo(pos, target, dur = 0.85) {
    this.tween = {
      t: 0, dur,
      p0: this.persp.position.clone(), p1: new THREE.Vector3(...pos),
      t0: this.controlsP.target.clone(), t1: new THREE.Vector3(...target),
    };
  }

  stepTween(dt) {
    const tw = this.tween;
    tw.t = Math.min(1, tw.t + dt / tw.dur);
    const k = ease(tw.t);
    this.persp.position.lerpVectors(tw.p0, tw.p1, k);
    this.controlsP.target.lerpVectors(tw.t0, tw.t1, k);
    this.controlsP.update();
    if (tw.t >= 1) this.tween = null;
  }

  /** Kamera auf ein Objekt (Box3) fokussieren */
  focusBox(box) {
    if (this.camera !== this.persp) this.setView('uebersicht', { animate: false });
    if (this.mode === 'walk') this.exitWalk();
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const r = Math.max(0.45, size.length() * 0.75);
    const dir = this.persp.position.clone().sub(this.controlsP.target);
    dir.y = Math.max(dir.y, 0.35 * dir.length());
    dir.normalize();
    const pos = c.clone().addScaledVector(dir, r * 2.0);
    pos.y = Math.max(pos.y, 0.4);
    this.animateTo(pos.toArray(), c.toArray());
  }

  // -------------------------------------------------------------------------
  // Begehen
  // -------------------------------------------------------------------------
  enterWalk() {
    if (!this.walk) return;
    this.clipPlane = null;
    this.setPlanCaps(null);
    this.camera = this.persp;
    this.controls.enabled = false;
    this.controls = this.controlsP;
    this.persp.fov = 62;
    this.persp.updateProjectionMatrix();
    this.mode = 'walk';
    this.walk.enable();
    this.dirty = true;
  }

  exitWalk() {
    if (this.mode !== 'walk') return;
    this.walk.disable();
    this.mode = 'orbit';
    this.controlsP.enabled = true;
    this.persp.fov = 45;
    this.persp.updateProjectionMatrix();
    const dir = new THREE.Vector3();
    this.persp.getWorldDirection(dir);
    this.controlsP.target.copy(this.persp.position).addScaledVector(dir, 1.5);
    this.controlsP.update();
    this.emit('walkend');
  }

  // -------------------------------------------------------------------------
  // Picking
  // -------------------------------------------------------------------------
  setPointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  }

  raycast(e, { includeOverlay = false } = {}) {
    this.setPointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [this.world];
    if (includeOverlay) targets.push(this.overlay);
    const hits = this.raycaster.intersectObjects(targets, true);
    return hits.find((h) => {
      if (!h.object.visible) return false;
      let o = h.object;
      while (o) { if (!o.visible) return false; o = o.parent; }
      if (this.clipPlane && this.clipPlane.distanceToPoint(h.point) < 0) return false;
      if (h.object.material?.transparent && h.object.material.opacity < 0.3) return false;
      return true;
    });
  }

  onPointerDown(e) {
    this.downPos = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (this.mode === 'walk') this.walk?.onPointerDown(e);
  }

  onPointerMove(e) {
    if (this.mode === 'walk') { this.walk?.onPointerMove(e); return; }
    if (this.mode === 'measure' && this.toolHandlers?.move) {
      const hit = this.raycast(e);
      this.toolHandlers.move(hit, e);
    }
  }

  onPointerUp(e) {
    const d = this.downPos;
    this.downPos = null;
    if (this.mode === 'walk') { this.walk?.onPointerUp(e, d); return; }
    if (!d) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved > 5) return;
    const hit = this.raycast(e);
    if (this.mode === 'measure' && this.toolHandlers?.click) {
      this.toolHandlers.click(hit, e);
      return;
    }
    if (!hit) { this.clearSelection(); this.emit('pick', null); return; }
    let o = hit.object;
    while (o && !o.userData.pick) o = o.parent;
    const pick = o?.userData.pick;
    if (!pick || pick.kind === 'floor' || pick.kind === 'wall') {
      this.clearSelection();
      this.emit('pick', null);
      return;
    }
    this.select(o);
    this.emit('pick', { object: o, pick, point: hit.point });
  }

  select(obj) {
    this.clearSelection();
    const box = new THREE.Box3().setFromObject(obj);
    const min = box.min;
    const max = box.max;
    const c = [
      [min.x, min.y, min.z], [max.x, min.y, min.z], [max.x, min.y, max.z], [min.x, min.y, max.z],
      [min.x, max.y, min.z], [max.x, max.y, min.z], [max.x, max.y, max.z], [min.x, max.y, max.z],
    ];
    const e = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    const geo = new LineSegmentsGeometry();
    geo.setPositions(e.flatMap(([a, b]) => [...c[a], ...c[b]]));
    const line = new LineSegments2(geo, this.annotations.material(CHECK_COLORS.select, { width: 2.4, depthTest: false }));
    line.renderOrder = 30;
    line.raycast = () => {};
    this.overlay.add(line);
    this.selection = { obj, box, line };
    this.dirty = true;
    return box;
  }

  clearSelection() {
    if (this.selection) {
      this.overlay.remove(this.selection.line);
      this.selection.line.geometry.dispose();
      this.selection = null;
    }
    this.annotations.clear(['auswahl']);
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Foto
  // -------------------------------------------------------------------------
  async screenshot({ width = 2400, height = 1500 } = {}) {
    const r = this.renderer;
    const prevPR = r.getPixelRatio();
    const prevQ = this.quality;
    if (!this.composer) this.initComposer();
    this.quality = 'foto';
    r.setPixelRatio(1);
    r.setSize(width, height, false);
    this.persp.aspect = width / height;
    this.persp.updateProjectionMatrix();
    if (this.camera === this.ortho) this.updateOrthoFrustum(this.viewName, width / height);
    this.composer.setPixelRatio(1);
    this.composer.setSize(width, height);
    this.annotations.setResolution(width, height);
    this.render();
    const blob = await new Promise((res) => r.domElement.toBlob(res, 'image/png'));
    this.quality = prevQ;
    r.setPixelRatio(prevPR);
    this.resize();
    this.render();
    return blob;
  }
}
