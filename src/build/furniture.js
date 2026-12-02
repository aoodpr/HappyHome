import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LEVEL, ROOMS, WALLS_GF, WALLS_FF, toScene } from '../data/building.js';
import * as PR from './props.js';
import { stagger } from '../core/timeline.js';

/*
 * Interior furnishing. Layouts follow the furniture drawn on the floor
 * plans (sheets 3–4). Realistic pieces are CC0 models from Poly Haven
 * (public/models, optimised with gltf-transform); built-in items such as
 * beds, wardrobes, kitchens and bathrooms are procedural (props.js).
 *
 * Placement: [x, y] in plan millimetres, rot in degrees where 0 means the
 * front of the piece faces +Y on the plan (towards the road), 90 faces +X.
 */

const FFL = [LEVEL.gf, LEVEL.ff];
const CEIL = [3.3, 3.2];
const MODELS = [
  'armchair_01', 'chandelier_01', 'coffeetable_01', 'ottoman_01', 'sofa_01', 'sofa_02', 'sofa_03',
  'coffee_table_round_01', 'dining_chair_02', 'modern_arm_chair_01', 'modern_ceiling_lamp_01',
  'modern_coffee_table_01', 'modern_wooden_cabinet', 'outdoor_table_chair_set_01', 'potted_plant_01',
  'potted_plant_02', 'potted_plant_04', 'ceramic_vase_01', 'mid_century_lounge_chair', 'side_table_01',
];

// item helpers -----------------------------------------------------------
const G = (m, x, y, rot = 0, o = {}) => ({ m, x, y, rot, ...o }); // GLB model
const F = (fn, x, y, rot = 0, o = {}) => ({ fn, x, y, rot, ...o }); // procedural factory
const CH = (x, y) => ({ m: 'chandelier_01', x, y, rot: 0, ceiling: true });

