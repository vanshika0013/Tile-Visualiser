import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, Search, Sparkles } from 'lucide-react';
import { TILE_CATEGORY_OPTIONS } from '../data/catalog';
import { useWorkspace } from '../context/WorkspaceContext';
import { buildTileEnquiryUrl } from '../services/whatsapp';
import { BrandLogo } from '../components/BrandLogo';

/**
 * Dedicated Showroom Tile Gallery (/gallery).
 * Displays live tiles managed via the hidden /smh-admin portal, filterable by room category,
 * tile size (e.g. 2×2 ft, 2×4 ft), and name search — no login required for customers.
 */
export function TileGalleryPage() {
  const { catalogTiles, catalogLoading } = useWorkspace();
  const [category, setCategory] = useState<string>('All');
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  const availableSizes = useMemo(
    () => Array.from(new Set(catalogTiles.map((t) => t.sizeLabel).filter(Boolean) as string[])),
    [catalogTiles],
  );

  const filteredTiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogTiles.filter((t) => {
      const catOk = category === 'All' || (t.categories || []).includes(category);
      const sizeOk = sizeFilter === 'All' || t.sizeLabel === sizeFilter;
      const queryOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.sizeLabel || '').toLowerCase().includes(q);
      return catOk && sizeOk && queryOk;
    });
  }, [catalogTiles, category, sizeFilter, search]);

  return (
    <div className="container workspace-page">
      <div className="workspace-header">
        <div>
          <span className="eyebrow">Singla Marble House Collection</span>
          <h1 className="display-title" style={{ fontSize: 'clamp(2rem, 4.4vw, 3rem)', marginTop: 4 }}>
            Tile Gallery
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.92rem', color: 'var(--text-secondary)', maxWidth: '54ch' }}>
            Tap any tile below to see how it looks inside our Bathroom, Kitchen, and Bedroom spaces.
          </p>
        </div>
        <div className="brand-chip-row">
          <BrandLogo variant="badge" />
          <Link to="/visualize" className="btn btn-cta-nav btn-sm">
            <Sparkles size={14} /> Upload Your Tile
          </Link>
        </div>
      </div>

      {/* Simple Filter Bar */}
      <div className="card panel-card" style={{ marginBottom: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            type="search"
            aria-label="Search tiles"
            className="text-input"
            style={{ paddingLeft: 38 }}
            placeholder="Search tile name or size (e.g. 2×2, marble, matte)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div>
          <div className="field-label" style={{ marginBottom: 6 }}>Room / Type</div>
          <div className="room3d-chips" role="group" aria-label="Filter by category">
            {['All', ...TILE_CATEGORY_OPTIONS].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip-btn${category === cat ? ' active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {availableSizes.length > 0 && (
          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>Tile Size</div>
            <div className="room3d-chips" role="group" aria-label="Filter by size">
              {['All', ...availableSizes].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`chip-btn${sizeFilter === sz ? ' active' : ''}`}
                  onClick={() => setSizeFilter(sz)}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {catalogLoading ? (
        <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading showroom collection…
        </div>
      ) : filteredTiles.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center' }}>
          <h2 className="display-title" style={{ fontSize: '1.7rem' }}>
            No tiles found
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '8px 0 18px' }}>
            Try selecting <strong>All</strong> categories or clearing your search.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setCategory('All');
              setSizeFilter('All');
              setSearch('');
            }}
          >
            Show All Tiles
          </button>
        </div>
      ) : (
        <div className="gallery-grid">
          {filteredTiles.map((tile) => (
            <div key={tile.id} className="card material-card">
              <Link to={`/visualize?tile=${encodeURIComponent(tile.id)}`} style={{ display: 'block' }}>
                <img src={tile.src} alt={tile.name} className="material-img" loading="lazy" />
              </Link>
              <div className="material-body">
                <h3>{tile.name}</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, margin: '6px 0 8px' }}>
                  <span className="badge badge-gold">
                    {tile.sizeLabel || `${tile.widthCm || 60}×${tile.heightCm || 60} cm`}
                  </span>
                  {tile.finish && (
                    <span className="badge" style={{ textTransform: 'capitalize' }}>
                      {tile.finish}
                    </span>
                  )}
                </div>
                {tile.description && (
                  <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {tile.description}
                  </p>
                )}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 'auto' }}>
                  <Link
                    to={`/visualize?tile=${encodeURIComponent(tile.id)}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}
                  >
                    Try in Visualizer <ArrowRight size={13} />
                  </Link>
                  <a
                    href={buildTileEnquiryUrl({
                      tileName: tile.name,
                      sizeLabel: tile.sizeLabel || `${tile.widthCm || 60}×${tile.heightCm || 60} cm`,
                      finish: tile.finish,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-whatsapp btn-sm"
                    style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.74rem' }}
                    aria-label={`Ask about ${tile.name} on WhatsApp`}
                  >
                    <MessageCircle size={13} />
                    Ask
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
