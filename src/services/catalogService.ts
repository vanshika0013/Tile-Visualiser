import { SAMPLE_TILES } from '../data/catalog';
import type { TileAsset, TileFinish } from '../types';
import { loadImage, validateImageFile } from './imageUtils';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const BUCKET_NAME = 'tile-images';
const HIDDEN_DEFAULTS_KEY = 'smh_hidden_default_tiles_v1';

interface ShowroomTileRow {
  id: string;
  name: string;
  image_url: string;
  storage_path: string;
  size_label: string;
  width_cm: number;
  height_cm: number;
  categories: string[] | null;
  finish: TileFinish;
  description: string | null;
  created_at: string;
}

function rowToTileAsset(row: ShowroomTileRow): TileAsset {
  return {
    id: row.id,
    name: row.name,
    src: row.image_url,
    isCatalogTile: true,
    storagePath: row.storage_path,
    sizeLabel: row.size_label,
    widthCm: row.width_cm,
    heightCm: row.height_cm,
    categories: Array.isArray(row.categories) ? row.categories : [],
    finish: row.finish || 'satin',
    description: row.description || undefined,
    createdAt: row.created_at,
    widthPx: 1024,
    heightPx: 1024,
    aspectRatio: row.width_cm / Math.max(1, row.height_cm),
  };
}

export function getHiddenDefaultTileIds(): string[] {
  try {
    const raw = localStorage.getItem(HIDDEN_DEFAULTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setHiddenDefaultTileIds(ids: string[]): void {
  try {
    localStorage.setItem(HIDDEN_DEFAULTS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

export function hideDefaultTile(id: string): void {
  const current = new Set(getHiddenDefaultTileIds());
  current.add(id);
  setHiddenDefaultTileIds(Array.from(current));
}

export function hideAllDefaultTiles(): void {
  setHiddenDefaultTileIds(SAMPLE_TILES.map((t) => t.id));
}

export function restoreDefaultTiles(): void {
  setHiddenDefaultTileIds([]);
}

export function getVisibleDefaultTiles(): TileAsset[] {
  const hidden = new Set(getHiddenDefaultTileIds());
  return SAMPLE_TILES.filter((t) => !hidden.has(t.id));
}

/**
 * Fetches live showroom catalog tiles from Supabase (no login needed for customers!).
 * Only shows bundled default samples when the cloud catalog has 0 tiles AND the admin hasn't hidden them.
 */
export async function fetchShowroomTiles(): Promise<{
  tiles: TileAsset[];
  source: 'supabase' | 'sample';
  error?: string;
}> {
  const visibleDefaults = getVisibleDefaultTiles();
  const client = getSupabaseClient();
  if (!client) {
    return { tiles: visibleDefaults, source: 'sample' };
  }

  const { data, error } = await client
    .from('showroom_tiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      tiles: visibleDefaults,
      source: 'sample',
      error: error.message,
    };
  }

  const cloudTiles = ((data || []) as ShowroomTileRow[]).map(rowToTileAsset);
  // Once real showroom tiles exist in Supabase, show ONLY the real tiles (defaults disappear automatically).
  return {
    tiles: cloudTiles.length > 0 ? cloudTiles : visibleDefaults,
    source: 'supabase',
  };
}

export async function getAdminUserEmail(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user?.email || null;
}

export async function adminSignIn(
  email: string,
  password: string,
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.',
    };
  }

  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, email: data.user?.email || email };
}

export async function adminSignOut(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    await client.auth.signOut();
  }
}

/**
 * Auto-compresses admin-uploaded showroom tile photos to crisp max 1024px JPEG (~150-250 KB).
 * Lets the free Supabase 1 GB bucket store ~4,000+ tiles & serve 5x-10x more monthly visitors!
 */
async function compressTileForCloud(file: File, maxDimension = 1024, quality = 0.84): Promise<Blob> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('Could not decode tile image. Please try another photo.');
    }
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable to compress image.');
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    );
    if (!blob) throw new Error('Failed to compress tile image.');
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadImageToStorage(file: File, name: string): Promise<{ publicUrl: string; storagePath: string }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const compressedBlob = await compressTileForCloud(file);
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'tile';
  const storagePath = `catalog/${Date.now()}-${slug}.jpg`;

  const { error: uploadError } = await client.storage
    .from(BUCKET_NAME)
    .upload(storagePath, compressedBlob, {
      cacheControl: '31536000',
      upsert: false,
      contentType: 'image/jpeg',
    });

  if (uploadError) {
    throw new Error(`Photo upload failed: ${uploadError.message}`);
  }

  const { data: pubData } = client.storage.from(BUCKET_NAME).getPublicUrl(storagePath);
  return { publicUrl: pubData.publicUrl, storagePath };
}

