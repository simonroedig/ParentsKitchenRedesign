// Messwerkzeug: zwei Punkte anklicken → Abstand. Ecken werden eingefangen,
// optional nur entlang einer Achse (waagerecht/senkrecht) gemessen.
import * as THREE from 'three';
import { CHECK_COLORS } from './annotations.js';

const SNAP = 0.03;

export class MeasureTool {
  constructor(viewer, onChange) {
    this.v = viewer;
    this.onChange = onChange;
    this.first = null;
    this.items = [];
    this.axisLock = true;
    this.markers = new THREE.Group();
    this.markers.name = 'measure-markers';
    viewer.overlay.add(this.markers);
    this.markerMat = new THREE.MeshBasicMaterial({ color: CHECK_COLORS.measure, depthTest: false, transparent: true });
    this.previewGroup = null;
    this.n = 0;
  }

  enable() {
    this.v.mode = 'measure';
    this.v.toolHandlers = {
      click: (hit) => this.click(hit),
      move: (hit) => this.move(hit),
    };
    this.v.renderer.domElement.classList.add('measuring');
    this.v.annotations.setVisible('messen', true);
  }

  disable() {
    if (this.v.mode === 'measure') this.v.mode = 'orbit';
    this.v.toolHandlers = null;
    this.v.renderer.domElement.classList.remove('measuring');
    this.cancelPending();
  }

  cancelPending() {
    this.first = null;
    this.clearPreview();
    this.clearMarkers(true);
    this.v.requestRender();
  }

  snap(hit) {
    const p = hit.point.clone();
    const obj = hit.object;
    if (obj.geometry) {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
      let best = null;
      let bd = SNAP;
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        const c = new THREE.Vector3(x, y, z);
        const d = c.distanceTo(p);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) return { p: best, snapped: true };
      // Kanten: einzelne Koordinaten einfangen
      for (const ax of ['x', 'y', 'z']) {
        for (const v of [bb.min[ax], bb.max[ax]]) if (Math.abs(p[ax] - v) < SNAP * 0.6) p[ax] = v;
      }
    }
    return { p, snapped: false };
  }

  constrain(p) {
    if (!this.axisLock || !this.first) return p;
    const d = p.clone().sub(this.first);
    const ax = Math.abs(d.x) >= Math.abs(d.y) && Math.abs(d.x) >= Math.abs(d.z) ? 'x' : Math.abs(d.y) >= Math.abs(d.z) ? 'y' : 'z';
    const out = this.first.clone();
    out[ax] = p[ax];
    return out;
  }

  marker(p, temp = false) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), this.markerMat);
    m.position.copy(p);
    m.renderOrder = 40;
    m.userData.temp = temp;
    this.markers.add(m);
    return m;
  }

  clearMarkers(tempOnly) {
    for (const m of [...this.markers.children]) {
      if (!tempOnly || m.userData.temp) {
        this.markers.remove(m);
        m.geometry.dispose();
      }
    }
  }

  clearPreview() {
    if (this.previewGroup) {
      this.v.annotations.group('messen').remove(this.previewGroup);
      this.previewGroup.traverse((o) => o.geometry?.dispose?.());
      this.previewGroup = null;
    }
  }

  click(hit) {
    if (!hit) return;
    const { p } = this.snap(hit);
    if (!this.first) {
      this.first = p;
      this.marker(p, true);
      this.v.requestRender();
      return;
    }
    const q = this.constrain(p);
    this.clearPreview();
    this.clearMarkers(true);
    const id = ++this.n;
    const a = this.first.toArray();
    const b = q.toArray();
    const g = this.v.annotations.addDim({ cat: 'messen', a, b, value: this.first.distanceTo(q), color: CHECK_COLORS.measure, status: 'messung', strong: true, label: `Messung ${id}` });
    const m1 = this.marker(this.first);
    const m2 = this.marker(q);
    this.items.push({ id, a, b, value: this.first.distanceTo(q), group: g, markers: [m1, m2] });
    this.first = null;
    this.onChange?.(this.items);
    this.v.requestRender();
  }

  move(hit) {
    if (!this.first) return;
    this.clearPreview();
    if (hit) {
      const q = this.constrain(this.snap(hit).p);
      this.previewGroup = this.v.annotations.addDim({ cat: 'messen', a: this.first.toArray(), b: q.toArray(), value: this.first.distanceTo(q), color: CHECK_COLORS.measure, status: 'messung' });
    }
    this.v.requestRender();
  }

  remove(id) {
    const i = this.items.findIndex((x) => x.id === id);
    if (i < 0) return;
    const it = this.items[i];
    this.v.annotations.group('messen').remove(it.group);
    it.group?.traverse((o) => o.geometry?.dispose?.());
    for (const m of it.markers) { this.markers.remove(m); m.geometry.dispose(); }
    this.items.splice(i, 1);
    this.onChange?.(this.items);
    this.v.requestRender();
  }

  clear() {
    for (const it of [...this.items]) this.remove(it.id);
    this.cancelPending();
  }
}
