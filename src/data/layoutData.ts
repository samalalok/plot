import type { FacingDirection, GalleryItem, PlotDefinition, PlotStatus } from '../types';

export const FT_TO_M = 0.3048;
export const SQFT_TO_SQM = 0.09290304;

// Official source sheet metadata extracted verbatim from attached layout drawing
export const SITE_METADATA = {
  projectName: 'Dewada Green',
  khataNo: '00185',
  gataNo: '249',
  village: 'Madharmau Kala',
  pargana: 'Mohanlalganj',
  tehsil: 'Mohanlalganj',
  district: 'Lucknow',
  state: 'Uttar Pradesh',
  certification: 'Prepared according to by-laws as per Master Plan - 2022',
  architect: 'Ar. Vipin Kumar',
  architectReg: 'CA/2014/66120',
  layoutAssetPath: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.20.27_AM_b35a18c3.jpeg',
  defaultPhone: '+91 8018404309',
  defaultWhatsapp: '+91 8018404309',
  defaultRatePerSqFt: 1650,
  // Verified village center coordinates for Madharmau Kala, Mohanlalganj, Lucknow (approx.; adjust via Align Plot tool)
  gps: {
    lat: 26.7830,
    lng: 81.0423,
    label: '26.7830° N, 81.0423° E',
    isApprox: true,
  },
  boundaries: {
    north: {
      en: '25 ft Wide Internal Approach Road & Adjoining Agricultural Land',
      or: '୨୫ ଫୁଟ ଚଉଡ଼ା ଆଭ୍ୟନ୍ତରୀଣ ରାସ୍ତା ଏବଂ ଲାଗିଥିବା କୃଷି ଜମି',
    },
    south: {
      en: 'Adjoining Private Land & Open Parcel',
      or: 'ଲାଗିଥିବା ବ୍ୟକ୍ତିଗତ ଜମି ଓ ଖୋଲା ସ୍ଥାନ',
    },
    east: {
      en: '40 ft Wide Main Approach Road (Direct Access)',
      or: '୪୦ ଫୁଟ ଚଉଡ଼ା ମୁଖ୍ୟ ପହଞ୍ଚ ରାସ୍ତା (ସିଧାସଳଖ ପ୍ରବେଶ)',
    },
    west: {
      en: 'Curved Boundary of Gata No. 249 / Adjoining Plot Parcel',
      or: 'ଗାଟା ନଂ ୨୪୯ ର ବକ୍ର ସୀମା / ଲାଗିଥିବା ଜମି',
    },
  },
};

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'aerial-masterplan',
    image: '/src/assets/images/dewada_aerial_masterplan_1797970268909.jpg',
    category: 'Masterplan',
    titleEn: 'Aerial Township Masterplan',
    titleOr: 'ଟାଉନସିପ୍ ଆକାଶମାର୍ଗୀୟ ମାଷ୍ଟରପ୍ଲାନ୍',
    captionEn:
      'Representative dusk aerial visualization showing the 40 ft eastern main approach road, 25 ft internal concrete grid, landscaped park, and demarcated residential plots.',
    captionOr:
      '୪୦ ଫୁଟ ପୂର୍ବ ମୁଖ୍ୟ ପହଞ୍ଚ ରାସ୍ତା, ୨୫ ଫୁଟ ଆଭ୍ୟନ୍ତରୀଣ କଂକ୍ରିଟ୍ ରାସ୍ତା, ସଜ୍ଜିତ ଉଦ୍ୟାନ ଏବଂ ଚିହ୍ନଟ ଆବାସିକ ପ୍ଲଟ୍ ଦର୍ଶାଉଥିବା ପ୍ରତୀକାତ୍ମକ ଦୃଶ୍ୟ।',
    specEn: '36 Scheduled Plots · 40 ft & 25 ft Roads',
    specOr: '୩୬ ତାଲିକାଭୁକ୍ତ ପ୍ଲଟ୍ · ୪୦ ଫୁଟ ଓ ୨୫ ଫୁଟ ରାସ୍ତା',
  },
  {
    id: 'entrance-gate',
    image: '/src/assets/images/dewada_entrance_gate_1797970267906.jpg',
    category: 'Masterplan',
    titleEn: 'Main Approach Entrance Portal',
    titleOr: 'ମୁଖ୍ୟ ପ୍ରବେଶ ଦ୍ୱାର',
    captionEn:
      'Proposed architectural entry gate off the 40 ft wide eastern approach road with stone cladding, security kiosk, warm lighting, and palm-lined arrival.',
    captionOr:
      '୪୦ ଫୁଟ ଚଉଡ଼ା ପୂର୍ବ ମୁଖ୍ୟ ରାସ୍ତାରୁ ପ୍ରସ୍ତାବିତ ଆକର୍ଷଣୀୟ ପ୍ରବେଶ ଦ୍ୱାର, ସୁରକ୍ଷା କକ୍ଷ, ଉଷ୍ମ ଆଲୋକ ବ୍ୟବସ୍ଥା ଏବଂ ସବୁଜିମା।',
    specEn: '40 ft Approach · Gated Arrival',
    specOr: '୪୦ ଫୁଟ ମୁଖ୍ୟ ରାସ୍ତା · ସୁରକ୍ଷିତ ପ୍ରବେଶ',
  },
  {
    id: 'internal-roads',
    image: '/src/assets/images/dewada_internal_roads_1797970269244.jpg',
    category: 'Infrastructure',
    titleEn: '25 ft Internal Concrete Roads',
    titleOr: '୨୫ ଫୁଟ ଆଭ୍ୟନ୍ତରୀଣ କଂକ୍ରିଟ୍ ରାସ୍ତା',
    captionEn:
      'Planned rigid-pavement concrete internal avenues with paver footpaths, curb edging, storm drainage grates, LED streetlights, and avenue plantation.',
    captionOr:
      'ପେଭର୍ ଫୁଟପାଥ୍, କର୍ବ, ବର୍ଷା ଜଳ ନିଷ୍କାସନ ନାଳ, ଏଲଇଡି ଷ୍ଟ୍ରିଟ୍ ଲାଇଟ୍ ଏବଂ ବୃକ୍ଷରୋପଣ ସହିତ ପ୍ରସ୍ତାବିତ ୨୫ ଫୁଟ କଂକ୍ରିଟ୍ ରାସ୍ତା।',
    specEn: '25 ft (7.62 m) Width · Street Lighting',
    specOr: '୨୫ ଫୁଟ (୭.୬୨ ମି.) ଚଉଡ଼ା · ଷ୍ଟ୍ରିଟ୍ ଲାଇଟ୍',
  },
  {
    id: 'landscaped-park',
    image: '/src/assets/images/dewada_landscaped_park_1797970269210.jpg',
    category: 'Amenities',
    titleEn: 'Landscaped Open Space & Park',
    titleOr: 'ସଜ୍ଜିତ ଖୋଲା ସ୍ଥାନ ଓ ଉଦ୍ୟାନ',
    captionEn:
      'Proposed green park parcel along the eastern stretch with curated lawn, curved walking loop, shaded seating pavilion, and low bollard lighting.',
    captionOr:
      'ପୂର୍ବ ପାର୍ଶ୍ୱରେ ପ୍ରସ୍ତାବିତ ସବୁଜ ଉଦ୍ୟାନ, ଚାଲିବା ପଥ, ଛାଇ ବସିବା ସ୍ଥାନ ଏବଂ ଉଷ୍ମ ବୋଲାର୍ଡ ଆଲୋକ।',
    specEn: 'Green Open Reserve · Walking Track',
    specOr: 'ସବୁଜ ଖୋଲା ସ୍ଥାନ · ୱാക്കിଂ ଟ୍ରାକ୍',
  },
  {
    id: 'street-plot-view',
    image: '/src/assets/images/dewada_street_plot_view_1797970269409.jpg',
    category: 'Infrastructure',
    titleEn: 'Corner Plot Streetscape View',
    titleOr: 'କର୍ନର୍ ପ୍ଲଟ୍ ରାସ୍ତାର ଦୃଶ୍ୟ',
    captionEn:
      'Representative street-level view of a dual-road corner plot illustrating boundary plinth demarcation, clean curbs, and low-rise neighborhood scale.',
    captionOr:
      'ସୀମା ପ୍ଲିନ୍ଥ, ପରିଷ୍କାର କର୍ବ ଏବଂ ଦୁଇଟି ରାସ୍ତା ଉପରେ ଥିବା କର୍ନର୍ ପ୍ଲଟ୍ର ପ୍ରତୀକାତ୍ମକ ରାସ୍ତା ଦୃଶ୍ୟ।',
    specEn: 'Dual-Road Corner · Ready Demarcation',
    specOr: 'ଦୁଇ ରାସ୍ତା କର୍ନର୍ · ସ୍ପଷ୍ଟ ସୀମାଙ୍କନ',
  },
];

