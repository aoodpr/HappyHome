import * as THREE from 'three';
import { JOTUN, paintTint } from '../data/colours.js';
import { PHOTO } from './textures.js';

const RENDER_BASE = PHOTO.render.mean; // photo render map is neutral grey, normalised
/** Material colour that turns a photo map with average `mean` into the target colour `hex`. */
const tintTo = (hex, mean) => { const a = new THREE.Color(hex), b = new THREE.Color(mean); return new THREE.Color(a.r / b.r, a.g / b.g, a.b / b.b); };

/**
 * Warm the indirect (sky probe + hemisphere) light on a paint material. Light that reaches a
 * shaded or indoor wall has mostly bounced off warm sand / floors, so warm whites and beiges
 * shouldn't turn blue-grey just because the sky probe is blue.
 */
export function warmBounce(mat, rgb) {
  const v = rgb.map((x) => x.toFixed(3)).join(', ');
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>',
      `#include <lights_fragment_end>\n\treflectedLight.indirectDiffuse *= vec3(${v});`);
  };
  mat.customProgramCacheKey = () => 'warmBounce' + v;
  return mat;
}

/** Shared PBR material library built from the procedural textures. */
export function createMaterials(T) {
  const std = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opts });
  const tex = (t, opts = {}) => std({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), ...opts });
  // photo sets also carry a roughness map (material roughness then scales it)
  const ptex = (t, opts = {}) => std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(1, 1), ...opts });

  const M = {
    concrete: ptex(T.concrete, { color: 0xc8c4bc, roughness: 1 }),
    blinding: ptex(T.concrete, { color: 0x9a968e, roughness: 1 }),
    blocks: ptex(T.blocks, { color: tintTo(0x9a958c, PHOTO.blocks.mean), roughness: 1 }),
    plaster: tex(T.plaster, { roughness: 0.92, emissive: 0x2a2116 }),
    render: tex(T.render, { roughness: 0.9 }),
    paint: tex(T.paint, { roughness: 0.8 }),
    stone: tex(T.stone, { roughness: 0.7, normalScale: new THREE.Vector2(1, 1) }),
    texturePaint: ptex(T.render, { color: paintTint(JOTUN.exterior, RENDER_BASE), roughness: 1, normalScale: new THREE.Vector2(0.7, 0.7) }), // Jotun 1964 Sadaf
    trimStone: ptex(T.render, { color: paintTint(JOTUN.trim, RENDER_BASE), roughness: 0.9, normalScale: new THREE.Vector2(0.35, 0.35) }), // Jotun 0568 Woodsmoke
    blindBox: std({ color: 0x6d6a66, roughness: 0.7 }),
    marble: tex(T.marble, { roughness: 0.18, metalness: 0.0 }),
    porcelain: tex(T.porcelain, { roughness: 0.3 }),
    wood: tex(T.wood, { roughness: 0.45 }),
    soil: ptex(T.soil, { roughness: 1 }),
    soilDark: ptex(T.soil, { color: 0xb59a80, roughness: 1 }),
    sand: ptex(T.sand, { color: tintTo(0xc9b38f, PHOTO.sand.mean), roughness: 1 }),
    gravel: ptex(T.gravel, { roughness: 1 }),
    grass: tex(T.grass, { roughness: 1 }),
    pavers: ptex(T.pavers, { roughness: 1, color: tintTo(0xa7a5a0, PHOTO.pavers.mean) }), // grey pavers (final renders)
    asphalt: ptex(T.asphalt, { roughness: 1 }),
    plywood: tex(T.plywood, { roughness: 0.8 }),
    rebar: std({ map: T.rebar.map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 }),
    rebarSolid: std({ color: 0x6a4a3a, roughness: 0.55, metalness: 0.6 }),
    steel: std({ color: 0x8f969c, roughness: 0.45, metalness: 0.8 }),
    galvanised: std({ color: 0xb8bec4, roughness: 0.35, metalness: 0.9 }),
    yellowSteel: std({ color: 0xf2b705, roughness: 0.5, metalness: 0.3 }),
    darkSteel: std({ color: 0x2b2d30, roughness: 0.5, metalness: 0.6 }),
    rubber: std({ color: 0x1b1b1b, roughness: 0.9 }),
    alu: std({ color: 0x3a3d40, roughness: 0.35, metalness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xa9c9d8, roughness: 0.04, metalness: 0.0, transmission: 0, transparent: true, opacity: 0.32,
      envMapIntensity: 1.6, reflectivity: 0.6, side: THREE.DoubleSide, depthWrite: false,
    }),
    doorWood: ptex(T.walnut, { color: tintTo(0x6a4c38, PHOTO.walnut.mean), roughness: 0.75 }),
    doorWhite: std({ color: 0xf1ede6, roughness: 0.5 }),
    // aluminium door with a wood-grain powder coat (main entrance): wood look, satin sheen
    // entrance door + gate: dark wood-grain aluminium (owner's Instagram reference)
    woodAlu: ptex(T.walnut, { color: tintTo(0x4a3c33, PHOTO.walnut.mean), roughness: 0.6, metalness: 0.1, normalScale: new THREE.Vector2(0.3, 0.3) }),
    // interior doors: dark walnut — casing, frame and the flush panel above the door
    doorVeneer: ptex(T.walnut, { color: tintTo(0x655447, PHOTO.walnut.mean), roughness: 0.75, normalScale: new THREE.Vector2(0.5, 0.5) }),
    shutter: tex(T.slats, { color: 0xc9ccd0, roughness: 0.4, metalness: 0.6 }),
    white: std({ color: 0xf5f3ef, roughness: 0.9 }),
    // slight self-illumination stands in for bounced daylight inside rooms
    gypsum: tex(T.paint, { color: 0xfbf7f0, roughness: 0.95, emissive: 0x7a7060 }),
    membrane: std({ color: 0x3b3f45, roughness: 0.75 }),
    coolRoof: tex(T.plaster, { color: 0xf7f7f5, roughness: 0.85 }),
    polythene: std({ color: 0x5aa0d8, roughness: 0.35, transparent: true, opacity: 0.75 }),
    bitumen: std({ color: 0x1d1d1f, roughness: 0.4 }),
    conduit: std({ color: 0xff8a1f, roughness: 0.5 }),
    pipeWater: std({ color: 0x2f9e5b, roughness: 0.45 }),
    pipeDrain: std({ color: 0x9aa1a8, roughness: 0.5 }),
    ductSleeve: std({ color: 0xc0c4c8, roughness: 0.4, metalness: 0.7 }),
    tape: std({ color: 0xff4d2e, roughness: 0.6 }),
    stake: std({ color: 0xd06a2a, roughness: 0.8 }),
    hoarding: std({ color: 0x1f6f8b, roughness: 0.7 }),
    hoardingWhite: std({ color: 0xf2f2f2, roughness: 0.7 }),
    container: std({ color: 0xe7e2d6, roughness: 0.6, metalness: 0.2 }),
    toilet: std({ color: 0x2a6fd6, roughness: 0.6 }),
    waterTank: std({ color: 0x2f74b5, roughness: 0.35 }),
    tankWhite: std({ color: 0xf4f6f8, roughness: 0.4 }),
    led: new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd9a0, emissiveIntensity: 2.2 }),
    leaf: std({ color: 0x4f7f34, roughness: 0.8, side: THREE.DoubleSide }),
    leafDark: std({ color: 0x3c6a2b, roughness: 0.8, side: THREE.DoubleSide }),
    palmTrunk: std({ color: 0x8a6a48, roughness: 1 }),
    fabric: std({ color: 0xd8cbb5, roughness: 1 }),
    fabricDark: std({ color: 0x6b5b4b, roughness: 1 }),
    fabricBlue: std({ color: 0x3b5577, roughness: 1 }),
    cushion: std({ color: 0xb08a5a, roughness: 1 }),
    sanitary: std({ color: 0xf8f8f6, roughness: 0.15 }),
    counter: std({ color: 0x2c2c2e, roughness: 0.25 }),
    cabinet: std({ color: 0xe9e4dc, roughness: 0.5 }),
    rug: std({ color: 0x8a3b2f, roughness: 1 }),
    carRed: std({ color: 0x8b1c1c, roughness: 0.25, metalness: 0.6 }),
    carWhite: std({ color: 0xeeeeee, roughness: 0.25, metalness: 0.5 }),
    neighbour: std({ color: 0xd6c7ad, roughness: 0.95 }),
    neighbour2: std({ color: 0xcbbda6, roughness: 0.95 }),
    kerb: std({ color: 0xbdbab4, roughness: 0.9 }),
    lineWhite: std({ color: 0xf0f0f0, roughness: 0.8 }),
    wallTile: tex(T.wallTiles, { roughness: 0.18 }),
    garageTile: tex(T.wallTiles, { color: 0x8f8d89, roughness: 0.55 }), // 600×1200 grey porcelain, matt
    travertine: tex(T.travertine, { roughness: 0.42 }),
    travertineFloor: tex(T.travertine, { roughness: 0.38, color: 0xfff1da }),
    greyMarble: tex(T.greyMarble, { roughness: 0.16, color: 0xfff6ea }),
    neroMarble: tex(T.neroMarble, { roughness: 0.14 }),
    creamMarble: tex(T.creamMarble, { roughness: 0.16, emissive: 0x1a1510 }),
    lightOak: ptex(T.oak, { color: tintTo(0xb08a62, PHOTO.oak.mean), roughness: 0.8 }),
    walnut: ptex(T.walnut, { color: tintTo(0x6e5240, PHOTO.walnut.mean), roughness: 0.8 }),
    greige: tex(T.paint, { color: 0xe5dccd, roughness: 0.85 }),
    linenPanel: tex(T.plaster, { color: 0xe2d6c4, roughness: 0.95, normalScale: new THREE.Vector2(1.4, 1.4) }),
    navyPanel: tex(T.plaster, { color: 0x2f3a4f, roughness: 0.9 }),
    brass: std({ color: 0xc9a56a, roughness: 0.28, metalness: 0.95 }),
    covedLed: new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd9a0, emissiveIntensity: 1.6 }),
  };

  // Real-world texture repeat size (m) used when generating UVs.
  const tiles = {
    concrete: 2.5, blinding: 2.5, blocks: 2, plaster: 2.5, render: 2.5, paint: 2, stone: 2.4, texturePaint: 2, trimStone: 2,
    marble: 1.2, porcelain: 1.2, wood: 1.8, soil: 3, soilDark: 3, sand: 3, gravel: 1.5, grass: 3, pavers: 2,
    asphalt: 4, plywood: 2.44, wallTile: 1.2, garageTile: 1.2, travertine: 1.2, travertineFloor: 1.2, greyMarble: 1.2, neroMarble: 1.2, creamMarble: 1.2, lightOak: 2, walnut: 1.6, greige: 2, linenPanel: 2, navyPanel: 2, rebar: 1.2, doorWood: 1.6, woodAlu: 1.6, doorVeneer: 1.6, shutter: 1, gypsum: 2, coolRoof: 2,
  };
  for (const [k, v] of Object.entries(tiles)) M[k].userData.tile = v;
  M.fluted = flutedWalnut(T.wood.map);
  // bathroom doors: frosted (matt) glass in a slim black aluminium frame
  M.frosted = new THREE.MeshStandardMaterial({ color: 0xe9eeee, roughness: 0.6, metalness: 0, transparent: true, opacity: 0.92, envMapIntensity: 0.9 });
  // exterior paints: ground bounce from the sand keeps Sadaf / Woodsmoke warm in shade
  warmBounce(M.texturePaint, [1.12, 1.0, 0.86]);
  warmBounce(M.trimStone, [1.12, 1.0, 0.86]);
  return M;
}

/** Concrete materials whose colour shifts from wet (dark) to cured. */
export function pourMaterial(base) {
  const m = base.clone();
  m.userData.dry = base.color.clone();
  m.userData.wet = new THREE.Color(0x8f8a84);
  return m;
}

/**
 * Door-leaf face: dark walnut grain with fine vertical grooves every ~40 mm (owner's
 * reference). Mapped once across a leaf (BoxGeometry UVs), so no extra meshes per groove.
 */
function flutedWalnut(grain) {
  const W = 512, H = 1024, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.save(); g.translate(W, 0); g.rotate(Math.PI / 2); // grain runs vertically on the leaf
  try { g.drawImage(grain.image, 0, 0, H, W); } catch { g.fillStyle = '#8a6a50'; g.fillRect(0, 0, H, W); }
  g.restore();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#655447'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  const n = 20, step = W / n;
  for (let i = 0; i < n; i++) {
    const x = i * step;
    g.fillStyle = 'rgba(15,10,6,0.85)'; g.fillRect(x, 0, 3, H);           // groove shadow
    g.fillStyle = 'rgba(255,235,210,0.10)'; g.fillRect(x + 3, 0, 2, H);    // lit edge
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0 });
}
