// Begehen-Modus: in Augenhöhe durch die Küche laufen.
// Ziehen = umschauen, Tippen/Klicken auf den Boden = dorthin gehen,
// Tastatur: W/S/↑/↓ vor/zurück, A/D seitlich, ←/→ drehen, Mausrad vor/zurück.
import * as THREE from 'three';

export class WalkControls {
  constructor(viewer) {
    this.v = viewer;
    this.enabled = false;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = -0.12;
    this.eye = 1.6;
    this.radius = 0.2;
    this.obstacles = [];
    this.target = null;
    this.drag = null;
    this.pos = new THREE.Vector3();
    this._kd = (e) => this.onKey(e, true);
    this._ku = (e) => this.onKey(e, false);
    this._wheel = (e) => this.onWheel(e);
  }

  enable() {
    const R = this.v.R;
    this.enabled = true;
    const start = this.findStart(R);
    this.pos.set(start[0], this.eye, start[1]);
    const look = [0.45, 0.35];
    this.yaw = Math.atan2(-(look[0] - start[0]), -(look[1] - start[1]));
    this.pitch = -0.14;
    this.target = null;
    window.addEventListener('keydown', this._kd);
    window.addEventListener('keyup', this._ku);
    this.v.renderer.domElement.addEventListener('wheel', this._wheel, { passive: false });
    this.apply();
  }

  disable() {
    this.enabled = false;
    this.keys.clear();
    window.removeEventListener('keydown', this._kd);
    window.removeEventListener('keyup', this._ku);
    this.v.renderer.domElement.removeEventListener('wheel', this._wheel);
  }

  findStart(R) {
    const cands = [
      [R.W * 0.7, R.D * 0.72], [R.W * 0.7, R.D * 0.55], [R.W * 0.55, R.D * 0.5],
      [R.W - 0.45, R.DR - 0.3], [R.W / 2, R.depthMax + 0.9],
    ];
    for (const c of cands) if (this.free(c[0], c[1])) return c;
    return cands.at(-1);
  }

  free(x, z) {
    const R = this.v.R;
    const r = this.radius;
    if (z < R.frontZ(Math.min(Math.max(x, 0), R.W))) {
      if (x < r || x > R.W - r || z < r) return false;
    } else {
      // rechts läuft die lange Wand weiter, links beginnt hinter der Wand das Wohnzimmer
      const maxX = z < R.DR + 3.0 ? R.W - r : R.W + 2.4;
      if (x < -2.4 || x > maxX || z > R.depthMax + 4.5) return false;
      if (x < r && z < R.D + r) return false;
    }
    for (const o of this.obstacles) {
      if (x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r) return false;
    }
    return true;
  }

  onKey(e, down) {
    if (!this.enabled) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'q', 'e'].includes(k)) {
      if (down) this.keys.add(k);
      else this.keys.delete(k);
      if (k.startsWith('arrow')) e.preventDefault();
      this.target = null;
    }
    if (k === 'escape' && down) this.v.setView('uebersicht');
  }

  onWheel(e) {
    e.preventDefault();
    const step = Math.max(-0.4, Math.min(0.4, -e.deltaY * 0.0025));
    const f = this.forward();
    this.tryMove(f.x * step, f.z * step);
    this.v.requestRender();
  }

  onPointerDown(e) {
    this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch, moved: false };
    this.v.renderer.domElement.setPointerCapture?.(e.pointerId);
  }

  onPointerMove(e) {
    if (!this.drag || !(e.buttons & 1 || e.pointerType === 'touch')) return;
    const dx = e.clientX - this.drag.x;
    const dy = e.clientY - this.drag.y;
    if (Math.hypot(dx, dy) > 4) this.drag.moved = true;
    const k = e.pointerType === 'touch' ? 0.006 : 0.004;
    this.yaw = this.drag.yaw + dx * k;
    this.pitch = Math.max(-1.25, Math.min(1.1, this.drag.pitch + dy * k));
    this.apply();
    this.v.requestRender();
  }

  onPointerUp(e) {
    const d = this.drag;
    this.drag = null;
    if (!d || d.moved) return;
    const hit = this.v.raycast(e);
    if (!hit) return;
    // Ziel auf dem Boden (bei Möbeln: davor stehen bleiben)
    const p = hit.point;
    this.target = new THREE.Vector2(p.x, p.z);
  }

  forward() {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  tryMove(dx, dz) {
    const nx = this.pos.x + dx;
    const nz = this.pos.z + dz;
    let moved = false;
    if (this.free(nx, nz)) { this.pos.x = nx; this.pos.z = nz; moved = true; }
    else if (this.free(nx, this.pos.z)) { this.pos.x = nx; moved = true; }
    else if (this.free(this.pos.x, nz)) { this.pos.z = nz; moved = true; }
    this.apply();
    return moved;
  }

  update(dt) {
    if (!this.enabled) return false;
    let changed = false;
    const fast = this.keys.has('shift') ? 2 : 1;
    const sp = 1.3 * fast * dt;
    const f = this.forward();
    const r = new THREE.Vector3(-f.z, 0, f.x);
    let mx = 0;
    let mz = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) { mx += f.x; mz += f.z; }
    if (this.keys.has('s') || this.keys.has('arrowdown')) { mx -= f.x; mz -= f.z; }
    if (this.keys.has('d')) { mx += r.x; mz += r.z; }
    if (this.keys.has('a')) { mx -= r.x; mz -= r.z; }
    if (this.keys.has('arrowleft') || this.keys.has('q')) { this.yaw += 1.6 * dt; changed = true; }
    if (this.keys.has('arrowright') || this.keys.has('e')) { this.yaw -= 1.6 * dt; changed = true; }
    if (mx || mz) {
      const l = Math.hypot(mx, mz);
      this.tryMove((mx / l) * sp, (mz / l) * sp);
      changed = true;
    }
    if (this.target) {
      const dx = this.target.x - this.pos.x;
      const dz = this.target.y - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.05) this.target = null;
      else {
        const st = Math.min(dist, 1.4 * dt);
        if (!this.tryMove((dx / dist) * st, (dz / dist) * st)) this.target = null;
        changed = true;
      }
    }
    if (changed) this.apply();
    return changed;
  }

  apply() {
    const cam = this.v.persp;
    cam.position.copy(this.pos);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch, this.yaw, 0);
    cam.updateMatrixWorld();
  }
}