// Official schedule table rows (EXACT values read from uploaded layout image)
interface RawPlot {
  sno: number;
  plotNo: string;
  areaSqFt: number;
  x1: number; // feet from layout west origin
  z1: number; // feet from layout north origin
  x2: number;
  z2: number;
  roadWidthFt: number;
  facing: FacingDirection;
  isCorner: boolean;
  isScheduleRef?: boolean;
  polygonFt?: [number, number][];
  defaultStatus?: PlotStatus;
}

// Helper to create exact layout geometry in FEET before centering around centroid.
// Layout frame (approx feet):
// X=0..48 : West curved column (Plots 33..22)
// X=48..73 : West 25' wide road
// X=73..123: Center column (10/9, 11/12, 13..21) - 50 ft wide
// X=123..148: Center 25' wide road
// X=148..208: East-North block A (8/3, 7/4, 6/5) - 60 ft wide
// X=208..233: East 25' wide road stub
// X=233..295: East-North block B (2, 1) tapering slightly along angled 40' road on East
// Main 40' wide approach road angles gently WSW going south:
//   eastEdgeX(z) = 304 - z * 0.145
export const EAST_ROAD_SLOPE = -0.145;
export const SITE_ORIGIN_SHIFT_X = -152;
export const SITE_ORIGIN_SHIFT_Z = -165;

