// Zeichnet Maßlinien (mit Maßhilfslinien + Schrägstrichen), Beschriftungen
// und Bewegungs-/Öffnungsbereiche in 3D.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { STATUS } from '../data/room.js';
import { fmtShort, fmtLen } from '../model/format.js';

export const CHECK_COLORS = { ok: '#15803d', warn: '#b45309', bad: '#b91c1c', info: '#475569', measure: '#0e7490', select: '#c026d3' };

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/** Objekt entsorgen inkl. HTML-Beschriftungen (die bleiben sonst im DOM stehen) */
export function disposeAnnotation(obj) {
  obj.traverse((o) => {
    if (o.isCSS2DObject && o.element?.parentNode) o.element.remove();
    o.geometry?.dispose?.();
  });
}

export class Annotations {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'annotations';
    this.cats = new Map();
    this.materials = new Map();
    this.visibility = {};
    this.resolution = new THREE.Vector2(1, 1);
    this.onLabelClick = null;
  }

  group(cat) {
    if (!this.cats.has(cat)) {
      const g = new THREE.Group();
      g.name = `ann-${cat}`;
      g.visible = this.visibility[cat] ?? false;
      this.root.add(g);
      this.cats.set(cat, g);
    }
    return this.cats.get(cat);
  }

  clear(cats) {
    const list = cats || [...this.cats.keys()];
    for (const c of list) {
      const g = this.cats.get(c);
      if (!g) continue;
      for (const child of [...g.children]) {
        g.remove(child);
        disposeAnnotation(child);
      }
    }
  }

  setVisible(cat, v) {
    this.visibility[cat] = v;
    this.group(cat).visible = v;
  }

  isVisible(cat) {
    return !!this.visibility[cat];
  }

  material(color, { dashed = false, width = 1.8, opacity = 0.95, depthTest = true } = {}) {
    const key = `${color}|${dashed}|${width}|${opacity}|${depthTest}`;
    if (!this.materials.has(key)) {
      // depthTest: Maßlinien werden von Möbeln/Wänden verdeckt → sie „kleben“ an ihrem Ort
      const m = new LineMaterial({
        color, linewidth: width, transparent: true, opacity, depthTest, depthWrite: false,
        dashed, dashSize: 0.035, gapSize: 0.025, dashScale: 1, clipping: false,
      });
      m.resolution.copy(this.resolution);
      this.materials.set(key, m);
    }
    return this.materials.get(key);
  }

  setResolution(w, h) {
    this.resolution.set(w, h);
    for (const m of this.materials.values()) m.resolution.set(w, h);
  }

  /** Maßlinie. spec: {cat, a, b, dir, off, value, text, status, label, note, color, small, strong} */
  addDim(spec) {
    const a = V(spec.a);
    const b = V(spec.b);
    const len = a.distanceTo(b);
    if (len < 0.003) return null;
    const dir = V(spec.dir || [0, 0, 0]);
    if (dir.lengthSq() > 0) dir.normalize();
    const off = spec.off || 0;
    const a2 = a.clone().addScaledVector(dir, off);
    const b2 = b.clone().addScaledVector(dir, off);
    const pts = [a2, b2];
    if (off > 0.001 && !spec.noExt) {
      pts.push(a.clone().addScaledVector(dir, 0.015), a2.clone().addScaledVector(dir, 0.03));
      pts.push(b.clone().addScaledVector(dir, 0.015), b2.clone().addScaledVector(dir, 0.03));
    }
    const ld = b2.clone().sub(a2).normalize();
    let perp = spec.tick ? V(spec.tick).normalize() : dir.clone();
    if (perp.lengthSq() < 0.5 || Math.abs(perp.dot(ld)) > 0.9) {
      perp = Math.abs(ld.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    }
    perp.sub(ld.clone().multiplyScalar(perp.dot(ld))).normalize();
    const t = ld.clone().add(perp).normalize().multiplyScalar(spec.small ? 0.015 : 0.024);
    for (const p of [a2, b2]) pts.push(p.clone().sub(t), p.clone().add(t));

    const status = spec.status || 'planung';
    const color = spec.color || STATUS[status]?.color || CHECK_COLORS[status] || '#334155';
    const dashed = status === 'angenommen';
    const mat = this.material(color, { dashed, width: spec.strong ? 2.6 : 1.8 });
    const geo = new LineSegmentsGeometry();
    geo.setPositions(pts.flatMap((p) => [p.x, p.y, p.z]));
    const line = new LineSegments2(geo, mat);
    line.computeLineDistances();
    line.renderOrder = 20;
    line.raycast = () => {};
    const g = new THREE.Group();
    g.add(line);
    const dv = b.clone().sub(a);
    const ad = [Math.abs(dv.x), Math.abs(dv.y), Math.abs(dv.z)];
    g.userData.axis = ad[0] >= ad[1] && ad[0] >= ad[2] ? 'x' : ad[1] >= ad[2] ? 'y' : 'z';
    g.userData.mid = a2.clone().add(b2).multiplyScalar(0.5);
    g.userData.cat = spec.cat;

    const st = STATUS[status];
    const valueText = spec.text ?? fmtShort(spec.value ?? len);
    const text = `${st?.prefix || ''}${valueText}${st?.suffix || ''}`;
    const el = document.createElement('div');
    el.className = `dim-label s-${status}${spec.small ? ' small' : ''}${spec.strong ? ' strong' : ''}`;
    el.style.setProperty('--c', color);
    el.textContent = text;
    const tipParts = [];
    if (spec.label) tipParts.push(`${spec.label}: ${fmtLen(spec.value ?? len)}`);
    if (st) tipParts.push(`(${st.label})`);
    if (spec.note) tipParts.push(`– ${spec.note}`);
    el.title = tipParts.join(' ');
    el.dataset.tip = tipParts.join(' ');
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onLabelClick?.(spec, el);
    });
    const obj = new CSS2DObject(el);
    obj.position.copy(a2).add(b2).multiplyScalar(0.5);
    if (spec.labelShift) obj.position.add(V(spec.labelShift));
    g.add(obj);
    this.group(spec.cat || 'misc').add(g);
    return g;
  }

  /** Winkelbogen auf dem Boden. spec: {cat, center:[x,y,z], from:[x,z], to:[x,z], r, value, status, label} */
  addAngle(spec) {
    const [cx, cy, cz] = spec.center;
    const a0 = Math.atan2(spec.from[1], spec.from[0]);
    let d = Math.atan2(spec.to[1], spec.to[0]) - a0;
    while (d < 0) d += Math.PI * 2;
    const steps = 28;
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const t0 = a0 + (d * i) / steps;
      const t1 = a0 + (d * (i + 1)) / steps;
      pts.push(cx + Math.cos(t0) * spec.r, cy, cz + Math.sin(t0) * spec.r, cx + Math.cos(t1) * spec.r, cy, cz + Math.sin(t1) * spec.r);
    }
    // Schenkel
    for (const dir of [spec.from, spec.to]) pts.push(cx, cy, cz, cx + dir[0] * spec.r * 1.25, cy, cz + dir[1] * spec.r * 1.25);
    const status = spec.status || 'abgeleitet';
    const color = STATUS[status]?.color || '#334155';
    const geo = new LineSegmentsGeometry();
    geo.setPositions(pts);
    const line = new LineSegments2(geo, this.material(color, { width: 1.6 }));
    line.raycast = () => {};
    line.renderOrder = 20;
    const g = new THREE.Group();
    g.add(line);
    const am = a0 + d / 2;
    const el = document.createElement('div');
    el.className = `dim-label s-${status}`;
    el.style.setProperty('--c', color);
    el.textContent = `${STATUS[status]?.prefix || ''}${spec.value.toLocaleString('de-DE', { maximumFractionDigits: 1 })}°`;
    el.title = spec.label || '';
    el.dataset.tip = `${spec.label || 'Winkel'}: ${spec.value.toLocaleString('de-DE', { maximumFractionDigits: 1 })}°`;
    el.addEventListener('click', (e) => { e.stopPropagation(); this.onLabelClick?.(spec, el); });
    const obj = new CSS2DObject(el);
    obj.position.set(cx + Math.cos(am) * spec.r * 0.62, cy, cz + Math.sin(am) * spec.r * 0.62);
    g.add(obj);
    g.userData.axis = 'none';
    g.userData.mid = new THREE.Vector3(cx, cy, cz);
    this.group(spec.cat || 'raum').add(g);
    return g;
  }

  addLabel(spec) {
    const el = document.createElement('div');
    el.className = `room-label ${spec.kind || ''}`;
    el.textContent = spec.text;
    const obj = new CSS2DObject(el);
    obj.position.set(...spec.pos);
    obj.userData.mid = obj.position.clone();
    this.group(spec.cat || 'beschriftung').add(obj);
    return obj;
  }

  addZone(z, cat = 'zonen') {
    const color = new THREE.Color(z.color || '#2563eb');
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
    let geo;
    let outline = [];
    if (z.type === 'rect') {
      const w = z.maxX - z.minX;
      const d = z.maxZ - z.minZ;
      geo = new THREE.PlaneGeometry(w, d);
      geo.rotateX(-Math.PI / 2);
      geo.translate((z.minX + z.maxX) / 2, z.y, (z.minZ + z.maxZ) / 2);
      outline = [
        [z.minX, z.minZ], [z.maxX, z.minZ], [z.maxX, z.minZ], [z.maxX, z.maxZ],
        [z.maxX, z.maxZ], [z.minX, z.maxZ], [z.minX, z.maxZ], [z.minX, z.minZ],
      ];
    } else {
      geo = new THREE.CircleGeometry(z.r, 32, -z.a1, z.a1 - z.a0);
      geo.rotateX(-Math.PI / 2);
      geo.translate(z.cx, z.y, z.cz);
      const steps = 24;
      for (let i = 0; i < steps; i++) {
        const t0 = z.a0 + ((z.a1 - z.a0) * i) / steps;
        const t1 = z.a0 + ((z.a1 - z.a0) * (i + 1)) / steps;
        outline.push([z.cx + Math.cos(t0) * z.r, z.cz + Math.sin(t0) * z.r], [z.cx + Math.cos(t1) * z.r, z.cz + Math.sin(t1) * z.r]);
      }
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 5;
    mesh.raycast = () => {};
    const g = new THREE.Group();
    g.add(mesh);
    g.userData.mid = z.type === 'rect'
      ? new THREE.Vector3((z.minX + z.maxX) / 2, z.y, (z.minZ + z.maxZ) / 2)
      : new THREE.Vector3(z.cx, z.y, z.cz);
    const lg = new LineSegmentsGeometry();
    lg.setPositions(outline.flatMap(([x, zz]) => [x, z.y + 0.001, zz]));
    const line = new LineSegments2(lg, this.material(`#${color.getHexString()}`, { dashed: true, width: 1.4, opacity: 0.8 }));
    line.computeLineDistances();
    line.raycast = () => {};
    g.add(line);
    if (z.label) {
      const el = document.createElement('div');
      el.className = 'zone-label';
      el.style.setProperty('--c', `#${color.getHexString()}`);
      el.textContent = z.label;
      const obj = new CSS2DObject(el);
      if (z.type === 'rect') obj.position.set((z.minX + z.maxX) / 2, z.y + 0.01, (z.minZ + z.maxZ) / 2);
      else {
        const am = (z.a0 + z.a1) / 2;
        obj.position.set(z.cx + Math.cos(am) * z.r * 0.6, z.y + 0.01, z.cz + Math.sin(am) * z.r * 0.6);
      }
      g.add(obj);
    }
    this.group(cat).add(g);
    return g;
  }

  /** Rot schraffierter Unsicherheitsbereich auf einer Wand */
  addUncertainty({ x0, x1, y0, y1, z = 0.004, label }, cat = 'fenster') {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < 0.003 || h < 0.003) return;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(220,38,38,0.22)';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(185,28,28,0.85)';
    g.lineWidth = 5;
    for (let i = -64; i < 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 64);
      g.lineTo(i + 64, 0);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(w / 0.08, h / 0.08);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    mesh.userData.mid = mesh.position.clone();
    mesh.userData.axis = 'none';
    mesh.renderOrder = 6;
    mesh.raycast = () => {};
    const grp = this.group(cat);
    grp.add(mesh);
    if (label) {
      const el = document.createElement('div');
      el.className = 'dim-label s-konflikt';
      el.style.setProperty('--c', STATUS.konflikt.color);
      el.textContent = label;
      const obj = new CSS2DObject(el);
      obj.position.set((x0 + x1) / 2, y1 + 0.06, z);
      mesh.add(obj);
      obj.position.set(0, h / 2 + 0.06, 0);
    }
  }
}