export async function uploadCatalogTile(params: {
  file: File;
  name: string;
  sizeLabel: string;
  widthCm: number;
  heightCm: number;
  categories: string[];
  finish: TileFinish;
  description?: string;
}): Promise<TileAsset> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Supabase is not configured yet.');
  }

  const { publicUrl, storagePath } = await uploadImageToStorage(params.file, params.name);

  const { data: inserted, error: insertError } = await client
    .from('showroom_tiles')
    .insert({
      name: params.name.trim(),
      image_url: publicUrl,
      storage_path: storagePath,
      size_label: params.sizeLabel,
      width_cm: Math.max(10, Math.round(params.widthCm)),
      height_cm: Math.max(10, Math.round(params.heightCm)),
      categories: params.categories.length ? params.categories : ['Bathroom'],
      finish: params.finish,
      description: params.description?.trim() || null,
    })
    .select('*')
    .single();

  if (insertError) {
    await client.storage.from(BUCKET_NAME).remove([storagePath]);
    throw new Error(`Database save failed: ${insertError.message}`);
  }

  return rowToTileAsset(inserted as ShowroomTileRow);
}

export async function updateCatalogTile(params: {
  existing: TileAsset;
  newFile?: File | null;
  name: string;
  sizeLabel: string;
  widthCm: number;
  heightCm: number;
  categories: string[];
  finish: TileFinish;
  description?: string;
}): Promise<TileAsset> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  let nextImageUrl = params.existing.src;
  let nextStoragePath = params.existing.storagePath || '';
  let uploadedNewPath: string | null = null;

  if (params.newFile) {
    const uploaded = await uploadImageToStorage(params.newFile, params.name);
    nextImageUrl = uploaded.publicUrl;
    nextStoragePath = uploaded.storagePath;
    uploadedNewPath = uploaded.storagePath;
  }

  const { data: updated, error: updateError } = await client
    .from('showroom_tiles')
    .update({
      name: params.name.trim(),
      image_url: nextImageUrl,
      storage_path: nextStoragePath,
      size_label: params.sizeLabel,
      width_cm: Math.max(10, Math.round(params.widthCm)),
      height_cm: Math.max(10, Math.round(params.heightCm)),
      categories: params.categories.length ? params.categories : ['Bathroom'],
      finish: params.finish,
      description: params.description?.trim() || null,
    })
    .eq('id', params.existing.id)
    .select('*')
    .single();

  if (updateError) {
    if (uploadedNewPath) {
      await client.storage.from(BUCKET_NAME).remove([uploadedNewPath]);
    }
    throw new Error(`Update failed: ${updateError.message}`);
  }

  // Delete old storage image only after DB row successfully points to the new image
  if (uploadedNewPath && params.existing.storagePath && params.existing.storagePath !== uploadedNewPath) {
    await client.storage.from(BUCKET_NAME).remove([params.existing.storagePath]);
  }

  return rowToTileAsset(updated as ShowroomTileRow);
}

export async function deleteCatalogTile(tile: TileAsset): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const { error: dbError } = await client
    .from('showroom_tiles')
    .delete()
    .eq('id', tile.id);

  if (dbError) {
    throw new Error(`Could not delete tile: ${dbError.message}`);
  }

  if (tile.storagePath) {
    await client.storage.from(BUCKET_NAME).remove([tile.storagePath]);
  }
}
