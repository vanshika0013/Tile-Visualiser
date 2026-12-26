import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2, Grid2X2, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { ROOM_TEMPLATES, SAMPLE_TILES } from '../data/catalog';
import { renderVisualization } from '../services/renderEngine';
import { BrandLogo } from '../components/BrandLogo';

interface ShowcaseShot {
  id: string;
  roomIndex: number;
  title: string;
  wallTileIndex: number;
  floorTileIndex: number;
  pattern: 'grid' | 'brick';
  tileWidthCm: number;
  tileHeightCm: number;
}

const SHOWCASE_SHOTS: ShowcaseShot[] = [
  {
    id: 'shot-bath',
    roomIndex: 0,
    title: 'Modern Bathroom Suite',
    wallTileIndex: 0,
    floorTileIndex: 1,
    pattern: 'grid',
    tileWidthCm: 60,
    tileHeightCm: 120,
  },
  {
    id: 'shot-kitchen',
    roomIndex: 2,
    title: 'Minimalist Oak Kitchen',
    wallTileIndex: 2,
    floorTileIndex: 1,
    pattern: 'brick',
    tileWidthCm: 30,
    tileHeightCm: 60,
  },
  {
    id: 'shot-bedroom',
    roomIndex: 3,
    title: 'Serene Master Bedroom',
    wallTileIndex: 1,
    floorTileIndex: 1,
    pattern: 'grid',
    tileWidthCm: 60,
    tileHeightCm: 120,
  },
  {
    id: 'shot-shower',
    roomIndex: 1,
    title: 'Walk-In Shower Retreat',
    wallTileIndex: 1,
    floorTileIndex: 1,
    pattern: 'grid',
    tileWidthCm: 60,
    tileHeightCm: 60,
  },
];

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Exact Tile Preview',
    text: 'See your real product colours, veining, and proportions inside curated rooms — never a generic guess.',
  },
  {
    icon: Star,
    title: 'Curated Collections',
    text: 'Hand-selected marble, porcelain, stone, and ceramic designs tailored for timeless Indian homes.',
  },
  {
    icon: CheckCircle2,
    title: 'Honest Guidance',
    text: 'Clear, transparent support built to help families pick surfaces they will love for years.',
  },
  {
    icon: Award,
    title: 'Built to Last',
    text: 'Durable, stain-resistant porcelain, marble, and stone finishes chosen for everyday living and lasting beauty.',
  },
];

