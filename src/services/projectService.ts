import type { SavedComparison, SavedDesign } from '../types';
import {
  deleteComparisonLocal,
  getSavedComparisons,
  saveComparisonLocal,
} from './storage';
import { deleteDesignDb, loadSavedDesignsDb, saveDesignDb } from './tileDb';

/**
 * Saved Designs now use IndexedDB (hundreds of MBs instead of localStorage's 5 MB cap)
 * so customers can save dozens of HD room visualizations without hitting "storage is full"!
 */
export async function listSavedDesigns(): Promise<SavedDesign[]> {
  return loadSavedDesignsDb();
}

export async function saveDesign(design: SavedDesign): Promise<{ ok: boolean; error?: string }> {
  return saveDesignDb(design);
}

export async function removeDesign(id: string): Promise<SavedDesign[]> {
  return deleteDesignDb(id);
}

export async function listSavedComparisons(): Promise<SavedComparison[]> {
  return getSavedComparisons();
}

export async function saveComparison(
  comparison: SavedComparison,
): Promise<{ ok: boolean; error?: string }> {
  return saveComparisonLocal(comparison);
}

export async function removeComparison(id: string): Promise<SavedComparison[]> {
  return deleteComparisonLocal(id);
}
