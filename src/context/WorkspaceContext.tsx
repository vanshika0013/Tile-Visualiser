import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { GROUT_PRESETS, SAMPLE_TILES } from '../data/catalog';
import { fetchShowroomTiles } from '../services/catalogService';
import {
  deletePersistedUserTile,
  loadPersistedUserTiles,
  savePersistedUserTile,
} from '../services/tileDb';
import type { RenderSettings, TileAsset, VisualizationResult } from '../types';

interface WorkspaceContextValue {
  /** Merged list: customer's persistent uploads first + live showroom catalog tiles. */
  tiles: TileAsset[];
  /** Showroom catalog tiles only (from Supabase when configured, else bundled samples). */
  catalogTiles: TileAsset[];
  catalogSource: 'supabase' | 'sample';
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;
  /** Adds a customer-uploaded tile and persists it permanently in IndexedDB until deleted. */
  addUserTile: (tile: TileAsset) => Promise<void>;
  /** Removes a customer-uploaded tile permanently from state and IndexedDB. */
  removeUserTile: (id: string) => Promise<void>;
  setTiles: React.Dispatch<React.SetStateAction<TileAsset[]>>;
  selectedTileId: string;
  setSelectedTileId: (id: string) => void;
  selectedFloorTileId: string;
  setSelectedFloorTileId: (id: string) => void;
  mixWalls: boolean;
  setMixWalls: React.Dispatch<React.SetStateAction<boolean>>;
  /** Shared per-surface tile selections keyed by plane.id (floor-main, wall-back, wall-left, wall-right). */
  surfaceTileIds: Record<string, string>;
  setSurfaceTileIds: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  settings: RenderSettings;
  setSettings: React.Dispatch<React.SetStateAction<RenderSettings>>;
  latestResultInMemory: VisualizationResult | null;
  setLatestResultInMemory: (res: VisualizationResult | null) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const WALL_MIX_STORAGE_KEY = 'smh_wall_mix_v1';

function loadWallMix(): { mixWalls: boolean; surfaceTileIds: Record<string, string> } {
  try {
    const raw = localStorage.getItem(WALL_MIX_STORAGE_KEY);
    if (!raw) return { mixWalls: false, surfaceTileIds: {} };
    const parsed = JSON.parse(raw);
    return {
      mixWalls: Boolean(parsed?.mixWalls),
      surfaceTileIds:
        parsed?.surfaceTileIds && typeof parsed.surfaceTileIds === 'object'
          ? parsed.surfaceTileIds
          : {},
    };
  } catch {
    return { mixWalls: false, surfaceTileIds: {} };
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [userTiles, setUserTiles] = useState<TileAsset[]>([]);
  const [catalogTiles, setCatalogTiles] = useState<TileAsset[]>(SAMPLE_TILES);
  const [catalogSource, setCatalogSource] = useState<'supabase' | 'sample'>('sample');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [selectedTileId, setSelectedTileId] = useState<string>(SAMPLE_TILES[0].id);
  const [selectedFloorTileId, setSelectedFloorTileId] = useState<string>(SAMPLE_TILES[1].id);
  const [initialMix] = useState(loadWallMix);
  const [mixWalls, setMixWalls] = useState<boolean>(initialMix.mixWalls);
  const [surfaceTileIds, setSurfaceTileIds] = useState<Record<string, string>>(initialMix.surfaceTileIds);
  const [latestResultInMemory, setLatestResultInMemory] = useState<VisualizationResult | null>(null);

  // Persist per-wall mix across browser refreshes too
  useEffect(() => {
    try {
      localStorage.setItem(
        WALL_MIX_STORAGE_KEY,
        JSON.stringify({ mixWalls, surfaceTileIds }),
      );
    } catch {
      // ignore quota / private mode errors
    }
  }, [mixWalls, surfaceTileIds]);

  const [settings, setSettings] = useState<RenderSettings>({
    surfaceMode: 'both',
    pattern: 'grid',
    tileWidthCm: 60,
    tileHeightCm: 60,
    groutWidthMm: 2,
    groutColor: GROUT_PRESETS[1].hex,
    finish: 'satin',
    shadowStrength: 0.88,
    rotationDeg: 0,
    useSeparateFloorTile: false,
  });

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const res = await fetchShowroomTiles();
      setCatalogTiles(res.tiles);
      setCatalogSource(res.source);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  // Load persisted customer uploads (IndexedDB) + live showroom catalog (Supabase) on startup.
  useEffect(() => {
    void (async () => {
      const persisted = await loadPersistedUserTiles();
      if (persisted.length > 0) {
        setUserTiles(persisted);
      }
    })();
    void refreshCatalog();
  }, [refreshCatalog]);

  const tiles = useMemo(
    () => [...userTiles, ...catalogTiles],
    [userTiles, catalogTiles],
  );

  // Keep selectedTileId valid if catalog changes
  useEffect(() => {
    if (tiles.length > 0 && !tiles.some((t) => t.id === selectedTileId)) {
      setSelectedTileId(tiles[0].id);
    }
    if (tiles.length > 1 && !tiles.some((t) => t.id === selectedFloorTileId)) {
      setSelectedFloorTileId(tiles[1].id);
    }
  }, [tiles, selectedTileId, selectedFloorTileId]);

  const addUserTile = useCallback(async (tile: TileAsset) => {
    const stamped: TileAsset = {
      ...tile,
      isUserUpload: true,
      createdAt: tile.createdAt || new Date().toISOString(),
    };
    setUserTiles((prev) => [stamped, ...prev.filter((t) => t.id !== stamped.id)]);
    setSelectedTileId(stamped.id);
    await savePersistedUserTile(stamped);
  }, []);

  const removeUserTile = useCallback(async (id: string) => {
    setUserTiles((prev) => prev.filter((t) => t.id !== id));
    await deletePersistedUserTile(id);
  }, []);

  const setTilesCompat: React.Dispatch<React.SetStateAction<TileAsset[]>> = useCallback(
    (action) => {
      const current = [...userTiles, ...catalogTiles];
      const next = typeof action === 'function' ? action(current) : action;
      const nextUsers = next.filter((t) => t.isUserUpload || (!t.isSample && !t.isCatalogTile));
      setUserTiles(nextUsers);
    },
    [userTiles, catalogTiles],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        tiles,
        catalogTiles,
        catalogSource,
        catalogLoading,
        refreshCatalog,
        addUserTile,
        removeUserTile,
        setTiles: setTilesCompat,
        selectedTileId,
        setSelectedTileId,
        selectedFloorTileId,
        setSelectedFloorTileId,
        mixWalls,
        setMixWalls,
        surfaceTileIds,
        setSurfaceTileIds,
        settings,
        setSettings,
        latestResultInMemory,
        setLatestResultInMemory,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  }
  return ctx;
}