const LAYOUTS = {
  /* ---------------- ground floor ---------------- */
  // OFFICE (interior design pkg, pages 8–9): marble desk, velvet tub chairs, black shelving wall
  'gf-femaleMajlis': [
    F(() => PR.rugStyled(3.0, 2.4, 'cream'), 4660, 2700),
    F(() => PR.shelving(3.0, 2.7), 4660, 420, 0),
    F(() => PR.officeDesk(), 4660, 1950, 0),
    G('mid_century_lounge_chair', 3950, 3300, 180),
    G('mid_century_lounge_chair', 5370, 3300, 180),
    F(() => PR.marbleTable(0.5, 0.5, 0.5), 4660, 4150),
    // TV + media unit on the south wall under the split AC (owner's mark-up)
    G('modern_wooden_cabinet', 4300, 5250, 180, { sx: 0.8 }),
    F(() => PR.tvWall(1.4), 4300, 5460, 180, { h: 1.25 }),
    F(() => PR.artwork(1.2, 1.5, 3), 2197, 2900, 90, { h: 1.5 }),
    G('potted_plant_01', 2550, 5100, 0), // clear of the office door swing
  ],
  // MAJLIS (pages 5–7): cream curved sofas + long taupe sofa, caramel cushions,
  // white-marble / brass coffee tables, brass ring chandelier, cream floral rug
  'gf-maleMajlis': [
    F(() => PR.rugStyled(3.6, 4.6, 'cream'), 4560, 15200),
    F(() => PR.modernSofa(3.0, { color: 'taupe', pillows: 5 }), 2650, 15200, 90),
    F(() => PR.modernSofa(2.4, { curved: true }), 3800, 12700, 0),
    F(() => PR.modernSofa(2.4, { curved: true }), 3800, 17650, 180),
    F(() => PR.modernSofa(2.4, { curved: true }), 6650, 15200, -90),
    F(() => PR.marbleTable(1.3, 0.8), 4500, 14650),
    F(() => PR.marbleTable(0.9, 0.7, 0.45), 4600, 15800),
    G('ceramic_vase_01', 4400, 14650, 0, { h: 0.38 }),
    F(() => PR.ringChandelier(0.65), 4600, 15200, 0, { ceiling: true }),
    G('potted_plant_01', 5600, 17850, 0),
    G('potted_plant_02', 6800, 12650, 0),
  ],
  // DINING (page 4): white marble table, brown leather chairs, globe pendant cluster, grey rug
  'gf-dining': [
    // owner: table on the right (east) half, so the lift landing door on the left is clear from the
    // hall; 0.95 m kept free at the east end for the kitchen slider
    F(() => PR.rugStyled(2.6, 2.2, 'grey'), 9700, 4000),
    F(() => PR.diningTable(1.8, 0.95), 9700, 4000),
    G('dining_chair_02', 9250, 3330, 0, { tint: 0x7a4a30 }),
    G('dining_chair_02', 10150, 3330, 0, { tint: 0x7a4a30 }),
    G('dining_chair_02', 9250, 4670, 180, { tint: 0x7a4a30 }),
    G('dining_chair_02', 10150, 4670, 180, { tint: 0x7a4a30 }),
    F(() => PR.globePendants(4, 1.0), 9700, 4000, 0, { ceiling: true }),
    G('potted_plant_04', 9700, 4000, 0, { h: 0.77 }),
  ],
  'gf-hall': [
    G('potted_plant_01', 9750, 5700, 0), // corner, clear of the garden slider (SD1)
  ],
  // LIVING (pages 2–3): walnut TV wall with linear fireplace, cream sofa,
  // brown velvet tub chairs, marble coffee table, cream rug
  'gf-living': [
    F(() => PR.rugStyled(4.2, 3.2, 'cream'), 11300, 11950),
    F(() => PR.modernSofa(3.2, { pillows: 4 }), 11300, 10150, 0),
    G('mid_century_lounge_chair', 9650, 12200, 90),
    G('mid_century_lounge_chair', 12950, 12200, -90),
    F(() => PR.marbleTable(1.4, 0.85), 11300, 11950),
    G('potted_plant_04', 11200, 11950, 0, { h: 0.38 }),
    F(() => PR.linearFireplace(1.8), 11300, 14800, 180),
    F(() => PR.tvWall(1.9), 11300, 14940, 180, { h: 1.3 }),
    G('potted_plant_01', 13300, 9850, 0),
    F(() => PR.artwork(1.6, 1.0, 0), 7390, 12500, 90, { h: 1.6 }),
  ],
  'gf-kitchen': [
    // owner's mark-up: dishwasher where the fridge was, sink beside it, fridge at the far (south)
    // end of the east run, hob + hood moved along, wall cabinets up to the ceiling, no island
    F(() => PR.counterRun(3.9, { sink: -0.85, dw: -1.6, top: 3.28 }), 13805, 540, 0),
    F(() => PR.counterRun(3.34, { hob: 0.25, top: 3.28 }), 15440, 2520, -90),
    F(() => PR.fridge(3.28), 15390, 4700, -90),
    F(() => PR.ceilingFan(), 13600, 3000, 0, { ceiling: true }),
  ],
  'gf-store': [F(() => PR.wardrobe(1.6, 2.2, 0.45), 10430, 455, 0)],
  'gf-outdoorSeating': [
    // the covered strip is only 1.45 m wide: plant in the corner, path from the hall slider kept clear
    G('potted_plant_02', 10600, 5800, 0),
  ],
  'gf-garden': [
    G('outdoor_table_chair_set_01', 14300, 6600, 0), // on the lawn, clear of the walk-through
    G('potted_plant_01', 15400, 5750, 0),
    G('potted_plant_02', 12050, 8850, 0),
  ],
  'gf-wash': [F(() => PR.wardrobe(1.5, 2.4, 0.5), 6250, 7215, 180)], // storage cabinet instead of basin + mirror (owner)
  'gf-wash2': [F(() => PR.vanity(1.3, true), 6920, 11100, -90)],
  // spaced so you can walk in from the porch past the grey car, and between the two
  'gf-garage': [F(() => car('carGrey'), 11520, 18200, 0), F(() => car('carRed'), 14150, 18300, 180)],

  /* ---------------- first floor ----------------- */
  'ff-masterBedroom': [
    F(() => PR.rugStyled(3.0, 2.2, 'cream'), 4400, 2600),
    F(() => PR.bed({ duvet: 'duvetSage' }), 4400, 1270, 0),
    F(() => PR.nightstand(), 3060, 460, 0),
    F(() => PR.nightstand(), 5740, 460, 0),
    G('modern_wooden_cabinet', 3800, 5190, 180),
    F(() => PR.tvWall(1.4), 3800, 5465, 180, { h: 1.1 }),
    G('mid_century_lounge_chair', 2850, 3600, 90),
    G('potted_plant_02', 6800, 650, 0),
  ],
  'ff-masterBedroom2': [
    F(() => PR.rugStyled(3.0, 2.4, 'cream'), 4400, 16700),
    F(() => PR.bed({ duvet: 'duvetGrey' }), 3207, 16700, 90),
    F(() => PR.nightstand(), 2397, 15360, 90),
    F(() => PR.nightstand(), 2397, 18040, 90),
    F(() => PR.dressingTable(), 6945, 15300, -90),
    // one reading chair + side table, leaving a 0.8 m path past the foot of the bed
    G('mid_century_lounge_chair', 6500, 18450, -90),
    G('side_table_01', 5650, 18650, 0),
    G('potted_plant_01', 2550, 13350, 0),
  ],
  'ff-masterBedroom3': [
    F(() => PR.rugStyled(3.0, 2.2, 'cream'), 11300, 2650),
    F(() => PR.bed({ duvet: 'duvetBlue' }), 11300, 1270, 0),
    F(() => PR.nightstand(), 9960, 460, 0),
    F(() => PR.nightstand(), 12640, 460, 0),
    G('modern_wooden_cabinet', 11700, 4940, 180),
    F(() => PR.tvWall(1.4), 11700, 5195, 180, { h: 1.1 }),
    G('mid_century_lounge_chair', 13050, 4100, -90),
  ],
  'ff-masterBedroom4': [
    F(() => PR.rugStyled(3.2, 2.4, 'cream'), 12900, 18100),
    F(() => PR.bed({ duvet: 'duvetSage' }), 14710, 18100, -90),
    F(() => PR.nightstand(), 15520, 16760, -90),
    F(() => PR.nightstand(), 15520, 19440, -90),
    G('modern_wooden_cabinet', 9995, 18100, 90),
    F(() => PR.tvWall(1.6), 9745, 18100, 90, { h: 1.1 }),
    G('mid_century_lounge_chair', 10700, 20350, 135),
    G('mid_century_lounge_chair', 12800, 20350, -135),
    G('side_table_01', 11750, 20600, 0),
    G('ottoman_01', 13250, 18100, 90, { tint: 0xbba78d }),
    G('potted_plant_01', 15400, 20850, 0),
  ],
  // FF LIVING (pages 14–15): taupe L-sofa + ottoman, persian rug, walnut shelving by the TV
  'ff-familyLiving': [
    // Layout from sheet 4 + owner's mark-up: L-sofa along the big window W2 (east) and the
    // north wall, TV unit centred on the south wall, coffee corner on the east wall past the window.
    F(() => PR.rugStyled(3.4, 3.0, 'persian'), 10000, 7900),
    F(() => PR.modernSofa(3.6, { color: 'taupe', pillows: 4 }), 11180, 7950, -90),   // along the window
    F(() => PR.modernSofa(2.2, { color: 'taupe', pillows: 2 }), 9550, 5900, 0),      // north wall
    F(() => withLamp(PR.sideTable()), 11200, 5800),
    G('ottoman_01', 9900, 7900, 90, { tint: 0x8c7a68 }),
    // TV wall (south)
    G('modern_wooden_cabinet', 9850, 12150, 180, { sx: 0.9 }),
    F(() => PR.tvWall(1.9), 9850, 12330, 180, { h: 1.15 }),
    G('potted_plant_01', 11300, 10100, 0),
    // coffee corner on the east wall beyond the window
    F(() => PR.coffeeCorner(1.8), 11345, 11450, -90),
    G('potted_plant_02', 7780, 11950, 0),
  ],
  'ff-lobby': [G('potted_plant_01', 9000, 2600, 0), G('potted_plant_02', 7720, 2600, 0)],
  'ff-lobby2': [
    G('modern_wooden_cabinet', 9323, 14000, -90, { sx: 0.6 }),
    G('ceramic_vase_01', 9323, 13700, 0, { h: 0.68 }),
    G('potted_plant_02', 7780, 15850, 0),
  ],
  'ff-laundry': [
    F(() => PR.washer(), 7640, 17100, 90),
    F(() => PR.washer(true), 7640, 17750, 90),
    F(() => PR.counterRun(1.8, { sink: 0.2, uppers: true }), 9273, 17900, -90),
  ],
  'ff-dress': [F(() => PR.wardrobe(1.7), 6260, 7180, 180), F(() => PR.wardrobe(1.2), 6850, 6250, -90)],
  'ff-dress2': [F(() => PR.wardrobe(2.3), 5960, 10700, 0), F(() => PR.wardrobe(1.3), 6850, 11800, -90)],
  'ff-dress3': [F(() => PR.wardrobe(1.7), 14850, 540, 0), F(() => PR.wardrobe(1.0), 15440, 1550, -90)],
  'ff-dress4': [
    F(() => PR.wardrobe(1.6), 10085, 13800, 90),
    F(() => PR.wardrobe(1.6), 11220, 14680, 180),     // leaves the opening from the bedroom clear
    F(() => PR.wardrobe(1.2), 11050, 12915, 0),       // clear of the bathroom door
    G('ottoman_01', 11300, 13800, 0, { tint: 0xbba78d }),
  ],
};

