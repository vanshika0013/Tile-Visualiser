import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  MessageCircle,
  RotateCcw,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ComparisonSlider } from './ComparisonSlider';

interface FullScreenPreviewModalProps {
  open: boolean;
  title: string;
  beforeSrc: string;
  afterSrc: string;
  isSaved?: boolean;
  onSave?: () => void;
  onDownload?: () => void;
  whatsappUrl?: string;
  onClose: () => void;
}

/**
 * Full-screen edge-to-edge room preview & zoom modal designed specifically for phone usability.
 * Customers can inspect the full tiled room at 100%–300% zoom, swipe Before/After, save,
 * download, or ask on WhatsApp — then tap Back to return straight to their visualizer controls.
 */
export function FullScreenPreviewModal({
  open,
  title,
  beforeSrc,
  afterSrc,
  isSaved = false,
  onSave,
  onDownload,
  whatsappUrl,
  onClose,
}: FullScreenPreviewModalProps) {
  const [mode, setMode] = useState<'zoom' | 'compare'>('zoom');
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!open) return;
    setZoom(1);
    setMode('zoom');

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fs-modal" role="dialog" aria-modal="true" aria-label={`Full screen preview of ${title}`}>
      {/* Top Minimal Header */}
      <div className="fs-header">
        <button type="button" className="fs-back-btn" onClick={onClose} aria-label="Back to visualizer">
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>

        <div className="fs-title">{title}</div>

        <div className="fs-mode-switch" role="tablist" aria-label="Preview view mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'zoom'}
            className={`fs-mode-btn${mode === 'zoom' ? ' active' : ''}`}
            onClick={() => setMode('zoom')}
          >
            Full
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            className={`fs-mode-btn${mode === 'compare' ? ' active' : ''}`}
            onClick={() => setMode('compare')}
          >
            <SlidersHorizontal size={13} />
            Compare
          </button>
        </div>
      </div>

      {/* Main Full-Screen Stage */}
      <div className="fs-stage">
        {mode === 'compare' ? (
          <div className="fs-compare-wrap">
            <ComparisonSlider
              beforeSrc={beforeSrc}
              afterSrc={afterSrc}
              beforeLabel="Original"
              afterLabel="With Tile"
              initialPosition={52}
            />
          </div>
        ) : (
          <div className={`fs-zoom-scroll${zoom > 1 ? ' zoomed' : ''}`}>
            <img
              src={afterSrc}
              alt={title}
              className="fs-room-img"
              style={
                zoom > 1
                  ? { width: `${zoom * 100}%`, maxWidth: 'none', maxHeight: 'none', height: 'auto' }
                  : undefined
              }
              onClick={() => setZoom((z) => (z === 1 ? 1.85 : 1))}
            />
          </div>
        )}
      </div>

      {/* Bottom Floating Controls Bar */}
      <div className="fs-footer">
        {mode === 'zoom' && (
          <div className="fs-zoom-bar">
            <button
              type="button"
              className="fs-icon-btn"
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
            >
              <ZoomOut size={17} />
            </button>
            <span className="fs-zoom-pct">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="fs-icon-btn"
              aria-label="Zoom in"
              disabled={zoom >= 3}
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
            >
              <ZoomIn size={17} />
            </button>
            <button
              type="button"
              className="fs-icon-btn"
              aria-label="Reset zoom"
              disabled={zoom === 1}
              onClick={() => setZoom(1)}
            >
              <RotateCcw size={15} />
            </button>
          </div>
        )}

        <div className="fs-actions">
          {onSave && (
            <button type="button" className="fs-action-btn" onClick={onSave}>
              {isSaved ? <Check size={15} /> : <Bookmark size={15} />}
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          )}
          {onDownload && (
            <button type="button" className="fs-action-btn gold" onClick={onDownload}>
              <Download size={15} />
              <span>Download</span>
            </button>
          )}
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="fs-action-btn whatsapp"
            >
              <MessageCircle size={15} />
              <span>Ask</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
