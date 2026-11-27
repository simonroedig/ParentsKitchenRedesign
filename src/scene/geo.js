// Kleine Geometrie-Helfer
import * as THREE from 'three';

/** Box-UVs in Metern skalieren (für kachelbare Texturen) */
function worldUV(geo, w, h, d) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * dims[f][0], uv.getY(idx) * dims[f][1]);
    }
  }
  uv.needsUpdate = true;
}

export function box(w, h, d, mat, x = 0, y = 0, z = 0, { shadow = true } = {}) {
  const geo = new THREE.BoxGeometry(Math.max(w, 1e-4), Math.max(h, 1e-4), Math.max(d, 1e-4));
  if (mat?.map && mat.map.wrapS === THREE.RepeatWrapping) worldUV(geo, w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

/** Box aus Min/Max-Koordinaten */
export function boxMM(x0, x1, y0, y1, z0, z1, mat, opts) {
  return box(
    Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), mat,
    (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, opts,
  );
}

export function cyl(rTop, rBottom, h, mat, x, y, z, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Zylinder zwischen zwei Punkten */
export function rod(a, b, r, mat, seg = 10) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  return m;
}

export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}

/** Polygon [[x,z],...] → THREE.Shape (x, z) */
export function shapeFromPoly(poly, holes = []) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, z))));
  return shape;
}

/** Waagerechte Platte aus Polygon (Oberkante = top) */
export function slabFromPoly(poly, holes, thickness, top, mat) {
  const geo = new THREE.ExtrudeGeometry(shapeFromPoly(poly, holes), {
    depth: thickness, bevelEnabled: false, curveSegments: 6,
  });
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = top;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