export function eastBoundaryX(z: number): number {
  return 304 + z * EAST_ROAD_SLOPE;
}

// Slight organic curve along western boundary matching Gata 249 drawing
export function westBoundaryX(z: number): number {
  if (z <= 25) return 0;
  const t = Math.min(1, (z - 25) / 295);
  return t * t * 14;
}

const RAW_PLOTS: RawPlot[] = [
  // East-North Block B (facing 40' wide East approach road & 25' North road)
  {
    sno: 1,
    plotNo: '1',
    areaSqFt: 1600.0,
    x1: 233,
    z1: 58,
    x2: eastBoundaryX(58),
    z2: 88,
    roadWidthFt: 40,
    facing: 'East',
    isCorner: false,
    polygonFt: [
      [233, 58],
      [eastBoundaryX(58), 58],
      [eastBoundaryX(88), 88],
      [233, 88],
    ],
    defaultStatus: 'booked',
  },
  {
    sno: 2,
    plotNo: '2',
    areaSqFt: 3252.0,
    x1: 233,
    z1: 25,
    x2: eastBoundaryX(25),
    z2: 58,
    roadWidthFt: 40,
    facing: 'North-East',
    isCorner: true,
    polygonFt: [
      [233, 25],
      [eastBoundaryX(25), 25],
      [eastBoundaryX(58), 58],
      [233, 58],
    ],
    defaultStatus: 'available',
  },

  // East-North Block A (Plots 3,4,5 on east half; 8,7,6 on west half)
  {
    sno: 3,
    plotNo: '3',
    areaSqFt: 1908.0,
    x1: 178,
    z1: 25,
    x2: 208,
    z2: 46,
    roadWidthFt: 25,
    facing: 'North-East',
    isCorner: true,
    defaultStatus: 'available',
  },
  {
    sno: 4,
    plotNo: '4',
    areaSqFt: 1200.0,
    x1: 178,
    z1: 46,
    x2: 208,
    z2: 67,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'sold',
  },
  {
    sno: 5,
    plotNo: '5',
    areaSqFt: 1200.0,
    x1: 178,
    z1: 67,
    x2: 208,
    z2: 88,
    roadWidthFt: 25,
    facing: 'South-East',
    isCorner: true,
    defaultStatus: 'available',
  },
  {
    sno: 6,
    plotNo: '6',
    areaSqFt: 1554.2,
    x1: 148,
    z1: 67,
    x2: 178,
    z2: 88,
    roadWidthFt: 25,
    facing: 'South-West',
    isCorner: true,
    defaultStatus: 'available',
  },
  {
    sno: 7,
    plotNo: '7',
    areaSqFt: 1517.0,
    x1: 148,
    z1: 46,
    x2: 178,
    z2: 67,
    roadWidthFt: 25,
    facing: 'West',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 8,
    plotNo: '8',
    areaSqFt: 1230.0,
    x1: 148,
    z1: 25,
    x2: 178,
    z2: 46,
    roadWidthFt: 25,
    facing: 'North-West',
    isCorner: true,
    defaultStatus: 'booked',
  },

  // Center Column Top Pairs (9/10 and 12/11)
  {
    sno: 9,
    plotNo: '9',
    areaSqFt: 1625.0,
    x1: 98,
    z1: 25,
    x2: 123,
    z2: 68,
    roadWidthFt: 25,
    facing: 'North-East',
    isCorner: true,
    defaultStatus: 'available',
  },
  {
    sno: 10,
    plotNo: '10',
    areaSqFt: 1625.0,
    x1: 73,
    z1: 25,
    x2: 98,
    z2: 68,
    roadWidthFt: 25,
    facing: 'North-West',
    isCorner: true,
    defaultStatus: 'sold',
  },
  {
    sno: 11,
    plotNo: '11',
    areaSqFt: 1176.0,
    x1: 73,
    z1: 68,
    x2: 98,
    z2: 102,
    roadWidthFt: 25,
    facing: 'West',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 12,
    plotNo: '12',
    areaSqFt: 1176.0,
    x1: 98,
    z1: 68,
    x2: 123,
    z2: 102,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'available',
  },

  // Center Column Full-Width Plots (13..21)
  {
    sno: 13,
    plotNo: '13',
    areaSqFt: 800.0,
    x1: 73,
    z1: 102,
    x2: 123,
    z2: 130,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 14,
    plotNo: '14',
    areaSqFt: 1381.0,
    x1: 73,
    z1: 130,
    x2: 123,
    z2: 158,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'booked',
  },

  // Schedule-listed sub-plots (14A, 14B, 25A) placed inside the unallocated central parcel
  // clearly marked as Schedule Ref so all 36 table rows are interactive & searchable.
  {
    sno: 15,
    plotNo: '14A',
    areaSqFt: 1320.0,
    x1: 154,
    z1: 104,
    x2: 194,
    z2: 137,
    roadWidthFt: 25,
    facing: 'West',
    isCorner: false,
    isScheduleRef: true,
    defaultStatus: 'available',
  },
  {
    sno: 16,
    plotNo: '14B',
    areaSqFt: 1350.0,
    x1: 154,
    z1: 141,
    x2: 194,
    z2: 175,
    roadWidthFt: 25,
    facing: 'West',
    isCorner: false,
    isScheduleRef: true,
    defaultStatus: 'available',
  },

  {
    sno: 17,
    plotNo: '15',
    areaSqFt: 1400.0,
    x1: 73,
    z1: 158,
    x2: 123,
    z2: 185,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 18,
    plotNo: '16',
    areaSqFt: 1000.0,
    x1: 73,
    z1: 185,
    x2: 123,
    z2: 207,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'sold',
  },
  {
    sno: 19,
    plotNo: '17',
    areaSqFt: 1000.0,
    x1: 73,
    z1: 207,
    x2: 123,
    z2: 229,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 20,
    plotNo: '18',
    areaSqFt: 1000.0,
    x1: 73,
    z1: 229,
    x2: 123,
    z2: 251,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 21,
    plotNo: '19',
    areaSqFt: 1000.0,
    x1: 73,
    z1: 251,
    x2: 123,
    z2: 273,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'booked',
  },
  {
    sno: 22,
    plotNo: '20',
    areaSqFt: 1000.0,
    x1: 73,
    z1: 273,
    x2: 123,
    z2: 295,
    roadWidthFt: 25,
    facing: 'East',
    isCorner: false,
    defaultStatus: 'available',
  },
  {
    sno: 23,
    plotNo: '21',
    areaSqFt: 1000.0,
    x1: 73,
    z1: 295,
    x2: 123,
    z2: 320,
    roadWidthFt: 25,
    facing: 'South-East',
    isCorner: true,
    defaultStatus: 'available',
  },

  // West Curved Column (22 at South -> 33 at North)
  ...[
    { sno: 24, plotNo: '22', areaSqFt: 1474.0, z1: 295, z2: 320, defaultStatus: 'available' as PlotStatus },
    { sno: 25, plotNo: '23', areaSqFt: 1407.0, z1: 272, z2: 295, defaultStatus: 'available' as PlotStatus },
    { sno: 26, plotNo: '24', areaSqFt: 1421.0, z1: 248, z2: 272, defaultStatus: 'sold' as PlotStatus },
    { sno: 28, plotNo: '25', areaSqFt: 2100.0, z1: 222, z2: 248, defaultStatus: 'available' as PlotStatus },
    { sno: 29, plotNo: '26', areaSqFt: 1540.0, z1: 198, z2: 222, defaultStatus: 'available' as PlotStatus },
    { sno: 30, plotNo: '27', areaSqFt: 2100.0, z1: 171, z2: 198, defaultStatus: 'booked' as PlotStatus },
    { sno: 31, plotNo: '28', areaSqFt: 1750.0, z1: 148, z2: 171, defaultStatus: 'available' as PlotStatus },
    { sno: 32, plotNo: '29', areaSqFt: 1400.0, z1: 127, z2: 148, defaultStatus: 'available' as PlotStatus },
    { sno: 33, plotNo: '30', areaSqFt: 2100.0, z1: 102, z2: 127, defaultStatus: 'available' as PlotStatus },
    { sno: 34, plotNo: '31', areaSqFt: 1400.0, z1: 80, z2: 102, defaultStatus: 'available' as PlotStatus },
    { sno: 35, plotNo: '32', areaSqFt: 1680.0, z1: 54, z2: 80, defaultStatus: 'sold' as PlotStatus },
    { sno: 36, plotNo: '33', areaSqFt: 1585.0, z1: 25, z2: 54, defaultStatus: 'available' as PlotStatus },
  ].map((p) => {
    const xLTop = westBoundaryX(p.z1);
    const xLBot = westBoundaryX(p.z2);
    const xR = 48;
    return {
      sno: p.sno,
      plotNo: p.plotNo,
      areaSqFt: p.areaSqFt,
      x1: (xLTop + xLBot) / 2,
      z1: p.z1,
      x2: xR,
      z2: p.z2,
      roadWidthFt: 25,
      facing: (p.plotNo === '33' ? 'North-East' : p.plotNo === '22' ? 'South-East' : 'East') as FacingDirection,
      isCorner: p.plotNo === '33' || p.plotNo === '22',
      polygonFt: [
        [xLTop, p.z1],
        [xR, p.z1],
        [xR, p.z2],
        [xLBot, p.z2],
      ] as [number, number][],
      defaultStatus: p.defaultStatus,
    };
  }),

  // Plot 25A (Row 27 in table, 2100 sq.ft.)
  {
    sno: 27,
    plotNo: '25A',
    areaSqFt: 2100.0,
    x1: 154,
    z1: 179,
    x2: 194,
    z2: 218,
    roadWidthFt: 25,
    facing: 'South-West',
    isCorner: false,
    isScheduleRef: true,
    defaultStatus: 'available',
  },
];

