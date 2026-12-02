import * as THREE from 'three';
import { LEVEL, ROOMS, SLAB_RF, SLAB_T, SLAB_UR, STAIR, WALLS_GF, WALLS_FF } from '../data/building.js';
import { box, cyl, rectBox, slabMesh, rng, toScene, tube } from './helpers.js';
import { stagger } from '../core/timeline.js';
import { worldUV } from '../core/textures.js';
import { floorMaterialFor, ownsCeilingLights } from './style.js';
import * as PR from './props.js';

const FFL = [LEVEL.gf, LEVEL.ff];
const CEIL = [3.3, 3.2];
const DRESS_CEIL = 2.7; // dressing rooms: lower flat ceiling over the ducted fan-coil
const BATH_CEIL = 2.85; // bathroom false ceiling (SHC drawings: 300 − 15 bulkhead)

/** MEP rough-in, roof build-up, finishes, sanitary ware and furniture. */
export function buildInterior(ctx) {
  const { TL, M, root } = ctx;
  const add = (obj, opts) => { root.add(obj); return TL.add(obj, opts); };
  const r = rng(42);

  /* ---------------- MEP rough-in ------------------------------------- */
  [WALLS_GF, WALLS_FF].forEach((walls, f) => {
    const ffl = FFL[f];
    const runs = [];
    walls.forEach((w, i) => {
      if (w.rc) return;
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      if (L < 1800 || i % 2) return;
      const horizontal = Math.abs(w.a[1] - w.b[1]) < 1;
      // pick a spot along the wall that is not inside an opening
      let px, py, ok = false;
      for (let tries = 0; tries < 8 && !ok; tries++) {
        const k = 0.15 + r() * 0.7;
        px = w.a[0] + (w.b[0] - w.a[0]) * k; py = w.a[1] + (w.b[1] - w.a[1]) * k;
        const along = horizontal ? px : py;
        ok = !(w.o || []).some((o) => along > Math.min(o[0], o[1]) - 150 && along < Math.max(o[0], o[1]) + 150);
      }
      if (!ok) return;
      const nx = -(w.b[1] - w.a[1]) / L, ny = (w.b[0] - w.a[0]) / L;
      const off = w.t / 2 + 3;
      const [sx, sz] = toScene(px + nx * off, py + ny * off);
      runs.push([sx, sz]);
    });
    runs.forEach(([sx, sz], i) => {
      const g = new THREE.Group();
      g.position.y = ffl;
      g.add(tube([sx, 0.3, sz], [sx, CEIL[f] + 0.5, sz], 0.01, M.conduit, 6));
      g.add(box(0.08, 0.08, 0.02, M.conduit, sx, 1.15, sz));
      g.add(box(0.08, 0.08, 0.02, M.conduit, sx, 0.3, sz));
      // chased into the wall: hidden once the plaster goes on
      add(g, { in: stagger(i, runs.length, 9.0 + f * 0.1, 9.45 + f * 0.05), anim: 'rise', out: [10.3 + f * 0.2, 10.31 + f * 0.2], outAnim: 'show' });
    });
  });
  // Water supply + drainage in the wet rooms
  const wet = ROOMS.filter((rm) => rm.floor === 'wet' && rm.key !== 'store');
  wet.forEach((rm, i) => {
    const [x0, y0, x1, y1] = rm.rect;
    const ffl = FFL[rm.f];
    const g = new THREE.Group();
    g.position.y = ffl;
    const [ax, az] = toScene(x0 + 60, y0 + 60), [bx] = toScene(x1 - 60, y0 + 60);
    g.add(tube([ax, 0.55, az], [bx, 0.55, az], 0.013, M.pipeWater, 6));
    g.add(tube([ax, 0.62, az], [bx, 0.62, az], 0.013, M.pipeWater, 6));
    g.add(tube([ax, 0.55, az], [ax, CEIL[rm.f], az], 0.013, M.pipeWater, 6));
    add(g, { in: stagger(i, wet.length, 9.2, 9.7), anim: 'rise', out: [10.3 + rm.f * 0.2, 10.31 + rm.f * 0.2], outAnim: 'show' });
    // drainage stack boxed in during plastering
    const [cx, cz] = toScene(x1 - 150, y1 - 150);
    const stack = cyl(0.055, (rm.f === 0 ? LEVEL.rfSSL : LEVEL.rfSSL) - ffl + 0.4, M.pipeDrain, cx, ffl - 0.4, cz, 10);
    add(stack, { in: stagger(i, wet.length, 9.4, 9.8), anim: 'rise', out: [10.3, 10.31], outAnim: 'show' });
    // (the stack is chased into the wall at plastering — owner: no boxed column in the wet rooms)
  });
  // AC ducts under the slabs (hidden later by gypsum ceilings)
  const ducted = ROOMS.filter((rm) => ['majlis', 'living', 'dining', 'familyLiving', 'bed'].includes(rm.furn));
  ducted.forEach((rm, i) => {
    const [x0, y0, x1, y1] = rm.rect;
    const ffl = FFL[rm.f];
    const yy = (y0 + y1) / 2;
    const d = rectBox(x0 + 300, yy - 200, x1 - 300, yy + 200, ffl + CEIL[rm.f] + 0.1, 0.3, M.ductSleeve);
    add(d, { in: stagger(i, ducted.length, 9.6, 9.95), anim: 'show' });
  });
  // Septic tank in the front yard (sheet 29)
  {
    const tank = new THREE.Group();
    tank.add(rectBox(3200, 19000, 6800, 20900, -1.6, 1.75, M.concrete));
    add(tank, { in: [9.5, 9.8], anim: 'rise' });
    // (access covers are flush under the paving — owner asked not to show the dark squares)
  }
  // Roof AC condensing units
  {
    const units = new THREE.Group();
    const spots = [[12400, 1200], [13600, 1200], [14800, 1200], [12400, 16500], [13600, 16500], [3300, 2000], [4500, 2000]];
    for (const [x, y] of spots) {
      const [sx, sz] = toScene(x, y);
      const u = new THREE.Group();
      u.add(box(0.95, 0.75, 0.38, M.white, 0, 0.1, 0));
      u.add(cyl(0.25, 0.02, M.darkSteel, 0.12, 0.85, 0, 16));
      u.add(box(0.9, 0.1, 0.4, M.darkSteel, 0, 0, 0));
      u.position.set(sx, LEVEL.rf, sz);
      units.add(u);
    }
    add(units, { in: [11.85, 11.95], anim: 'drop' });
  }

  /* ---------------- wet-area wall tiling (to 2.4 m) ------------------- */
  {
    const wetRooms = ROOMS.filter((r) => ['bath', 'wash', 'laundry'].includes(r.key));
    wetRooms.forEach((rm, ri) => {
      // bathrooms: travertine full height to the 2.85 m false ceiling (SHC bathroom drawings)
      const TILE_H = rm.key === 'bath' ? BATH_CEIL : 2.4;
      const tileMat = rm.key === 'bath' ? M.travertine : M.wallTile;
      const walls = rm.f === 0 ? WALLS_GF : WALLS_FF;
      const ffl = FFL[rm.f];
      const [x0, y0, x1, y1] = rm.rect;
      const g = new THREE.Group();
      g.position.y = ffl;
      // each edge: [fixed coord, from, to, horizontal?, inward normal sign]
      const edges = [[y0, x0, x1, true, 1], [y1, x0, x1, true, -1], [x0, y0, y1, false, 1], [x1, y0, y1, false, -1]];
      for (const [c, a, b, hor, inward] of edges) {
        // openings on walls lying along this edge
        const cuts = [];
        for (const w of walls) {
          const wHor = Math.abs(w.a[1] - w.b[1]) < 1, wVer = Math.abs(w.a[0] - w.b[0]) < 1;
          if (hor ? !wHor : !wVer) continue;
          const line = hor ? w.a[1] : w.a[0];
          if (Math.abs(line - c) > w.t / 2 + 40) continue;
          for (const [from, to, sill, , kind] of w.o || []) {
            const lo = Math.min(from, to), hi = Math.max(from, to);
            cuts.push({ lo, hi, top: kind === 'window' && sill > 0 ? sill : 0 });
          }
        }
        // split the edge into tiled pieces
        const pts = [a, b, ...cuts.flatMap((k) => [k.lo, k.hi])].filter((v) => v >= a && v <= b).sort((p, q) => p - q);
        for (let i = 0; i < pts.length - 1; i++) {
          const s0 = pts[i], s1 = pts[i + 1];
          if (s1 - s0 < 20) continue;
          const mid = (s0 + s1) / 2;
          const cut = cuts.find((k) => mid > k.lo && mid < k.hi);
          const h = cut ? cut.top : TILE_H;
          if (h < 0.05) continue;
          const off = 20 * inward;
          const [px, pz] = hor ? toScene(mid, c + off) : toScene(c + off, mid);
          const len = (s1 - s0) / 1000;
          const tile = hor ? box(len, Math.min(h, TILE_H), 0.008, tileMat, px, 0, pz, { cast: false })
            : box(0.008, Math.min(h, TILE_H), len, tileMat, px, 0, pz, { cast: false });
          g.add(tile);
        }
      }
      add(g, { in: stagger(ri, wetRooms.length, 12.05, 12.3), anim: 'rise' });
    });
  }

  /* ---------------- façade wall lights (front elevation, sheet 12) ------ */
  {
    const lights = new THREE.Group();
    const strip = (x, y, lvl) => {
      const [sx, sz] = toScene(x, y);
      lights.add(box(0.05, 1.0, 0.03, M.darkSteel, sx, lvl, sz, { cast: false }));
      lights.add(box(0.025, 0.9, 0.01, M.led, sx, lvl + 0.05, sz + 0.018, { cast: false }));
    };
    // ground floor piers either side of W1, first floor piers between W2 / W3
    for (const x of [2620, 6700]) strip(x, 18292 + 190, LEVEL.gf + 1.3);
    for (const x of [2620, 6700, 9450]) strip(x, 19400 + 190, LEVEL.ff + 1.3);
    for (const x of [10350, 14700]) strip(x, 21291 + 190, LEVEL.ff + 1.3);
    add(lights, { in: [11.9, 11.97], anim: 'show' });
  }

  /* ---------------- roof build-up (plaster stage) --------------------- */
  {
    // The roof-room footprint is an inlet reaching the west edge (not a hole stopping at
    // x 1990): otherwise a strip of screed / membrane crosses the upper stair window W6.
    const o = SLAB_RF.outline;
    const iWest = o.findIndex((p) => p[0] === 1967 && p[1] === 19500);
    const outline = [...o.slice(0, iWest + 1), [1967, 10350], [8294, 10350], [8294, 7450], [1967, 7450], ...o.slice(iWest + 1)];
    const holes = [[[7160, 160], [9560, 160], [9560, 3824], [7160, 3824]]];
    const screed = slabMesh(outline, holes, LEVEL.rfSSL, 0.12, M.concrete, { cast: false });
    add(screed, { in: [10.5, 10.65], anim: 'rise' });
    ctx.walkables.push(screed);
    const memb = slabMesh(outline, holes, LEVEL.rfSSL + 0.12, 0.012, M.membrane, { cast: false });
    add(memb, { in: [10.62, 10.8], anim: 'show' });
    const cool = slabMesh(outline, holes, LEVEL.rfSSL + 0.132, 0.008, M.coolRoof, { cast: false });
    add(cool, { in: [10.8, 10.98], anim: 'show' });
    ctx.walkables.push(cool);
    for (const s of SLAB_UR) {
      const c = slabMesh(s.outline, [], LEVEL.urSSL, 0.14, M.coolRoof, { cast: false });
      add(c, { in: [10.7, 10.95], anim: 'rise' });
    }
    // Water tanks on the stair-room roof (sheet 42)
    const tanks = new THREE.Group();
    for (const x of [3600, 5200]) {
      const [sx, sz] = toScene(x, 8900);
      tanks.add(box(1.5, 0.2, 1.5, M.concrete, sx, LEVEL.urSSL, sz));
      const tk = cyl(0.72, 1.6, M.tankWhite, sx, LEVEL.urSSL + 0.2, sz, 24);
      tanks.add(tk);
      tanks.add(cyl(0.25, 0.12, M.waterTank, sx, LEVEL.urSSL + 1.8, sz, 16));
    }
    add(tanks, { in: [7.9, 7.99], anim: 'drop' });
  }

  /* ---------------- floor finishes & ceilings ------------------------ */
  const floorMat = { marble: M.marble, wood: M.wood, wet: M.porcelain, travertine: M.travertine };
  // never cover the stairwell / lift voids on upper floors with a floor finish
  const finRooms = ROOMS.filter((rm) => floorMat[rm.floor] && !(rm.f > 0 && ['stair', 'lift'].includes(rm.key)));
  finRooms.forEach((rm, i) => {
    const [x0, y0, x1, y1] = rm.rect;
    const ffl = FFL[rm.f];
    const fin = rectBox(x0 - 40, y0 - 40, x1 + 40, y1 + 40, ffl - 0.075, 0.075, rm.key === 'bath' ? M.travertineFloor : (floorMaterialFor(rm, M) || (rm.floor === 'wood' ? M.lightOak : rm.floor === 'marble' ? M.creamMarble : floorMat[rm.floor])), { cast: false });
    add(fin, { in: stagger(i, finRooms.length, 12.0, 12.35), anim: 'rise' });
    ctx.walkables.push(fin);
  });
  // Inner entrance lobby between the main door (D1) and the living room — not a named room on the
  // plan, so it needs its own grey-marble floor and gypsum ceiling with downlights
  {
    const [x0, y0, x1, y1] = [7360, 14992, 9558, 16200];
    const f = rectBox(x0, y0 - 40, x1, y1 + 40, LEVEL.gf - 0.075, 0.075, M.greyMarble, { cast: false });
    add(f, { in: [12.0, 12.35], anim: 'rise' });
    ctx.walkables.push(f);
    add(rectBox(x0 - 40, y0, x1 + 40, y1 + 40, LEVEL.gf + CEIL[0], 0.03, M.gypsum, { cast: false }), { in: [12.3, 12.5], anim: 'show' });
    const sp = new THREE.Group();
    for (const [x, y] of [[7900, 15600], [9000, 15600]]) { const [sx, sz] = toScene(x, y); sp.add(cyl(0.05, 0.01, M.led, sx, LEVEL.gf + CEIL[0] - 0.005, sz, 10, { cast: false })); }
    add(sp, { in: [12.48, 12.5], anim: 'show' });
  }
  // Garage + entrance porch: grey porcelain tiles on the slab (owner); cars stand on them
  for (const id of ['gf-garage', 'gf-entrance']) {
    const rm = ROOMS.find((r) => r.id === id);
    const [x0, y0, x1, y1] = rm.rect;
    const t = rectBox(x0 - 40, y0 - 40, x1 + 40, y1 + 40, 0.425, 0.025, id === 'gf-garage' ? M.garageTile : M.greyMarble, { cast: false });
    add(t, { in: [12.0, 12.35], anim: 'rise' });
    ctx.walkables.push(t);
  }
  // driveway apron: a sloped paved ramp from the garage tiles (+0.45) down across the pavement (+0.15)
  {
    const [x0] = toScene(9758, 0), [x1] = toScene(15750, 0), [, z0] = toScene(0, 21291), [, z1] = toScene(0, 22900);
    const w = x1 - x0, run = z1 - z0, rise = 0.45 - 0.15;
    const geo = new THREE.BoxGeometry(w, 0.06, Math.hypot(run, rise));
    worldUV(geo, M.pavers.userData.tile || 2);
    const ramp = new THREE.Mesh(geo, M.pavers);
    ramp.position.set((x0 + x1) / 2, (0.45 + 0.15) / 2 - 0.03, (z0 + z1) / 2);
    ramp.rotation.x = Math.atan2(rise, run);
    ramp.receiveShadow = true;
    add(ramp, { in: [13.6, 13.8], anim: 'show' });
    ctx.walkables.push(ramp);
  }
  const ceilRooms = ROOMS.filter((rm) => !['stair', 'lift', 'garden'].includes(rm.key));
  ceilRooms.forEach((rm, i) => {
    const [x0, y0, x1, y1] = rm.rect;
    const ffl = FFL[rm.f];
    // dressings: flat dropped ceiling hiding the ducted AC unit (site photos)
    const ch = rm.key === 'bath' ? BATH_CEIL : rm.key === 'dress' ? DRESS_CEIL : CEIL[rm.f];
    const c = rectBox(x0 - 40, y0 - 40, x1 + 40, y1 + 40, ffl + ch, 0.03, M.gypsum, { cast: false });
    add(c, { in: stagger(i, ceilRooms.length, 12.3, 12.5), anim: 'show' });
    // recessed spot lights
    const lights = new THREE.Group();
    if (!ownsCeilingLights(rm)) for (let x = x0 + 900; x < x1 - 500; x += 1500) {
      for (let y = y0 + 900; y < y1 - 500; y += 1500) {
        const [sx, sz] = toScene(x, y);
        lights.add(cyl(0.05, 0.01, ctx.lighting ? ctx.lighting.matFor(rm.id, 'spots', M.led) : M.led, sx, ffl + ch - 0.005, sz, 10, { cast: false }));
      }
    }
    if (lights.children.length) add(lights, { in: [12.48, 12.5], anim: 'show' });
  });
  // External gypsum soffit (moisture-resistant board, painted) with downlights under the FF overhang:
  // the 1.1 m front cantilever and the entrance porch (site photos)
  {
    const SOFFIT = LEVEL.ffSSL - 0.6; // flush with the underside of the perimeter beams
    const g = new THREE.Group();
    // front overhang, run out to the cornice so no slab edge shows; over the porch it starts at the
    // porch ceiling, and a fascia closes the step between the porch ceiling (+3.80) and the soffit
    const rects = [[1967, 18392, 9558, 19560], [7360, 18292, 9558, 18392]];
    for (const [x0, y0, x1, y1] of rects) g.add(rectBox(x0, y0, x1, y1, SOFFIT - 0.025, 0.025, M.coolRoof, { cast: false }));
    g.add(rectBox(1967, 19500, 9558, 19560, SOFFIT - 0.07, 0.07, M.trimStone, { cast: false })); // edge band
    g.add(rectBox(7360, 18300, 9558, 18332, LEVEL.gf + 3.28, SOFFIT - (LEVEL.gf + 3.28), M.coolRoof, { cast: false })); // fascia
    const spot = (x, y) => g.add(cyl(0.045, 0.008, M.led, ...(() => { const [sx, sz] = toScene(x, y); return [sx, SOFFIT - 0.03, sz]; })(), 12, { cast: false }));
    for (let x = 2500; x <= 9200; x += 1200) spot(x, 18950);
    add(g, { in: [12.3, 12.45], anim: 'show' });
  }

  // Stair finish: concrete → marble
  TL.hook((t) => {
    const m = ctx.stairMaterial;
    if (!m) return;
    const want = t > 12.2 ? M.marble : M.concrete;
    if (m.userData.src !== want) {
      m.map = want.map; m.normalMap = want.normalMap; m.roughness = want.roughness; m.color.copy(want.color);
      m.userData.src = want;
      m.needsUpdate = true;
    }
  });

  /* ---------------- balustrade: black wrought iron + oak handrail ------- */
  // (client reference picture: black iron balusters with knuckles, ball-top
  //  newel posts, warm wooden handrail)
  {
    const iron = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.45, metalness: 0.55 });
    const oak = new THREE.MeshStandardMaterial({ color: 0x9a6538, roughness: 0.42, map: M.wood.map });
    const blocker = new THREE.MeshBasicMaterial({ visible: false });
    const RAIL_H = 0.9;
    const V3 = (a) => new THREE.Vector3(...a);
    const bar = (g, a, b, w, h, mat) => {
      const va = V3(a), vb = V3(b), len = va.distanceTo(vb);
      const m = new THREE.Mesh(PR.roundedBox(w, h, len, Math.min(w, h) * 0.45), mat);
      m.position.copy(va).add(vb).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vb.clone().sub(va).normalize());
      m.castShadow = true;
      g.add(m);
      return m;
    };
    const knuckle = new THREE.SphereGeometry(0.022, 12, 8);
    const ball = new THREE.SphereGeometry(0.055, 18, 12);
    const rosette = new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16);
    const baluster = (g, x, z, y0, y1) => {
      g.add(tube([x, y0, z], [x, y1, z], 0.009, iron, 6));
      for (const k of [0.28, 0.62]) {
        const kn = new THREE.Mesh(knuckle, iron);
        kn.scale.set(1, 2.4, 1);
        kn.position.set(x, y0 + (y1 - y0) * k, z);
        g.add(kn);
      }
      const r = new THREE.Mesh(rosette, iron);
      r.position.set(x, y0 + 0.006, z);
      g.add(r);
    };
    const newel = (g, x, z, y0, top) => {
      g.add(cyl(0.032, top - y0, iron, x, y0, z, 14));
      g.add(cyl(0.05, 0.015, iron, x, y0, z, 18));                       // base plate
      g.add(cyl(0.042, 0.05, oak, x, top - 0.06, z, 16));                  // wooden collar
      const b = new THREE.Mesh(ball, iron);
      b.position.set(x, top + 0.04, z);
      b.castShadow = true;
      g.add(b);
    };

    STAIR.storeys.forEach(([y0, y1], si) => {
      const g = new THREE.Group();
      const H = y1 - y0, mid = H / 2;
      const n = STAIR.risersPerFlight, r = mid / n;
      const run = (STAIR.x1 - STAIR.landingX) / 1000, tr = run / n;
      const slope = mid / run;
      // flight runs: [x start, x end] in plan, edge y, base level
      const flights = [
        { xs: STAIR.x1, xe: STAIR.landingX, ey: STAIR.flight1.y1 - 45, z0: y0 },
        { xs: STAIR.landingX, xe: STAIR.x1, ey: STAIR.flight2.y0 + 45, z0: y0 + mid },
      ];
      for (const f of flights) {
        const [ax, ez] = toScene(f.xs, f.ey), [bx] = toScene(f.xe, f.ey);
        const dir = Math.sign(bx - ax);
        const railAt = (u) => f.z0 + r + u * slope + RAIL_H;   // u = metres along the flight
        // one baluster per tread, at the middle of the going
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) * tr;
          baluster(g, ax + dir * u, ez, f.z0 + (i + 1) * r, railAt(u) - 0.03);
        }
        // oak handrail on top + a slim iron core rail below it
        bar(g, [ax, railAt(0) + 0.02, ez], [bx, railAt(run) + 0.02, ez], 0.065, 0.05, oak);
        // invisible guard so walk mode can't step into the stair well
        const gb = bar(g, [ax, f.z0 + 0.6, ez], [bx, f.z0 + mid + 0.6, ez], 0.04, 1.0, blocker);
        gb.castShadow = false;
        gb.userData.solid = true;
        ctx.solids.push(gb);
      }
      // newel posts: foot of the stair, both landing corners, top of the flight
      const P = (x, y) => toScene(x, y);
      const [fx, fz] = P(STAIR.x1 - 40, STAIR.flight1.y1 - 45);
      if (si === 0) newel(g, fx, fz, y0, y0 + r + RAIL_H + 0.08);
      const [lx, lz1] = P(STAIR.landingX, STAIR.flight1.y1 - 45), [, lz2] = P(STAIR.landingX, STAIR.flight2.y0 + 45);
      newel(g, lx, lz1, y0 + mid, y0 + mid + RAIL_H + 0.08);
      newel(g, lx, lz2, y0 + mid, y0 + mid + RAIL_H + 0.08);
      bar(g, [lx, y0 + mid + RAIL_H + 0.02, lz1], [lx, y0 + mid + RAIL_H + 0.02, lz2], 0.065, 0.05, oak);
      const [tx, tz] = P(STAIR.x1 - 40, STAIR.flight2.y0 + 45);
      newel(g, tx, tz, y1, y1 + RAIL_H + 0.08);
      // upper storey starts from the first floor: its foot post sits on the FF slab
      if (si === 1) newel(g, fx, fz, y0, y0 + r + RAIL_H + 0.08);
      add(g, { in: [12.4, 12.5], anim: 'show' });
    });
  }

}


