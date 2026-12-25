import { useCallback, useRef, useState } from 'react';
import { ChevronsLeftRight } from 'lucide-react';

interface ComparisonSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  initialPosition?: number;
  aspectRatio?: string;
}

export function ComparisonSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Original',
  afterLabel = 'With Tile',
  initialPosition = 50,
  aspectRatio = '4 / 3',
}: ComparisonSliderProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(initialPosition);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setPosition(Math.min(100, Math.max(0, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft') setPosition((p) => Math.max(0, p - 4));
    if (e.key === 'ArrowRight') setPosition((p) => Math.min(100, p + 4));
  };

  return (
    <div
      ref={frameRef}
      className="comparison-frame"
      style={{ aspectRatio }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <img src={beforeSrc} alt={beforeLabel} className="comparison-img" draggable={false} />

      <div
        className="comparison-after-clip"
        style={{ clipPath: `inset(0 0 0 ${position}%)` }}
      >
        <img src={afterSrc} alt={afterLabel} className="comparison-img" draggable={false} />
      </div>

      <span className="comparison-label before">{beforeLabel}</span>
      <span className="comparison-label after">{afterLabel}</span>
      <span className="comparison-hint">Drag ◄ ► to compare</span>

      <div className="comparison-divider" style={{ left: `${position}%` }} />

      <button
        type="button"
        className="comparison-handle"
        style={{ left: `${position}%` }}
        role="slider"
        aria-label="Compare original and tiled room"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        onKeyDown={handleKeyDown}
        onPointerDown={(e) => {
          e.stopPropagation();
          handlePointerDown(e);
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <ChevronsLeftRight size={18} />
      </button>
    </div>
  );
}
