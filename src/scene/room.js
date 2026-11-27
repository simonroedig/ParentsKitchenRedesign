// Raum: Boden, Wände (mit Fenster, Nische, Tür), Decke, Heizkörper …
import * as THREE from 'three';
import { boxMM } from './geo.js';

export const WALL_T = { back: 0.30, left: 0.275 };
/** So weit läuft die rechte (lange) Wand sichtbar ins Esszimmer weiter */
export const RIGHT_WALL_EXT = 3.0;

export function leftWallThickness(R) {
  return R.values.leftWallThickness || WALL_T.left;
}

/** Außenwand mit tiefer Fensternische: mind. Nischentiefe + Rahmen */
export function backWallThickness(R) {
  return Math.max(WALL_T.back, R.win.reveal + 0.13);
}

export function rightWallThickness(R) {
  return Math.max(0.175, R.right.niche.depth + 0.115);
}

export function buildRoom(R, RM) {
  const root = new THREE.Group();
  root.name = 'room';
  const { W, D, DR, H, win } = R;
  const TB = backWallThickness(R);
  const TL = leftWallThickness(R);
  const TR = rightWallThickness(R);

  const walls = {
    back: new THREE.Group(),
    left: new THREE.Group(),
    right: new THREE.Group(),
  };
  for (const [k, g] of Object.entries(walls)) {
    g.name = `wall-${k}`;
    g.userData.wall = k;
    root.add(g);
  }

  // ---------- Boden: Esszimmer (dunkler) + Küche (heller) mit Übergangsleiste ----------
  const fx0 = -3.5;
  const fx1 = W + 3.5;
  const fz0 = -TB - 0.2;
  const fz1 = Math.max(D, DR) + 6;
  const floorGeo = new THREE.PlaneGeometry(fx1 - fx0, fz1 - fz0);
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate((fx0 + fx1) / 2, 0, (fz0 + fz1) / 2);
  const pos = floorGeo.attributes.position;
  const uv = floorGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), -pos.getZ(i));
  const floor = new THREE.Mesh(floorGeo, RM.floorDining);
  floor.receiveShadow = true;
  floor.name = 'floor';
  floor.userData.pick = { kind: 'floor', title: 'Boden Esszimmer' };
  root.add(floor);

  // Küchenboden bis zur schrägen Kante (Shape in x/−z, dann flach gelegt)
  const kShape = new THREE.Shape([
    new THREE.Vector2(-0.01, 0.01), new THREE.Vector2(W + 0.01, 0.01),
    new THREE.Vector2(W + 0.01, -DR), new THREE.Vector2(-0.01, -D),
  ]);
  const kGeo = new THREE.ShapeGeometry(kShape);
  kGeo.rotateX(-Math.PI / 2);
  const kitchenFloor = new THREE.Mesh(kGeo, RM.floor);
  kitchenFloor.position.y = 0.002;
  kitchenFloor.receiveShadow = true;
  kitchenFloor.userData.pick = { kind: 'floor', title: 'Boden Küche' };
  root.add(kitchenFloor);
  // Übergangsleiste entlang der schrägen Vorderkante
  const strip = new THREE.Mesh(new THREE.BoxGeometry(R.front.len, 0.005, 0.03), RM.strip);
  strip.position.set(W / 2, 0.0035, (D + DR) / 2);
  strip.rotation.y = -R.front.alpha;
  strip.receiveShadow = true;
  strip.userData.pick = { kind: 'floor', title: 'Übergangsleiste Küche / Esszimmer' };
  root.add(strip);

  // ---------- Rückwand mit Fensteröffnung ----------
  const shape = new THREE.Shape();
  shape.moveTo(-TL, 0);
  shape.lineTo(W + TR, 0);
  shape.lineTo(W + TR, H);
  shape.lineTo(-TL, H);
  shape.lineTo(-TL, 0);
  const wx0 = Math.max(0.01, win.x0);
  const wx1 = Math.min(W - 0.01, win.x1);
  const wy0 = Math.max(0.05, win.y0);
  const wy1 = Math.min(H - 0.02, win.y1);
  const hasWindow = wx1 - wx0 > 0.1 && wy1 - wy0 > 0.1;
  if (hasWindow) {
    const hole = new THREE.Path();
    hole.moveTo(wx0, wy0);
    hole.lineTo(wx1, wy0);
    hole.lineTo(wx1, wy1);
    hole.lineTo(wx0, wy1);
    hole.lineTo(wx0, wy0);
    shape.holes.push(hole);
  }
  const backGeo = new THREE.ExtrudeGeometry(shape, { depth: TB, bevelEnabled: false });
  const back = new THREE.Mesh(backGeo, RM.wall);
  back.position.z = -TB;
  back.castShadow = true;
  back.receiveShadow = true;
  back.userData.pick = { kind: 'wall', title: 'Rückwand', wall: 'back' };
  walls.back.add(back);

  if (hasWindow) {
    const rev = Math.min(R.win.reveal, TB - 0.06);
    const fz = -rev + 0.04; // Innenkante Fensterrahmen (Glas liegt bei −Nischentiefe)
    const fd = 0.075;
    const f = 0.065;
    const wf = new THREE.Group();
    wf.userData.pick = { kind: 'window', title: 'Fenster' };
    const fm = RM.windowFrame;
    wf.add(boxMM(wx0, wx0 + f, wy0, wy1, fz - fd, fz, fm));
    wf.add(boxMM(wx1 - f, wx1, wy0, wy1, fz - fd, fz, fm));
    wf.add(boxMM(wx0, wx1, wy0, wy0 + f, fz - fd, fz, fm));
    wf.add(boxMM(wx0, wx1, wy1 - f, wy1, fz - fd, fz, fm));
    const twoSash = wx1 - wx0 > 0.9;
    const cx = (wx0 + wx1) / 2;
    const panes = [];
    if (twoSash) {
      wf.add(boxMM(cx - 0.05, cx + 0.05, wy0, wy1, fz - fd, fz, fm));
      panes.push([wx0 + f, cx - 0.05], [cx + 0.05, wx1 - f]);
    } else {
      panes.push([wx0 + f, wx1 - f]);
    }
    for (const [a, b] of panes) {
      // Flügelrahmen
      const sf = 0.045;
      wf.add(boxMM(a, a + sf, wy0 + f, wy1 - f, fz - fd + 0.01, fz + 0.005, fm));
      wf.add(boxMM(b - sf, b, wy0 + f, wy1 - f, fz - fd + 0.01, fz + 0.005, fm));
      wf.add(boxMM(a, b, wy0 + f, wy0 + f + sf, fz - fd + 0.01, fz + 0.005, fm));
      wf.add(boxMM(a, b, wy1 - f - sf, wy1 - f, fz - fd + 0.01, fz + 0.005, fm));
      const glass = boxMM(a + sf, b - sf, wy0 + f + sf, wy1 - f - sf, fz - 0.045, fz - 0.035, RM.glass, { shadow: false });
      glass.castShadow = false;
      wf.add(glass);
    }
    // Griffe
    const gy = (wy0 + wy1) / 2;
    if (twoSash) {
      wf.add(boxMM(cx - 0.085, cx - 0.07, gy - 0.07, gy + 0.03, fz + 0.005, fz + 0.03, RM.windowFrame));
    }
    // Fensterbank innen
    wf.add(boxMM(wx0 - 0.02, wx1 + 0.02, wy0 - 0.02, wy0, fz, 0.02, RM.sill));
    walls.back.add(wf);
  }

  // ---------- Linke Wand ----------
  const left = boxMM(-TL, 0, 0, H, -TB, D, RM.wall);
  left.userData.pick = { kind: 'wall', title: 'Linke Wand', wall: 'left' };
  walls.left.add(left);

  // ---------- Rechte Wand (Segmente) ----------
  const n = R.right.niche;
  const door = R.right.door;
  const nd = Math.max(0, n.depth);
  const segs = [];
  const z = (v) => Math.max(-TB, Math.min(DR + RIGHT_WALL_EXT, v));
  segs.push([z(-TB), z(n.z0)]);
  segs.push([z(n.z1), z(door.z0)]);
  segs.push([z(door.z1), DR + RIGHT_WALL_EXT]); // lange Wand läuft ins Esszimmer weiter
  for (const [a, b] of segs) {
    if (b - a > 0.002) {
      const m = boxMM(W, W + TR, 0, H, a, b, RM.wall);
      m.userData.pick = { kind: 'wall', title: 'Rechte Wand', wall: 'right' };
      walls.right.add(m);
    }
  }
  // Nische
  if (n.z1 > n.z0) {
    if (nd > 0.001) {
      walls.right.add(boxMM(W + nd, W + TR, 0, H, n.z0, n.z1, RM.wall));
      if (n.height < H - 0.005) walls.right.add(boxMM(W, W + nd, n.height, H, n.z0, n.z1, RM.wall));
    } else {
      walls.right.add(boxMM(W, W + TR, 0, H, n.z0, n.z1, RM.wall));
    }
  }
  // Tür zur Speisekammer: Durchgang (lichte Maße) + 8 cm Rahmen links, rechts, oben
  if (door.z1 > door.z0) {
    const dh = door.h;
    const fw = door.frame;
    walls.right.add(boxMM(W, W + TR, dh, H, door.z0, door.z1, RM.wall));
    const dg = new THREE.Group();
    dg.userData.pick = { kind: 'door', title: `Tür zur Speisekammer (Durchgang ${Math.round(door.w * 1000) / 10} × ${Math.round(dh * 100)} cm)` };
    const fm = RM.doorFrame;
    const j = 0.02;
    // Zarge in der Laibung
    dg.add(boxMM(W, W + TR, 0, dh, door.z0, door.z0 + j, fm));
    dg.add(boxMM(W, W + TR, 0, dh, door.z1 - j, door.z1, fm));
    dg.add(boxMM(W, W + TR, dh - j, dh, door.z0, door.z1, fm));
    // Rahmen (Bekleidung) auf der Küchenseite
    dg.add(boxMM(W - 0.014, W, 0, dh + fw, door.frameZ0, door.z0, fm));
    dg.add(boxMM(W - 0.014, W, 0, dh + fw, door.z1, door.frameZ1, fm));
    dg.add(boxMM(W - 0.014, W, dh, dh + fw, door.frameZ0, door.frameZ1, fm));
    // Türblatt (angenommen: öffnet in die Speisekammer)
    dg.add(boxMM(W + 0.03, W + 0.07, 0.01, dh - j - 0.003, door.z0 + j + 0.002, door.z1 - j - 0.002, RM.door));
    // Drücker
    const hz = door.z1 - j - 0.08;
    dg.add(boxMM(W - 0.005, W + 0.03, 1.02, 1.08, hz - 0.02, hz + 0.02, RM.steel));
    dg.add(boxMM(W - 0.03, W - 0.005, 1.04, 1.06, hz - 0.13, hz + 0.02, RM.steel));
    walls.right.add(dg);
  }

  // ---------- Heizkörper + Regal (gehören zur rechten Wand) ----------
  const interior = new THREE.Group();
  interior.name = 'interior';
  walls.right.add(interior);
  const rad = R.right.radiator;
  if (R.right.rest.len > 0.15) {
    const rg = new THREE.Group();
    rg.userData.pick = { kind: 'radiator', title: 'Heizkörper (Maße angenommen)' };
    const rm = boxMM(W - rad.depth, W - 0.03, rad.y0, rad.y1, rad.z0, rad.z1, RM.radiator);
    rg.add(rm);
    rg.add(boxMM(W - 0.03, W - 0.005, rad.y0 + 0.05, rad.y0 + 0.08, rad.z0 + 0.04, rad.z0 + 0.07, RM.steel));
    interior.add(rg);
    const sh = R.right.shelf;
    const sg = new THREE.Group();
    sg.userData.pick = { kind: 'shelf', title: 'Flaches Wandregal (Bestand, Maße angenommen)' };
    const sz0 = Math.max(R.right.rest.z0 + 0.03, sh.z0);
    const sz1 = Math.min(DR - 0.02, sh.z1);
    if (sz1 - sz0 > 0.1) {
      sg.add(boxMM(W - sh.depth, W, sh.y - 0.022, sh.y, sz0, sz1, RM.shelf));
      // Bilder auf dem Regal
      const pics = [[0.26, 0.2], [0.18, 0.24]];
      let zz = sz0 + 0.05;
      for (const [pw, ph] of pics) {
        if (zz + pw > sz1) break;
        sg.add(boxMM(W - 0.05, W - 0.025, sh.y, sh.y + ph, zz, zz + pw, RM.pictureFrame));
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.03, ph - 0.03), RM.picture);
        pic.position.set(W - 0.051, sh.y + ph / 2, zz + pw / 2);
        pic.rotation.y = -Math.PI / 2;
        sg.add(pic);
        zz += pw + 0.06;
      }
    }
    interior.add(sg);
  }

  // ---------- Decke (nur von unten sichtbar – von oben automatisch unsichtbar) ----------
  const ceilGeo = new THREE.PlaneGeometry(W + TL + TR + 7, fz1 + TB);
  ceilGeo.rotateX(Math.PI / 2);
  const ceiling = new THREE.Mesh(ceilGeo, RM.ceiling);
  ceiling.position.set((W + TR - TL) / 2, H, (-TB + fz1) / 2);
  ceiling.receiveShadow = true;
  ceiling.name = 'ceiling';
  root.add(ceiling);

  // ---------- Außenansicht: Bild direkt hinter der Außenwand ----------
  // liegt komplett hinter der Wand → nur durchs Fenster sichtbar, nie „daneben“
  const sx0 = Math.max(-TL + 0.02, win.x0 - 0.7);
  const sx1 = Math.min(W + TR - 0.02, win.x1 + 0.7);
  const sy0 = Math.max(0.02, win.y0 - 0.55);
  const sy1 = Math.min(H - 0.02, win.y1 + 0.6);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(sx1 - sx0, sy1 - sy0), RM.sky);
  sky.position.set((sx0 + sx1) / 2, (sy0 + sy1) / 2, -TB - 0.02);
  sky.name = 'sky';
  sky.raycast = () => {};
  root.add(sky);

  // Wand-Silhouetten (wenn Wand ausgeblendet ist)
  const ghosts = {};
  for (const [k, g] of Object.entries(walls)) {
    const bb = new THREE.Box3().setFromObject(g);
    const size = bb.getSize(new THREE.Vector3());
    const c = bb.getCenter(new THREE.Vector3());
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)),
      new THREE.LineBasicMaterial({ color: 0x8a847b, transparent: true, opacity: 0.55 }),
    );
    edges.position.copy(c);
    edges.visible = false;
    edges.raycast = () => {};
    root.add(edges);
    ghosts[k] = edges;
  }

  // Eigene Material-Kopien je Wand, damit sie beim Ausblenden weich verblassen können
  const fadeMats = {};
  for (const [k, g] of Object.entries(walls)) {
    const cache = new Map();
    g.traverse((o) => {
      if (!o.isMesh) return;
      if (!cache.has(o.material)) {
        const m = o.material.clone();
        m.userData.baseOpacity = m.opacity;
        m.userData.baseTransparent = m.transparent;
        cache.set(o.material, m);
      }
      o.material = cache.get(o.material);
    });
    fadeMats[k] = [...cache.values()];
  }

  return { root, walls, ghosts, floor, ceiling, sky, interior, fadeMats, thickness: { TB, TL, TR } };
}