const CURTAIN_ROOMS = ['office', 'maleMajlis', 'living', 'masterBedroom', 'girlBedroom', 'boyBedroom', 'doubleBedroom', 'familyLiving', 'dining'];

export function buildFurniture(ctx) {
  const { TL, M, root } = ctx;
  PR.initProps(M);
  ctx.furnitureItems = [];
  ctx.furnitureVersion = 0;
  const groups = [];
  const pending = []; // GLB placements waiting for their model
  // One parent for all loose furniture + curtains so the UI can hide it all (empty rooms).
  const furnRoot = new THREE.Group();
  furnRoot.name = 'furniture:all';
  root.add(furnRoot);
  ctx.furnitureRoot = furnRoot;

  const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  for (const [id, items] of Object.entries(LAYOUTS)) {
    const room = roomById[id];
    if (!room) { console.warn('unknown room', id); continue; }
    const ffl = FFL[room.f];
    const grp = new THREE.Group();
    grp.name = 'furniture:' + id;
    furnRoot.add(grp);
    groups.push(grp);
    for (const it of items) {
      if (it.skip) continue;
      const holder = new THREE.Group();
      const [sx, sz] = toScene(it.x, it.y);
      const y = it.ceiling ? ffl + CEIL[room.f] : it.hang ? ffl + CEIL[room.f] - it.hang : ffl + (it.h || 0);
      holder.position.set(sx, y, sz);
      holder.rotation.y = THREE.MathUtils.degToRad(it.rot);
      if (it.sx) holder.scale.x = it.sx;
      if (it.mirror) holder.scale.x = -1;
      grp.add(holder);
      // walk-mode collision: skip ceiling pieces and anything hung high
      holder.userData.collide = !(it.ceiling || it.hang);
      ctx.furnitureItems.push(holder);
      if (it.fn) holder.add(it.fn());
      else pending.push({ holder, name: it.m, tint: it.tint });
    }
  }

  addCurtains(furnRoot, groups);

  // Distance culling: rooms far from the camera can't be seen through the
  // windows anyway, so their furniture is skipped (big win on iPad).
  const roomGroups = groups.filter((g) => g.name.startsWith('furniture:')).map((g) => {
    const r = roomById[g.name.slice(10)];
    const [cx, cz] = toScene((r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2);
    return { g, c: new THREE.Vector3(cx, FFL[r.f] + 1.5, cz) };
  });
  ctx.updateFurnitureLOD = (camera, cutActive) => {
    for (const { g, c } of roomGroups) g.visible = cutActive || camera.position.distanceTo(c) < 24;
  };

  // Furniture appears room by room during the interior-finishes stage.
  groups.forEach((g, i) => {
    g.children.forEach((h) => {
      TL.add(h, { in: stagger(i, groups.length, 12.6, 12.98), anim: 'pop' });
    });
  });

  // Load the CC0 models in the background; pieces pop in once loaded.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const cache = {};
  const load = (name) => (cache[name] ||= loader.loadAsync(`./models/${name}.glb`).then((g) => {
    g.scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        if (o.material) o.material.envMapIntensity = 0.9;
      }
    });
    return g.scene;
  }));
  // High quality: swap the low-poly backdrop trees nearest the house for a photo-scanned tree
  // (Poly Haven island_tree_01, ~235k tris — too heavy for iPad, so medium / low keep the light ones)
  if (ctx.quality === 'high' && ctx.backTrees) {
    loader.loadAsync('./models/island_tree_01.glb').then((gl) => {
      gl.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const m = o.material;
        if (m.transparent || m.alphaMode === 'BLEND' || /leaves/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; }
      });
      const trees = ctx.backTrees.children.slice().sort((a, b) => a.position.length() - b.position.length());
      trees.forEach((t, i) => {
        const c = gl.scene.clone(true);
        if (i >= 6) c.traverse((o) => { o.castShadow = false; }); // far ones: no shadow pass
        c.scale.setScalar(1.15 + (i % 3) * 0.12);
        c.rotation.y = i * 1.9;
        t.clear();
        t.add(c);
      });
    }).catch((e) => console.warn('tree model failed', e));
  }

  ctx.furnitureReady = Promise.all(MODELS.map((n) => load(n).catch((e) => { console.warn('model failed', n, e); return null; })))
    .then(() => Promise.all(pending.map(async (p) => {
      const src = await load(p.name).catch(() => null);
      if (!src) return;
      const c = src.clone(true);
      // recolour (texture dropped so dark source leather can become light): leather / velvet finish
      if (p.tint) c.traverse((o) => { if (o.isMesh && !/metal|leg|steel/i.test(o.material.name)) { o.material = o.material.clone(); o.material.map = null; o.material.color.set(p.tint); o.material.roughness = 0.6; } });
      p.holder.add(c);
    })))
    .then(() => { ctx.furnitureVersion++; TL.update(TL.t, true); });
}

