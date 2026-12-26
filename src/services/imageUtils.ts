const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_UPLOAD_MB = Number(import.meta.env.VITE_MAX_UPLOAD_MB || 12);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export interface ValidatedImage {
  dataUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  dominantColors: string[];
}

export function validateImageFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt =
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp');

  if (!ACCEPTED_MIME_TYPES.has(file.type) && !hasValidExt) {
    return 'Please upload a JPG, JPEG, PNG, or WEBP image.';
  }
  if (file.size === 0) {
    return 'The selected file is empty. Please choose another image.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max allowed is ${MAX_UPLOAD_MB} MB.`;
  }
  return null;
}

/**
 * Loads, validates, optionally downscales, and extracts dominant colors from an uploaded image.
 * Keeps browser memory predictable on mobile devices while preserving tile detail.
 */
export async function processUploadedImage(
  file: File,
  maxDimension = 1600,
  outputQuality = 0.9,
): Promise<ValidatedImage> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('Could not decode this image. Please try a different file.');
    }

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const dominantColors = extractDominantColors(ctx, width, height, 4);
    const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(outputType, outputQuality);

    return {
      dataUrl,
      width,
      height,
      fileSizeBytes: file.size,
      dominantColors,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image resource.'));
    img.src = src;
  });
}

// Lightweight bounded in-memory Blob cache so switching tiles, grout, pattern, or rooms
// decodes instantly (~1ms) instead of re-downloading Supabase/room photos every render.
const IMAGE_BLOB_CACHE_LIMIT = 40;
const imageBlobCache = new Map<string, Blob>();

export async function srcToImageBitmap(src: string): Promise<ImageBitmap> {
  if (src.startsWith('data:')) {
    const img = await loadImage(src);
    return createImageBitmap(img);
  }
  const cached = imageBlobCache.get(src);
  if (cached) {
    // Touch entry for LRU freshness
    imageBlobCache.delete(src);
    imageBlobCache.set(src, cached);
    return createImageBitmap(cached);
  }
  const res = await fetch(src);
  if (!res.ok) {
    throw new Error(`Could not load image (${res.status}).`);
  }
  const blob = await res.blob();
  if (imageBlobCache.size >= IMAGE_BLOB_CACHE_LIMIT) {
    const oldestKey = imageBlobCache.keys().next().value;
    if (oldestKey) imageBlobCache.delete(oldestKey);
  }
  imageBlobCache.set(src, blob);
  return createImageBitmap(blob);
}

/** Fast grid-sampled color quantization for showing tile palette preview. */
function extractDominantColors(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  count: number,
): string[] {
  const sampleSize = 48;
  const off = document.createElement('canvas');
  off.width = sampleSize;
  off.height = sampleSize;
  const octx = off.getContext('2d');
  if (!octx) return [];
  octx.drawImage(ctx.canvas, 0, 0, width, height, 0, 0, sampleSize, sampleSize);

  const data = octx.getImageData(0, 0, sampleSize, sampleSize).data;
  const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = `${Math.round(r / 32)},${Math.round(g / 32)},${Math.round(b / 32)}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.n += 1;
    } else {
      buckets.set(key, { r, g, b, n: 1 });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map(({ r, g, b, n }) => {
      const rr = Math.round(r / n).toString(16).padStart(2, '0');
      const gg = Math.round(g / n).toString(16).padStart(2, '0');
      const bb = Math.round(b / n).toString(16).padStart(2, '0');
      return `#${rr}${gg}${bb}`;
    });
}

export function triggerDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, body] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

export function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