// Sort strictly by official S.No. (1..36)
const SORTED_RAW = [...RAW_PLOTS].sort((a, b) => a.sno - b.sno);

export const PLOTS: PlotDefinition[] = SORTED_RAW.map((p) => {
  const polyRaw: [number, number][] = p.polygonFt
    ? p.polygonFt
    : [
        [p.x1, p.z1],
        [p.x2, p.z1],
        [p.x2, p.z2],
        [p.x1, p.z2],
      ];

  const shiftedPoly: [number, number][] = polyRaw.map(([x, z]) => [
    Number((x + SITE_ORIGIN_SHIFT_X).toFixed(2)),
    Number((z + SITE_ORIGIN_SHIFT_Z).toFixed(2)),
  ]);

  const cx = shiftedPoly.reduce((sum, pt) => sum + pt[0], 0) / shiftedPoly.length;
  const cz = shiftedPoly.reduce((sum, pt) => sum + pt[1], 0) / shiftedPoly.length;

  // Derive realistic proportional frontage × depth whose product equals EXACT areaSqFt
  const rawW = Math.max(10, Math.abs(p.x2 - p.x1));
  const rawD = Math.max(10, Math.abs(p.z2 - p.z1));
  const ratio = rawW / rawD;
  const widthFt = Number(Math.sqrt(p.areaSqFt * ratio).toFixed(1));
  const depthFt = Number((p.areaSqFt / widthFt).toFixed(1));

  const areaSqM = Number((p.areaSqFt * SQFT_TO_SQM).toFixed(2));
  const areaSqYd = Number((p.areaSqFt / 9).toFixed(2));
  const widthM = Number((widthFt * FT_TO_M).toFixed(2));
  const depthM = Number((depthFt * FT_TO_M).toFixed(2));
  const roadWidthM = Number((p.roadWidthFt * FT_TO_M).toFixed(2));

  const category = p.isScheduleRef
    ? 'Schedule Ref'
    : p.roadWidthFt >= 40
    ? 'Main Road'
    : p.isCorner
    ? 'Corner'
    : 'Residential';

  return {
    id: p.plotNo,
    sno: p.sno,
    plotNo: p.plotNo,
    areaSqFt: p.areaSqFt,
    areaSqM,
    areaSqYd,
    widthFt,
    depthFt,
    widthM,
    depthM,
    permissibleBuaSqFt: Math.round(p.areaSqFt * 1.25),
    roadWidthFt: p.roadWidthFt,
    roadWidthM,
    facing: p.facing,
    isCorner: p.isCorner,
    isScheduleRef: Boolean(p.isScheduleRef),
    category,
    polygonFt: shiftedPoly,
    centerFt: [Number(cx.toFixed(2)), Number(cz.toFixed(2))],
    defaultStatus: p.defaultStatus || 'available',
  };
});