function withLamp(table) {
  const lamp = PR.tableLamp();
  lamp.position.y = 0.555;
  table.add(lamp);
  return table;
}

/**
 * Mid-size SUVs (owner's cars): a grey Mazda CX-9-like and a red Nissan X-Trail-like body.
 * Side profile extruded across the width (bevelled), dark glass greenhouse, twin-spoke alloys,
 * black arch cladding, slim LED lights, roof rails. Front is +Z; wheels stand on y = 0.
 */
const CAR = {
  carGrey: { L: 5.07, W: 1.97, H: 1.75, color: 0x7b7f84, hood: 1.15, roofF: 1.7, roofR: 0.42, belt: 1.02, grille: 'wide' },   // CX-9, machine grey
  carRed: { L: 4.68, W: 1.84, H: 1.72, color: 0x8c1219, hood: 1.0, roofF: 1.55, roofR: 0.36, belt: 1.0, grille: 'v' },        // X-Trail, deep red
};
function car(key) {
  const c = CAR[key] || CAR.carGrey;
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: c.color, roughness: 0.42, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.7 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x10161c, roughness: 0.04, metalness: 0.2, clearcoat: 1 });
  const black = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.75 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.15, metalness: 1 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.92 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xaeb3b9, roughness: 0.3, metalness: 0.9 });
  const ledW = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 1.4 });
  const ledR = new THREE.MeshStandardMaterial({ color: 0x5a0508, emissive: 0x9a0a0c, emissiveIntensity: 0.9 });
  const L = c.L, W = c.W, H = c.H, r0 = 0.37; // tyre radius
  const xf = L / 2, xr = -L / 2;
  // lower body (to the belt line, incl. bonnet and tailgate) — wide, softly bevelled
  const P = [
    [xr + 0.14, 0.3], [xr, 0.46], [xr + 0.02, c.belt + 0.1], [xf - c.hood - 0.08, c.belt + 0.06],
    [xf - 0.3, 0.97], [xf - 0.05, 0.86], [xf, 0.56], [xf - 0.12, 0.3],
  ];
  const wb = L * 0.58, axF = wb / 2 + 0.05, axR = -wb / 2 + 0.05, ra = r0 + 0.06; // wheelbase / axles / arch radius
  const ext = (pts, width, b, m, arches = false) => {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    if (arches) { // bottom edge (front → rear) with wheel-arch cut-outs so the tyres show
      sh.lineTo(axF + ra, 0.3); sh.lineTo(axF + ra, r0); sh.absarc(axF, r0, ra, 0, Math.PI, false); sh.lineTo(axF - ra, 0.3);
      sh.lineTo(axR + ra, 0.3); sh.lineTo(axR + ra, r0); sh.absarc(axR, r0, ra, 0, Math.PI, false); sh.lineTo(axR - ra, 0.3);
    }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: width - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 5, curveSegments: 4 });
    geo.translate(0, 0, -(width - 2 * b) / 2);
    geo.rotateY(-Math.PI / 2); // length → +z, width → x
    const o = new THREE.Mesh(geo, m); g.add(o); return o;
  };
  ext(P, W, 0.11, paint, true);
  // glass cabin, narrower than the body (tumblehome), sloping windscreen and tailgate glass
  const roofF = xf - c.hood - c.roofF + 0.3, roofR = xr + c.roofR + 0.2;
  const cw = W - 0.26;
  ext([[xr + 0.16, c.belt + 0.08], [roofR, H - 0.05], [roofF, H - 0.05], [xf - c.hood - 0.06, c.belt + 0.06]], cw, 0.07, glass);
  // painted roof panel + A / B / C pillars over the glass
  ext([[roofR + 0.02, H - 0.07], [roofR + 0.1, H], [roofF - 0.08, H], [roofF, H - 0.07]], cw - 0.06, 0.04, paint);
  const pillar = (zb, zt, w) => { // from belt (zb) to roof (zt) along the cabin side, both sides
    for (const sx of [-1, 1]) {
      const a = new THREE.Vector3(sx * (cw / 2 + 0.006), c.belt + 0.08, zb), b2 = new THREE.Vector3(sx * (cw / 2 + 0.006), H - 0.06, zt);
      const len = a.distanceTo(b2), m = new THREE.Mesh(new THREE.BoxGeometry(0.02, len, w), black);
      m.position.copy(a).add(b2).multiplyScalar(0.5); m.rotation.x = Math.atan2(zt - zb, b2.y - a.y) * -1; g.add(m);
    }
  };
  const winB = (xr + 0.16) + ((xf - c.hood - 0.06) - (xr + 0.16)) * 0.5;
  pillar(winB, winB - 0.05, 0.1);
  pillar(xr + 0.75, xr + 0.75 - 0.1, 0.12);
  // lower black cladding + sills
  const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.12, (axF - ra) - (axR + ra) - 0.06), black, sx * (W / 2 - 0.005), 0.36, (axF + axR) / 2); // sill cladding between the arches
  add(new THREE.BoxGeometry(W - 0.15, 0.16, 0.06), black, 0, 0.37, xr + 0.02);
  add(new THREE.BoxGeometry(W - 0.2, 0.14, 0.06), black, 0, 0.36, xf - 0.06);
  // wheels with arches
  for (const z of [axF, axR]) for (const sx of [-1, 1]) {
    const w = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0, 0.25, 32), tyre); t.rotation.z = Math.PI / 2; w.add(t);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.255, 32), alloy); rim.rotation.z = Math.PI / 2; w.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.258, 24), black); hub.rotation.z = Math.PI / 2; w.add(hub);
    for (let k = 0; k < 5; k++) for (const da of [-0.12, 0.12]) { // twin spokes
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.262, 0.035, 0.2), alloy);
      sp.rotation.x = (k / 5) * Math.PI * 2 + da; sp.translateZ(0.09); w.add(sp);
    }
    w.position.set(sx * (W / 2 - 0.13), r0, z);
    g.add(w);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(r0 + 0.06, 0.035, 6, 20, Math.PI), black);
    arch.rotation.y = Math.PI / 2; arch.position.set(sx * (W / 2 - 0.01), r0, z); g.add(arch);
  }
  // front: grille, headlights, DRL
  if (c.grille === 'v') {
    add(new THREE.BoxGeometry(0.95, 0.36, 0.03), black, 0, 0.68, xf - 0.015);
    for (const sx of [-1, 1]) { const v = add(new THREE.BoxGeometry(0.55, 0.035, 0.035), chrome, sx * 0.24, 0.7, xf - 0.005); v.rotation.z = sx * 0.55; } // V-motion chrome
  } else {
    add(new THREE.BoxGeometry(1.15, 0.38, 0.03), black, 0, 0.68, xf - 0.015);
    add(new THREE.BoxGeometry(1.2, 0.03, 0.035), chrome, 0, 0.5, xf - 0.005);                                           // signature wing
  }
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.42, 0.07, 0.03), ledW, sx * (W / 2 - 0.3), 0.86, xf - 0.07);
    add(new THREE.BoxGeometry(0.36, 0.02, 0.03), ledW, sx * (W / 2 - 0.3), 0.8, xf - 0.06);
    add(new THREE.BoxGeometry(0.5, 0.05, 0.03), ledR, sx * (W / 2 - 0.33), c.belt + 0.02, xr + 0.03);                  // slim tail lights
    const m = add(new THREE.BoxGeometry(0.06, 0.13, 0.2), paint, sx * (W / 2 + 0.05), c.belt + 0.12, xf - c.hood - 0.18); // mirrors
    m.rotation.y = sx * 0.2;
    add(new THREE.BoxGeometry(0.03, 0.03, 0.14), chrome, sx * (W / 2 + 0.002), c.belt - 0.04, 0.35);                     // door handles
    add(new THREE.BoxGeometry(0.03, 0.03, 0.14), chrome, sx * (W / 2 + 0.002), c.belt - 0.04, -0.75);
    add(new THREE.BoxGeometry(0.04, 0.05, L * 0.5), chrome, sx * (W / 2 - 0.18), H + 0.03, -0.1);                       // roof rails
  }
  add(new THREE.BoxGeometry(0.52, 0.12, 0.01), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }), 0, 0.62, xr - 0.005); // plate
  // underbody (exhaust / floor pan) and a lower front lip, so you don't see daylight under the car
  add(new THREE.BoxGeometry(W - 0.5, 0.14, L - 0.6), black, 0, 0.17, 0);
  add(new THREE.BoxGeometry(W - 0.3, 0.1, 0.25), black, 0, 0.22, xf - 0.25);
  add(new THREE.BoxGeometry(W - 0.3, 0.1, 0.25), black, 0, 0.24, xr + 0.25);
  // soft contact shadow on the floor (ambient occlusion under the car)
  const sh = document.createElement('canvas'); sh.width = 64; sh.height = 128;
  const cx = sh.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, 64, 128); cx.filter = 'blur(9px)'; cx.fillStyle = '#fff'; cx.fillRect(12, 14, 40, 100); // alpha map: white = shadow
  const shadowTex = new THREE.CanvasTexture(sh);
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, L + 0.6), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shadowTex, transparent: true, opacity: 0.7, depthWrite: false }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.004; ao.renderOrder = -1; g.add(ao);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  ao.castShadow = false; ao.receiveShadow = false;
  g.position.y = 0.45 - LEVEL.gf; // stand on the garage tiles (+0.45) — the holder sits at the house FFL
  return g;
}

