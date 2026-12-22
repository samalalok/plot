export type Language = 'en' | 'or';

export type PlotStatus = 'available' | 'booked' | 'sold';

export type FacingDirection = 'North' | 'South' | 'East' | 'West' | 'North-East' | 'North-West' | 'South-East' | 'South-West';

export type PlotCategory = 'Residential' | 'Corner' | 'Main Road' | 'Schedule Ref';

export interface PlotDefinition {
  id: string; // Firestore-safe doc ID (same as plotNo)
  sno: number; // Official S.No. from the layout schedule table (1..36)
  plotNo: string; // e.g., "1", "14A", "25A", "33"
  areaSqFt: number; // Exact from CAD schedule table
  areaSqM: number; // Exact conversion (areaSqFt * 0.09290304)
  areaSqYd: number; // Exact conversion (areaSqFt / 9)
  widthFt: number; // Proportional width in ft derived from CAD layout
  depthFt: number; // Proportional depth in ft derived from CAD layout (width*depth ≈ area)
  widthM: number;
  depthM: number;
  permissibleBuaSqFt: number; // Typical residential reference (1.25x indicative)
  roadWidthFt: number; // 25 or 40 ft as marked on sheet
  roadWidthM: number; // 7.62m or 12.19m
  facing: FacingDirection;
  isCorner: boolean;
  isScheduleRef: boolean; // true for 14A, 14B, 25A (in schedule table, demarcated separately)
  category: PlotCategory;
  // Polygon footprint in site FEET coordinates (origin at site center, +X East, +Z South)
  polygonFt: [number, number][];
  // Center in site FEET coordinates
  centerFt: [number, number];
  defaultStatus: PlotStatus;
}

export interface LivePlotRecord {
  plotNo: string;
  status: PlotStatus;
  ratePerSqFt: number;
  notes: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface ProjectSettings {
  projectName: string;
  whatsappNumber: string;
  phoneNumber: string;
  defaultRatePerSqFt: number;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface BuyerInquiry {
  id?: string;
  name: string;
  phone: string;
  plotNo: string;
  preferredDate: string;
  message: string;
  language: Language;
  createdAt?: unknown;
}

export interface GalleryItem {
  id: string;
  image: string;
  category: 'Masterplan' | 'Infrastructure' | 'Amenities';
  titleEn: string;
  titleOr: string;
  captionEn: string;
  captionOr: string;
  specEn: string;
  specOr: string;
}

export type InfoDrawerTab = 'gallery' | 'location' | 'schedule';
