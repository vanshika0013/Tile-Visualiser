import { useState } from 'react';
import { ArrowRight, Grid2X2, SlidersHorizontal, Sparkles, UploadCloud, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

const GUIDE_SEEN_KEY = 'smh_welcome_guide_seen_v1';

interface WelcomeGuideProps {
  open: boolean;
  onClose: () => void;
  onStartVisualizer: () => void;
}

const GUIDE_STEPS = [
  {
    step: '1',
    icon: Grid2X2,
    title: 'Browse Our Tile Gallery',
    text: 'Tap "Tile Gallery" to explore Bathroom, Kitchen, Bedroom & Exterior tiles sorted by size like 2×2 ft or 2×4 ft.',
  },
  {
    step: '2',
    icon: UploadCloud,
    title: 'Pick or Upload Any Tile',
    text: 'Choose a showroom tile — or click a photo of your own tile from your phone. It stays saved until you delete it.',
  },
  {
    step: '3',
    icon: SlidersHorizontal,
    title: 'Preview & Slide Before / After',
    text: 'Place tiles on Floors, Walls, or mix different tiles on each wall. Drag the slider or rotate the 3D Room View!',
  },
];

export function hasSeenWelcomeGuide(): boolean {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

export function markWelcomeGuideSeen(): void {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

/**
 * First-launch visual walkthrough built for everyday showroom visitors.
 * Simple 3-step visual clues with zero jargon so anyone can use the app effortlessly.
 */
export function WelcomeGuide({ open, onClose, onStartVisualizer }: WelcomeGuideProps) {
  const [activeStep, setActiveStep] = useState(0);

  if (!open) return null;

  const current = GUIDE_STEPS[activeStep];
  const Icon = current.icon;
  const isLast = activeStep === GUIDE_STEPS.length - 1;

  const handleClose = () => {
    markWelcomeGuideSeen();
    setActiveStep(0);
    onClose();
  };

  const handleNext = () => {
    if (isLast) {
      markWelcomeGuideSeen();
      setActiveStep(0);
      onStartVisualizer();
      return;
    }
    setActiveStep((s) => s + 1);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick guide to Singla Marble House Visualizer"
      onClick={handleClose}
    >
      <div className="card guide-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="zoom-icon-btn guide-close"
          aria-label="Close guide"
          onClick={handleClose}
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <BrandLogo variant="badge" />
          <span className="eyebrow" style={{ color: 'var(--gold)' }}>
            Quick Guide · Step {current.step} of {GUIDE_STEPS.length}
          </span>
        </div>

        <div className="guide-visual-card">
          <div className="guide-icon-circle">
            <Icon size={28} color="var(--accent)" />
          </div>
          <h2 className="display-title" style={{ fontSize: '1.75rem', margin: 0 }}>
            {current.title}
          </h2>
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-secondary)', maxWidth: '38ch', lineHeight: 1.55 }}>
            {current.text}
          </p>
        </div>

        {/* Step dots */}
        <div className="guide-dots" role="tablist" aria-label="Guide steps">
          {GUIDE_STEPS.map((st, idx) => (
            <button
              key={st.step}
              type="button"
              role="tab"
              aria-selected={idx === activeStep}
              aria-label={`Step ${st.step}`}
              className={`guide-dot${idx === activeStep ? ' active' : ''}`}
              onClick={() => setActiveStep(idx)}
            />
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={handleClose}>
            Skip
          </button>
          <button type="button" className="btn btn-cta-highlight" style={{ flex: 1.5, minHeight: 46 }} onClick={handleNext}>
            {isLast ? (
              <>
                <Sparkles size={16} /> Open Visualizer
              </>
            ) : (
              <>
                Next <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
