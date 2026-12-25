export type SurfaceMode = 'floor' | 'walls' | 'both' | 'custom';

export type LayingPattern = 'grid' | 'brick' | 'herringbone' | 'vertical';

export type TileFinish = 'matte' | 'satin' | 'glossy';

export type RoomCategory = 'bathroom' | 'kitchen' | 'living' | 'bedroom' | 'custom';

/** Normalized 2D point in image coordinates [0..1, 0..1]. */
export interface Point2D {
  x: number;
  y: number;
}

/** Quad ordered [topLeft, topRight, bottomRight, bottomLeft]. */
export type Quad = [Point2D, Point2D, Point2D, Point2D];

/** Polygon used either for a surface plane or for foreground fixture exclusion. */
export interface SurfacePlane {
  id: string;
  label: string;
  role: 'floor' | 'wall';
  quad: Quad;
  /** Physical width and height of this plane in meters, used for true-scale tile repeat. */
  widthMeters: number;
  heightMeters: number;
  /** Optional strength of room lighting/shadow preservation [0..1]. */
  lightingBlend?: number;
  /** Optional polygons inside this plane to exclude (vanity, sink, mirror, sofa, etc.). */
  excludePolygons?: Point2D[][];
}

export interface TileAsset {
  id: string;
  name: string;
  src: string;
  isSample?: boolean;
  /** True when uploaded by the customer and persisted locally in IndexedDB. */
  isUserUpload?: boolean;
  /** True when managed via the hidden /smh-admin showroom catalog (Supabase). */
  isCatalogTile?: boolean;
  storagePath?: string;
  sizeLabel?: string;
  widthCm?: number;
  heightCm?: number;
  categories?: string[];
  finish?: TileFinish;
  description?: string;
  createdAt?: string;
  widthPx: number;
  heightPx: number;
  fileSizeBytes?: number;
  dominantColors?: string[];
  aspectRatio: number;
}

export interface RoomTemplate {
  id: string;
  name: string;
  category: RoomCategory;
  description: string;
  src: string;
  isSample?: boolean;
  surfaces: SurfacePlane[];
  /** Optional global exclusion polygons (fixtures sitting in front of walls/floors). */
  globalExcludePolygons?: Point2D[][];
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface RenderSettings {
  surfaceMode: SurfaceMode;
  pattern: LayingPattern;
  tileWidthCm: number;
  tileHeightCm: number;
  groutWidthMm: number;
  groutColor: string;
  finish: TileFinish;
  shadowStrength: number; // 0..1
  rotationDeg: number; // 0 | 90
  /** Optional separate tile for floor when surfaceMode === 'both'. */
  useSeparateFloorTile: boolean;
}

export interface VisualizationResult {
  id: string;
  createdAt: string;
  roomName: string;
  roomCategory: RoomCategory;
  tileName: string;
  floorTileName?: string;
  originalRoomSrc: string;
  renderedDataUrl: string;
  tileThumbSrc: string;
  settings: RenderSettings;
  surfaceMode: SurfaceMode;
  engine: 'browser-homography' | 'opencv-service';
  processingMs: number;
  width: number;
  height: number;
}

export interface SavedDesign extends VisualizationResult {
  favorite?: boolean;
  notes?: string;
}

export interface WorkerRenderRequest {
  jobId: string;
  roomBitmap: ImageBitmap;
  wallTileBitmap: ImageBitmap;
  floorTileBitmap: ImageBitmap;
  /** Optional per-plane tile bitmaps so different walls can use different tiles! */
  planeTileBitmaps?: Record<string, ImageBitmap>;
  protectMaskBitmap?: ImageBitmap;
  /** Exact user-tapped wall/floor selection mask bitmaps (used on uploaded room photos). */
  wallMaskBitmap?: ImageBitmap;
  floorMaskBitmap?: ImageBitmap;
  planes: SurfacePlane[];
  globalExcludePolygons: Point2D[][];
  settings: RenderSettings;
  maxOutputWidth: number;
}

export type WorkerResponseMessage =
  | { type: 'progress'; jobId: string; progress: number; stage: string }
  | {
      type: 'complete';
      jobId: string;
      blob: Blob;
      width: number;
      height: number;
      processingMs: number;
    }
  | { type: 'error'; jobId: string; message: string };

export interface CvServiceHealth {
  available: boolean;
  opencvVersion?: string;
  sam2Available: boolean;
  message: string;
}

export interface ComparisonItemResult {
  tileId: string;
  tileName: string;
  tileThumbSrc: string;
  status: 'idle' | 'processing' | 'done' | 'error';
  progress: number;
  stage?: string;
  renderedDataUrl?: string;
  error?: string;
  processingMs?: number;
  width?: number;
  height?: number;
}

export interface SavedComparison {
  id: string;
  createdAt: string;
  roomName: string;
  roomCategory: RoomCategory;
  originalRoomSrc: string;
  surfaceMode: SurfaceMode;
  settings: RenderSettings;
  engine: 'browser-homography' | 'opencv-service';
  items: {
    tileId: string;
    tileName: string;
    tileThumbSrc: string;
    renderedDataUrl: string;
  }[];
}

export interface ConsultantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  followUps?: string[];
  includesVisualContext?: boolean;
}

export interface ConsultantHealth {
  configured: boolean;
  provider?: string;
  model?: string;
  endpointUrl?: string;
  message: string;
}

