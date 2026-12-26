import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  ExternalLink,
  Maximize2,
  MessageCircle,
  RefreshCw,
  Share2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { VisualizationResult } from '../types';
import { useWorkspace } from '../context/WorkspaceContext';
import { saveDesign } from '../services/projectService';
import { exportWithBrandStamp } from '../services/renderEngine';
import { dataUrlToFile, triggerDownload } from '../services/imageUtils';
import { buildTileEnquiryUrl } from '../services/whatsapp';
import { ComparisonSlider } from '../components/ComparisonSlider';
import { FullScreenPreviewModal } from '../components/FullScreenPreviewModal';
import { BrandLogo } from '../components/BrandLogo';

export function ResultsPage() {
  const location = useLocation();
  const { latestResultInMemory } = useWorkspace();
  const stateResult = (location.state as { result?: VisualizationResult } | null)?.result;
  const result = stateResult || latestResultInMemory;

  const [viewMode, setViewMode] = useState<'compare' | 'zoom'>('compare');
  const [zoom, setZoom] = useState(1.25);
  const [fullScreenOpen, setFullScreenOpen] = useState(false);
  const [savedState, setSavedState] = useState<'idle' | 'saved' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!result) {
    return (
      <div className="container workspace-page" style={{ maxWidth: 640, textAlign: 'center', paddingBlock: 72 }}>
        <h1 className="display-title" style={{ fontSize: '2.2rem' }}>
          No visualization yet
        </h1>
        <p style={{ color: 'var(--text-secondary)', margin: '12px 0 24px' }}>
          Upload a tile swatch and choose a room to generate your first perspective-mapped preview.
        </p>
        <Link to="/visualize" className="btn btn-primary">
          Open Visualizer
        </Link>
      </div>
    );
  }

  const metaLine = `${result.tileName} · ${result.settings.tileWidthCm}×${result.settings.tileHeightCm}cm · ${result.settings.pattern}`;

  const handleDownload = async () => {
    setStatusMessage(null);
    const exportUrl = await exportWithBrandStamp(
      result.renderedDataUrl,
      metaLine,
      true,
    );
    const safeName = `${result.tileName}-${result.roomName}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(exportUrl, `singla-marble-house-${safeName}.jpg`);
  };

  const handleShare = async () => {
    setStatusMessage(null);
    try {
      const exportUrl = await exportWithBrandStamp(
        result.renderedDataUrl,
        metaLine,
        true,
      );
      const file = dataUrlToFile(exportUrl, 'singla-marble-house-design.jpg');
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'SINGLA MARBLE HOUSE — Room Design Preview',
          text: `${result.tileName} visualized in ${result.roomName} with SINGLA MARBLE HOUSE.`,
          files: [file],
        });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(
          `SINGLA MARBLE HOUSE Design Preview: ${result.tileName} in ${result.roomName}`,
        );
        setStatusMessage('Design summary copied to clipboard. Use Download to share the image.');
      }
    } catch {
      setStatusMessage('Share cancelled or unavailable in this browser. Use Download instead.');
    }
  };

  const handleSave = async () => {
    setStatusMessage(null);
    const res = await saveDesign({ ...result, favorite: true });
    if (res.ok) {
      setSavedState('saved');
      setStatusMessage('Design saved to My Designs.');
    } else {
      setSavedState('error');
      setStatusMessage(res.error || 'Could not save design.');
    }
  };

  return (
    <div className="container workspace-page">
      <div className="workspace-header">
        <div>
          <Link
            to="/visualize"
            className="btn btn-ghost btn-sm"
            style={{ paddingLeft: 0, marginBottom: 4 }}
          >
            <ArrowLeft size={15} /> Back to Visualizer
          </Link>
          <h1 className="display-title" style={{ fontSize: 'clamp(1.85rem, 4vw, 2.6rem)' }}>
            Before &amp; After Preview
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'compare' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('compare')}
          >
            Comparison Slider
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'zoom' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('zoom')}
          >
            Zoom Inspect
          </button>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => setFullScreenOpen(true)}
          >
            <Maximize2 size={14} />
            Full Screen
          </button>
        </div>
      </div>

      <div className="results-grid">
        <div>
          {viewMode === 'compare' ? (
            <div className="card" style={{ padding: 12 }}>
              <ComparisonSlider
                beforeSrc={result.originalRoomSrc}
                afterSrc={result.renderedDataUrl}
                beforeLabel="Original Room"
                afterLabel={result.tileName}
                initialPosition={50}
              />
            </div>
          ) : (
            <div className="card" style={{ padding: 12 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 10,
                  gap: 8,
                }}
              >
                <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Zoom: {Math.round(zoom * 100)}%
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label="Zoom out"
                    onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  >
                    <ZoomOut size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label="Zoom in"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  >
                    <ZoomIn size={15} />
                  </button>
                </div>
              </div>
              <div className="zoom-stage">
                <img
                  src={result.renderedDataUrl}
                  alt={`${result.tileName} in ${result.roomName}`}
                  style={{
                    width: `${zoom * 100}%`,
                    maxWidth: 'none',
                    height: 'auto',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <aside className="card panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
            <BrandLogo variant="horizontal" />
            <p style={{ margin: '8px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Prepared with Singla Marble House Tile &amp; Room Visualizer
            </p>
          </div>

          <ul className="meta-list">
            <li>
              <span>Room</span>
              <strong style={{ textAlign: 'right' }}>{result.roomName}</strong>
            </li>
            <li>
              <span>Wall / Main Tile</span>
              <strong style={{ textAlign: 'right' }}>{result.tileName}</strong>
            </li>
            {result.floorTileName && (
              <li>
                <span>Floor Tile</span>
                <strong style={{ textAlign: 'right' }}>{result.floorTileName}</strong>
              </li>
            )}
            <li>
              <span>Surface</span>
              <strong style={{ textTransform: 'capitalize' }}>{result.surfaceMode}</strong>
            </li>
            <li>
              <span>Size &amp; Pattern</span>
              <strong style={{ textTransform: 'capitalize' }}>
                {result.settings.tileWidthCm}×{result.settings.tileHeightCm}cm · {result.settings.pattern}
              </strong>
            </li>
            <li>
              <span>Finish &amp; Grout</span>
              <strong style={{ textTransform: 'capitalize' }}>
                {result.settings.finish} · {result.settings.groutWidthMm}mm
              </strong>
            </li>
          </ul>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button type="button" className="btn btn-primary btn-full" onClick={handleDownload}>
              <Download size={16} />
              Download Visualization
            </button>
            <button
              type="button"
              className="btn btn-accent btn-full"
              disabled={savedState === 'saved'}
              onClick={handleSave}
            >
              {savedState === 'saved' ? <Check size={16} /> : <Bookmark size={16} />}
              {savedState === 'saved' ? 'Saved to My Designs' : 'Save to My Designs'}
            </button>
            <a
              href={buildTileEnquiryUrl({
                tileName: result.tileName,
                sizeLabel: `${result.settings.tileWidthCm}×${result.settings.tileHeightCm} cm`,
                finish: result.settings.finish,
                roomName: result.roomName,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-full"
            >
              <MessageCircle size={16} />
              Ask on WhatsApp
              <ExternalLink size={13} />
            </a>
            <button type="button" className="btn btn-secondary btn-full" onClick={handleShare}>
              <Share2 size={16} />
              Share Design
            </button>
            <Link to="/visualize" className="btn btn-ghost btn-full">
              <RefreshCw size={15} />
              Try Another Tile
            </Link>
          </div>

          {statusMessage && (
            <div
              className={`banner ${savedState === 'error' ? 'banner-error' : 'banner-success'}`}
              role="status"
            >
              <span>{statusMessage}</span>
            </div>
          )}
        </aside>
      </div>

      <FullScreenPreviewModal
        open={fullScreenOpen}
        title={`${result.roomName} — ${result.tileName}`}
        beforeSrc={result.originalRoomSrc}
        afterSrc={result.renderedDataUrl}
        isSaved={savedState === 'saved'}
        onSave={() => void handleSave()}
        onDownload={() => void handleDownload()}
        whatsappUrl={buildTileEnquiryUrl({
          tileName: result.tileName,
          sizeLabel: `${result.settings.tileWidthCm}×${result.settings.tileHeightCm} cm`,
          finish: result.settings.finish,
          roomName: result.roomName,
        })}
        onClose={() => setFullScreenOpen(false)}
      />
    </div>
  );
}
