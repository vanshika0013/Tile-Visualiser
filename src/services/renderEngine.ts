import type {
  Point2D,
  RenderSettings,
  SurfacePlane,
  WorkerRenderRequest,
  WorkerResponseMessage,
} from '../types';
import { srcToImageBitmap } from './imageUtils';
import { isCvServiceConfigured, requestOpenCvRender } from './cvService';

let workerInstance: Worker | null = null;
let jobCounter = 0;

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../workers/tileMapper.worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return workerInstance;
}

function resetWorker(): void {
  if (workerInstance) {
    try {
      workerInstance.terminate();
    } catch {
      // ignore
    }
    workerInstance = null;
  }
}

export interface RenderOutput {
  dataUrl: string;
  width: number;
  height: number;
  processingMs: number;
  engine: 'browser-homography' | 'opencv-service';
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to encode rendered image.'));
    reader.readAsDataURL(blob);
  });
}

export async function renderVisualization(params: {
  roomSrc: string;
  wallTileSrc: string;
  floorTileSrc: string;
  /** Optional map of plane.id -> tile image src so individual walls can have different tiles. */
  planeTileSrcs?: Record<string, string>;
  protectMaskSrc?: string | null;
  wallMaskSrc?: string | null;
  floorMaskSrc?: string | null;
  planes: SurfacePlane[];
  globalExcludePolygons: Point2D[][];
  settings: RenderSettings;
  preferRemote?: boolean;
  maxOutputWidth?: number;
  onProgress?: (progress: number, stage: string) => void;
}): Promise<RenderOutput> {
  const {
    roomSrc,
    wallTileSrc,
    floorTileSrc,
    planeTileSrcs,
    protectMaskSrc,
    wallMaskSrc,
    floorMaskSrc,
    planes,
    globalExcludePolygons,
    settings,
    preferRemote = false,
    maxOutputWidth = 1280,
    onProgress,
  } = params;

  if (preferRemote && isCvServiceConfigured()) {
    try {
      onProgress?.(15, 'Sending textures to server…');
      const remote = await requestOpenCvRender({
        roomSrc,
        wallTileSrc,
        floorTileSrc,
        planes,
        excludePolygons: globalExcludePolygons,
        settings,
      });
      const dataUrl = await blobToDataUrl(remote.blob);
      const bmp = await createImageBitmap(remote.blob);
      const width = bmp.width;
      const height = bmp.height;
      bmp.close();
      return {
        dataUrl,
        width,
        height,
        processingMs: remote.processingMs,
        engine: 'opencv-service',
      };
    } catch {
      onProgress?.(20, 'Switching to instant browser preview…');
    }
  }

  onProgress?.(5, 'Loading room & tile photos…');
  let roomBitmap: ImageBitmap | undefined;
  let wallTileBitmap: ImageBitmap | undefined;
  let floorTileBitmap: ImageBitmap | undefined;
  let protectMaskBitmap: ImageBitmap | undefined;
  let wallMaskBitmap: ImageBitmap | undefined;
  let floorMaskBitmap: ImageBitmap | undefined;
  const planeTileBitmaps: Record<string, ImageBitmap> = {};

  try {
    [
      roomBitmap,
      wallTileBitmap,
      floorTileBitmap,
      protectMaskBitmap,
      wallMaskBitmap,
      floorMaskBitmap,
    ] = await Promise.all([
      srcToImageBitmap(roomSrc),
      srcToImageBitmap(wallTileSrc),
      srcToImageBitmap(floorTileSrc),
      protectMaskSrc ? srcToImageBitmap(protectMaskSrc).catch(() => undefined) : Promise.resolve(undefined),
      wallMaskSrc ? srcToImageBitmap(wallMaskSrc).catch(() => undefined) : Promise.resolve(undefined),
      floorMaskSrc ? srcToImageBitmap(floorMaskSrc).catch(() => undefined) : Promise.resolve(undefined),
    ]);

    const overrideEntries = planeTileSrcs ? Object.entries(planeTileSrcs).filter(([, s]) => Boolean(s)) : [];
    const overrideBitmapsList = await Promise.all(
      overrideEntries.map(async ([planeId, src]) => [planeId, await srcToImageBitmap(src)] as const),
    );
    for (const [planeId, bmp] of overrideBitmapsList) {
      planeTileBitmaps[planeId] = bmp;
    }
  } catch (err) {
    roomBitmap?.close();
    wallTileBitmap?.close();
    floorTileBitmap?.close();
    protectMaskBitmap?.close();
    wallMaskBitmap?.close();
    floorMaskBitmap?.close();
    for (const bmp of Object.values(planeTileBitmaps)) bmp.close();
    throw err instanceof Error ? err : new Error('Could not decode room or tile image.');
  }

  const worker = getWorker();
  const jobId = `job_${Date.now()}_${++jobCounter}`;

  return new Promise<RenderOutput>((resolve, reject) => {
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      resetWorker();
      reject(new Error('Preview took too long on this device. Please try again.'));
    }, 25000);

    const handleMessage = async (event: MessageEvent<WorkerResponseMessage>) => {
      const msg = event.data;
      if (msg.jobId !== jobId) return;

      if (msg.type === 'progress') {
        onProgress?.(msg.progress, msg.stage);
        return;
      }

      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);

      if (msg.type === 'error') {
        reject(new Error(msg.message));
        return;
      }

      try {
        const dataUrl = await blobToDataUrl(msg.blob);
        resolve({
          dataUrl,
          width: msg.width,
          height: msg.height,
          processingMs: msg.processingMs,
          engine: 'browser-homography',
        });
      } catch (e) {
        reject(e);
      }
    };

    const handleError = (err: ErrorEvent) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      // Spawn a clean worker next time so one crash never breaks future renders!
      resetWorker();
      reject(new Error(err.message || 'Texture-mapping worker crashed. Please retry.'));
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    const payload: WorkerRenderRequest = {
      jobId,
      roomBitmap,
      wallTileBitmap,
      floorTileBitmap,
      planeTileBitmaps: Object.keys(planeTileBitmaps).length ? planeTileBitmaps : undefined,
      protectMaskBitmap,
      wallMaskBitmap,
      floorMaskBitmap,
      planes,
      globalExcludePolygons,
      settings,
      maxOutputWidth,
    };

    const transferList: Transferable[] = [roomBitmap, wallTileBitmap, floorTileBitmap];
    for (const bmp of Object.values(planeTileBitmaps)) transferList.push(bmp);
    if (protectMaskBitmap) transferList.push(protectMaskBitmap);
    if (wallMaskBitmap) transferList.push(wallMaskBitmap);
    if (floorMaskBitmap) transferList.push(floorMaskBitmap);
    worker.postMessage(payload, transferList);
  });
}

