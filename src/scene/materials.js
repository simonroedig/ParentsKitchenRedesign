// Materialien für Raum und Möbel (je Farbschema).
import * as THREE from 'three';
import { STYLES } from '../data/styles.js';
import { woodTexture, stoneTexture, tileTexture, hobTexture, skyTexture, radiatorTexture, pictureTexture } from './textures.js';

const WOOD = {
  oak: '#b98b5d',
  walnut: '#6b4a33',
  beech: '#d3ab7f',
};

function std(color, rough = 0.7, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

function woodMat(base, rough = 0.6, seed = 3, tile = 0.8) {
  const map = woodTexture(base, seed);
  map.repeat.set(1 / tile, 1 / tile);
  const m = std('#ffffff', rough, 0, { map });
  m.userData.tile = tile;
  return m;
}

/** Raum-Materialien (unabhängig vom Farbschema) */
export function createRoomMaterials() {
  // Küche: helle Fliese
  const floorMap = tileTexture('#e3dfd8', '#c7c0b5');
  floorMap.repeat.set(1 / 0.6, 1 / 0.6);
  // Esszimmer: dunklerer Boden (Farbe/Material noch offen)
  const diningMap = tileTexture('#9c8c77', '#857660', 23);
  diningMap.repeat.set(1 / 0.6, 1 / 0.6);
  return {
    wall: std('#ebe6dd', 0.92, 0, { side: THREE.DoubleSide }),
    wallCut: std('#8d877e', 0.95),
    floor: std('#ffffff', 0.6, 0, { map: floorMap }),
    floorDining: std('#ffffff', 0.66, 0, { map: diningMap }),
    strip: std('#b9b6b0', 0.35, 0.85),
    ceiling: std('#f7f6f3', 0.95),
    windowFrame: std('#f6f6f4', 0.45),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#cfe3ee', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.18,
      envMapIntensity: 1.2, depthWrite: false,
    }),
    sill: std('#e8e4dd', 0.35),
    door: std('#f4f3f0', 0.5),
    doorFrame: std('#f0efec', 0.5),
    steel: std('#c9ccd0', 0.32, 1.0),
    radiator: std('#ffffff', 0.5, 0, { map: radiatorTexture() }),
    shelf: std('#ece9e3', 0.6),
    pictureFrame: std('#2d2a26', 0.6),
    picture: new THREE.MeshStandardMaterial({ map: pictureTexture(4), roughness: 0.8 }),
    sky: new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: true }),
    dark: std('#141414', 0.9),
  };
}

/** Möbel-Materialien für ein Farbschema */
export function createFurnitureMaterials(styleId) {
  const s = STYLES[styleId] || STYLES.salbei;
  const isWood = (v) => v === 'beech' || v === 'oak' || v === 'walnut';
  const frontMat = (v, seed) => (isWood(v) ? woodMat(WOOD[v], s.frontRough, seed, 0.9) : std(v, s.frontRough));

  let worktop;
  if (s.worktop.type === 'wood') {
    worktop = woodMat(s.worktop.color, s.worktop.rough, 21, 1.2);
    // Maserung längs der Platte: Textur drehen
    worktop.map.rotation = Math.PI / 2;
  } else {
    const map = stoneTexture(s.worktop.color, s.worktop.speck);
    map.repeat.set(1 / 0.7, 1 / 0.7);
    worktop = std('#ffffff', s.worktop.rough, 0, { map });
  }

  const accent = woodMat(WOOD[s.accent] || WOOD.oak, 0.55, 9, 0.9);
  const backsplash = s.backsplash === 'worktop' ? worktop : std(s.backsplash, 0.4);

  const fridgeColor = { steel: '#c3c6c9', white: '#f3f3f1', black: '#26282a' }[s.fridge] || '#c3c6c9';

  return {
    style: s,
    front: frontMat(s.front, 5),
    upper: frontMat(s.upper, 6),
    tall: frontMat(s.tall, 7),
    carcass: std('#e9e7e2', 0.75),
    plinth: isWood(s.plinth) ? woodMat(WOOD[s.plinth], 0.65, 8, 0.9) : std(s.plinth, 0.8),
    gola: std(s.gola, 0.55, 0.3),
    worktop,
    backsplash,
    accent,
    handle: std('#c8cbcf', 0.3, 1.0),
    blackGlass: new THREE.MeshPhysicalMaterial({ color: '#0b0c0d', roughness: 0.22, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.7 }),
    ovenWindow: new THREE.MeshPhysicalMaterial({ color: '#1d2023', roughness: 0.15, metalness: 0.2, clearcoat: 1 }),
    applianceSteel: std('#b9bcbf', 0.35, 0.9),
    display: new THREE.MeshStandardMaterial({ color: '#0b0c0d', emissive: '#7fd0ff', emissiveIntensity: 0.6, roughness: 0.4 }),
    hobDowndraft: new THREE.MeshPhysicalMaterial({ map: hobTexture('downdraft'), roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.6 }),
    hobCeran: new THREE.MeshPhysicalMaterial({ map: hobTexture('ceran'), roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.6 }),
    sink: s.sink === 'steel' ? std('#c4c7ca', 0.28, 1.0, { side: THREE.BackSide }) : std(s.sink, 0.55, 0.05, { side: THREE.BackSide }),
    sinkTop: s.sink === 'steel' ? std('#c4c7ca', 0.28, 1.0) : std(s.sink, 0.55, 0.05),
    faucet: std(s.faucet, 0.3, 0.9),
    fridge: std(fridgeColor, s.fridge === 'white' ? 0.4 : 0.32, s.fridge === 'white' ? 0 : 0.85),
    fridgeGap: std('#1a1a1a', 0.8),
    stoolSeat: s.accent ? accent : std('#3b3b3b', 0.6),
    stoolMetal: std('#1c1c1c', 0.45, 0.6),
    ledStrip: new THREE.MeshStandardMaterial({ color: '#fff6e5', emissive: '#fff1d6', emissiveIntensity: 2.0 }),
    hood: std('#c9ccd0', 0.35, 0.9),
    deco: {
      board: woodMat(WOOD.oak, 0.6, 13, 0.6),
      ceramicWhite: std('#f4f2ee', 0.35),
      ceramicDark: std('#3a3a38', 0.5),
      plant: std('#4f7a3f', 0.8),
      pot: std('#c97f5a', 0.85),
      fruit: std('#e0a23a', 0.55),
      fruit2: std('#b8382f', 0.5),
      metal: std('#2a2a2a', 0.4, 0.7),
    },
  };
}

export function disposeMaterials(M) {
  const seen = new Set();
  const visit = (o) => {
    if (!o || seen.has(o)) return;
    seen.add(o);
    if (o.isMaterial) {
      for (const k of ['map', 'normalMap', 'roughnessMap']) o[k]?.dispose?.();
      o.dispose();
    } else if (typeof o === 'object') {
      for (const v of Object.values(o)) if (v && typeof v === 'object') visit(v);
    }
  };
  visit(M);
}
