import type { SavedComparison, SavedDesign, VisualizationResult } from '../types';

const SAVED_KEY = 'tilevision_saved_designs_v1';
const SAVED_COMPARISONS_KEY = 'tilevision_saved_comparisons_v1';
const LATEST_KEY = 'tilevision_latest_result_v1';

/**
 * Local storage adapter used when the Spring Boot + MySQL backend is not configured.
 * Swap cleanly inside projectService.ts when VITE_API_BASE_URL is provided.
 */
export function getSavedDesigns(): SavedDesign[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDesignLocal(design: SavedDesign): { ok: boolean; error?: string } {
  try {
    const current = getSavedDesigns().filter((item) => item.id !== design.id);
    const next = [design, ...current].slice(0, 12);
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Browser storage is full. Please delete an older saved design and try again.',
    };
  }
}

export function deleteDesignLocal(id: string): SavedDesign[] {
  const next = getSavedDesigns().filter((item) => item.id !== id);
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error on delete
  }
  return next;
}

export function getSavedComparisons(): SavedComparison[] {
  try {
    const raw = localStorage.getItem(SAVED_COMPARISONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveComparisonLocal(comparison: SavedComparison): { ok: boolean; error?: string } {
  try {
    const current = getSavedComparisons().filter((item) => item.id !== comparison.id);
    const next = [comparison, ...current].slice(0, 6);
    localStorage.setItem(SAVED_COMPARISONS_KEY, JSON.stringify(next));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Browser storage is full for comparison sets. Please delete an older saved comparison first.',
    };
  }
}

export function deleteComparisonLocal(id: string): SavedComparison[] {
  const next = getSavedComparisons().filter((item) => item.id !== id);
  try {
    localStorage.setItem(SAVED_COMPARISONS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error
  }
  return next;
}

export function setLatestResult(result: VisualizationResult): void {
  try {
    sessionStorage.setItem(LATEST_KEY, JSON.stringify(result));
  } catch {
    // Result is still passed via router state in-memory.
  }
}

export function getLatestResult(): VisualizationResult | null {
  try {
    const raw = sessionStorage.getItem(LATEST_KEY);
    return raw ? (JSON.parse(raw) as VisualizationResult) : null;
  } catch {
    return null;
  }
}
