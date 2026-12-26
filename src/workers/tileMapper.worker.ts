/// <reference lib="webworker" />

import type {
  Point2D,
  Quad,
  RenderSettings,
  SurfacePlane,
  WorkerRenderRequest,
  WorkerResponseMessage,
} from '../types';

const ctxSelf = self as unknown as DedicatedWorkerGlobalScope;

function post(msg: WorkerResponseMessage): void {
  ctxSelf.postMessage(msg);
}

/** Solves an 8x8 linear system (Gaussian elimination with partial pivoting). */
function solve8x8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(M[pivotRow][col]) < 1e-10) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }
  return M.map((row) => row[n]);
}

/**
 * Computes inverse projective transform mapping image pixel (x, y)
 * directly to normalized plane coordinates (u, v) in [0, 1] x [0, 1].
 */
function computeInverseHomography(quadPx: Quad): number[] | null {
  const src: Point2D[] = quadPx;
  const dst: Point2D[] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  return solve8x8(A, b);
}

function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

interface BBoxPoly {
  poly: Point2D[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function toBBoxPoly(poly: Point2D[]): BBoxPoly {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const px = poly[i].x;
    const py = poly[i].y;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  return { poly, minX, maxX, minY, maxY };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function sampleBilinear(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  u: number,
  v: number,
): [number, number, number] {
  // Wrap smoothly using mirror-repeat to reduce visible tile seams when non-seamless swatches are uploaded.
  const wrappedU = wrapMirror(u);
  const wrappedV = wrapMirror(v);

  const fx = wrappedU * (w - 1);
  const fy = wrappedV * (h - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const dx = fx - x0;
  const dy = fy - y0;

  const idx00 = (y0 * w + x0) * 4;
  const idx10 = (y0 * w + x1) * 4;
  const idx01 = (y1 * w + x0) * 4;
  const idx11 = (y1 * w + x1) * 4;

  const r =
    (data[idx00] * (1 - dx) + data[idx10] * dx) * (1 - dy) +
    (data[idx01] * (1 - dx) + data[idx11] * dx) * dy;
  const g =
    (data[idx00 + 1] * (1 - dx) + data[idx10 + 1] * dx) * (1 - dy) +
    (data[idx01 + 1] * (1 - dx) + data[idx11 + 1] * dx) * dy;
  const b =
    (data[idx00 + 2] * (1 - dx) + data[idx10 + 2] * dx) * (1 - dy) +
    (data[idx01 + 2] * (1 - dx) + data[idx11 + 2] * dx) * dy;

  return [r, g, b];
}

function wrapMirror(val: number): number {
  const m = ((val % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

interface TileSampleResult {
  isGrout: boolean;
  u: number;
  v: number;
  bevelShade: number;
}

function mapPatternCell(
  physX: number,
  physY: number,
  settings: RenderSettings,
): TileSampleResult {
  const rawW = Number.isFinite(settings.tileWidthCm) ? settings.tileWidthCm : 60;
  const rawH = Number.isFinite(settings.tileHeightCm) ? settings.tileHeightCm : 60;
  const rawGrout = Number.isFinite(settings.groutWidthMm) ? settings.groutWidthMm : 2;
  const baseW = Math.max(0.08, rawW / 100);
  const baseH = Math.max(0.08, rawH / 100);
  const groutM = Math.max(0, rawGrout / 1000);

  let tw = baseW;
  let th = baseH;
  let lx = physX;
  let ly = physY;

  if (settings.rotationDeg === 90 || settings.pattern === 'vertical') {
    tw = Math.min(baseW, baseH);
    th = Math.max(baseW, baseH);
  }

  let rowIdx = 0;
  let colIdx = 0;

  if (settings.pattern === 'herringbone') {
    // Classic 2:1 herringbone grid cell decomposition.
    const unit = Math.min(baseW, baseH);
    const gx = physX / unit;
    const gy = physY / unit;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const parity = (((ix + iy) % 2) + 2) % 2;
    const groutFrac = Math.min(0.12, groutM / unit);
    const isEdge =
      fx < groutFrac || fx > 1 - groutFrac || fy < groutFrac || fy > 1 - groutFrac;

    if (parity === 0) {
      return {
        isGrout: isEdge && ((iy % 2 === 0 && fx < groutFrac) || fy < groutFrac || fy > 1 - groutFrac),
        u: fx,
        v: fy,
        bevelShade: isEdge ? 0.96 : 1,
      };
    }
    return {
      isGrout: isEdge && ((ix % 2 === 0 && fy < groutFrac) || fx < groutFrac || fx > 1 - groutFrac),
      u: fy,
      v: fx,
      bevelShade: isEdge ? 0.96 : 1,
    };
  }

  rowIdx = Math.floor(ly / th);
  if (settings.pattern === 'brick' && Math.abs(rowIdx % 2) === 1) {
    lx += tw * 0.5;
  }
  colIdx = Math.floor(lx / tw);

  const cellX = lx - colIdx * tw;
  const cellY = ly - rowIdx * th;

  const gx = groutM * 0.5;
  const isGrout =
    cellX < gx || cellX > tw - gx || cellY < gx || cellY > th - gx;

  // Soft edge chamfer shadow next to grout line for realistic depth.
  const bevelDist = gx + 0.004;
  const nearEdge =
    !isGrout &&
    (cellX < bevelDist || cellX > tw - bevelDist || cellY < bevelDist || cellY > th - bevelDist);

  // Keep upright tile orientation so patterned, floral, and geometric tiles stay aligned accurately.
  const u = cellX / tw;
  const v = cellY / th;

  // Fast integer hash avoids calling Math.sin() millions of times per render
  let h = (Math.imul(colIdx, 374761393) + Math.imul(rowIdx, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const hash = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  return {
    isGrout,
    u,
    v,
    bevelShade: nearEdge ? 0.955 : 1 + (hash - 0.5) * 0.025,
  };
}

function getMedianPlaneLuminance(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  quadPx: Quad,
): number {
  const minX = Math.max(0, Math.floor(Math.min(...quadPx.map((p) => p.x))));
  const maxX = Math.min(width - 1, Math.ceil(Math.max(...quadPx.map((p) => p.x))));
  const minY = Math.max(0, Math.floor(Math.min(...quadPx.map((p) => p.y))));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(...quadPx.map((p) => p.y))));

  const samples: number[] = [];
  const stepX = Math.max(1, Math.floor((maxX - minX) / 28));
  const stepY = Math.max(1, Math.floor((maxY - minY) / 28));

  for (let y = minY; y <= maxY; y += stepY) {
    for (let x = minX; x <= maxX; x += stepX) {
      if (!pointInPolygon(x, y, quadPx)) continue;
      const i = (y * width + x) * 4;
      const lum = 0.2126 * srcData[i] + 0.7152 * srcData[i + 1] + 0.0722 * srcData[i + 2];
      samples.push(lum);
    }
  }
  if (!samples.length) return 190;
  samples.sort((a, b) => a - b);
  return Math.max(85, samples[Math.floor(samples.length * 0.65)]);
}

function extractBitmapData(bitmap: ImageBitmap, maxSize?: number): ImageData {
  const scale = maxSize
    ? Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
    : 1;
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const off = new OffscreenCanvas(w, h);
  const ctx = off.getContext('2d');
  if (!ctx) throw new Error('OffscreenCanvas 2D context is unavailable.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

ctxSelf.onmessage = async (event: MessageEvent<WorkerRenderRequest>) => {
  const {
    jobId,
    roomBitmap,
    wallTileBitmap,
    floorTileBitmap,
    planeTileBitmaps,
    protectMaskBitmap,
    wallMaskBitmap,
    floorMaskBitmap,
    planes,
    globalExcludePolygons,
    settings,
    maxOutputWidth,
  } = event.data;

  const startedAt = performance.now();

  try {
    post({ type: 'progress', jobId, progress: 8, stage: 'Preparing room & tile textures…' });

    const outScale = Math.min(1, maxOutputWidth / Math.max(roomBitmap.width, roomBitmap.height));
    const width = Math.max(1, Math.round(roomBitmap.width * outScale));
    const height = Math.max(1, Math.round(roomBitmap.height * outScale));

    const roomCanvas = new OffscreenCanvas(width, height);
    const roomCtx = roomCanvas.getContext('2d');
    if (!roomCtx) throw new Error('Unable to create offscreen render canvas.');
    roomCtx.drawImage(roomBitmap, 0, 0, width, height);

    const origImage = roomCtx.getImageData(0, 0, width, height);
    const outImage = roomCtx.getImageData(0, 0, width, height);
    const orig = origImage.data;
    const out = outImage.data;

    let protectMaskData: Uint8ClampedArray | null = null;
    if (protectMaskBitmap) {
      const mCanvas = new OffscreenCanvas(width, height);
      const mCtx = mCanvas.getContext('2d');
      if (mCtx) {
        mCtx.drawImage(protectMaskBitmap, 0, 0, width, height);
        protectMaskData = mCtx.getImageData(0, 0, width, height).data;
      }
    }

    let wallMaskData: Uint8ClampedArray | null = null;
    if (wallMaskBitmap) {
      const wCanvas = new OffscreenCanvas(width, height);
      const wCtx = wCanvas.getContext('2d');
      if (wCtx) {
        wCtx.drawImage(wallMaskBitmap, 0, 0, width, height);
        wallMaskData = wCtx.getImageData(0, 0, width, height).data;
      }
    }

    let floorMaskData: Uint8ClampedArray | null = null;
    if (floorMaskBitmap) {
      const fCanvas = new OffscreenCanvas(width, height);
      const fCtx = fCanvas.getContext('2d');
      if (fCtx) {
        fCtx.drawImage(floorMaskBitmap, 0, 0, width, height);
        floorMaskData = fCtx.getImageData(0, 0, width, height).data;
      }
    }

    // Limit internal tile buffer to 768px for crisp sampling and low memory usage on phones.
    const wallTileData = extractBitmapData(wallTileBitmap, 768);
    const floorTileData = extractBitmapData(floorTileBitmap, 768);

    const planeTileDataMap: Record<string, ImageData> = {};
    if (planeTileBitmaps) {
      for (const [planeId, bmp] of Object.entries(planeTileBitmaps)) {
        planeTileDataMap[planeId] = extractBitmapData(bmp, 768);
      }
    }

    const groutRgb = hexToRgb(settings.groutColor);

    const scaledGlobalExclusions: BBoxPoly[] = globalExcludePolygons.map((poly) =>
      toBBoxPoly(poly.map((p) => ({ x: p.x * width, y: p.y * height }))),
    );

    // Painter's algorithm: always render walls FIRST and floor LAST so baseboard lines stay razor sharp!
    const activePlanes: SurfacePlane[] = planes
      .filter((plane) => {
        if (settings.surfaceMode === 'floor') return plane.role === 'floor';
        if (settings.surfaceMode === 'walls') return plane.role === 'wall';
        return true;
      })
      .sort((a, b) => (a.role === 'floor' ? 1 : 0) - (b.role === 'floor' ? 1 : 0));

    if (!activePlanes.length) {
      throw new Error('No surfaces selected for tile application.');
    }

    for (let pIndex = 0; pIndex < activePlanes.length; pIndex++) {
      const plane = activePlanes[pIndex];
      const progress = Math.round(18 + (pIndex / activePlanes.length) * 72);
      post({
        type: 'progress',
        jobId,
        progress,
        stage: `Mapping ${plane.label.toLowerCase()} in perspective…`,
      });

      const quadPx: Quad = [
        { x: plane.quad[0].x * width, y: plane.quad[0].y * height },
        { x: plane.quad[1].x * width, y: plane.quad[1].y * height },
        { x: plane.quad[2].x * width, y: plane.quad[2].y * height },
        { x: plane.quad[3].x * width, y: plane.quad[3].y * height },
      ];

      const Hinv = computeInverseHomography(quadPx);
      if (!Hinv) continue;

      const planeExclusions: BBoxPoly[] = [
        ...(plane.excludePolygons || []).map((poly) =>
          toBBoxPoly(poly.map((pt) => ({ x: pt.x * width, y: pt.y * height }))),
        ),
        ...scaledGlobalExclusions,
      ];

      const roleMaskData = plane.role === 'floor' ? floorMaskData : wallMaskData;
      const hasRoleMask = Boolean(roleMaskData);

      // Compute reference luminance strictly from active mask pixels when a smart-select mask is used.
      let refLum = getMedianPlaneLuminance(orig, width, height, quadPx);
      if (roleMaskData) {
        const samples: number[] = [];
        const step = Math.max(2, Math.floor(Math.max(width, height) / 90));
        for (let y = 0; y < height; y += step) {
          for (let x = 0; x < width; x += step) {
            const pIdx = (y * width + x) * 4;
            if (roleMaskData[pIdx + 3] > 64) {
              samples.push(0.2126 * orig[pIdx] + 0.7152 * orig[pIdx + 1] + 0.0722 * orig[pIdx + 2]);
            }
          }
        }
        if (samples.length) {
          samples.sort((a, b) => a - b);
          refLum = Math.max(75, samples[Math.floor(samples.length * 0.65)]);
        }
      }

      const tileBuf =
        planeTileDataMap[plane.id] ||
        (plane.role === 'floor' ? floorTileData : wallTileData);
      const lightingStrength = (plane.lightingBlend ?? 0.85) * settings.shadowStrength;

      const minX = hasRoleMask ? 0 : Math.max(0, Math.floor(Math.min(...quadPx.map((p) => p.x))));
      const maxX = hasRoleMask ? width - 1 : Math.min(width - 1, Math.ceil(Math.max(...quadPx.map((p) => p.x))));
      const minY = hasRoleMask ? 0 : Math.max(0, Math.floor(Math.min(...quadPx.map((p) => p.y))));
      const maxY = hasRoleMask ? height - 1 : Math.min(height - 1, Math.ceil(Math.max(...quadPx.map((p) => p.y))));

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          let maskAlpha = 1;
          if (roleMaskData) {
            const ma = roleMaskData[(y * width + x) * 4 + 3];
            if (ma <= 32) continue;
            maskAlpha = Math.min(1, ma / 140);
          } else {
            if (!pointInPolygon(x, y, quadPx)) continue;
          }

          // Respect user-painted "keep original" furniture / sink / mirror protection mask
          if (protectMaskData) {
            const mAlpha = protectMaskData[(y * width + x) * 4 + 3];
            if (mAlpha > 64) continue;
          }

          let excluded = false;
          for (let e = 0; e < planeExclusions.length; e++) {
            const ex = planeExclusions[e];
            if (x < ex.minX || x > ex.maxX || y < ex.minY || y > ex.maxY) continue;
            if (pointInPolygon(x, y, ex.poly)) {
              excluded = true;
              break;
            }
          }
          if (excluded) continue;

          // When using a smart tap mask on an uploaded room, map in upright proportional image coordinates
          // (avoids distortion if the user never manually moved the 4 perspective dots).
          let physX: number;
          let physY: number;
          if (hasRoleMask && plane.role === 'wall') {
            physX = (x / Math.max(1, width)) * plane.widthMeters;
            physY = (y / Math.max(1, height)) * plane.heightMeters;
          } else {
            const denom = Hinv[6] * x + Hinv[7] * y + 1;
            if (Math.abs(denom) < 1e-8) continue;
            const u = (Hinv[0] * x + Hinv[1] * y + Hinv[2]) / denom;
            const v = (Hinv[3] * x + Hinv[4] * y + Hinv[5]) / denom;
            physX = u * plane.widthMeters;
            physY = v * plane.heightMeters;
          }
          const sample = mapPatternCell(physX, physY, settings);

          let tr: number;
          let tg: number;
          let tb: number;

          if (sample.isGrout) {
            tr = groutRgb[0];
            tg = groutRgb[1];
            tb = groutRgb[2];
          } else {
            [tr, tg, tb] = sampleBilinear(
              tileBuf.data,
              tileBuf.width,
              tileBuf.height,
              sample.u,
              sample.v,
            );
            tr *= sample.bevelShade;
            tg *= sample.bevelShade;
            tb *= sample.bevelShade;
          }

          const idx = (y * width + x) * 4;
          const origR = orig[idx];
          const origG = orig[idx + 1];
          const origB = orig[idx + 2];

          const origLum = 0.2126 * origR + 0.7152 * origG + 0.0722 * origB;
          const ratio = Math.min(1.22, Math.max(0.28, origLum / refLum));
          const shade = 1 - lightingStrength + lightingStrength * ratio;

          let r = tr * shade;
          let g = tg * shade;
          let b = tb * shade;

          // Subtle physical finish sheen preserving exact tile color underneath.
          if (!sample.isGrout) {
            if (settings.finish === 'glossy') {
              const specular = Math.pow(Math.max(0, (origLum - refLum * 0.85) / 140), 2) * 32;
              r += specular;
              g += specular;
              b += specular;
            } else if (settings.finish === 'satin') {
              const satinLift = Math.pow(Math.max(0, (origLum - refLum * 0.92) / 160), 2) * 14;
              r += satinLift;
              g += satinLift;
              b += satinLift;
            }
          }

          // Preserve faint reflection over glass shower partitions (high cool brightness jump) lightly.
          const edgeBlend = 0.94 * maskAlpha;
          out[idx] = clampByte(r * edgeBlend + origR * (1 - edgeBlend));
          out[idx + 1] = clampByte(g * edgeBlend + origG * (1 - edgeBlend));
          out[idx + 2] = clampByte(b * edgeBlend + origB * (1 - edgeBlend));
        }
      }
    }

    post({ type: 'progress', jobId, progress: 94, stage: 'Encoding final preview…' });
    roomCtx.putImageData(outImage, 0, 0);

    const blob = await roomCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    const processingMs = Math.round(performance.now() - startedAt);

    post({
      type: 'complete',
      jobId,
      blob,
      width,
      height,
      processingMs,
    });
  } catch (err) {
    post({
      type: 'error',
      jobId,
      message: err instanceof Error ? err.message : 'Image processing failed unexpectedly.',
    });
  } finally {
    roomBitmap.close();
    wallTileBitmap.close();
    floorTileBitmap.close();
    if (planeTileBitmaps) {
      for (const bmp of Object.values(planeTileBitmaps)) {
        bmp.close();
      }
    }
    protectMaskBitmap?.close();
    wallMaskBitmap?.close();
    floorMaskBitmap?.close();
  }
};
