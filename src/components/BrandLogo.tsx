interface BrandLogoProps {
  variant?: 'horizontal' | 'stacked' | 'badge';
  showTagline?: boolean;
  inverted?: boolean;
  className?: string;
}

/**
 * Official reusable logo for SINGLA MARBLE HOUSE.
 * Uses the showroom's real house & marble emblem harmonized with the site's
 * heritage crimson-red, antique gold-yellow, and warm ivory palette.
 */
export function BrandLogo({
  variant = 'horizontal',
  inverted = false,
  className = '',
}: BrandLogoProps) {
  if (variant === 'stacked') {
    // On dark surfaces (footer), mount the crisp crimson/gold official crest on a classy ivory plaque
    // so every marble vein & thin tagline letter stays razor sharp with zero dark-background halo.
    return (
      <div
        className={`smh-logo smh-logo-stacked${inverted ? ' smh-logo-plaque' : ''} ${className}`}
        aria-label="SINGLA MARBLE HOUSE"
      >
        <img
          src="/assets/logo-smh-full.png"
          alt="SINGLA MARBLE HOUSE — Tiles • Marble • Elegance"
          className="smh-logo-full-img"
          draggable={false}
        />
      </div>
    );
  }

  const primaryColor = inverted ? '#faf7f1' : '#8b1e24';
  const secondaryColor = inverted ? '#e8bd4c' : '#241616';
  const emblemSrc = inverted ? '/assets/logo-smh-emblem-dark.png' : '/assets/logo-smh-emblem.png';

  return (
    <span
      className={`smh-logo smh-logo-${variant} ${className}`}
      aria-label="SINGLA MARBLE HOUSE"
    >
      <img
        src={emblemSrc}
        alt=""
        aria-hidden="true"
        className={variant === 'badge' ? 'smh-logo-emblem-badge' : 'smh-logo-emblem-nav'}
        draggable={false}
      />
      <span className="smh-logo-text">
        <span className="smh-logo-primary" style={{ color: primaryColor }}>
          SINGLA
        </span>
        <span className="smh-logo-secondary" style={{ color: secondaryColor }}>
          MARBLE HOUSE
        </span>
      </span>
    </span>
  );
}
