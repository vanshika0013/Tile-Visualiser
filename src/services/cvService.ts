import type { CvServiceHealth, Point2D, RenderSettings, SurfacePlane } from '../types';

const CV_SERVICE_URL = (import.meta.env.VITE_CV_SERVICE_URL || '').replace(/\/$/, '');

export function isCvServiceConfigured(): boolean {
  return Boolean(CV_SERVICE_URL);
}

/**
 * Checks whether the Python OpenCV + SAM 2 microservice is reachable.
 * Gracefully falls back to browser Web Worker texture mapping when unavailable.
 */
export async function checkCvServiceHealth(): Promise<CvServiceHealth> {
  if (!CV_SERVICE_URL) {
    return {
      available: false,
      sam2Available: false,
      message:
        'Using built-in browser perspective engine. Connect Python cv-service (VITE_CV_SERVICE_URL) for server OpenCV & SAM 2 segmentation.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${CV_SERVICE_URL}/api/v1/health`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return {
      available: true,
      opencvVersion: data.opencv_version,
      sam2Available: Boolean(data.sam2_available),
      message: data.sam2_available
        ? `Connected to OpenCV ${data.opencv_version} + SAM 2 segmentation`
        : `Connected to OpenCV ${data.opencv_version} (SAM 2 model not loaded)`,
    };
  } catch {
    return {
      available: false,
      sam2Available: false,
      message:
        'OpenCV microservice unreachable — falling back to built-in browser perspective engine.',
    };
  }
}

export interface RemoteSegmentResponse {
  planes: SurfacePlane[];
  excludePolygons: Point2D[][];
  modelUsed: string;
}

/** Integration boundary for Phase 3 SAM 2 automatic surface segmentation. */
export async function requestAutoSegmentation(roomDataUrl: string): Promise<RemoteSegmentResponse> {
  if (!CV_SERVICE_URL) {
    throw new Error(
      'Automatic AI segmentation requires the Python cv-service (Phase 3). Please adjust the 4 corner handles manually or configure VITE_CV_SERVICE_URL.',
    );
  }
  const blob = await (await fetch(roomDataUrl)).blob();
  const form = new FormData();
  form.append('room_image', blob, 'room.jpg');

  const res = await fetch(`${CV_SERVICE_URL}/api/v1/segment`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `Segmentation failed (${res.status}).`);
  }
  return res.json() as Promise<RemoteSegmentResponse>;
}

/** Integration boundary for Phase 2 server-side OpenCV perspective warping. */
export async function requestOpenCvRender(params: {
  roomSrc: string;
  wallTileSrc: string;
  floorTileSrc: string;
  planes: SurfacePlane[];
  excludePolygons: Point2D[][];
  settings: RenderSettings;
}): Promise<{ blob: Blob; processingMs: number }> {
  const start = performance.now();
  const [roomBlob, wallBlob, floorBlob] = await Promise.all([
    fetch(params.roomSrc).then((r) => r.blob()),
    fetch(params.wallTileSrc).then((r) => r.blob()),
    fetch(params.floorTileSrc).then((r) => r.blob()),
  ]);

  const form = new FormData();
  form.append('room_image', roomBlob, 'room.jpg');
  form.append('wall_tile', wallBlob, 'wall-tile.jpg');
  form.append('floor_tile', floorBlob, 'floor-tile.jpg');
  form.append(
    'config',
    JSON.stringify({
      planes: params.planes,
      exclude_polygons: params.excludePolygons,
      settings: params.settings,
    }),
  );

  const res = await fetch(`${CV_SERVICE_URL}/api/v1/visualize`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `OpenCV render failed (${res.status}).`);
  }
  const blob = await res.blob();
  return { blob, processingMs: Math.round(performance.now() - start) };
}
