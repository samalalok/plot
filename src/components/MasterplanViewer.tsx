import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Compass,
  Image as ImageIcon,
  Layers,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Satellite,
} from 'lucide-react';
import {
  FT_TO_M,
  HOUSE_POLYGON_FT,
  OPEN_RESERVE_POLYGON_FT,
  PARK_POLYGON_FT,
  PLOTS,
  ROAD_POLYGONS_FT,
  SITE_ORIGIN_SHIFT_X,
  SITE_ORIGIN_SHIFT_Z,
  eastBoundaryX,
} from '../data/layoutData';
import type {
  InfoDrawerTab,
  Language,
  LivePlotRecord,
  PlotDefinition,
  PlotStatus,
} from '../types';
import { STATUS_LABELS, TRANSLATIONS } from '../i18n/translations';
import { SvgMasterplan2D } from './SvgMasterplan2D';
import { SurroundingGoogleMap700m } from './SurroundingGoogleMap700m';
import { buildSurroundingDistrict3D } from '../utils/surroundingDistrict3d';

interface MasterplanViewerProps {
  lang: Language;
  theme: 'dark' | 'light';
  inventoryMap: Record<string, LivePlotRecord>;
  selectedPlotNo: string | null;
  focusTrigger: { plotNo: string; nonce: number } | null;
  onSelectPlot: (plot: PlotDefinition) => void;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  heightClass?: string;
}

const DEFAULT_DIST = 114;
const DEFAULT_TARGET = new THREE.Vector3(0, 0, -4);
const DEFAULT_POS_3D = new THREE.Vector3(32, 68, 84);
const DEFAULT_POS_2D = new THREE.Vector3(0, 128, 0.2);

// Reusable scratch vectors (zero GC in animation loop)
const _tmpTarget = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _vehPos = new THREE.Vector3();
const _vehTan = new THREE.Vector3();

function createShapeFromFt(polyFt: [number, number][]): THREE.Shape {
  const shape = new THREE.Shape();
  polyFt.forEach(([xFt, zFt], i) => {
    const xm = xFt * FT_TO_M;
    const ym = -zFt * FT_TO_M;
    if (i === 0) shape.moveTo(xm, ym);
    else shape.lineTo(xm, ym);
  });
  shape.closePath();
  return shape;
}