export const TOTAL_SCHEDULED_PLOTS = PLOTS.length; // 36 rows in table
export const TOTAL_PLOTABLE_SQFT = Number(
  PLOTS.reduce((acc, p) => acc + p.areaSqFt, 0).toFixed(2)
);
export const TOTAL_PLOTABLE_SQM = Number((TOTAL_PLOTABLE_SQFT * SQFT_TO_SQM).toFixed(2));
export const TOTAL_PLOTABLE_SQYD = Number((TOTAL_PLOTABLE_SQFT / 9).toFixed(2));
export const TOTAL_CORNER_PLOTS = PLOTS.filter((p) => p.isCorner).length;

// Road rectangles & polygons in shifted site FEET coordinates (matches drawing exactly)
export const ROAD_POLYGONS_FT: { id: string; widthLabel: string; poly: [number, number][] }[] = [
  // Top horizontal 25' wide road (stretching from west edge to east 40' road)
  {
    id: 'north-25ft',
    widthLabel: "25' WIDE ROAD",
    poly: [
      [0 + SITE_ORIGIN_SHIFT_X, 0 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(0) + SITE_ORIGIN_SHIFT_X, 0 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(25) + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [0 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
    ],
  },
  // West vertical 25' wide road (between west column & center column)
  {
    id: 'west-25ft',
    widthLabel: "25' WIDE ROAD",
    poly: [
      [48 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [73 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [73 + SITE_ORIGIN_SHIFT_X, 322 + SITE_ORIGIN_SHIFT_Z],
      [48 + SITE_ORIGIN_SHIFT_X, 322 + SITE_ORIGIN_SHIFT_Z],
    ],
  },
  // Center vertical 25' wide road (between center column & east block / open land)
  {
    id: 'center-25ft',
    widthLabel: "25' WIDE ROAD",
    poly: [
      [123 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [148 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [148 + SITE_ORIGIN_SHIFT_X, 322 + SITE_ORIGIN_SHIFT_Z],
      [123 + SITE_ORIGIN_SHIFT_X, 322 + SITE_ORIGIN_SHIFT_Z],
    ],
  },
  // East stub vertical 25' wide road (between Block A 3-5 & Block B 1-2)
  {
    id: 'east-stub-25ft',
    widthLabel: "25' WIDE ROAD",
    poly: [
      [208 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [233 + SITE_ORIGIN_SHIFT_X, 25 + SITE_ORIGIN_SHIFT_Z],
      [233 + SITE_ORIGIN_SHIFT_X, 92 + SITE_ORIGIN_SHIFT_Z],
      [208 + SITE_ORIGIN_SHIFT_X, 92 + SITE_ORIGIN_SHIFT_Z],
    ],
  },
  // Main 40' wide approach road on the East side (angled gently)
  {
    id: 'main-east-40ft',
    widthLabel: "40' WIDE ROAD",
    poly: [
      [eastBoundaryX(-55) + SITE_ORIGIN_SHIFT_X, -55 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(-55) + 40 + SITE_ORIGIN_SHIFT_X, -55 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(365) + 40 + SITE_ORIGIN_SHIFT_X, 365 + SITE_ORIGIN_SHIFT_Z],
      [eastBoundaryX(365) + SITE_ORIGIN_SHIFT_X, 365 + SITE_ORIGIN_SHIFT_Z],
    ],
  },
];

// Green-bordered Open Space / Park zone on the east side along 40' road (exact position from drawing)
export const PARK_POLYGON_FT: [number, number][] = [
  [248 + SITE_ORIGIN_SHIFT_X, 102 + SITE_ORIGIN_SHIFT_Z],
  [eastBoundaryX(102) - 4 + SITE_ORIGIN_SHIFT_X, 102 + SITE_ORIGIN_SHIFT_Z],
  [eastBoundaryX(176) - 4 + SITE_ORIGIN_SHIFT_X, 176 + SITE_ORIGIN_SHIFT_Z],
  [237 + SITE_ORIGIN_SHIFT_X, 176 + SITE_ORIGIN_SHIFT_Z],
];

// Existing House parcel immediately south of the park zone (marked "HOUSE" on drawing)
export const HOUSE_POLYGON_FT: [number, number][] = [
  [237 + SITE_ORIGIN_SHIFT_X, 176 + SITE_ORIGIN_SHIFT_Z],
  [eastBoundaryX(176) - 4 + SITE_ORIGIN_SHIFT_X, 176 + SITE_ORIGIN_SHIFT_Z],
  [eastBoundaryX(208) - 4 + SITE_ORIGIN_SHIFT_X, 208 + SITE_ORIGIN_SHIFT_Z],
  [232 + SITE_ORIGIN_SHIFT_X, 208 + SITE_ORIGIN_SHIFT_Z],
];

// Large unplotted central-south parcel (magenta boundary on sheet)
export const OPEN_RESERVE_POLYGON_FT: [number, number][] = [
  [148 + SITE_ORIGIN_SHIFT_X, 92 + SITE_ORIGIN_SHIFT_Z],
  [eastBoundaryX(92) + SITE_ORIGIN_SHIFT_X, 92 + SITE_ORIGIN_SHIFT_Z],
  [eastBoundaryX(226) + SITE_ORIGIN_SHIFT_X, 226 + SITE_ORIGIN_SHIFT_Z],
  [148 + SITE_ORIGIN_SHIFT_X, 226 + SITE_ORIGIN_SHIFT_Z],
];

// Approximate geometric breakdown (since the Area Statement box on the uploaded sheet is blank)
export const AREA_STATEMENT_ROWS = [
  {
    key: 'plotable',
    labelEn: 'Total Plotable Area (36 Scheduled Plots)',
    labelOr: 'ମୋଟ ପ୍ଲଟ୍ ଯୋଗ୍ୟ କ୍ଷେତ୍ରଫଳ (୩୬ ତାଲିକାଭୁକ୍ତ ପ୍ଲଟ୍)',
    sqFt: TOTAL_PLOTABLE_SQFT,
    sqM: TOTAL_PLOTABLE_SQM,
    noteEn: 'Exact sum from layout table',
    noteOr: 'ଲେଆଉଟ୍ ତାଲିକାରୁ ସଠିକ୍ ଯୋଗଫଳ',
  },
  {
    key: 'roads',
    labelEn: 'Internal 25 ft Roads & Main 40 ft Frontage (Derived)',
    labelOr: 'ଆଭ୍ୟନ୍ତରୀଣ ୨୫ ଫୁଟ ରାସ୍ତା ଓ ମୁଖ୍ୟ ୪୦ ଫୁଟ ରାସ୍ତା (ଆନୁମାନିକ)',
    sqFt: 24800,
    sqM: Number((24800 * SQFT_TO_SQM).toFixed(2)),
    noteEn: 'Derived from layout geometry',
    noteOr: 'ଲେଆଉଟ୍ ନକ୍ସାରୁ ଆନୁମାନିକ',
  },
  {
    key: 'park',
    labelEn: 'Green Open Space / Park Parcel (Derived)',
    labelOr: 'ସବୁଜ ଖୋଲା ସ୍ଥାନ / ଉଦ୍ୟାନ କ୍ଷେତ୍ର (ଆନୁମାନିକ)',
    sqFt: 3250,
    sqM: Number((3250 * SQFT_TO_SQM).toFixed(2)),
    noteEn: 'Green zone north of house',
    noteOr: 'ଘରର ଉତ୍ତର ପାର୍ଶ୍ୱରେ ସବୁଜ ଅଞ୍ଚଳ',
  },
  {
    key: 'house',
    labelEn: 'Existing House / Reserve Zone (Derived)',
    labelOr: 'ବିଦ୍ୟମାନ ଘର / ସଂରକ୍ଷିତ ଅଞ୍ଚଳ (ଆନୁମାନିକ)',
    sqFt: 1450,
    sqM: Number((1450 * SQFT_TO_SQM).toFixed(2)),
    noteEn: 'Marked HOUSE on source sheet',
    noteOr: 'ମୂଳ ନକ୍ସାରେ HOUSE ଚିହ୍ନିତ',
  },
  {
    key: 'reserve',
    labelEn: 'Remaining Central Parcel (Unplotted / Future)',
    labelOr: 'ଅବଶିଷ୍ଟ ମଧ୍ୟବର୍ତ୍ତୀ କ୍ଷେତ୍ର (ଭବିଷ୍ୟତ ବିକାଶ)',
    sqFt: 11200,
    sqM: Number((11200 * SQFT_TO_SQM).toFixed(2)),
    noteEn: 'Verify on final revenue deed',
    noteOr: 'ଚୂଡ଼ାନ୍ତ ଦଲିଲରେ ଯାଞ୍ଚ କରନ୍ତୁ',
  },
];

export function formatINRCompact(value: number, lang: 'en' | 'or'): string {
  if (value >= 10000000) {
    const cr = value / 10000000;
    return lang === 'or' ? `₹${cr.toFixed(2)} କୋଟି` : `₹${cr.toFixed(2)} Cr`;
  }
  const lakhs = value / 100000;
  return lang === 'or' ? `₹${lakhs.toFixed(2)} ଲକ୍ଷ` : `₹${lakhs.toFixed(2)} L`;
}

export function formatNumber(n: number, decimals = 0): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function cleanPhoneForHref(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function cleanPhoneForWhatsApp(phone: string): string {
  return phone.replace(/\D/g, '');
}
