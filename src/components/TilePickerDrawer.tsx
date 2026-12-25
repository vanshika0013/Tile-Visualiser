import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Camera, Check, Search, UploadCloud, X } from 'lucide-react';
import { TILE_CATEGORY_OPTIONS } from '../data/catalog';
import type { TileAsset } from '../types';

interface TilePickerDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  tiles: TileAsset[];
  selectedTileId: string;
  onSelect: (tile: TileAsset) => void;
  onDeleteUserTile?: (id: string) => void;
  onUploadFile?: (file: File) => void;
  uploading?: boolean;
  onClose: () => void;
}

/**
 * Reusable slide-over Tile Picker Drawer (bottom sheet on mobile).
 * Scales cleanly from 5 tiles to 1,000+ tiles with instant search, room category & size filters,
 * and large square photo cards so customers can clearly inspect real tile textures before picking.
 */
export function TilePickerDrawer({
  open,
  title,
  subtitle,
  tiles,
  selectedTileId,
  onSelect,
  onDeleteUserTile,
  onUploadFile,
  uploading = false,
  onClose,
}: TilePickerDrawerProps) {
  const uploadInputId = useId();
  const cameraInputId = useId();
  const searchRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [sizeFilter, setSizeFilter] = useState<string>('All');

  // Lock page scroll & support Escape key when open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    // Subtle delayed focus on desktop only so mobile keyboards don't pop open unexpectedly
    const focusTimer =
      window.innerWidth >= 768
        ? window.setTimeout(() => searchRef.current?.focus(), 80)
        : undefined;

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (focusTimer) window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  const hasUserUploads = useMemo(
    () => tiles.some((t) => Boolean(t.isUserUpload) || (!t.isSample && !t.isCatalogTile)),
    [tiles],
  );

  const availableSizes = useMemo(
    () => Array.from(new Set(tiles.map((t) => t.sizeLabel).filter(Boolean) as string[])),
    [tiles],
  );

  const categories = useMemo(() => {
    const base: string[] = ['All'];
    if (hasUserUploads) base.push('My Uploads');
    base.push(...TILE_CATEGORY_OPTIONS);
    return base;
  }, [hasUserUploads]);

  const filteredTiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tiles.filter((t) => {
      const isUpload = Boolean(t.isUserUpload) || (!t.isSample && !t.isCatalogTile);
      const catOk =
        category === 'All' ||
        (category === 'My Uploads' ? isUpload : (t.categories || []).includes(category));
      const sizeOk = sizeFilter === 'All' || t.sizeLabel === sizeFilter;
      const queryOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        (t.sizeLabel || '').toLowerCase().includes(q) ||
        (t.finish || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q);
      return catOk && sizeOk && queryOk;
    });
  }, [tiles, category, sizeFilter, search]);

  if (!open) return null;

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setSizeFilter('All');
  };

  // Lets laptop mouse-wheel pan horizontal chip rows smoothly without jumping
  const handleWheelScrollX = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollBy({ left: e.deltaY * 1.15, behavior: 'smooth' });
    }
  };

  return (
    <div className="tp-backdrop" onClick={onClose} role="presentation">
      <div
        className="tp-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent & Header */}
        <div className="tp-drawer-head">
          <div style={{ minWidth: 0 }}>
            <h2 className="tp-drawer-title">{title}</h2>
            <p className="tp-drawer-sub">
              {subtitle || `Showing ${filteredTiles.length} of ${tiles.length} tiles`}
            </p>
          </div>
          <button
            type="button"
            className="tp-close-btn"
            aria-label="Close tile picker"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Upload / Search / Filters */}
        <div className="tp-drawer-controls">
          {onUploadFile && (
            <div className="tp-upload-row">
              <input
                id={uploadInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    onUploadFile(f);
                    onClose();
                  }
                  e.target.value = '';
                }}
              />
              <input
                id={cameraInputId}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    onUploadFile(f);
                    onClose();
                  }
                  e.target.value = '';
                }}
              />
              <label htmlFor={uploadInputId} className="btn btn-primary btn-sm" style={{ flex: 1, cursor: 'pointer' }}>
                <UploadCloud size={15} />
                {uploading ? 'Loading…' : 'Upload Tile'}
              </label>
              <label htmlFor={cameraInputId} className="btn btn-secondary btn-sm" style={{ flex: 1, cursor: 'pointer' }}>
                <Camera size={15} />
                Take Photo
              </label>
            </div>
          )}

          <div className="tp-search-wrap">
            <Search size={15} className="tp-search-icon" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              className="text-input tp-search-input"
              placeholder="Search tile name, size or finish…"
              aria-label="Search tiles"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="tp-search-clear"
                aria-label="Clear search"
                onClick={() => setSearch('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="tp-chip-scroll" role="group" aria-label="Filter by category" onWheel={handleWheelScrollX}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip-btn tp-chip${category === cat ? ' active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {availableSizes.length > 1 && (
            <div className="tp-chip-scroll" role="group" aria-label="Filter by tile size" onWheel={handleWheelScrollX}>
              {['All', ...availableSizes].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`chip-btn tp-chip${sizeFilter === sz ? ' active' : ''}`}
                  onClick={() => setSizeFilter(sz)}
                >
                  {sz === 'All' ? 'All Sizes' : sz}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Square Tile Grid */}
        <div className="tp-drawer-body">
          {filteredTiles.length === 0 ? (
            <div className="tp-empty">
              <p style={{ margin: '0 0 10px', fontWeight: 600 }}>No matching tiles found</p>
              <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Try clearing your search or choosing another category.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                Show All Tiles
              </button>
            </div>
          ) : (
            <div className="tp-grid" role="list" aria-label="Available tiles">
              {filteredTiles.map((tile) => {
                const isSelected = tile.id === selectedTileId;
                const canDelete =
                  Boolean(onDeleteUserTile) &&
                  (Boolean(tile.isUserUpload) || (!tile.isSample && !tile.isCatalogTile));
                return (
                  <div key={tile.id} className="tp-card-wrap" role="listitem">
                    <button
                      type="button"
                      className={`tp-tile-card${isSelected ? ' selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        onSelect(tile);
                        onClose();
                      }}
                    >
                      <div className="tp-tile-img-wrap">
                        <img src={tile.src} alt={tile.name} loading="lazy" />
                        {isSelected && (
                          <span className="tp-check-badge" aria-label="Selected">
                            <Check size={13} strokeWidth={3} />
                          </span>
                        )}
                        {tile.isUserUpload && (
                          <span className="tp-upload-tag">Uploaded</span>
                        )}
                      </div>
                      <div className="tp-tile-meta">
                        <div className="tp-tile-name">{tile.name}</div>
                        <div className="tp-tile-badges">
                          <span className="badge badge-gold tp-size-badge">
                            {tile.sizeLabel || `${tile.widthCm || 60}×${tile.heightCm || 60} cm`}
                          </span>
                          {tile.finish && (
                            <span className="tp-finish-label">{tile.finish}</span>
                          )}
                        </div>
                      </div>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        className="thumb-remove-btn tp-delete-btn"
                        aria-label={`Delete ${tile.name}`}
                        title="Delete uploaded tile"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteUserTile?.(tile.id);
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