export function ShowcaseHomePage() {
  const [renderedShots, setRenderedShots] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    // Defer home preview renders slightly so hero & navigation paint instantaneously first
    const timer = window.setTimeout(() => {
      void (async () => {
        for (const shot of SHOWCASE_SHOTS) {
          if (!active) return;
          const room = ROOM_TEMPLATES[shot.roomIndex];
          const wallTile = SAMPLE_TILES[shot.wallTileIndex];
          const floorTile = SAMPLE_TILES[shot.floorTileIndex];
          try {
            const out = await renderVisualization({
              roomSrc: room.src,
              wallTileSrc: wallTile.src,
              floorTileSrc: floorTile.src,
              planes: room.surfaces,
              globalExcludePolygons: room.globalExcludePolygons || [],
              settings: {
                surfaceMode: shot.id === 'shot-bedroom' ? 'floor' : 'both',
                pattern: shot.pattern,
                tileWidthCm: shot.tileWidthCm,
                tileHeightCm: shot.tileHeightCm,
                groutWidthMm: 2,
                groutColor: '#d9d2c7',
                finish: 'satin',
                shadowStrength: 0.9,
                rotationDeg: 0,
                useSeparateFloorTile: shot.wallTileIndex !== shot.floorTileIndex,
              },
              maxOutputWidth: 720,
            });
            if (!active) return;
            setRenderedShots((prev) => ({ ...prev, [shot.id]: out.dataUrl }));
          } catch {
            // Graceful fallback keeps the original crisp architectural room photo
          }
        }
      })();
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="showcase-page">
      {/* Luxury Architectural Exterior Hero */}
      <section className="brand-hero">
        <div className="container brand-hero-grid">
          <div className="brand-hero-copy">
            <span className="eyebrow eyebrow-gold">Welcome to Singla Marble House</span>
            <h1 className="display-title brand-hero-title">
              Timeless Marble &amp; Tiles.{' '}
              <span style={{ color: 'var(--accent)' }}>Elevate Your Space.</span>
            </h1>
            <p className="brand-hero-sub">
              Every bathroom, kitchen, and bedroom begins with the right surface. Explore inspiring
              tiled homes, browse our showroom gallery, and preview any tile in real rooms before
              you buy.
            </p>

            <div className="brand-hero-cta-row">
              <Link to="/visualize" className="btn btn-cta-highlight">
                <Sparkles size={18} />
                Visualizer
                <ArrowRight size={18} />
              </Link>
              <Link to="/gallery" className="btn btn-gold-outline">
                <Grid2X2 size={17} />
                Tile Gallery
              </Link>
            </div>
          </div>

          <div className="brand-hero-media">
            <div className="brand-hero-frame card">
              <img
                src="/assets/hero-exterior-tiles.jpg"
                alt="Luxury Modern Tiled House Exterior by SINGLA MARBLE HOUSE"
                className="brand-hero-img"
              />
              <div className="brand-hero-caption">
                <BrandLogo variant="badge" />
                <span>Exterior Facade Cladding · Outdoor Stone Tiles</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Heritage Gold & Crimson Tagline Ribbon */}
      <div className="tagline-ribbon">
        <div className="container tagline-ribbon-inner">
          <span>Crafted for Real Homes</span>
          <span className="ribbon-dot" aria-hidden="true">◆</span>
          <span>Exact Tile Preview</span>
          <span className="ribbon-dot" aria-hidden="true">◆</span>
          <span>Bathrooms · Kitchens · Bedrooms</span>
          <span className="ribbon-dot" aria-hidden="true">◆</span>
          <span>Elevate Your Space</span>
        </div>
      </div>

      {/* Simple 3-Step Visual Clue Strip (Layman-Friendly!) */}
      <section className="section" style={{ paddingBottom: 16 }}>
        <div className="container">
          <div className="clue-strip">
            <Link to="/gallery" className="clue-step card">
              <span className="clue-num">1</span>
              <div>
                <strong>Pick a Tile</strong>
                <span>From our Tile Gallery or upload a photo</span>
              </div>
            </Link>
            <Link to="/visualize" className="clue-step card">
              <span className="clue-num">2</span>
              <div>
                <strong>Choose a Room</strong>
                <span>Bathroom, Kitchen, or Bedroom</span>
              </div>
            </Link>
            <Link to="/visualize" className="clue-step card">
              <span className="clue-num">3</span>
              <div>
                <strong>See &amp; Save</strong>
                <span>Compare Before / After, 3D View &amp; Download</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Clean Visual House Gallery — Room Title + CTA Only (No tile subtitles) */}
      <section className="section">
        <div className="container">
          <div className="brand-section-head">
            <div>
              <span className="eyebrow">Inspired Living Spaces</span>
              <h2 className="display-title section-title">
                See How Fine Tiles Transform Every Room
              </h2>
            </div>
            <Link to="/visualize" className="btn btn-primary btn-sm">
              Open Visualizer <ArrowRight size={15} />
            </Link>
          </div>

          <div className="editorial-gallery">
            {SHOWCASE_SHOTS.map((shot) => {
              const room = ROOM_TEMPLATES[shot.roomIndex];
              const imgSrc = renderedShots[shot.id] || room.src;
              return (
                <Link
                  key={shot.id}
                  to={`/visualize?room=${encodeURIComponent(room.id)}`}
                  className="card editorial-card"
                >
                  <div className="editorial-img-wrap">
                    <img src={imgSrc} alt={shot.title} className="editorial-img" loading="lazy" />
                  </div>
                  <div className="editorial-card-body">
                    <h3>{shot.title}</h3>
                    <span className="editorial-link">
                      Try in this room <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Trust Pillars */}
      <section className="section" style={{ background: 'var(--bg-muted)', borderBlock: '1px solid var(--border-subtle)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', maxWidth: 640, margin: '0 auto 30px' }}>
            <span className="eyebrow">Why Families Choose Us</span>
            <h2 className="display-title section-title" style={{ marginTop: 6 }}>
              Built on Clarity, Craft &amp; Trust.
            </h2>
          </div>

          <div className="steps-grid">
            {TRUST_PILLARS.map(({ icon: Icon, title, text }) => (
              <article key={title} className="card step-card trust-card">
                <div className="trust-icon-box">
                  <Icon size={20} color="var(--accent)" />
                </div>
                <h3 style={{ margin: 0 }}>{title}</h3>
                <p style={{ margin: 0 }}>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Our Story */}
      <section className="about-section" style={{ marginTop: 0, background: 'var(--bg-page)', borderTop: 0 }}>
        <div className="container about-grid">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14 }}>
            <BrandLogo variant="stacked" showTagline />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="eyebrow">About Singla Marble House</span>
            <h2 className="display-title" style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.5rem)' }}>
              Helping Homes Choose with Confidence.
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.7 }}>
              At <strong>SINGLA MARBLE HOUSE</strong>, we believe picking marble, stone, and tiles
              should feel inspiring — never stressful. Every surface shapes how a home feels for
              decades, which is why we pair curated quality with honest, practical guidance.
            </p>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.7 }}>
              Visit our showroom near Railway Road, Barara, or explore our Tile Gallery and
              Visualizer right here to plan every bathroom, kitchen, and bedroom with confidence.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Highlighted Visualizer CTA Banner */}
      <section className="section" style={{ paddingTop: 12 }}>
        <div className="container">
          <div className="cta-banner">
            <span className="eyebrow" style={{ color: '#e8bd4c' }}>
              Singla Marble House — Tile Studio
            </span>
            <h2 className="display-title" style={{ fontSize: 'clamp(1.9rem, 4vw, 2.9rem)', color: '#faf7f1' }}>
              Ready to Visualize Your Space Before You Build It?
            </h2>
            <p style={{ margin: 0, maxWidth: '52ch', color: 'rgba(250, 247, 241, 0.85)', fontSize: '0.95rem' }}>
              Browse our live showroom collection or upload your own tile photo in seconds. Choose
              your room, try different walls, and save your favourite designs.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
              <Link to="/visualize" className="btn btn-gold">
                <Sparkles size={18} />
                Open Tile Visualizer
                <ArrowRight size={18} />
              </Link>
              <Link to="/gallery" className="btn btn-cta-light">
                <Grid2X2 size={17} />
                Browse Tile Gallery
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