/** Two gathered curtain panels at every window of a living space. */
function addCurtains(root, groups) {
  [WALLS_GF, WALLS_FF].forEach((walls, f) => {
    const ffl = FFL[f];
    for (const w of walls) {
      if (!w.ext) continue;
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const dir = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
      const n = [-dir[1], dir[0]];
      const horizontal = Math.abs(w.a[1] - w.b[1]) < 1;
      for (const [from, to, sill, head, kind] of w.o || []) {
        if (kind !== 'window' && kind !== 'slide') continue;
        if (sill > 1.2) continue; // small high bathroom windows
        const c = (from + to) / 2;
        const mid = horizontal ? [c, w.a[1]] : [w.a[0], c];
        // inside = the side whose sample point is in a room of the right kind
        let room = null, s = 0;
        for (const sg of [1, -1]) {
          const px = mid[0] + n[0] * 500 * sg, py = mid[1] + n[1] * 500 * sg;
          const r = ROOMS.find((rm) => rm.f === f && px >= rm.rect[0] && px <= rm.rect[2] && py >= rm.rect[1] && py <= rm.rect[3]);
          if (r) { room = r; s = sg; break; }
        }
        if (!room || !CURTAIN_ROOMS.includes(room.key)) continue;
        const width = Math.abs(to - from) / 1000;
        const h = Math.min(head + 0.15, CEIL[f] - 0.05);
        const grp = new THREE.Group();
        const off = (w.t / 2 + 140) * s;
        const [sx, sz] = toScene(mid[0] + n[0] * off, mid[1] + n[1] * off);
        grp.position.set(sx, ffl + h, sz);
        // face into the room
        grp.rotation.y = Math.atan2(n[0] * s, n[1] * s);
        for (const k of [-1, 1]) {
          const panel = PR.curtain(0.55, h - 0.03, false);
          panel.position.x = k * (width / 2 + 0.05);
          panel.children[1].scale.y = 0; // hide per-panel rod; one long rod below
          grp.add(panel);
        }
        const sh = PR.sheer(width + 0.3, h - 0.03);
        sh.position.z = -0.06;
        grp.add(sh);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, width + 1.3, 8), new THREE.MeshStandardMaterial({ color: 0xb8b1a3, roughness: 0.3, metalness: 0.9 }));
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, 0.02, -0.02);
        grp.add(rod);
        const cg = new THREE.Group();
        cg.add(grp);
        root.add(cg);
        groups.push(cg);
      }
    }
  });
}
