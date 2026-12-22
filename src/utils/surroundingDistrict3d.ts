import * as THREE from 'three';
import { FT_TO_M, SITE_ORIGIN_SHIFT_X, SITE_ORIGIN_SHIFT_Z, eastBoundaryX } from '../data/layoutData';

export interface SurroundingDistrictContext {
  scene: THREE.Scene;
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAniso: number;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

export interface SurroundingDistrictHandles {
  updateTheme: (isDark: boolean) => void;
}

// Deterministic seeded pseudo-random generator (so layout looks identical every reload)
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createDistanceRingTexture(label: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.lineWidth = 8;
    ctx.strokeText(label, 128, 32);
    ctx.fillStyle = color;
    ctx.fillText(label, 128, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStripedAwningTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = stripeHex;
    for (let x = 0; x < 128; x += 24) {
      ctx.fillRect(x, 0, 10, 64);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createFacadeWindowTexture(
  wallHex: string,
  windowHex: string,
  frameHex: string,
  rows: number,
  cols: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle floor band lines
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillRect(0, r * rowH, 256, 3);
    }

    // Crisp recessed windows
    const cellW = 256 / cols;
    const w = cellW * 0.56;
    const h = rowH * 0.52;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellW + (cellW - w) / 2;
        const y = r * rowH + (rowH - h) / 2;
        ctx.fillStyle = frameHex;
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        ctx.fillStyle = windowHex;
        ctx.fillRect(x, y, w, h);
        // Subtle window mullion
        ctx.fillStyle = frameHex;
        ctx.fillRect(x + w / 2 - 1, y, 2, h);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Checks whether an (x, z) world meter coordinate stays clear of the Dewada Green
 * layout footprint and the main 40' eastern approach road.
 */
function isClearOfDewadaSite(x: number, z: number, margin = 12): boolean {
  // Dewada Green plots span roughly:
  // x: -46m .. +47m (at north) angling slightly west going south
  // z: -53m .. +52m
  if (x > -50 - margin && x < 50 + margin && z > -56 - margin && z < 56 + margin) {
    return false;
  }
  // Keep clear of the extended 40 ft east main road corridor (angled at -0.145)
  const zFt = z / FT_TO_M - SITE_ORIGIN_SHIFT_Z;
  const roadCenterX = (eastBoundaryX(zFt) + 20 + SITE_ORIGIN_SHIFT_X) * FT_TO_M;
  if (Math.abs(x - roadCenterX) < 12 + margin * 0.45) return false;

  // Keep clear of extended north & west cross avenues
  if (Math.abs(z - -46.5) < 9.5 + margin * 0.35 && x > -260 && x < 260) return false;
  if (Math.abs(x - -28) < 8 && z > -320 && z < 320) return false;

  return true;
}

/**
 * Builds rich, representative 3D surrounding buildings, commercial roadside shops
 * with awnings & glowing storefronts, residential duplex villas, mid-rise apartments,
 * connecting roads, compound walls, greenery, and concentric distance guide rings
 * around Dewada Green (up to a 700m visual context horizon).
 *
 * NOTE: All surrounding buildings/shops in the Three.js masterplan are unbranded,
 * representative architectural context (compliant with Google Maps Platform ToS).
 * Real Google Maps shops & landmarks within 700m are shown inside the "700m Map" mode.
 */
export function buildSurroundingDistrict3D(
  ctx: SurroundingDistrictContext
): SurroundingDistrictHandles {
  const { scene, isDark, isSoftwareGl, maxAniso, geometries, materials, textures } = ctx;
  const rng = createRng(24900185);
  const group = new THREE.Group();
  group.name = 'surrounding_district_3d';
  scene.add(group);

  // --- Shared procedural materials ---
  const extRoadMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x162030 : 0x526072,
    roughness: 0.88,
    metalness: 0.05,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x263244 : 0xcbd5e1,
    roughness: 0.86,
  });
  const wallMatsDark: THREE.MeshStandardMaterial[] = [];
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: isDark ? 0.62 : 0.08,
    roughness: 0.25,
  });
  const shopGlassMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xfde68a : 0x38bdf8,
    emissive: isDark ? 0xd97706 : 0x0284c7,
    emissiveIntensity: isDark ? 0.52 : 0.14,
    roughness: 0.18,
    metalness: 0.65,
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1f2937 : 0x475569,
    roughness: 0.62,
    metalness: 0.22,
  });
  const terraRoofMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x7c2d12 : 0xb45309,
    roughness: 0.72,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.45,
    metalness: 0.1,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.78,
    roughness: 0.22,
    emissive: 0x1d4ed8,
    emissiveIntensity: isDark ? 0.16 : 0.06,
  });
  const compoundWallMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x334155 : 0xd6d3d1,
    roughness: 0.88,
  });
  const signBoardMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0xf8fafc,
    roughness: 0.4,
    metalness: 0.25,
  });

  const paletteHexes = isDark
    ? ['#3b475a', '#4a5568', '#524943', '#36454f', '#465260', '#5b5349', '#2e3e52']
    : ['#e7e5e4', '#e2e8f0', '#f5ebe0', '#dce4d8', '#eadcc9', '#dde5ed', '#f1f5f9'];

  const facadeMaterials: THREE.MeshStandardMaterial[] = [];
  paletteHexes.forEach((hex, idx) => {
    const tex = createFacadeWindowTexture(
      hex,
      isDark ? '#f5c76b' : '#475569',
      isDark ? '#1e293b' : '#334155',
      idx % 2 === 0 ? 3 : 2,
      idx % 3 === 0 ? 4 : 3
    );
    tex.anisotropy = maxAniso;
    textures.push(tex);
    const m = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.76,
      metalness: 0.08,
    });
    facadeMaterials.push(m);
    wallMatsDark.push(m);
  });

  const awningColors: [string, string][] = [
    ['#dc2626', '#fef2f2'],
    ['#059669', '#ecfdf5'],
    ['#2563eb', '#eff6ff'],
    ['#d97706', '#fffbeb'],
    ['#7c3aed', '#f5f3ff'],
    ['#0d9488', '#f0fdfa'],
  ];
  const awningMats = awningColors.map(([c1, c2]) => {
    const tex = createStripedAwningTexture(c1, c2);
    tex.anisotropy = maxAniso;
    textures.push(tex);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
  });

  const neonAccentMats = [
    new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
    new THREE.MeshBasicMaterial({ color: 0xa78bfa }),
  ];

  materials.push(
    extRoadMat,
    sidewalkMat,
    winGlowMat,
    shopGlassMat,
    roofDarkMat,
    terraRoofMat,
    tankMat,
    solarMat,
    compoundWallMat,
    signBoardMat,
    ...facadeMaterials,
    ...awningMats,
    ...neonAccentMats
  );

  // --- Shared reusable geometries ---
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const tankGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.9, 8);
  const pitchedRoofGeo = new THREE.ConeGeometry(0.76, 1, 4);
  pitchedRoofGeo.rotateY(Math.PI / 4);
  const awningGeo = new THREE.PlaneGeometry(1, 1);
  awningGeo.rotateX(-Math.PI / 2 + 0.42);
  geometries.push(unitBox, tankGeo, pitchedRoofGeo, awningGeo);

  // --- 1. Extended Approach Roads connecting to the 700m horizon ---
  const addExtendedRoadSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const mesh = new THREE.Mesh(unitBox, extRoadMat);
    mesh.scale.set(width, 0.12, len);
    mesh.position.set((x1 + x2) / 2, 0.01, (z1 + z2) / 2);
    mesh.rotation.y = angle;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Continue 40 ft East Main Approach Road far North & South
  const mainRoadN = { x: (eastBoundaryX(-55) + 20 + SITE_ORIGIN_SHIFT_X) * FT_TO_M, z: (-55 + SITE_ORIGIN_SHIFT_Z) * FT_TO_M };
  const mainRoadS = { x: (eastBoundaryX(365) + 20 + SITE_ORIGIN_SHIFT_X) * FT_TO_M, z: (365 + SITE_ORIGIN_SHIFT_Z) * FT_TO_M };
  const dirX = mainRoadS.x - mainRoadN.x;
  const dirZ = mainRoadS.z - mainRoadN.z;
  const dLen = Math.hypot(dirX, dirZ);
  const ux = dirX / dLen;
  const uz = dirZ / dLen;

  addExtendedRoadSegment(
    mainRoadN.x - ux * 580,
    mainRoadN.z - uz * 580,
    mainRoadN.x + ux * 12,
    mainRoadN.z + uz * 12,
    12.2
  );
  addExtendedRoadSegment(
    mainRoadS.x - ux * 12,
    mainRoadS.z - uz * 12,
    mainRoadS.x + ux * 580,
    mainRoadS.z + uz * 580,
    12.2
  );

  // Extended East-West Avenue along Northern edge of site
  addExtendedRoadSegment(-680, -46.5, 680, -46.5, 8.2);
  // Secondary neighborhood cross-streets
  addExtendedRoadSegment(-680, 125, 680, 125, 7.6);
  addExtendedRoadSegment(-680, -195, 680, -195, 7.6);
  addExtendedRoadSegment(-165, -620, -165, 620, 7.6);
  addExtendedRoadSegment(175, -620, 175, 620, 7.6);

  // --- 2. Concentric Radius Scale Rings (100m, 250m, 500m, 700m) ---
  const ringSpecs = [
    { r: 100, color: 0x38bdf8, opacity: 0.24, label: '100m', labelHex: '#7dd3fc' },
    { r: 250, color: 0x38bdf8, opacity: 0.28, label: '250m', labelHex: '#7dd3fc' },
    { r: 500, color: 0xf59e0b, opacity: 0.3, label: '500m', labelHex: '#fcd34d' },
    { r: 700, color: 0x10b981, opacity: 0.45, label: '700m RADIUS', labelHex: '#6ee7b7' },
  ];

  const ringMats: THREE.MeshBasicMaterial[] = [];
  ringSpecs.forEach(({ r, color, opacity, label, labelHex }) => {
    const rGeo = new THREE.RingGeometry(r - 0.55, r + 0.55, 96);
    const rMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.y = 0.04;
    group.add(rMesh);
    geometries.push(rGeo);
    materials.push(rMat);
    ringMats.push(rMat);

    // Floating crisp ground distance marker on the north edge
    const lTex = createDistanceRingTexture(label, labelHex);
    lTex.anisotropy = maxAniso;
    textures.push(lTex);
    const lW = r === 700 ? 28 : 14;
    const lH = lW * 0.25;
    const lGeo = new THREE.PlaneGeometry(lW, lH);
    const lMat = new THREE.MeshBasicMaterial({
      map: lTex,
      transparent: true,
      depthWrite: false,
    });
    const lMesh = new THREE.Mesh(lGeo, lMat);
    lMesh.rotation.x = -Math.PI / 2;
    lMesh.position.set(0, 0.2, -r);
    group.add(lMesh);
    geometries.push(lGeo);
    materials.push(lMat);
  });

  // --- Helper: Build a detailed Commercial Shop Row facing the road ---
  const addCommercialShopRow = (
    cx: number,
    cz: number,
    rotY: number,
    bays: number,
    floors: number
  ) => {
    const bayW = 5.2;
    const totalW = bays * bayW;
    const depth = 9.2;
    const gFloorH = 3.9;
    const uFloorH = 3.3;
    const totalH = gFloorH + Math.max(0, floors - 1) * uFloorH;

    const shopGroup = new THREE.Group();
    shopGroup.position.set(cx, 0, cz);
    shopGroup.rotation.y = rotY;

    // Paved customer apron / footpath
    const apron = new THREE.Mesh(unitBox, sidewalkMat);
    apron.scale.set(totalW + 2.4, 0.22, depth + 4.4);
    apron.position.set(0, 0.11, -1.2);
    apron.receiveShadow = true;
    shopGroup.add(apron);

    // Main commercial block body
    const wallMat = facadeMaterials[Math.floor(rng() * facadeMaterials.length)];
    const body = new THREE.Mesh(unitBox, wallMat);
    body.scale.set(totalW, totalH, depth);
    body.position.set(0, 0.22 + totalH / 2, 0);
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    shopGroup.add(body);

    // Parapet roof slab
    const parapet = new THREE.Mesh(unitBox, roofDarkMat);
    parapet.scale.set(totalW + 0.55, 0.52, depth + 0.55);
    parapet.position.set(0, 0.22 + totalH + 0.26, 0);
    parapet.castShadow = !isSoftwareGl;
    shopGroup.add(parapet);

    // Individual retail bays along front (-Z face facing the road)
    for (let b = 0; b < bays; b++) {
      const bx = -totalW / 2 + bayW * (b + 0.5);
      const awningMat = awningMats[(b + Math.floor(rng() * awningMats.length)) % awningMats.length];
      const accentMat = neonAccentMats[(b + Math.floor(rng() * neonAccentMats.length)) % neonAccentMats.length];

      // Glowing glass shopfront
      const glass = new THREE.Mesh(unitBox, shopGlassMat);
      glass.scale.set(bayW * 0.82, 2.45, 0.16);
      glass.position.set(bx, 0.22 + 1.45, -depth / 2 - 0.05);
      shopGroup.add(glass);

      // Divider pilasters between shops
      const pillar = new THREE.Mesh(unitBox, roofDarkMat);
      pillar.scale.set(0.35, gFloorH, 0.45);
      pillar.position.set(bx - bayW / 2, 0.22 + gFloorH / 2, -depth / 2 - 0.1);
      shopGroup.add(pillar);

      // Fascia signboard box + clean illuminated strip
      const board = new THREE.Mesh(unitBox, signBoardMat);
      board.scale.set(bayW * 0.9, 0.72, 0.28);
      board.position.set(bx, 0.22 + gFloorH - 0.42, -depth / 2 - 0.22);
      shopGroup.add(board);

      const ledLine = new THREE.Mesh(unitBox, accentMat);
      ledLine.scale.set(bayW * 0.82, 0.12, 0.1);
      ledLine.position.set(bx, 0.22 + gFloorH - 0.42, -depth / 2 - 0.37);
      shopGroup.add(ledLine);

      // Striped slanted shop awning
      const awning = new THREE.Mesh(awningGeo, awningMat);
      awning.scale.set(bayW * 0.9, 1.55, 1);
      awning.position.set(bx, 0.22 + 2.85, -depth / 2 - 0.72);
      awning.rotation.z = Math.PI;
      shopGroup.add(awning);
    }

    // Upper floor continuous balcony slab if multi-story
    if (floors >= 2) {
      const balc = new THREE.Mesh(unitBox, sidewalkMat);
      balc.scale.set(totalW + 0.4, 0.24, 1.4);
      balc.position.set(0, 0.22 + gFloorH + 0.12, -depth / 2 - 0.65);
      shopGroup.add(balc);
    }

    // Rooftop water tank + solar array
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(totalW * 0.28, 0.22 + totalH + 0.95, depth * 0.18);
    shopGroup.add(tank);

    const solar = new THREE.Mesh(unitBox, solarMat);
    solar.scale.set(3.2, 0.08, 1.8);
    solar.position.set(-totalW * 0.22, 0.22 + totalH + 0.68, 0);
    solar.rotation.x = 0.22;
    shopGroup.add(solar);

    group.add(shopGroup);
  };

  // --- Helper: Build a Residential House / Villa ---
  const addResidentialHouse = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    floors: number,
    rotY: number,
    pitched: boolean
  ) => {
    const h = floors * 3.15 + 0.3;
    const hGroup = new THREE.Group();
    hGroup.position.set(cx, 0, cz);
    hGroup.rotation.y = rotY;

    // Compound plot wall pad
    const yard = new THREE.Mesh(unitBox, compoundWallMat);
    yard.scale.set(w + 2.8, 0.2, d + 2.8);
    yard.position.y = 0.1;
    yard.receiveShadow = true;
    hGroup.add(yard);

    const wallMat = facadeMaterials[Math.floor(rng() * facadeMaterials.length)];
    const body = new THREE.Mesh(unitBox, wallMat);
    body.scale.set(w, h, d);
    body.position.y = 0.2 + h / 2;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    hGroup.add(body);

    if (pitched) {
      const roof = new THREE.Mesh(pitchedRoofGeo, terraRoofMat);
      roof.scale.set(w * 1.08, 2.2, d * 1.08);
      roof.position.y = 0.2 + h + 1.05;
      roof.castShadow = !isSoftwareGl;
      hGroup.add(roof);
    } else {
      const slab = new THREE.Mesh(unitBox, roofDarkMat);
      slab.scale.set(w + 0.55, 0.34, d + 0.55);
      slab.position.y = 0.2 + h + 0.17;
      slab.castShadow = !isSoftwareGl;
      hGroup.add(slab);

      if (rng() > 0.45) {
        const tank = new THREE.Mesh(tankGeo, tankMat);
        tank.position.set(w * 0.24, 0.2 + h + 0.78, d * 0.22);
        hGroup.add(tank);
      }
    }

    // Small warm porch/balcony highlight
    const glow = new THREE.Mesh(unitBox, winGlowMat);
    glow.scale.set(w * 0.34, 0.9, 0.14);
    glow.position.set(0, 0.2 + 1.5, d / 2 + 0.05);
    hGroup.add(glow);

    group.add(hGroup);
  };

  // --- 3. Commercial Shop Rows right across the 40 ft Main Approach Road (East Side) ---
  const roadAngle = Math.atan2(dirX, dirZ) + Math.PI / 2; // facing west toward Dewada Green
  const shopRowZFt = [-10, 100, 210, 315];
  shopRowZFt.forEach((zFt, idx) => {
    const zWorld = (zFt + SITE_ORIGIN_SHIFT_Z) * FT_TO_M;
    const xRoadEast = (eastBoundaryX(zFt) + 40 + SITE_ORIGIN_SHIFT_X) * FT_TO_M;
    addCommercialShopRow(
      xRoadEast + 12.5,
      zWorld,
      roadAngle,
      idx % 2 === 0 ? 4 : 3,
      idx === 1 ? 2 : 1 + (idx % 2)
    );
  });

  // Commercial corner market plaza across the north avenue
  addCommercialShopRow(18, -68, 0, 4, 2);
  addCommercialShopRow(-18, -68, 0, 3, 2);
  // South market strip near main road
  addCommercialShopRow(72, 82, roadAngle, 3, 2);

  // --- 4. Surrounding 3D Neighborhood Buildings & Mid-Rise Blocks (up to ~340m) ---
  // Tighter residential villas & houses right around the plots (65m - 170m)
  for (let gx = -240; gx <= 240; gx += 26) {
    for (let gz = -220; gz <= 220; gz += 26) {
      const dist = Math.hypot(gx, gz);
      if (dist < 62 || dist > 260) continue;
      const jx = gx + (rng() - 0.5) * 7;
      const jz = gz + (rng() - 0.5) * 7;
      if (!isClearOfDewadaSite(jx, jz, 10)) continue;
      if (rng() < 0.24) continue; // natural open courtyards / green plots

      const isApartment = dist > 130 && rng() > 0.55;
      if (isApartment) {
        addResidentialHouse(
          jx,
          jz,
          12 + rng() * 6,
          10 + rng() * 5,
          3 + Math.floor(rng() * 3),
          Math.floor(rng() * 4) * (Math.PI / 2),
          false
        );
      } else {
        addResidentialHouse(
          jx,
          jz,
          8 + rng() * 4.5,
          7.5 + rng() * 4,
          1 + Math.floor(rng() * 2),
          Math.floor(rng() * 4) * (Math.PI / 2),
          rng() > 0.58
        );
      }
    }
  }

  // Outer skyline massing (instanced for super-fast rendering out to 680m radius!)
  const outerBuildings: { x: number; z: number; w: number; h: number; d: number; rot: number; c: number }[] = [];
  const outerShades = isDark
    ? [0x1e293b, 0x263449, 0x334155, 0x2d3748, 0x3b3847]
    : [0xcbd5e1, 0xd6d3d1, 0xe2e8f0, 0xbec9d6, 0xd1d5db];

  for (let i = 0; i < 210; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 265 + rng() * 395; // 265m to 660m (within 700m radius)
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    if (!isClearOfDewadaSite(x, z, 18)) continue;
    outerBuildings.push({
      x,
      z,
      w: 11 + rng() * 14,
      h: 6 + rng() * 18,
      d: 10 + rng() * 14,
      rot: rng() * Math.PI,
      c: outerShades[Math.floor(rng() * outerShades.length)],
    });
  }

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.08,
  });
  materials.push(outerMat);
  const outerMesh = new THREE.InstancedMesh(unitBox, outerMat, outerBuildings.length);
  outerMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  outerBuildings.forEach((b, i) => {
    dummy.position.set(b.x, b.h / 2, b.z);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.rotation.set(0, b.rot, 0);
    dummy.updateMatrix();
    outerMesh.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(b.c);
    outerMesh.setColorAt(i, tmpColor);
  });
  outerMesh.computeBoundingSphere();
  group.add(outerMesh);

  // --- 5. Instanced Surrounding District Trees (lush green belt inside 700m) ---
  const distTreePositions: [number, number][] = [];
  for (let i = 0; i < 160; i++) {
    const a = rng() * Math.PI * 2;
    const r = 68 + rng() * 310;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (!isClearOfDewadaSite(tx, tz, 8)) continue;
    distTreePositions.push([tx, tz]);
  }
  const tTrunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 2.5, 6);
  const tCrownGeo = new THREE.DodecahedronGeometry(1.9, 0);
  const tTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.94 });
  const tCrownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
  geometries.push(tTrunkGeo, tCrownGeo);
  materials.push(tTrunkMat, tCrownMat);

  const tTrunks = new THREE.InstancedMesh(tTrunkGeo, tTrunkMat, distTreePositions.length);
  const tCrowns = new THREE.InstancedMesh(tCrownGeo, tCrownMat, distTreePositions.length);
  const greens = [0x15803d, 0x166534, 0x14532d, 0x1f6e43, 0x16a34a];
  distTreePositions.forEach(([tx, tz], i) => {
    const s = 0.8 + rng() * 0.7;
    dummy.position.set(tx, 1.25 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rng() * 6.28, 0);
    dummy.updateMatrix();
    tTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.2 * s, tz);
    dummy.scale.set(s * 1.15, s * 0.95, s * 1.15);
    dummy.updateMatrix();
    tCrowns.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(greens[i % greens.length]);
    tCrowns.setColorAt(i, tmpColor);
  });
  tTrunks.computeBoundingSphere();
  tCrowns.computeBoundingSphere();
  group.add(tTrunks, tCrowns);

  const updateTheme = (nextDark: boolean) => {
    extRoadMat.color.setHex(nextDark ? 0x162030 : 0x526072);
    sidewalkMat.color.setHex(nextDark ? 0x263244 : 0xcbd5e1);
    winGlowMat.emissiveIntensity = nextDark ? 0.62 : 0.08;
    shopGlassMat.color.setHex(nextDark ? 0xfde68a : 0x38bdf8);
    shopGlassMat.emissive.setHex(nextDark ? 0xd97706 : 0x0284c7);
    shopGlassMat.emissiveIntensity = nextDark ? 0.52 : 0.14;
    roofDarkMat.color.setHex(nextDark ? 0x1f2937 : 0x475569);
    compoundWallMat.color.setHex(nextDark ? 0x334155 : 0xd6d3d1);
    ringMats.forEach((m, i) => {
      m.opacity = nextDark ? (i === 3 ? 0.48 : 0.28) : i === 3 ? 0.72 : 0.46;
    });
  };

  return { updateTheme };
}