/**
 * Adds a clean, subtle SINGLA MARBLE HOUSE footer bar / corner watermark onto a downloadable visualization.
 */
export async function exportWithBrandStamp(
  imageDataUrl: string,
  metaLine: string,
  includeBranding: boolean,
): Promise<string> {
  if (!includeBranding) return imageDataUrl;

  const bmp = await createImageBitmap(await (await fetch(imageDataUrl)).blob());
  const stripHeight = Math.max(58, Math.round(bmp.height * 0.082));

  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height + stripHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bmp.close();
    return imageDataUrl;
  }

  ctx.drawImage(bmp, 0, 0);
  bmp.close();

  const barY = canvas.height - stripHeight;
  // Deep Heritage Crimson-Charcoal bar with Antique Gold top rule
  ctx.fillStyle = '#241616';
  ctx.fillRect(0, barY, canvas.width, stripHeight);
  ctx.fillStyle = '#c99416';
  ctx.fillRect(0, barY, canvas.width, Math.max(3, Math.round(stripHeight * 0.055)));

  const brandSize = Math.max(13, Math.round(stripHeight * 0.3));
  const smallSize = Math.max(10, Math.round(stripHeight * 0.21));
  const padX = Math.max(16, Math.round(canvas.width * 0.028));
  const topLineY = barY + stripHeight * 0.38;
  const subLineY = barY + stripHeight * 0.7;

  // Draw official SINGLA MARBLE HOUSE house emblem in the dark footer bar (graceful fallback if unavailable)
  let textStartX = padX;
  try {
    const logoBmp = await srcToImageBitmap('/assets/logo-smh-emblem-dark.png');
    const logoH = Math.round(stripHeight * 0.66);
    const logoW = Math.round((logoBmp.width / Math.max(1, logoBmp.height)) * logoH);
    const logoY = barY + Math.round((stripHeight - logoH) / 2);
    ctx.drawImage(logoBmp, padX, logoY, logoW, logoH);
    logoBmp.close();
    textStartX = padX + logoW + Math.max(10, Math.round(stripHeight * 0.18));
  } catch {
    // Keep text-only stamp if emblem fails to load
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#faf7f1';
  ctx.font = `800 ${brandSize}px Inter, system-ui, sans-serif`;
  ctx.fillText('SINGLA MARBLE HOUSE', textStartX, topLineY);

  ctx.fillStyle = '#e8bd4c';
  ctx.font = `600 ${smallSize}px Inter, system-ui, sans-serif`;
  ctx.fillText('9416156375 (Vikas Singla) · Near Railway Road, Barara', textStartX, subLineY);

  ctx.fillStyle = 'rgba(250, 247, 241, 0.85)';
  ctx.font = `500 ${smallSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(metaLine, canvas.width - padX, barY + stripHeight * 0.52);

  return canvas.toDataURL('image/jpeg', 0.94);
}

