import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Layers, MessageCircle, Trash2 } from 'lucide-react';
import type { SavedDesign } from '../types';
import { listSavedDesigns, removeDesign } from '../services/projectService';
import { exportWithBrandStamp } from '../services/renderEngine';
import { triggerDownload } from '../services/imageUtils';
import { buildTileEnquiryUrl } from '../services/whatsapp';
import { BrandLogo } from '../components/BrandLogo';

export function SavedDesignsPage() {
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listSavedDesigns()
      .then(setDesigns)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load saved designs.'))
      .finally(() => setLoading(false));
  }, []);

  const handleDeleteDesign = async (id: string) => {
    try {
      setDesigns(await removeDesign(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete design.');
    }
  };

  const handleDownloadDesign = async (design: SavedDesign) => {
    const meta = `${design.tileName} · ${design.settings.tileWidthCm}×${design.settings.tileHeightCm}cm · ${design.settings.pattern}`;
    const url = await exportWithBrandStamp(design.renderedDataUrl, meta, true);
    const safeName = `${design.tileName}-${design.roomName}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(url, `singla-marble-house-${safeName}.jpg`);
  };

  return (
    <div className="container workspace-page">
      <div className="workspace-header">
        <div>
          <span className="eyebrow">Singla Marble House — Showroom Collection</span>
          <h1 className="display-title" style={{ fontSize: 'clamp(1.85rem, 4.2vw, 2.7rem)', marginTop: 4 }}>
            My Designs
          </h1>
        </div>
        <div className="brand-chip-row">
          <BrandLogo variant="badge" />
          <Link to="/visualize" className="btn btn-primary btn-sm">
            New Visualization
          </Link>
        </div>
      </div>

      {error && (
        <div className="banner banner-error" style={{ marginBottom: 16 }} role="alert">
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading saved designs…</p>
      ) : designs.length === 0 ? (
        <div className="card" style={{ padding: '48px 24px', textAlign: 'center', maxWidth: 540, margin: '24px auto' }}>
          <Layers size={28} color="var(--accent)" style={{ margin: '0 auto 12px' }} />
          <h2 className="display-title" style={{ fontSize: '1.75rem' }}>
            No saved designs yet
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '10px 0 22px' }}>
            Try tiles in our Bathroom, Kitchen, or Bedroom studio and tap Save on any look you want
            to keep for later.
          </p>
          <Link to="/visualize" className="btn btn-primary">
            Open Tile Visualizer
          </Link>
        </div>
      ) : (
        <div className="saved-grid">
          {designs.map((design) => (
            <article key={design.id} className="card saved-card">
              <img
                src={design.renderedDataUrl}
                alt={`${design.tileName} in ${design.roomName}`}
                className="saved-card-img"
                loading="lazy"
              />
              <div className="saved-card-body">
                <div>
                  <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>{design.tileName}</h2>
                  <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {design.roomName} · {design.surfaceMode}
                  </p>
                  <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {new Date(design.createdAt).toLocaleDateString()} ·{' '}
                    {design.settings.tileWidthCm}×{design.settings.tileHeightCm}cm ·{' '}
                    {design.settings.pattern}
                  </p>
                </div>

                <div className="saved-actions">
                  <Link
                    to="/results"
                    state={{ result: design }}
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                  >
                    <ExternalLink size={14} /> Open
                  </Link>
                  <a
                    href={buildTileEnquiryUrl({
                      tileName: design.tileName,
                      sizeLabel: `${design.settings.tileWidthCm}×${design.settings.tileHeightCm} cm`,
                      finish: design.settings.finish,
                      roomName: design.roomName,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-whatsapp btn-sm"
                    aria-label={`Ask on WhatsApp about ${design.tileName}`}
                    title="Ask on WhatsApp"
                  >
                    <MessageCircle size={14} />
                  </a>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label={`Download ${design.tileName}`}
                    onClick={() => handleDownloadDesign(design)}
                  >
                    <Download size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    aria-label={`Delete ${design.tileName}`}
                    onClick={() => handleDeleteDesign(design.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
