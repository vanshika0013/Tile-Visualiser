import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Box,
  Camera,
  Check,
  Download,
  Grid2X2,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  MessageCircle,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import {
  GROUT_PRESETS,
  ROOM_TEMPLATES,
  TILE_SIZE_PRESETS,
} from '../data/catalog';
import { useWorkspace } from '../context/WorkspaceContext';
import type {
  LayingPattern,
  RoomTemplate,
  SurfaceMode,
  TileAsset,
  TileFinish,
  VisualizationResult,
} from '../types';
import { processUploadedImage, triggerDownload } from '../services/imageUtils';
import { exportWithBrandStamp, renderVisualization } from '../services/renderEngine';
import { saveDesign } from '../services/projectService';
import { buildTileEnquiryUrl } from '../services/whatsapp';
import { BrandLogo } from '../components/BrandLogo';
import { ComparisonSlider } from '../components/ComparisonSlider';
import { Room3DViewer } from '../components/Room3DViewer';
import { TilePickerDrawer } from '../components/TilePickerDrawer';
import { FullScreenPreviewModal } from '../components/FullScreenPreviewModal';

type PickerTarget =
  | null
  | { kind: 'main' }
  | { kind: 'floor' }
  | { kind: 'surface'; planeId: string; label: string };

interface RoomRenderState {
  status: 'idle' | 'rendering' | 'done' | 'error';
  dataUrl?: string;
  error?: string;
  processingMs?: number;
  width?: number;
  height?: number;
}

const ROOM_OPTIONS: { id: string; shortLabel: string }[] = [
  { id: 'room-bathroom-modern', shortLabel: 'Modern Bathroom' },
  { id: 'room-bathroom-compact', shortLabel: 'Shower Bathroom' },
  { id: 'room-kitchen', shortLabel: 'Kitchen' },
  { id: 'room-bedroom', shortLabel: 'Bedroom' },
  { id: 'all', shortLabel: 'All Rooms' },
];