/** Schnittflächen (Grundriss): dunkle Wandquerschnitte auf Schnitthöhe */
export function buildPlanCaps(R, cutY) {
  const g = new THREE.Group();
  g.name = 'plancaps';
  const mat = new THREE.MeshBasicMaterial({ color: 0x4b4640 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x7fb4d6 });
  const { W, D, DR, win } = R;
  const TB = backWallThickness(R);
  const TL = leftWallThickness(R);
  const TR = rightWallThickness(R);
  const y = cutY - 0.003; // knapp unter der Schnittebene (sonst flimmert es)
  const t = 0.004;
  const slab = (x0, x1, z0, z1, m = mat) => {
    if (x1 - x0 < 0.001 || z1 - z0 < 0.001) return;
    const b = boxMM(x0, x1, y - t, y, z0, z1, m, { shadow: false });
    b.castShadow = false;
    b.receiveShadow = false;
    g.add(b);
  };
  // Rückwand
  if (y > win.y0 && y < win.y1) {
    slab(-TL, win.x0, -TB, 0);
    slab(win.x1, W + TR, -TB, 0);
    slab(win.x0, win.x1, -R.win.reveal - 0.015, -R.win.reveal + 0.015, glassMat);
  } else slab(-TL, W + TR, -TB, 0);
  // links
  slab(-TL, 0, 0, D);
  // rechts
  const n = R.right.niche;
  const door = R.right.door;
  slab(W, W + TR, 0, n.z0);
  slab(W + Math.max(0, n.depth), W + TR, n.z0, n.z1);
  if (y > n.height) slab(W, W + n.depth, n.z0, n.z1);
  slab(W, W + TR, n.z1, door.z0);
  if (y > door.h) slab(W, W + TR, door.z0, door.z1);
  else slab(W + 0.03, W + 0.07, door.z0 + 0.03, door.z1 - 0.03, new THREE.MeshBasicMaterial({ color: 0x9b958c }));
  slab(W, W + TR, door.z1, DR + RIGHT_WALL_EXT);
  g.traverse((o) => { o.raycast = () => {}; o.renderOrder = 2; });
  return g;
}