function createPlotLabelTexture(
  plotNo: string,
  subArea: string,
  isScheduleRef: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const numFontSize = plotNo.length >= 3 ? 62 : 76;
    ctx.font = `700 ${numFontSize}px "Space Grotesk", "Manrope", sans-serif`;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.96)';
    ctx.lineWidth = 15;
    ctx.strokeText(plotNo, 128, 52);
    ctx.fillStyle = isScheduleRef ? '#bae6fd' : '#f8fafc';
    ctx.fillText(plotNo, 128, 52);

    ctx.font = `600 24px "IBM Plex Mono", monospace`;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.lineWidth = 8;
    ctx.strokeText(subArea, 128, 100);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(subArea, 128, 100);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoadLabelTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 96);
    ctx.font = `700 42px "Space Grotesk", "Manrope", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.lineWidth = 10;
    ctx.strokeText(text, 256, 48);
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundGridTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#0a1322' : '#c6d6c3';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.055)' : 'rgba(15, 23, 42, 0.055)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.09)' : 'rgba(15, 23, 42, 0.09)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.needsUpdate = true;
  return tex;
}

// Composite procedural 3D Car builder (forward axis = +Z)
function buildCarModel(
  bodyColor: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): THREE.Group {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.62,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.85,
    roughness: 0.12,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.92,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.85,
    roughness: 0.25,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  materials.push(bodyMat, glassMat, tireMat, rimMat, headMat, tailMat);

  // Lower chassis
  const baseGeo = new THREE.BoxGeometry(1.5, 0.52, 3.25);
  const base = new THREE.Mesh(baseGeo, bodyMat);
  base.position.y = 0.44;
  base.castShadow = true;
  car.add(base);

  // Upper cabin
  const cabinGeo = new THREE.BoxGeometry(1.28, 0.44, 1.72);
  const cabin = new THREE.Mesh(cabinGeo, bodyMat);
  cabin.position.set(0, 0.9, -0.14);
  cabin.castShadow = true;
  car.add(cabin);

  // Tinted windshield/window band
  const glassGeo = new THREE.BoxGeometry(1.32, 0.3, 1.48);
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(0, 0.88, -0.12);
  car.add(glass);

  // 4 wheels with rims
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8);
  hubGeo.rotateZ(Math.PI / 2);
  [
    [-0.72, 0.28, 0.98],
    [0.72, 0.28, 0.98],
    [-0.72, 0.28, -0.98],
    [0.72, 0.28, -0.98],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    const h = new THREE.Mesh(hubGeo, rimMat);
    h.position.set(wx, wy, wz);
    car.add(w, h);
  });

  // Headlights (+Z front) & Taillights (-Z rear)
  const lampGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
  [-0.48, 0.48].forEach((lx) => {
    const hl = new THREE.Mesh(lampGeo, headMat);
    hl.position.set(lx, 0.48, 1.63);
    const tl = new THREE.Mesh(lampGeo, tailMat);
    tl.position.set(lx, 0.5, -1.63);
    car.add(hl, tl);
  });

  geometries.push(baseGeo, cabinGeo, glassGeo, wheelGeo, hubGeo, lampGeo);
  return car;
}

// Composite procedural 3D Bike/Motorcycle with rider (forward axis = +Z)
function buildBikeModel(
  frameColor: number,
  jacketColor: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): THREE.Group {
  const bike = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    metalness: 0.65,
    roughness: 0.28,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.92,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.85,
  });
  const riderMat = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: 0.72,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.35,
    roughness: 0.25,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  materials.push(frameMat, tireMat, seatMat, riderMat, helmetMat, headMat, tailMat);

  // Two wheels
  const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 10);
  wGeo.rotateZ(Math.PI / 2);
  const fw = new THREE.Mesh(wGeo, tireMat);
  fw.position.set(0, 0.28, 0.64);
  const rw = new THREE.Mesh(wGeo, tireMat);
  rw.position.set(0, 0.28, -0.6);
  bike.add(fw, rw);

  // Slim body & tank
  const bodyGeo = new THREE.BoxGeometry(0.32, 0.38, 1.15);
  const body = new THREE.Mesh(bodyGeo, frameMat);
  body.position.set(0, 0.56, 0.02);
  body.castShadow = true;
  bike.add(body);

  // Seat
  const seatGeo = new THREE.BoxGeometry(0.28, 0.1, 0.58);
  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(0, 0.76, -0.18);
  bike.add(seat);

  // Handlebar
  const barGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.64, 6);
  barGeo.rotateZ(Math.PI / 2);
  const bar = new THREE.Mesh(barGeo, seatMat);
  bar.position.set(0, 0.96, 0.42);
  bike.add(bar);

  // Rider torso + helmet
  const torsoGeo = new THREE.BoxGeometry(0.42, 0.58, 0.34);
  const torso = new THREE.Mesh(torsoGeo, riderMat);
  torso.position.set(0, 1.1, -0.05);
  torso.rotation.x = 0.24;
  torso.castShadow = true;
  const helmGeo = new THREE.SphereGeometry(0.2, 10, 8);
  const helm = new THREE.Mesh(helmGeo, helmetMat);
  helm.position.set(0, 1.54, 0.08);
  bike.add(torso, helm);

  // Headlight & taillight
  const hlGeo = new THREE.BoxGeometry(0.18, 0.12, 0.08);
  const hl = new THREE.Mesh(hlGeo, headMat);
  hl.position.set(0, 0.84, 0.62);
  const tl = new THREE.Mesh(hlGeo, tailMat);
  tl.position.set(0, 0.68, -0.62);
  bike.add(hl, tl);

  geometries.push(wGeo, bodyGeo, seatGeo, barGeo, torsoGeo, helmGeo, hlGeo);
  return bike;
}

const STATUS_COLORS_DARK: Record<PlotStatus, number> = {
  available: 0x059669,
  booked: 0xd97706,
  sold: 0xbe123c,
};

const STATUS_EDGE_DARK: Record<PlotStatus, number> = {
  available: 0x34d399,
  booked: 0xfbbf24,
  sold: 0xfb7185,
};

const STATUS_COLORS_LIGHT: Record<PlotStatus, number> = {
  available: 0x10b981,
  booked: 0xf59e0b,
  sold: 0xe11d48,
};

interface MovingVehicle {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  progress: number;
  speed: number; // fraction of curve per second
  bobOffset: number;
}

export const MasterplanViewer: React.FC<MasterplanViewerProps> = ({
  lang,
  theme,
  inventoryMap,
  selectedPlotNo,
  focusTrigger,
  onSelectPlot,
  onOpenDrawer,
  heightClass = 'h-full',
}) => {
  const t = TRANSLATIONS[lang];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d' | 'satellite'>('3d');
  const [overlayEnabled, setOverlayEnabled] = useState(true);
  const [statusFilter, setStatusFilter] = useState<PlotStatus | 'all'>('all');
  const [compassDeg, setCompassDeg] = useState(0);
  const [zoomPct, setZoomPct] = useState(100);
  const [webglFailed, setWebglFailed] = useState(false);
  const [gmapSignal, setGmapSignal] = useState<{
    action: 'zoomIn' | 'zoomOut' | 'reset' | 'north';
    nonce: number;
  } | null>(null);
  const isSatelliteMode = viewMode === 'satellite';
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const [hoverInfo, setHoverInfo] = useState<{
    plot: PlotDefinition;
    status: PlotStatus;
    x: number;
    y: number;
  } | null>(null);

  const callbacksRef = useRef({ onSelectPlot, inventoryMap });
  callbacksRef.current = { onSelectPlot, inventoryMap };

  const visualStateRef = useRef({
    theme,
    overlayEnabled,
    statusFilter,
    selectedPlotNo,
    inventoryMap,
    hoveredPlotNo: null as string | null,
  });
  visualStateRef.current = {
    theme,
    overlayEnabled,
    statusFilter,
    selectedPlotNo,
    inventoryMap,
    hoveredPlotNo: hoverInfo?.plot.plotNo || null,
  };

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const flyTargetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const updateVisualsRef = useRef<(() => void) | null>(null);
  const updateThemeRef = useRef<((nextTheme: 'dark' | 'light') => void) | null>(null);

  const counts = useMemo(() => {
    const res = { available: 0, booked: 0, sold: 0 };
    PLOTS.forEach((p) => {
      const st = inventoryMap[p.plotNo]?.status || p.defaultStatus;
      res[st] += 1;
    });
    return res;
  }, [inventoryMap]);

  useEffect(() => {
    if (isSatelliteMode) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      setWebglFailed(true);
      renderer.dispose();
      return;
    }

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 560;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const initialIsDark = visualStateRef.current.theme === 'dark';
    const darkBg = new THREE.Color(0x040914);
    const lightBg = new THREE.Color(0xcde0f0);
    scene.background = initialIsDark ? darkBg.clone() : lightBg.clone();
    scene.fog = new THREE.FogExp2(initialIsDark ? 0x040914 : 0xcde0f0, 0.00125);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initialIsDark ? 0.25 : 0.56;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 2100);
    camera.position.copy(viewModeRef.current === '2d' ? DEFAULT_POS_2D : DEFAULT_POS_3D);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minDistance = 22;
    controls.maxDistance = 520;
    controls.update();
    controlsRef.current = controls;

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    // Lighting rig: warm directional key + cool sky/ground fill + crisp rim light
    const hemiLight = new THREE.HemisphereLight(
      initialIsDark ? 0x7ab8ff : 0xe0f2fe,
      initialIsDark ? 0x0f172a : 0x5c6b57,
      initialIsDark ? 0.72 : 1.0
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, initialIsDark ? 1.65 : 2.15);
    keyLight.position.set(72, 98, 66);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -100;
    keyLight.shadow.camera.right = 100;
    keyLight.shadow.camera.top = 100;
    keyLight.shadow.camera.bottom = -100;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 260;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, initialIsDark ? 0.5 : 0.35);
    rimLight.position.set(-80, 48, -75);
    scene.add(rimLight);

    // Ground terrain
    const groundTexDark = createGroundGridTexture(true);
    const groundTexLight = createGroundGridTexture(false);
    groundTexDark.anisotropy = maxAniso;
    groundTexLight.anisotropy = maxAniso;
    textures.push(groundTexDark, groundTexLight);

    groundTexDark.repeat.set(32, 32);
    groundTexLight.repeat.set(32, 32);
    const groundGeo = new THREE.PlaneGeometry(1760, 1760);
    const groundMat = new THREE.MeshStandardMaterial({
      map: initialIsDark ? groundTexDark : groundTexLight,
      roughness: 0.94,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.08;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);
    geometries.push(groundGeo);
    materials.push(groundMat);

    // Rich 3D surrounding neighborhood: commercial shop rows, houses, villas, apartments & 700m radius rings
    const surroundingDistrict = buildSurroundingDistrict3D({
      scene,
      isDark: initialIsDark,
      isSoftwareGl,
      maxAniso,
      geometries,
      materials,
      textures,
    });

    // Unplotted central parcel base pad
    const reserveShape = createShapeFromFt(OPEN_RESERVE_POLYGON_FT);
    const reserveGeo = new THREE.ShapeGeometry(reserveShape);
    const reserveMat = new THREE.MeshStandardMaterial({
      color: initialIsDark ? 0x101c2f : 0xc0d1c3,
      roughness: 0.9,
    });
    const reserveMesh = new THREE.Mesh(reserveGeo, reserveMat);
    reserveMesh.rotation.x = -Math.PI / 2;
    reserveMesh.position.y = 0.02;
    reserveMesh.receiveShadow = true;
    scene.add(reserveMesh);
    geometries.push(reserveGeo);
    materials.push(reserveMat);

    const reservePts3 = OPEN_RESERVE_POLYGON_FT.map(
      ([x, z]) => new THREE.Vector3(x * FT_TO_M, 0.14, z * FT_TO_M)
    );
    reservePts3.push(reservePts3[0].clone());
    const reserveBorderGeo = new THREE.BufferGeometry().setFromPoints(reservePts3);
    const reserveBorderMat = new THREE.LineBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.48,
    });
    scene.add(new THREE.Line(reserveBorderGeo, reserveBorderMat));
    geometries.push(reserveBorderGeo);
    materials.push(reserveBorderMat);

    // Asphalt Roads with subtle raised curbs
    const roadMat = new THREE.MeshStandardMaterial({
      color: initialIsDark ? 0x1a2333 : 0x4b596a,
      roughness: 0.86,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    materials.push(roadMat);

    const curbMat = new THREE.MeshStandardMaterial({
      color: initialIsDark ? 0x475569 : 0xe2e8f0,
      roughness: 0.78,
      metalness: 0.05,
    });
    materials.push(curbMat);

    ROAD_POLYGONS_FT.forEach((road) => {
      const shape = createShapeFromFt(road.poly);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, roadMat);
      mesh.receiveShadow = true;
      scene.add(mesh);
      geometries.push(geo);

      const edgePts = road.poly.map(([x, z]) => new THREE.Vector3(x * FT_TO_M, 0.17, z * FT_TO_M));
      edgePts.push(edgePts[0].clone());
      const eGeo = new THREE.BufferGeometry().setFromPoints(edgePts);
      const eMat = new THREE.LineBasicMaterial({
        color: initialIsDark ? 0x64748b : 0xf1f5f9,
        transparent: true,
        opacity: 0.75,
      });
      scene.add(new THREE.Line(eGeo, eMat));
      geometries.push(eGeo);
      materials.push(eMat);
    });

    // Crisp dashed lane centerlines on 40' main road & all 25' internal roads
    const dashMat = new THREE.LineDashedMaterial({
      color: 0xf8fafc,
      dashSize: 2.0,
      gapSize: 1.6,
      transparent: true,
      opacity: 0.65,
    });
    materials.push(dashMat);

    const addDashedLine = (pts: [number, number][]) => {
      const g = new THREE.BufferGeometry().setFromPoints(
        pts.map(([x, z]) => new THREE.Vector3(x * FT_TO_M, 0.19, z * FT_TO_M))
      );
      const line = new THREE.Line(g, dashMat);
      line.computeLineDistances();
      scene.add(line);
      geometries.push(g);
    };
    // East 40' road centerline
    addDashedLine([
      [eastBoundaryX(-50) + 20 + SITE_ORIGIN_SHIFT_X, -50 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(360) + 20 + SITE_ORIGIN_SHIFT_X, 360 + SITE_ORIGIN_SHIFT_Z],
    ]);
    // North 25' road centerline
    addDashedLine([
      [8 + SITE_ORIGIN_SHIFT_X, 12.5 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(12.5) + SITE_ORIGIN_SHIFT_X, 12.5 + SITE_ORIGIN_SHIFT_Z],
    ]);
    // West 25' road centerline
    addDashedLine([
      [60.5 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [60.5 + SITE_ORIGIN_SHIFT_X, 318 + SITE_ORIGIN_SHIFT_Z],
    ]);
    // Center 25' road centerline
    addDashedLine([
      [135.5 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [135.5 + SITE_ORIGIN_SHIFT_X, 318 + SITE_ORIGIN_SHIFT_Z],
    ]);
    // East stub centerline
    addDashedLine([
      [220.5 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [220.5 + SITE_ORIGIN_SHIFT_X, 90 + SITE_ORIGIN_SHIFT_Z],
    ]);

    // Zebra crosswalk stripes at the grand township entrance
    const stripeGeo = new THREE.BoxGeometry(0.45, 0.02, 1.5);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.75 });
    const entryX = (eastBoundaryX(12.5) + SITE_ORIGIN_SHIFT_X) * FT_TO_M;
    const entryZ = (12.5 + SITE_ORIGIN_SHIFT_Z) * FT_TO_M;
    for (let i = -2; i <= 2; i++) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.set(entryX - 0.6, 0.17, entryZ + i * 1.15);
      s.rotation.y = Math.PI / 2;
      scene.add(s);
    }
    geometries.push(stripeGeo);
    materials.push(stripeMat);

    // Grand Entrance Gate Portal (composite architectural structure)
    const gateGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6bfa2, roughness: 0.65, metalness: 0.05 });
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const pillarGeo = new THREE.BoxGeometry(1.15, 4.6, 1.15);
    const canopyGeo = new THREE.BoxGeometry(2.2, 0.55, 8.8);
    const ledStripGeo = new THREE.BoxGeometry(0.32, 0.08, 7.6);
    const kioskGeo = new THREE.BoxGeometry(1.5, 2.3, 1.6);

    [-3.6, 3.6].forEach((pz) => {
      const p = new THREE.Mesh(pillarGeo, stoneMat);
      p.position.set(0, 2.3, pz);
      p.castShadow = true;
      gateGroup.add(p);
    });
    const canopy = new THREE.Mesh(canopyGeo, basaltMat);
    canopy.position.set(0, 4.82, 0);
    canopy.castShadow = true;
    const led = new THREE.Mesh(ledStripGeo, glowMat);
    led.position.set(0, 4.5, 0);
    const kiosk = new THREE.Mesh(kioskGeo, basaltMat);
    kiosk.position.set(0.35, 1.15, -2.0);
    gateGroup.add(canopy, led, kiosk);
    gateGroup.position.set(entryX - 2.2, 0.15, entryZ);
    gateGroup.rotation.y = -0.05;
    scene.add(gateGroup);
    geometries.push(pillarGeo, canopyGeo, ledStripGeo, kioskGeo);
    materials.push(stoneMat, basaltMat, glowMat);

    // Road text planes
    const roadLabels: {
      text: string;
      color: string;
      x: number;
      z: number;
      rotY: number;
      w: number;
      h: number;
    }[] = [
      { text: "25' WIDE ROAD", color: '#fca5a5', x: -55, z: -152.5, rotY: 0, w: 18, h: 3.4 },
      { text: "25' WIDE ROAD", color: '#fca5a5', x: 54, z: -152.5, rotY: 0, w: 18, h: 3.4 },
      { text: "25' WIDE ROAD", color: '#fca5a5', x: -91.5, z: 8, rotY: Math.PI / 2, w: 20, h: 3.6 },
      { text: "25' WIDE ROAD", color: '#fca5a5', x: -16.5, z: 8, rotY: Math.PI / 2, w: 20, h: 3.6 },
      { text: "40' WIDE ROAD", color: '#93c5fd', x: 152, z: 8, rotY: Math.PI / 2 - 0.145, w: 24, h: 4.2 },
    ];
    roadLabels.forEach((rl) => {
      const tex = createRoadLabelTexture(rl.text, rl.color);
      tex.anisotropy = maxAniso;
      textures.push(tex);
      const geo = new THREE.PlaneGeometry(rl.w, rl.h);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rl.rotY;
      mesh.position.set(rl.x * FT_TO_M, 0.24, rl.z * FT_TO_M);
      scene.add(mesh);
      geometries.push(geo);
      materials.push(mat);
    });

    // Landscaped Park / Open Space zone
    const parkShape = createShapeFromFt(PARK_POLYGON_FT);
    const parkGeo = new THREE.ExtrudeGeometry(parkShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    parkGeo.rotateX(-Math.PI / 2);
    const parkMat = new THREE.MeshStandardMaterial({
      color: initialIsDark ? 0x115e42 : 0x4ade80,
      roughness: 0.92,
    });
    const parkMesh = new THREE.Mesh(parkGeo, parkMat);
    parkMesh.receiveShadow = true;
    scene.add(parkMesh);
    geometries.push(parkGeo);
    materials.push(parkMat);

    const parkCenterX =
      (PARK_POLYGON_FT.reduce((a, b) => a + b[0], 0) / PARK_POLYGON_FT.length) * FT_TO_M;
    const parkCenterZ =
      (PARK_POLYGON_FT.reduce((a, b) => a + b[1], 0) / PARK_POLYGON_FT.length) * FT_TO_M;
    const pathGeo = new THREE.RingGeometry(2.8, 3.85, 32);
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.85,
      metalness: 0.02,
    });
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.position.set(parkCenterX, 0.43, parkCenterZ);
    pathMesh.receiveShadow = true;
    scene.add(pathMesh);
    geometries.push(pathGeo);
    materials.push(pathMat);

    // Park timber pavilion + warm LED eave ring
    const gazeboGroup = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.3, 8);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 });
    const roofGeo = new THREE.BoxGeometry(3.4, 0.24, 3.4);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.52,
      metalness: 0.38,
    });
    [
      [-1.2, -1.2],
      [1.2, -1.2],
      [-1.2, 1.2],
      [1.2, 1.2],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.15, pz);
      post.castShadow = true;
      gazeboGroup.add(post);
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 2.35;
    roof.castShadow = true;
    const gGlowGeo = new THREE.BoxGeometry(2.6, 0.06, 2.6);
    const gGlow = new THREE.Mesh(gGlowGeo, glowMat);
    gGlow.position.y = 2.21;
    gazeboGroup.add(roof, gGlow);
    gazeboGroup.position.set(parkCenterX, 0.4, parkCenterZ);
    scene.add(gazeboGroup);
    geometries.push(postGeo, roofGeo, gGlowGeo);
    materials.push(woodMat, roofMat);

    // Warm park bollard lights
    const bollardGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.65, 6);
    const bollardCapGeo = new THREE.SphereGeometry(0.1, 8, 6);
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
    [
      [parkCenterX - 3.9, parkCenterZ - 0.5],
      [parkCenterX + 3.9, parkCenterZ + 0.5],
      [parkCenterX, parkCenterZ - 4.1],
      [parkCenterX, parkCenterZ + 4.1],
    ].forEach(([bx, bz]) => {
      const b = new THREE.Mesh(bollardGeo, bollardMat);
      b.position.set(bx, 0.72, bz);
      const cap = new THREE.Mesh(bollardCapGeo, glowMat);
      cap.position.set(bx, 1.08, bz);
      scene.add(b, cap);
    });
    geometries.push(bollardGeo, bollardCapGeo);
    materials.push(bollardMat);

    // Upgraded Existing "HOUSE" parcel & contemporary 2-story villa model
    const housePadShape = createShapeFromFt(HOUSE_POLYGON_FT);
    const housePadGeo = new THREE.ExtrudeGeometry(housePadShape, { depth: 0.3, bevelEnabled: false });
    housePadGeo.rotateX(-Math.PI / 2);
    const housePadMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.84 });
    const housePadMesh = new THREE.Mesh(housePadGeo, housePadMat);
    housePadMesh.receiveShadow = true;
    scene.add(housePadMesh);
    geometries.push(housePadGeo);
    materials.push(housePadMat);

    const hx = (HOUSE_POLYGON_FT.reduce((a, b) => a + b[0], 0) / HOUSE_POLYGON_FT.length) * FT_TO_M;
    const hz = (HOUSE_POLYGON_FT.reduce((a, b) => a + b[1], 0) / HOUSE_POLYGON_FT.length) * FT_TO_M;
    const houseGroup = new THREE.Group();
    const hBodyGeo = new THREE.BoxGeometry(7.2, 2.8, 5.2);
    const hUpperGeo = new THREE.BoxGeometry(5.2, 2.3, 4.4);
    const hBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.62 });
    const hAccentMat = new THREE.MeshStandardMaterial({ color: 0xc2b29f, roughness: 0.7 });
    const hRoofGeo = new THREE.BoxGeometry(8.0, 0.34, 5.9);
    const hTopRoofGeo = new THREE.BoxGeometry(5.8, 0.3, 4.9);
    const hRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.3 });
    const hWinGeo = new THREE.BoxGeometry(7.26, 0.82, 2.8);
    const hWin2Geo = new THREE.BoxGeometry(5.26, 0.72, 2.1);
    const hWinMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });

    const hBody = new THREE.Mesh(hBodyGeo, hBodyMat);
    hBody.position.y = 1.4;
    hBody.castShadow = true;
    const hRoof = new THREE.Mesh(hRoofGeo, hRoofMat);
    hRoof.position.y = 2.95;
    hRoof.castShadow = true;
    const hUpper = new THREE.Mesh(hUpperGeo, hAccentMat);
    hUpper.position.set(-0.6, 4.2, 0);
    hUpper.castShadow = true;
    const hTopRoof = new THREE.Mesh(hTopRoofGeo, hRoofMat);
    hTopRoof.position.set(-0.6, 5.45, 0);
    const hWin = new THREE.Mesh(hWinGeo, hWinMat);
    hWin.position.y = 1.55;
    const hWin2 = new THREE.Mesh(hWin2Geo, hWinMat);
    hWin2.position.set(-0.6, 4.25, 0);
    houseGroup.add(hBody, hRoof, hUpper, hTopRoof, hWin, hWin2);
    houseGroup.position.set(hx, 0.3, hz);
    houseGroup.rotation.y = -0.145;
    scene.add(houseGroup);
    geometries.push(hBodyGeo, hUpperGeo, hRoofGeo, hTopRoofGeo, hWinGeo, hWin2Geo);
    materials.push(hBodyMat, hAccentMat, hRoofMat, hWinMat);

    const houseLabelTex = createRoadLabelTexture('EXISTING HOUSE', '#fde68a');
    houseLabelTex.anisotropy = maxAniso;
    textures.push(houseLabelTex);
    const hlGeo = new THREE.PlaneGeometry(7.6, 1.5);
    const hlMat = new THREE.MeshBasicMaterial({ map: houseLabelTex, transparent: true, depthWrite: false });
    const hlMesh = new THREE.Mesh(hlGeo, hlMat);
    hlMesh.rotation.x = -Math.PI / 2;
    hlMesh.position.set(hx, 5.95, hz);
    scene.add(hlMesh);
    geometries.push(hlGeo);
    materials.push(hlMat);

    // Multi-tier Instanced Trees (trunk + lower crown + upper crown)
    const treePositions: [number, number, number][] = [];
    for (let z = -30; z <= 330; z += 34) {
      const ex = eastBoundaryX(z) + 46 + SITE_ORIGIN_SHIFT_X;
      treePositions.push([ex * FT_TO_M, 0, (z + SITE_ORIGIN_SHIFT_Z) * FT_TO_M]);
    }
    for (let x = -145; x <= 140; x += 34) {
      treePositions.push([x * FT_TO_M, 0, -172 * FT_TO_M]);
    }
    [
      [parkCenterX - 4.0, 0.34, parkCenterZ - 4.0],
      [parkCenterX + 3.6, 0.34, parkCenterZ - 3.6],
      [parkCenterX - 4.2, 0.34, parkCenterZ + 3.8],
      [parkCenterX + 3.5, 0.34, parkCenterZ + 4.3],
    ].forEach(([tx, ty, tz]) => treePositions.push([tx, ty, tz]));
    for (let z = -150; z <= 165; z += 40) {
      treePositions.push([-166 * FT_TO_M, 0, z * FT_TO_M]);
    }
    for (let z = -120; z <= 130; z += 56) {
      treePositions.push([-152 * FT_TO_M, 0, z * FT_TO_M]);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.3, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    const crown1Geo = new THREE.DodecahedronGeometry(1.5, 0);
    const crown2Geo = new THREE.DodecahedronGeometry(1.05, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crowns1 = new THREE.InstancedMesh(crown1Geo, crownMat, treePositions.length);
    const crowns2 = new THREE.InstancedMesh(crown2Geo, crownMat, treePositions.length);
    trunks.castShadow = !isSoftwareGl;
    crowns1.castShadow = !isSoftwareGl;
    crowns2.castShadow = !isSoftwareGl;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const canopyShades = [0x15803d, 0x166534, 0x14532d, 0x1f6e43, 0x228b4f, 0x16a34a];
    treePositions.forEach(([x, y, z], i) => {
      const s = 0.86 + ((i * 37) % 10) * 0.036;
      dummy.position.set(x, y + 1.15 * s, z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 2.75 * s, z);
      dummy.scale.set(s * 1.12, s * 0.92, s * 1.12);
      dummy.rotation.set(i * 0.2, i * 1.3, 0);
      dummy.updateMatrix();
      crowns1.setMatrixAt(i, dummy.matrix);
      tint.setHex(canopyShades[i % canopyShades.length]);
      crowns1.setColorAt(i, tint);

      dummy.position.set(x + 0.18, y + 3.95 * s, z - 0.12);
      dummy.scale.set(s * 0.95, s * 0.88, s * 0.95);
      dummy.rotation.set(i * 0.4, i * 2.1, 0);
      dummy.updateMatrix();
      crowns2.setMatrixAt(i, dummy.matrix);
      tint.setHex(canopyShades[(i + 2) % canopyShades.length]);
      crowns2.setColorAt(i, tint);
    });
    trunks.computeBoundingSphere();
    crowns1.computeBoundingSphere();
    crowns2.computeBoundingSphere();
    scene.add(trunks, crowns1, crowns2);
    geometries.push(trunkGeo, crown1Geo, crown2Geo);
    materials.push(trunkMat, crownMat);

    // Streetlight poles along internal & main approach roads
    const poleCoords: [number, number][] = [];
    for (let z = -130; z <= 135; z += 52) {
      poleCoords.push([-91.5 * FT_TO_M, z * FT_TO_M]);
      poleCoords.push([-16.5 * FT_TO_M, z * FT_TO_M]);
    }
    for (let z = -30; z <= 310; z += 58) {
      poleCoords.push([(eastBoundaryX(z) + 41 + SITE_ORIGIN_SHIFT_X) * FT_TO_M, (z + SITE_ORIGIN_SHIFT_Z) * FT_TO_M]);
    }
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 4.1, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
    const bulbGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCoords.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, poleCoords.length);
    poleCoords.forEach(([x, z], i) => {
      dummy.position.set(x, 2.05, z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 4.12, z);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    });
    poles.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    scene.add(poles, bulbs);
    geometries.push(poleGeo, bulbGeo);
    materials.push(poleMat, bulbMat);

    // Interactive Plot Meshes + Corner Demarcation Pillars + Crisp Outlines + Labels
    interface PlotEntry {
      def: PlotDefinition;
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      borderLine: THREE.LineLoop;
      borderMat: THREE.LineBasicMaterial;
      labelMesh: THREE.Mesh;
      labelMat: THREE.MeshBasicMaterial;
    }

    const plotEntries: PlotEntry[] = [];
    const clickableMeshes: THREE.Mesh[] = [];
    const cornerPosts: [number, number, number][] = [];

    PLOTS.forEach((plot) => {
      const shape = createShapeFromFt(plot.polygonFt);

      // Subtle stone plinth base under every plot
      const plinthGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false });
      plinthGeo.rotateX(-Math.PI / 2);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: initialIsDark ? 0x1e293b : 0x94a3b8,
        roughness: 0.88,
      });
      const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
      plinthMesh.receiveShadow = true;
      scene.add(plinthMesh);
      geometries.push(plinthGeo);
      materials.push(plinthMat);

      const heightDepth = plot.isScheduleRef ? 0.56 : 0.72;
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: heightDepth,
        bevelEnabled: true,
        bevelThickness: 0.09,
        bevelSize: 0.09,
        bevelSegments: 2,
      });
      geo.rotateX(-Math.PI / 2);

      const mat = new THREE.MeshStandardMaterial({
        color: STATUS_COLORS_DARK[plot.defaultStatus],
        roughness: 0.44,
        metalness: 0.14,
        transparent: true,
        opacity: 0.96,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.22;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.userData = { plotDef: plot };
      scene.add(mesh);
      clickableMeshes.push(mesh);
      geometries.push(geo);
      materials.push(mat);

      const topY = 0.22 + heightDepth + 0.1;
      const bPts = plot.polygonFt.map(([x, z]) => {
        const xm = x * FT_TO_M;
        const zm = z * FT_TO_M;
        cornerPosts.push([xm, topY + 0.08, zm]);
        return new THREE.Vector3(xm, topY + 0.02, zm);
      });
      const bGeo = new THREE.BufferGeometry().setFromPoints(bPts);
      const bMat = new THREE.LineBasicMaterial({
        color: plot.isScheduleRef ? 0x38bdf8 : STATUS_EDGE_DARK[plot.defaultStatus],
        transparent: true,
        opacity: 0.98,
      });
      const borderLine = new THREE.LineLoop(bGeo, bMat);
      scene.add(borderLine);
      geometries.push(bGeo);
      materials.push(bMat);

      const minX = Math.min(...plot.polygonFt.map((pt) => pt[0])) * FT_TO_M;
      const maxX = Math.max(...plot.polygonFt.map((pt) => pt[0])) * FT_TO_M;
      const minZ = Math.min(...plot.polygonFt.map((pt) => pt[1])) * FT_TO_M;
      const maxZ = Math.max(...plot.polygonFt.map((pt) => pt[1])) * FT_TO_M;
      const pw = maxX - minX;
      const pd = maxZ - minZ;
      const labelW = Math.min(pw * 0.92, 10.2);
      const labelH = Math.min(pd * 0.88, labelW * 0.5);

      const labelTex = createPlotLabelTexture(
        plot.plotNo,
        `${Math.round(plot.areaSqFt)} sf`,
        plot.isScheduleRef
      );
      labelTex.anisotropy = maxAniso;
      textures.push(labelTex);

      const lGeo = new THREE.PlaneGeometry(labelW, labelH);
      const lMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      });
      const labelMesh = new THREE.Mesh(lGeo, lMat);
      labelMesh.rotation.x = -Math.PI / 2;
      labelMesh.position.set(plot.centerFt[0] * FT_TO_M, topY + 0.05, plot.centerFt[1] * FT_TO_M);
      scene.add(labelMesh);
      geometries.push(lGeo);
      materials.push(lMat);

      plotEntries.push({
        def: plot,
        mesh,
        mat,
        borderLine,
        borderMat: bMat,
        labelMesh,
        labelMat: lMat,
      });
    });

    // Instanced survey corner boundary pillars
    const markerGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
    const markerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    const markers = new THREE.InstancedMesh(markerGeo, markerMat, cornerPosts.length);
    cornerPosts.forEach(([mx, my, mz], idx) => {
      dummy.position.set(mx, my, mz);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      markers.setMatrixAt(idx, dummy.matrix);
    });
    markers.computeBoundingSphere();
    scene.add(markers);
    geometries.push(markerGeo);
    materials.push(markerMat);

    // Build road traffic splines & moving cars + bikes!
    const roadY = 0.16;
    const toWorld = (xFt: number, zFt: number) =>
      new THREE.Vector3((xFt + SITE_ORIGIN_SHIFT_X) * FT_TO_M, roadY, (zFt + SITE_ORIGIN_SHIFT_Z) * FT_TO_M);

    // Lane 1: 40' Main East Road — Southbound (inner west lane)
    const eastSouthCurve = new THREE.CatmullRomCurve3([
      toWorld(eastBoundaryX(-52) + 12, -52),
      toWorld(eastBoundaryX(60) + 12, 60),
      toWorld(eastBoundaryX(180) + 12, 180),
      toWorld(eastBoundaryX(358) + 12, 358),
    ]);

    // Lane 2: 40' Main East Road — Northbound (outer east lane)
    const eastNorthCurve = new THREE.CatmullRomCurve3([
      toWorld(eastBoundaryX(358) + 28, 358),
      toWorld(eastBoundaryX(180) + 28, 180),
      toWorld(eastBoundaryX(60) + 28, 60),
      toWorld(eastBoundaryX(-52) + 28, -52),
    ]);

    // Lane 3: Internal 25' Road Loop (North -> West -> Center)
    const internalNorthWestCurve = new THREE.CatmullRomCurve3([
      toWorld(eastBoundaryX(12.5) - 6, 12.5),
      toWorld(160, 12.5),
      toWorld(60.5, 12.5),
      toWorld(60.5, 120),
      toWorld(60.5, 295),
    ]);

    // Lane 4: Center 25' Road Northbound -> East towards main road
    const internalCenterEastCurve = new THREE.CatmullRomCurve3([
      toWorld(135.5, 305),
      toWorld(135.5, 180),
      toWorld(135.5, 60),
      toWorld(135.5, 12.5),
      toWorld(eastBoundaryX(12.5) - 4, 12.5),
    ]);

    // Lane 5: East Stub road cruising gently
    const eastStubCurve = new THREE.CatmullRomCurve3([
      toWorld(220.5, 86),
      toWorld(220.5, 45),
      toWorld(220.5, 12.5),
      toWorld(eastBoundaryX(12.5) - 6, 12.5),
    ]);

    const vehicles: MovingVehicle[] = [];
    const spawnCar = (color: number, curve: THREE.CatmullRomCurve3, progress: number, speed: number) => {
      const g = buildCarModel(color, geometries, materials);
      scene.add(g);
      vehicles.push({ group: g, curve, progress, speed, bobOffset: Math.random() * 6.28 });
    };
    const spawnBike = (
      frameColor: number,
      jacketColor: number,
      curve: THREE.CatmullRomCurve3,
      progress: number,
      speed: number
    ) => {
      const g = buildBikeModel(frameColor, jacketColor, geometries, materials);
      scene.add(g);
      vehicles.push({ group: g, curve, progress, speed, bobOffset: Math.random() * 6.28 });
    };

    // Main 40' Approach Road traffic (cars & bikes going both ways!)
    spawnCar(0xf8fafc, eastSouthCurve, 0.08, 0.075);
    spawnCar(0xe11d48, eastSouthCurve, 0.56, 0.088);
    spawnCar(0x38bdf8, eastNorthCurve, 0.22, 0.082);
    spawnCar(0xf59e0b, eastNorthCurve, 0.72, 0.071);
    spawnBike(0xef4444, 0x0ea5e9, eastSouthCurve, 0.34, 0.115);
    spawnBike(0x2563eb, 0xf59e0b, eastNorthCurve, 0.48, 0.11);

    // Internal 25' Road traffic
    spawnCar(0xd1d5db, internalNorthWestCurve, 0.15, 0.055);
    spawnCar(0x10b981, internalCenterEastCurve, 0.42, 0.058);
    spawnBike(0xf97316, 0x334155, internalNorthWestCurve, 0.65, 0.085);
    spawnBike(0x14b8a6, 0xe11d48, eastStubCurve, 0.25, 0.095);

    // Visual update handler for inventory/filter/overlay/hover/selection
    const updateVisuals = () => {
      const st = visualStateRef.current;
      const isDarkNow = st.theme === 'dark';
      plotEntries.forEach((entry) => {
        const status: PlotStatus =
          st.inventoryMap[entry.def.plotNo]?.status || entry.def.defaultStatus;
        const matches = st.statusFilter === 'all' || st.statusFilter === status;
        const isSelected = st.selectedPlotNo === entry.def.plotNo;
        const isHovered = st.hoveredPlotNo === entry.def.plotNo;
        const baseDepth = entry.def.isScheduleRef ? 0.56 : 0.72;

        if (st.overlayEnabled) {
          const palette = isDarkNow ? STATUS_COLORS_DARK : STATUS_COLORS_LIGHT;
          entry.mat.color.setHex(palette[status]);
        } else {
          entry.mat.color.setHex(isDarkNow ? 0x223047 : 0xbac7d5);
        }

        if (isSelected) {
          entry.mat.emissive.setHex(0x38bdf8);
          entry.mat.emissiveIntensity = 0.45;
          entry.borderMat.color.setHex(0xffffff);
          entry.mesh.scale.y = 1.48;
          entry.labelMesh.position.y = 0.22 + (baseDepth + 0.1) * 1.48 + 0.08;
        } else if (isHovered && matches) {
          entry.mat.emissive.setHex(0xfef08a);
          entry.mat.emissiveIntensity = 0.28;
          entry.borderMat.color.setHex(0xfef08a);
          entry.mesh.scale.y = 1.24;
          entry.labelMesh.position.y = 0.22 + (baseDepth + 0.1) * 1.24 + 0.06;
        } else {
          entry.mat.emissive.setHex(0x000000);
          entry.mat.emissiveIntensity = 0;
          entry.borderMat.color.setHex(
            entry.def.isScheduleRef
              ? 0x38bdf8
              : st.overlayEnabled
              ? STATUS_EDGE_DARK[status]
              : isDarkNow
              ? 0x64748b
              : 0x475569
          );
          entry.mesh.scale.y = 1.0;
          entry.labelMesh.position.y = 0.22 + baseDepth + 0.15;
        }

        entry.mat.opacity = matches ? 0.96 : 0.16;
        entry.borderMat.opacity = matches ? 0.98 : 0.2;
        entry.labelMat.opacity = matches ? 1.0 : 0.28;
      });
    };
    updateVisualsRef.current = updateVisuals;

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        plotEntries.forEach((entry) => {
          const oldMap = entry.labelMat.map;
          const nextTex = createPlotLabelTexture(
            entry.def.plotNo,
            `${Math.round(entry.def.areaSqFt)} sf`,
            entry.def.isScheduleRef
          );
          nextTex.anisotropy = maxAniso;
          entry.labelMat.map = nextTex;
          entry.labelMat.needsUpdate = true;
          if (oldMap) oldMap.dispose();
          textures.push(nextTex);
        });
      });
    }

    const updateTheme = (nextTheme: 'dark' | 'light') => {
      const dark = nextTheme === 'dark';
      const targetColor = dark ? darkBg : lightBg;
      scene.background = targetColor.clone();
      scene.fog = new THREE.FogExp2(dark ? 0x040914 : 0xcde0f0, 0.00125);
      scene.environmentIntensity = dark ? 0.25 : 0.56;
      hemiLight.color.setHex(dark ? 0x7ab8ff : 0xe0f2fe);
      hemiLight.groundColor.setHex(dark ? 0x0f172a : 0x5c6b57);
      hemiLight.intensity = dark ? 0.72 : 1.0;
      keyLight.intensity = dark ? 1.65 : 2.15;
      groundMat.map = dark ? groundTexDark : groundTexLight;
      groundMat.needsUpdate = true;
      roadMat.color.setHex(dark ? 0x1a2333 : 0x4b596a);
      reserveMat.color.setHex(dark ? 0x101c2f : 0xc0d1c3);
      parkMat.color.setHex(dark ? 0x115e42 : 0x4ade80);
      surroundingDistrict.updateTheme(dark);
      updateVisuals();
    };
    updateThemeRef.current = updateTheme;

    // Continuous smooth animation loop (properly paced with afterDraw on software WebGL)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastHudUpdate = 0;

    const afterDraw = (cb: () => void) => {
      const glCtx = renderer.getContext() as WebGL2RenderingContext;
      if (glCtx && typeof glCtx.fenceSync === 'function') {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        glCtx.flush();
        const poll = () => {
          if (disposed) {
            if (sync) glCtx.deleteSync(sync);
            return;
          }
          const state = sync && glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS);
          if (state === glCtx.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) glCtx.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const syncHud = (now: number) => {
      if (now - lastHudUpdate < 70) return;
      lastHudUpdate = now;
      _tmpDir.subVectors(camera.position, controls.target);
      const azimuth = Math.atan2(_tmpDir.x, _tmpDir.z);
      setCompassDeg(THREE.MathUtils.radToDeg(azimuth));
      const dist = _tmpDir.length();
      setZoomPct(
        Math.round(THREE.MathUtils.clamp((DEFAULT_DIST / Math.max(12, dist)) * 100, 35, 320))
      );
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Move all cars & bikes smoothly along their road curves
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        v.progress = (v.progress + v.speed * dt) % 1;
        v.curve.getPointAt(v.progress, _vehPos);
        v.curve.getTangentAt(v.progress, _vehTan);
        v.group.position.set(
          _vehPos.x,
          _vehPos.y + Math.sin(now * 0.008 + v.bobOffset) * 0.015,
          _vehPos.z
        );
        v.group.rotation.y = Math.atan2(_vehTan.x, _vehTan.z);
      }

      // Smooth camera flight if active
      const fly = flyTargetRef.current;
      if (fly) {
        const factor = isSoftwareGl ? 0.35 : 0.14;
        camera.position.lerp(fly.pos, factor);
        controls.target.lerp(fly.target, factor);
        if (
          camera.position.distanceTo(fly.pos) < 0.35 &&
          controls.target.distanceTo(fly.target) < 0.25
        ) {
          camera.position.copy(fly.pos);
          controls.target.copy(fly.target);
          flyTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      syncHud(now);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    controls.addEventListener('start', () => {
      flyTargetRef.current = null;
    });

    // Raycasting for plot selection & hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverTime = 0;

    const getHit = (e: PointerEvent): PlotDefinition | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) return hits[0].object.userData.plotDef as PlotDefinition;
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
      const hit = getHit(e);
      if (hit) callbacksRef.current.onSelectPlot(hit);
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      const hit = getHit(e);
      const prevHovered = visualStateRef.current.hoveredPlotNo;
      if (hit) {
        const rect = renderer.domElement.getBoundingClientRect();
        const liveStatus =
          callbacksRef.current.inventoryMap[hit.plotNo]?.status || hit.defaultStatus;
        setHoverInfo({
          plot: hit,
          status: liveStatus,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
        renderer.domElement.style.cursor = 'pointer';
        if (prevHovered !== hit.plotNo) {
          visualStateRef.current.hoveredPlotNo = hit.plotNo;
          updateVisuals();
        }
      } else {
        setHoverInfo(null);
        renderer.domElement.style.cursor = 'grab';
        if (prevHovered !== null) {
          visualStateRef.current.hoveredPlotNo = null;
          updateVisuals();
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    updateVisuals();
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      controlsRef.current = null;
      cameraRef.current = null;
      updateVisualsRef.current = null;
      updateThemeRef.current = null;
    };
  }, [isSatelliteMode]);

  useEffect(() => {
    updateVisualsRef.current?.();
  }, [inventoryMap, overlayEnabled, statusFilter, selectedPlotNo, theme]);

  useEffect(() => {
    updateThemeRef.current?.(theme);
  }, [theme]);

  useEffect(() => {
    if (!focusTrigger) return;
    const plot = PLOTS.find((p) => p.plotNo.toLowerCase() === focusTrigger.plotNo.toLowerCase());
    if (!plot || !controlsRef.current || !cameraRef.current) return;
    const tx = plot.centerFt[0] * FT_TO_M;
    const tz = plot.centerFt[1] * FT_TO_M;
    flyTargetRef.current = {
      target: new THREE.Vector3(tx, 0.5, tz),
      pos:
        viewMode === '2d'
          ? new THREE.Vector3(tx, 58, tz + 0.15)
          : new THREE.Vector3(tx + 12, 32, tz + 28),
    };
  }, [focusTrigger, viewMode]);

  const handleSetViewMode = useCallback((mode: '3d' | '2d' | 'satellite') => {
    setHoverInfo(null);
    setViewMode(mode);
    if (mode === 'satellite') {
      setCompassDeg(0);
      return;
    }
    if (!cameraRef.current || !controlsRef.current) return;
    flyTargetRef.current = {
      target: DEFAULT_TARGET.clone(),
      pos: mode === '2d' ? DEFAULT_POS_2D.clone() : DEFAULT_POS_3D.clone(),
    };
  }, []);

  const handleResetNorth = useCallback(() => {
    setCompassDeg(0);
    if (isSatelliteMode) {
      setGmapSignal({ action: 'north', nonce: Date.now() });
      return;
    }
    if (!cameraRef.current || !controlsRef.current) return;
    flyTargetRef.current = {
      target: DEFAULT_TARGET.clone(),
      pos: viewMode === '2d' ? DEFAULT_POS_2D.clone() : DEFAULT_POS_3D.clone(),
    };
  }, [viewMode, isSatelliteMode]);

  const handleResetAll = useCallback(() => {
    setStatusFilter('all');
    setOverlayEnabled(true);
    if (isSatelliteMode) {
      setGmapSignal({ action: 'reset', nonce: Date.now() });
      return;
    }
    setViewMode('3d');
    if (webglFailed) {
      setZoomPct(100);
      return;
    }
    flyTargetRef.current = {
      target: DEFAULT_TARGET.clone(),
      pos: DEFAULT_POS_3D.clone(),
    };
  }, [webglFailed, isSatelliteMode]);

  const handleZoom = useCallback(
    (direction: 'in' | 'out') => {
      if (isSatelliteMode) {
        setGmapSignal({ action: direction === 'in' ? 'zoomIn' : 'zoomOut', nonce: Date.now() });
        return;
      }
      if (webglFailed) {
        setZoomPct((prev) =>
          Math.max(60, Math.min(240, direction === 'in' ? prev + 25 : prev - 25))
        );
        return;
      }
      if (!cameraRef.current || !controlsRef.current) return;
      _tmpTarget.copy(controlsRef.current.target);
      _tmpPos.subVectors(cameraRef.current.position, _tmpTarget);
      const factor = direction === 'in' ? 0.78 : 1.28;
      const nextLen = THREE.MathUtils.clamp(_tmpPos.length() * factor, 22, 500);
      _tmpPos.setLength(nextLen).add(_tmpTarget);
      flyTargetRef.current = {
        target: _tmpTarget.clone(),
        pos: _tmpPos.clone(),
      };
    },
    [webglFailed, isSatelliteMode]
  );

  const isDark = theme === 'dark';
  const hudPanelClass = isDark
    ? 'bg-[#08101f]/95 border border-slate-700/70 text-slate-100'
    : 'bg-white/95 border border-slate-300 text-slate-900';

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${heightClass} ${
        isDark ? 'bg-[#040914]' : 'bg-[#cde0f0]'
      }`}
    >
      {isSatelliteMode ? (
        <SurroundingGoogleMap700m
          lang={lang}
          theme={theme}
          inventoryMap={inventoryMap}
          overlayEnabled={overlayEnabled}
          statusFilter={statusFilter}
          selectedPlotNo={selectedPlotNo}
          focusTrigger={focusTrigger}
          onSelectPlot={onSelectPlot}
          controlSignal={gmapSignal}
        />
      ) : webglFailed ? (
        <div className="w-full h-full relative">
          <SvgMasterplan2D
            lang={lang}
            theme={theme}
            inventoryMap={inventoryMap}
            overlayEnabled={overlayEnabled}
            statusFilter={statusFilter}
            selectedPlotNo={selectedPlotNo}
            onSelectPlot={onSelectPlot}
            zoomPct={zoomPct}
          />
          <div className="absolute top-3 right-3 px-3 py-1.5 rounded-md bg-amber-950/90 border border-amber-500/40 text-amber-200 text-xs font-medium">
            {t.mapSection.webglFallbackNotice}
          </div>
        </div>
      ) : (
        <div className="relative w-full h-full">
          <div ref={mountRef} className="w-full h-full" />
          <div
            className={`hidden md:flex absolute top-4 right-4 z-10 items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-medium shadow-lg border ${
              isDark
                ? 'bg-[#08101f]/95 border-slate-700/70 text-slate-300'
                : 'bg-white/95 border-slate-300 text-slate-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span>{t.mapSection.context3dBadge}</span>
          </div>
        </div>
      )}

      {hoverInfo && !webglFailed && !isSatelliteMode && (
        <div
          className={`pointer-events-none absolute z-20 px-3 py-2 rounded-lg shadow-lg text-xs border ${
            isDark
              ? 'bg-[#060d1b]/95 border-slate-600/80 text-slate-100'
              : 'bg-white/95 border-slate-300 text-slate-900'
          }`}
          style={{
            left: Math.min(hoverInfo.x + 14, 700),
            top: Math.max(hoverInfo.y - 54, 12),
          }}
        >
          <div className="font-display font-semibold text-sm leading-tight">
            {lang === 'or' ? `ପ୍ଲଟ୍ ନଂ ${hoverInfo.plot.plotNo}` : `Plot ${hoverInfo.plot.plotNo}`}
          </div>
          <div className="font-mono text-[11px] opacity-85 mt-0.5 tabular-nums">
            {hoverInfo.plot.areaSqFt.toLocaleString('en-IN')} sq.ft. ·{' '}
            {STATUS_LABELS[hoverInfo.status][lang]}
          </div>
        </div>
      )}

      {/* TOP-LEFT HUD */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={handleResetNorth}
          title={t.mapSection.northTitle}
          className={`h-10 w-10 rounded-lg flex items-center justify-center shadow-lg transition-colors cursor-pointer ${hudPanelClass} hover:border-emerald-400`}
        >
          <Compass
            className="w-5 h-5 text-emerald-400 transition-transform duration-150"
            style={{ transform: `rotate(${-compassDeg}deg)` }}
          />
        </button>

        <div className={`flex items-center p-1 rounded-lg shadow-lg ${hudPanelClass}`}>
          {!webglFailed && (
            <>
              <button
                type="button"
                onClick={() => handleSetViewMode('3d')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === '3d'
                    ? 'bg-emerald-500 text-slate-950'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('2d')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === '2d'
                    ? 'bg-emerald-500 text-slate-950'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                2D
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => handleSetViewMode('satellite')}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              viewMode === 'satellite'
                ? 'bg-emerald-500 text-slate-950'
                : isDark
                ? 'text-slate-200 hover:text-white'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <Satellite className="w-3.5 h-3.5" />
            {t.mapSection.satellite700mBtn}
          </button>
        </div>
      </div>

      {/* BOTTOM-LEFT HUD */}
      <div
        className={`absolute bottom-4 left-4 z-10 w-56 rounded-xl p-3.5 shadow-xl ${hudPanelClass}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-500/25">
          <span className="text-xs font-semibold tracking-wide flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            {t.mapSection.statusCardTitle}
          </span>
          <button
            type="button"
            onClick={() => setOverlayEnabled((v) => !v)}
            aria-label={t.mapSection.colorOverlay}
            title={t.mapSection.colorOverlay}
            className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
              overlayEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-600 justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow block" />
          </button>
        </div>

        <div className="space-y-1">
          {(
            [
              { key: 'available' as PlotStatus, color: 'bg-emerald-500', count: counts.available },
              { key: 'booked' as PlotStatus, color: 'bg-amber-500', count: counts.booked },
              { key: 'sold' as PlotStatus, color: 'bg-rose-500', count: counts.sold },
            ] as const
          ).map((row) => {
            const active = statusFilter === row.key;
            return (
              <button
                key={row.key}
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === row.key ? 'all' : row.key))}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-slate-700/80 text-white font-semibold'
                      : 'bg-slate-200 text-slate-950 font-semibold'
                    : isDark
                    ? 'hover:bg-slate-800/80 text-slate-200'
                    : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-sm ${row.color}`} />
                  <span>{STATUS_LABELS[row.key][lang]}</span>
                </span>
                <span className="font-mono tabular-nums font-semibold">{row.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-slate-500/25 text-xs">
          <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
            {t.mapSection.totalPlots}:{' '}
            <strong className={`font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-950'}`}>
              {PLOTS.length}
            </strong>
          </span>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="text-emerald-400 hover:underline font-medium cursor-pointer"
            >
              {t.mapSection.showAll}
            </button>
          )}
        </div>
      </div>

      {/* BOTTOM-CENTER HUD */}
      <div className="hidden sm:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenDrawer('gallery')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-lg transition-colors cursor-pointer whitespace-nowrap ${hudPanelClass} hover:border-emerald-400`}
        >
          <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
          {t.mapSection.galleryBtn}
        </button>
        <button
          type="button"
          onClick={() => onOpenDrawer('location')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-lg transition-colors cursor-pointer whitespace-nowrap ${hudPanelClass} hover:border-emerald-400`}
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          {t.mapSection.locationBtn}
        </button>
      </div>

      {/* BOTTOM-RIGHT HUD */}
      <div
        className={`absolute bottom-4 right-4 z-10 flex flex-col items-center gap-1 p-1.5 rounded-xl shadow-xl ${hudPanelClass}`}
      >
        <button
          type="button"
          onClick={() => handleZoom('in')}
          aria-label="Zoom in"
          className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          }`}
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom('out')}
          aria-label="Zoom out"
          className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          }`}
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetAll}
          title="Reset camera and filters"
          className={`w-9 h-9 rounded-lg flex items-center justify-center text-[10px] font-mono font-bold transition-colors cursor-pointer ${
            isDark ? 'hover:bg-slate-800 text-emerald-400' : 'hover:bg-slate-100 text-emerald-700'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <div
          className={`w-full text-center font-mono text-[10px] tabular-nums pt-1 border-t border-slate-500/25 ${
            isDark ? 'text-slate-300' : 'text-slate-700'
          }`}
        >
          {isSatelliteMode ? '700m' : `${zoomPct}%`}
        </div>
      </div>
    </div>
  );
};