export function VisualizerStudioPage() {
  const uploadId = useId();
  const cameraId = useId();
  const [searchParams] = useSearchParams();
  const renderRunRef = useRef(0);

  const {
    tiles,
    addUserTile,
    removeUserTile,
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
  } = useWorkspace();

  const initialRoomParam = searchParams.get('room');
  const initialTileParam = searchParams.get('tile');
  const appliedTileParamRef = useRef<string | null>(null);
  const validInitialRoom = ROOM_OPTIONS.some((r) => r.id === initialRoomParam)
    ? initialRoomParam!
    : 'room-bathroom-modern';

  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>(validInitialRoom);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [fullScreenRoomId, setFullScreenRoomId] = useState<string | null>(null);
  const [recentTileIds, setRecentTileIds] = useState<string[]>([]);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [roomStates, setRoomStates] = useState<Record<string, RoomRenderState>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'rooms' | '3d'>('rooms');
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (initialRoomParam && ROOM_OPTIONS.some((r) => r.id === initialRoomParam)) {
      setSelectedRoomFilter(initialRoomParam);
    }
  }, [initialRoomParam]);

  // Apply ?tile=<id> ONCE per unique URL param so it never causes an infinite re-render loop!
  useEffect(() => {
    if (!initialTileParam || appliedTileParamRef.current === initialTileParam) return;
    const found = tiles.find((t) => t.id === initialTileParam);
    if (!found) return;
    appliedTileParamRef.current = initialTileParam;
    setSelectedTileId(found.id);
    if (found.widthCm && found.heightCm) {
      setSettings((s) => {
        const nextFinish = found.finish || s.finish;
        if (
          s.tileWidthCm === found.widthCm &&
          s.tileHeightCm === found.heightCm &&
          s.finish === nextFinish
        ) {
          return s;
        }
        return {
          ...s,
          tileWidthCm: found.widthCm!,
          tileHeightCm: found.heightCm!,
          finish: nextFinish,
        };
      });
    }
  }, [initialTileParam, tiles, setSelectedTileId, setSettings]);

  const activeTile = useMemo(
    () => tiles.find((t) => t.id === selectedTileId) || tiles[0] || null,
    [tiles, selectedTileId],
  );

  const activeFloorTile = useMemo(
    () => tiles.find((t) => t.id === selectedFloorTileId) || activeTile,
    [tiles, selectedFloorTileId, activeTile],
  );

  const effectiveMode: SurfaceMode =
    settings.surfaceMode === 'custom' ? 'both' : settings.surfaceMode;

  const floorTileSrc =
    effectiveMode === 'both' && settings.useSeparateFloorTile
      ? activeFloorTile?.src || ''
      : activeTile?.src || '';

  const roomsToDisplay = useMemo(
    () =>
      selectedRoomFilter === 'all'
        ? ROOM_TEMPLATES
        : ROOM_TEMPLATES.filter((r) => r.id === selectedRoomFilter),
    [selectedRoomFilter],
  );

  const primaryRoom = roomsToDisplay[0] || ROOM_TEMPLATES[0];

  const getPlaneTileSrcs = (room: RoomTemplate): Record<string, string> => {
    const map: Record<string, string> = {};
    if (!mixWalls) return map;
    for (const plane of room.surfaces) {
      const overrideId = surfaceTileIds[plane.id];
      const found = overrideId ? tiles.find((t) => t.id === overrideId) : undefined;
      if (found) map[plane.id] = found.src;
    }
    return map;
  };

  // Stable string signature of per-wall overrides so the render effect never loops unnecessarily.
  const overrideSignature = useMemo(() => {
    if (!mixWalls) return '';
    return Object.entries(surfaceTileIds)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('|');
  }, [mixWalls, surfaceTileIds]);

  const activeTileSrc = activeTile?.src || '';

  useEffect(() => {
    if (!activeTileSrc) return;
    const runId = ++renderRunRef.current;

    // Small debounce coalesces rapid initial mount/filter changes into ONE single render job!
    const timer = setTimeout(() => {
      if (renderRunRef.current !== runId) return;

      setRoomStates((prev) => {
        const next: Record<string, RoomRenderState> = { ...prev };
        for (const room of roomsToDisplay) {
          next[room.id] = { ...prev[room.id], status: 'rendering', error: undefined };
        }
        return next;
      });

      void (async () => {
        for (const room of roomsToDisplay) {
          if (renderRunRef.current !== runId) return;
          try {
            const overrideSrcs = getPlaneTileSrcs(room);
            const output = await renderVisualization({
              roomSrc: room.src,
              wallTileSrc: activeTileSrc,
              floorTileSrc: floorTileSrc || activeTileSrc,
              planeTileSrcs: Object.keys(overrideSrcs).length ? overrideSrcs : undefined,
              planes: room.surfaces,
              globalExcludePolygons: room.globalExcludePolygons || [],
              settings: { ...settings, surfaceMode: effectiveMode },
              maxOutputWidth:
                selectedRoomFilter === 'all'
                  ? 640
                  : typeof window !== 'undefined' && window.innerWidth < 640
                    ? 780
                    : 960,
            });
            if (renderRunRef.current !== runId) return;
            setRoomStates((prev) => ({
              ...prev,
              [room.id]: {
                status: 'done',
                dataUrl: output.dataUrl,
                processingMs: output.processingMs,
                width: output.width,
                height: output.height,
              },
            }));
          } catch (err) {
            if (renderRunRef.current !== runId) return;
            setRoomStates((prev) => ({
              ...prev,
              [room.id]: {
                status: 'error',
                error: err instanceof Error ? err.message : 'Preview failed.',
              },
            }));
          }
        }
      })();
    }, 20);

    return () => {
      clearTimeout(timer);
    };
  }, [
    selectedRoomFilter,
    activeTileSrc,
    floorTileSrc,
    effectiveMode,
    settings.pattern,
    settings.tileWidthCm,
    settings.tileHeightCm,
    settings.groutWidthMm,
    settings.groutColor,
    settings.finish,
    settings.shadowStrength,
    settings.useSeparateFloorTile,
    overrideSignature,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTileFile = async (file: File) => {
    setUploadError(null);
    setSaveNotice(null);
    setSavedIds({});
    setUploading(true);
    try {
      const processed = await processUploadedImage(file, 1024, 0.92);
      const newTile: TileAsset = {
        id: `tile_user_${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, '') || 'My Tile',
        src: processed.dataUrl,
        isUserUpload: true,
        widthPx: processed.width,
        heightPx: processed.height,
        fileSizeBytes: processed.fileSizeBytes,
        aspectRatio: processed.width / Math.max(1, processed.height),
        createdAt: new Date().toISOString(),
      };
      // Persisted permanently in IndexedDB until the user clicks Delete!
      await addUserTile(newTile);
      setRecentTileIds((prev) => [newTile.id, ...prev.filter((id) => id !== newTile.id)].slice(0, 6));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Please choose a valid tile photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteTile = (id: string) => {
    void removeUserTile(id);
    setSurfaceTileIds((prev) => {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v !== id) cleaned[k] = v;
      }
      return cleaned;
    });
  };

  const getTileForSurface = (planeId: string, role: 'floor' | 'wall'): string => {
    const chosen = surfaceTileIds[planeId];
    if (chosen && tiles.some((t) => t.id === chosen)) return chosen;
    if (role === 'floor' && settings.useSeparateFloorTile && activeFloorTile) return activeFloorTile.id;
    return activeTile?.id || '';
  };

  const setTileForSurface = (planeId: string, tileId: string) => {
    setSavedIds({});
    setSaveNotice(null);
    setSurfaceTileIds((prev) => ({ ...prev, [planeId]: tileId }));
  };

  const rememberRecentTile = (id: string) => {
    setRecentTileIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 6));
  };

  const handleSelectMainTile = (tile: TileAsset) => {
    setSelectedTileId(tile.id);
    rememberRecentTile(tile.id);
    if (tile.widthCm && tile.heightCm) {
      setSettings((s) => {
        const nextFinish = tile.finish || s.finish;
        if (
          s.tileWidthCm === tile.widthCm &&
          s.tileHeightCm === tile.heightCm &&
          s.finish === nextFinish
        ) {
          return s;
        }
        return {
          ...s,
          tileWidthCm: tile.widthCm!,
          tileHeightCm: tile.heightCm!,
          finish: nextFinish,
        };
      });
    }
    setSavedIds({});
    setSaveNotice(null);
  };

  const quickSwitchTiles = useMemo(() => {
    const seen = new Set<string>();
    const list: TileAsset[] = [];
    const pushIfValid = (id?: string) => {
      if (!id || seen.has(id)) return;
      const found = tiles.find((t) => t.id === id);
      if (found) {
        seen.add(found.id);
        list.push(found);
      }
    };
    pushIfValid(activeTile?.id);
    for (const id of recentTileIds) pushIfValid(id);
    for (const t of tiles) {
      if (list.length >= 6) break;
      pushIfValid(t.id);
    }
    return list;
  }, [tiles, activeTile, recentTileIds]);

  const pickerTitle =
    pickerTarget?.kind === 'floor'
      ? 'Choose Floor Tile'
      : pickerTarget?.kind === 'surface'
        ? `Choose ${pickerTarget.label} Tile`
        : 'Choose Your Tile';

  const pickerSelectedId =
    pickerTarget?.kind === 'floor'
      ? activeFloorTile?.id || ''
      : pickerTarget?.kind === 'surface'
        ? getTileForSurface(
            pickerTarget.planeId,
            pickerTarget.planeId === 'floor-main' ? 'floor' : 'wall',
          )
        : activeTile?.id || '';

  const handlePickerSelect = (tile: TileAsset) => {
    if (!pickerTarget) return;
    rememberRecentTile(tile.id);
    if (pickerTarget.kind === 'main') {
      handleSelectMainTile(tile);
    } else if (pickerTarget.kind === 'floor') {
      setSelectedFloorTileId(tile.id);
      setSavedIds({});
      setSaveNotice(null);
    } else {
      setTileForSurface(pickerTarget.planeId, tile.id);
    }
  };

  const resetWallMix = () => {
    setSurfaceTileIds({});
    setMixWalls(false);
  };

  const buildResultObj = (room: RoomTemplate): VisualizationResult | null => {
    const st = roomStates[room.id];
    if (!st || st.status !== 'done' || !st.dataUrl || !activeTile) return null;
    return {
      id: `viz_${room.id}_${Date.now()}`,
      createdAt: new Date().toISOString(),
      roomName: room.name,
      roomCategory: room.category,
      tileName: mixWalls ? `${activeTile.name} (Custom Mix)` : activeTile.name,
      floorTileName:
        effectiveMode === 'both' && settings.useSeparateFloorTile && activeFloorTile
          ? activeFloorTile.name
          : undefined,
      originalRoomSrc: room.src,
      renderedDataUrl: st.dataUrl,
      tileThumbSrc: activeTile.src,
      settings: { ...settings, surfaceMode: effectiveMode },
      surfaceMode: effectiveMode,
      engine: 'browser-homography',
      processingMs: st.processingMs || 0,
      width: st.width || 960,
      height: st.height || 720,
    };
  };

  const handleSaveRoom = async (room: RoomTemplate) => {
    const result = buildResultObj(room);
    if (!result) return;
    setSaveNotice(null);
    const res = await saveDesign({ ...result, favorite: true });
    if (res.ok) {
      setSavedIds((prev) => ({ ...prev, [room.id]: true }));
      setSaveNotice(`Saved ${room.name} in My Designs.`);
    } else {
      setSaveNotice(res.error || 'Could not save design.');
    }
  };

  const handleDownloadRoom = async (room: RoomTemplate) => {
    const result = buildResultObj(room);
    if (!result) return;
    const meta = `${result.tileName} · ${room.name} · ${settings.tileWidthCm}×${settings.tileHeightCm}cm`;
    const stamped = await exportWithBrandStamp(result.renderedDataUrl, meta, true);
    const safeName = `${result.tileName}-${room.name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(stamped, `singla-marble-house-${safeName}.jpg`);
  };

  const isAnyRendering = roomsToDisplay.some((r) => roomStates[r.id]?.status === 'rendering');

  const wallBackSrc3D = mixWalls
    ? tiles.find((t) => t.id === getTileForSurface('wall-back', 'wall'))?.src || activeTile?.src || ''
    : activeTile?.src || '';
  const wallLeftSrc3D = mixWalls
    ? tiles.find((t) => t.id === getTileForSurface('wall-left', 'wall'))?.src || activeTile?.src || ''
    : activeTile?.src || '';
  const wallRightSrc3D = mixWalls
    ? tiles.find((t) => t.id === getTileForSurface('wall-right', 'wall'))?.src || activeTile?.src || ''
    : activeTile?.src || '';
  const floorSrc3D = mixWalls
    ? tiles.find((t) => t.id === getTileForSurface('floor-main', 'floor'))?.src || floorTileSrc
    : floorTileSrc;

  return (
    <div className="container workspace-page">
      <div className="workspace-header">
        <div>
          <Link to="/" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0, marginBottom: 4 }}>
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <h1 className="display-title" style={{ fontSize: 'clamp(1.85rem, 4.2vw, 2.75rem)' }}>
            Tile Visualizer Studio
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Upload your tile, pick a room, and try different tiles on every wall and floor.
          </p>
        </div>
        <BrandLogo variant="badge" />
      </div>

      {/* Step 1 + 2 Controls */}
      <div className="card home-control-card">
        <div className="home-control-grid">
          <div
            className={`home-upload-box${dragging ? ' dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleTileFile(f);
            }}
          >
            <input
              id={uploadId}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleTileFile(f);
                e.target.value = '';
              }}
            />
            <input
              id={cameraId}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleTileFile(f);
                e.target.value = '';
              }}
            />

            <div className="panel-title-row" style={{ marginBottom: 10 }}>
              <h2 className="panel-title">
                <span className="panel-step-tag">1</span>
                Your Selected Tile
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <label htmlFor={uploadId} className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', minHeight: 34 }}>
                  <UploadCloud size={14} />
                  {uploading ? 'Loading…' : 'Upload'}
                </label>
                <label htmlFor={cameraId} className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', minHeight: 34 }}>
                  <Camera size={14} />
                  Camera
                </label>
              </div>
            </div>

            {uploadError && (
              <div className="banner banner-error" style={{ marginBottom: 10 }} role="alert">
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{uploadError}</span>
              </div>
            )}

            {activeTile ? (
              <div className="active-tile-card">
                <img src={activeTile.src} alt={activeTile.name} className="active-tile-thumb" />
                <div className="active-tile-info">
                  <div className="active-tile-name">{activeTile.name}</div>
                  <div className="active-tile-badges">
                    <span className="badge badge-gold">
                      {activeTile.sizeLabel || `${activeTile.widthCm || 60}×${activeTile.heightCm || 60} cm`}
                    </span>
                    {activeTile.finish && (
                      <span className="badge" style={{ textTransform: 'capitalize' }}>
                        {activeTile.finish}
                      </span>
                    )}
                    {activeTile.isUserUpload && (
                      <span className="badge">Saved on device</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flexShrink: 0 }}
                  onClick={() => setPickerTarget({ kind: 'main' })}
                >
                  <Grid2X2 size={15} />
                  Change Tile ({tiles.length})
                </button>
              </div>
            ) : (
              <div className="active-tile-card" style={{ justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  Upload a tile photo or browse the showroom catalog to begin.
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setPickerTarget({ kind: 'main' })}
                >
                  <Grid2X2 size={15} />
                  Browse Tiles
                </button>
              </div>
            )}

            {quickSwitchTiles.length > 0 && (
              <div
                className="quick-switch-row"
                role="list"
                aria-label="Quick switch tiles"
                onWheel={(e) => {
                  const el = e.currentTarget;
                  if (el.scrollWidth <= el.clientWidth) return;
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.preventDefault();
                    el.scrollBy({ left: e.deltaY * 1.15, behavior: 'smooth' });
                  }
                }}
              >
                <span className="quick-switch-label">Quick switch:</span>
                {quickSwitchTiles.map((tile) => {
                  const isSelected = tile.id === activeTile?.id;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      role="listitem"
                      className={`quick-switch-btn${isSelected ? ' selected' : ''}`}
                      title={tile.name}
                      aria-label={`Select tile ${tile.name}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectMainTile(tile)}
                    >
                      <img src={tile.src} alt={tile.name} />
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="quick-switch-more"
                  onClick={() => setPickerTarget({ kind: 'main' })}
                >
                  See all →
                </button>
              </div>
            )}
          </div>

          <div className="home-settings-box">
            <div className="panel-title-row" style={{ marginBottom: 8 }}>
              <h2 className="panel-title">
                <span className="panel-step-tag">2</span>
                Placement &amp; Look
              </h2>
            </div>

            <div className="pill-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 10 }}>
              {(
                [
                  { id: 'both', label: 'Both' },
                  { id: 'floor', label: 'Floor Only' },
                  { id: 'walls', label: 'Walls Only' },
                ] as { id: SurfaceMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`pill-btn${effectiveMode === opt.id ? ' active' : ''}`}
                  style={{ minHeight: 40, fontSize: '0.82rem' }}
                  onClick={() => setSettings((s) => ({ ...s, surfaceMode: opt.id }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {effectiveMode === 'both' && !mixWalls && (
              <div style={{ marginBottom: 10 }}>
                <label className="watermark-toggle" style={{ padding: '7px 10px', fontSize: '0.8rem' }}>
                  <span>Use a different tile on the floor</span>
                  <input
                    type="checkbox"
                    className="switch-input"
                    checked={settings.useSeparateFloorTile}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, useSeparateFloorTile: e.target.checked }))
                    }
                  />
                </label>
                {settings.useSeparateFloorTile && activeFloorTile && (
                  <button
                    type="button"
                    className="wall-pick-btn"
                    style={{ marginTop: 8 }}
                    onClick={() => setPickerTarget({ kind: 'floor' })}
                  >
                    <img src={activeFloorTile.src} alt="" className="wall-pick-thumb" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        Floor tile
                      </div>
                      <div
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {activeFloorTile.name}
                      </div>
                    </div>
                    <span className="wall-pick-cta">Change</span>
                  </button>
                )}
              </div>
            )}

            <div className="controls-2col" style={{ gap: 8 }}>
              <div>
                <label htmlFor="studio-size" className="field-label" style={{ marginBottom: 4 }}>
                  Size
                </label>
                <select
                  id="studio-size"
                  className="select-input"
                  style={{ minHeight: 40, fontSize: '0.84rem' }}
                  value={`${settings.tileWidthCm}x${settings.tileHeightCm}`}
                  onChange={(e) => {
                    const [w, h] = e.target.value.split('x').map(Number);
                    setSettings((s) => ({ ...s, tileWidthCm: w, tileHeightCm: h }));
                  }}
                >
                  {TILE_SIZE_PRESETS.map((p) => (
                    <option key={p.label} value={`${p.widthCm}x${p.heightCm}`}>
                      {p.label}
                    </option>
                  ))}
                  {!TILE_SIZE_PRESETS.some(
                    (p) => p.widthCm === settings.tileWidthCm && p.heightCm === settings.tileHeightCm,
                  ) && (
                    <option value={`${settings.tileWidthCm}x${settings.tileHeightCm}`}>
                      {settings.tileWidthCm}×{settings.tileHeightCm} cm
                    </option>
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="studio-pattern" className="field-label" style={{ marginBottom: 4 }}>
                  Pattern
                </label>
                <select
                  id="studio-pattern"
                  className="select-input"
                  style={{ minHeight: 40, fontSize: '0.84rem' }}
                  value={settings.pattern}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, pattern: e.target.value as LayingPattern }))
                  }
                >
                  <option value="grid">Straight</option>
                  <option value="brick">Brick</option>
                  <option value="vertical">Vertical</option>
                  <option value="herringbone">Herringbone</option>
                </select>
              </div>
              <div>
                <label htmlFor="studio-finish" className="field-label" style={{ marginBottom: 4 }}>
                  Shine
                </label>
                <select
                  id="studio-finish"
                  className="select-input"
                  style={{ minHeight: 40, fontSize: '0.84rem' }}
                  value={settings.finish}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, finish: e.target.value as TileFinish }))
                  }
                >
                  <option value="matte">Matte</option>
                  <option value="satin">Satin</option>
                  <option value="glossy">Glossy</option>
                </select>
              </div>
              <div>
                <label htmlFor="studio-grout" className="field-label" style={{ marginBottom: 4 }}>
                  <span>Line Gap</span>
                  <span>{settings.groutWidthMm === 0 ? 'None' : `${settings.groutWidthMm} mm`}</span>
                </label>
                <input
                  id="studio-grout"
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  className="range-input"
                  value={settings.groutWidthMm}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, groutWidthMm: Number(e.target.value) }))
                  }
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
              <div className="grout-colors">
                {GROUT_PRESETS.map((g) => (
                  <button
                    key={g.hex}
                    type="button"
                    className={`grout-swatch${settings.groutColor === g.hex ? ' active' : ''}`}
                    style={{ background: g.hex, width: 28, height: 28 }}
                    aria-label={`Grout colour ${g.name}`}
                    title={g.name}
                    onClick={() => setSettings((s) => ({ ...s, groutColor: g.hex }))}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Step 3: Choose Room + Different Tile per Wall */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          margin: '24px 0 12px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, maxWidth: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 className="display-title" style={{ fontSize: 'clamp(1.45rem, 3vw, 2rem)' }}>
              Choose Room
            </h2>
            {isAnyRendering && (
              <span className="badge badge-accent">
                <Loader2 size={12} className="spin" /> Updating…
              </span>
            )}
          </div>
          <div className="room3d-chips room-tabs-scroll" role="tablist" aria-label="Choose room">
            {ROOM_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={selectedRoomFilter === opt.id}
                className={`chip-btn${selectedRoomFilter === opt.id ? ' active' : ''}`}
                onClick={() => setSelectedRoomFilter(opt.id)}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${mixWalls ? 'btn-accent' : 'btn-secondary'}`}
            onClick={() => setMixWalls((v) => !v)}
          >
            <Layers size={14} />
            {mixWalls ? 'Per-Wall Tiles: ON' : 'Different Tile per Wall'}
          </button>

          <div className="layout-toggle" role="tablist" aria-label="Preview mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'rooms'}
              className={`layout-toggle-btn${viewMode === 'rooms' ? ' active' : ''}`}
              onClick={() => setViewMode('rooms')}
            >
              <ImageIcon size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Photo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '3d'}
              className={`layout-toggle-btn${viewMode === '3d' ? ' active' : ''}`}
              onClick={() => setViewMode('3d')}
            >
              <Box size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              3D View
            </button>
          </div>
        </div>
      </div>

      {mixWalls && (
        <div className="card panel-card" style={{ marginBottom: 16 }}>
          <div className="panel-title-row" style={{ marginBottom: 10 }}>
            <h3 className="panel-title" style={{ fontSize: '0.92rem' }}>
              Pick a Tile for Each Wall &amp; Floor —{' '}
              {selectedRoomFilter === 'all' ? 'All Rooms' : primaryRoom.name}
            </h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetWallMix}>
              <RotateCcw size={13} /> Same Tile Everywhere
            </button>
          </div>

          <div className="wall-mix-grid">
            {primaryRoom.surfaces.map((plane) => {
              const selectedIdForPlane = getTileForSurface(plane.id, plane.role);
              const planeTileObj = tiles.find((t) => t.id === selectedIdForPlane) || activeTile;
              if (!planeTileObj) return null;
              const isInactive =
                (effectiveMode === 'floor' && plane.role !== 'floor') ||
                (effectiveMode === 'walls' && plane.role !== 'wall');
              const displayLabel =
                selectedRoomFilter === 'all'
                  ? plane.id === 'floor-main'
                    ? 'Floor'
                    : plane.id === 'wall-back'
                      ? 'Back Wall'
                      : plane.id === 'wall-left'
                        ? 'Left Wall'
                        : plane.id === 'wall-right'
                          ? 'Right Wall'
                          : plane.label
                  : plane.label;
              return (
                <button
                  key={plane.id}
                  type="button"
                  disabled={isInactive}
                  className="wall-pick-btn"
                  style={{ opacity: isInactive ? 0.5 : 1 }}
                  onClick={() =>
                    setPickerTarget({ kind: 'surface', planeId: plane.id, label: displayLabel })
                  }
                >
                  <img src={planeTileObj.src} alt="" className="wall-pick-thumb" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 6,
                        fontSize: '0.72rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {displayLabel}
                      </span>
                      <span style={{ textTransform: 'capitalize' }}>{plane.role}</span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        marginTop: 2,
                      }}
                    >
                      {planeTileObj.name}
                    </div>
                  </div>
                  <span className="wall-pick-cta">Change</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {saveNotice && (
        <div className="banner banner-success" style={{ marginBottom: 14 }} role="status">
          <span>{saveNotice}</span>
        </div>
      )}

      {viewMode === '3d' ? (
        <div className="card stage-card" style={{ maxWidth: 860, margin: '0 auto' }}>
          <Room3DViewer
            wallTileSrc={wallBackSrc3D}
            leftWallTileSrc={wallLeftSrc3D}
            rightWallTileSrc={wallRightSrc3D}
            floorTileSrc={floorSrc3D}
            settings={{ ...settings, surfaceMode: effectiveMode }}
            selectedRoomId={selectedRoomFilter !== 'all' ? selectedRoomFilter : primaryRoom.id}
            onSelectRoomId={(roomId) => setSelectedRoomFilter(roomId)}
          />
        </div>
      ) : (
        <div
          className={
            roomsToDisplay.length === 1 ? 'showcase-single-room' : 'showcase-rooms-grid'
          }
        >
          {roomsToDisplay.map((room) => {
            const st = roomStates[room.id];
            const isSaved = Boolean(savedIds[room.id]);
            return (
              <article key={room.id} className="card showcase-room-card">
                <div style={{ position: 'relative' }}>
                  {st?.status === 'done' && st.dataUrl ? (
                    <>
                      <ComparisonSlider
                        beforeSrc={room.src}
                        afterSrc={st.dataUrl}
                        beforeLabel="Original"
                        afterLabel={room.category.charAt(0).toUpperCase() + room.category.slice(1)}
                        initialPosition={58}
                      />
                      <button
                        type="button"
                        className="stage-fs-btn"
                        aria-label={`Open ${room.name} in full screen`}
                        title="Full screen"
                        onClick={() => setFullScreenRoomId(room.id)}
                      >
                        <Maximize2 size={15} />
                        <span>Full Screen</span>
                      </button>
                    </>
                  ) : (
                    <div className="stage-viewport">
                      <img src={room.src} alt={room.name} className="stage-img" />
                      {st?.status === 'rendering' && (
                        <div className="stage-overlay-status">
                          <Loader2 size={24} color="var(--accent)" className="spin" />
                          <span style={{ fontSize: '0.84rem' }}>Placing tile…</span>
                        </div>
                      )}
                      {st?.status === 'error' && (
                        <div className="stage-overlay-status">
                          <AlertCircle size={24} color="#dc2626" />
                          <span style={{ fontSize: '0.84rem', textAlign: 'center', maxWidth: 260 }}>
                            {st.error || 'Could not preview this tile. Please try again.'}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="showcase-room-footer">
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>{room.name}</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {room.description}
                    </p>
                  </div>

                  <div className="showcase-room-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={st?.status !== 'done'}
                      aria-label={`Save ${room.name}`}
                      onClick={() => handleSaveRoom(room)}
                    >
                      {isSaved ? <Check size={14} /> : <Bookmark size={14} />}
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={st?.status !== 'done'}
                      aria-label={`Download ${room.name}`}
                      onClick={() => handleDownloadRoom(room)}
                    >
                      <Download size={14} />
                      <span>Download</span>
                    </button>
                    <a
                      href={buildTileEnquiryUrl({
                        tileName: mixWalls && activeTile ? `${activeTile.name} (Custom Mix)` : activeTile?.name || 'Tile',
                        sizeLabel: `${settings.tileWidthCm}×${settings.tileHeightCm} cm`,
                        finish: settings.finish,
                        roomName: room.name,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-whatsapp btn-sm"
                      aria-label={`Ask on WhatsApp about ${room.name}`}
                    >
                      <MessageCircle size={14} />
                      <span>Ask WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={st?.status !== 'done'}
                      aria-label={`Open full screen zoom for ${room.name}`}
                      onClick={() => setFullScreenRoomId(room.id)}
                    >
                      <Maximize2 size={14} /> Zoom
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TilePickerDrawer
        open={Boolean(pickerTarget)}
        title={pickerTitle}
        tiles={tiles}
        selectedTileId={pickerSelectedId}
        onSelect={handlePickerSelect}
        onDeleteUserTile={handleDeleteTile}
        onUploadFile={(file) => void handleTileFile(file)}
        uploading={uploading}
        onClose={() => setPickerTarget(null)}
      />

      {(() => {
        const fsRoom = fullScreenRoomId
          ? ROOM_TEMPLATES.find((r) => r.id === fullScreenRoomId) || null
          : null;
        const fsState = fsRoom ? roomStates[fsRoom.id] : undefined;
        return (
          <FullScreenPreviewModal
            open={Boolean(fsRoom && fsState?.status === 'done' && fsState.dataUrl)}
            title={fsRoom?.name || ''}
            beforeSrc={fsRoom?.src || ''}
            afterSrc={fsState?.dataUrl || ''}
            isSaved={fsRoom ? Boolean(savedIds[fsRoom.id]) : false}
            onSave={fsRoom ? () => void handleSaveRoom(fsRoom) : undefined}
            onDownload={fsRoom ? () => void handleDownloadRoom(fsRoom) : undefined}
            whatsappUrl={
              fsRoom
                ? buildTileEnquiryUrl({
                    tileName:
                      mixWalls && activeTile
                        ? `${activeTile.name} (Custom Mix)`
                        : activeTile?.name || 'Tile',
                    sizeLabel: `${settings.tileWidthCm}×${settings.tileHeightCm} cm`,
                    finish: settings.finish,
                    roomName: fsRoom.name,
                  })
                : undefined
            }
            onClose={() => setFullScreenRoomId(null)}
          />
        );
      })()}
    </div>
  );
}
