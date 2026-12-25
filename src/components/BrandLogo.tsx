interface BrandLogoProps {
  variant?: 'horizontal' | 'stacked' | 'badge';
  showTagline?: boolean;
  inverted?: boolean;
  className?: string;
}

/**
 * Official reusable logo for SINGLA MARBLE HOUSE.
 * Harmonized with the showroom's signature heritage crimson-red & antique gold-yellow palette.
 */
export function BrandLogo({
  variant = 'horizontal',
  showTagline = false,
  inverted = false,
  className = '',
}: BrandLogoProps) {
  const markColor = inverted ? '#e8bd4c' : '#b88612';
  const primaryColor = inverted ? '#faf7f1' : '#8b1e24';
  const secondaryColor = inverted ? '#e8bd4c' : '#241a17';

  const emblem = (
    <svg
      width={variant === 'stacked' ? 44 : variant === 'badge' ? 22 : 34}
      height={variant === 'stacked' ? 39 : variant === 'badge' ? 20 : 30}
      viewBox="0 0 48 42"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M12.5 3H35.5L45 14.5L24 39L3 14.5L12.5 3Z"
        stroke={markColor}
        strokeWidth="3.3"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 14.5H44.5M12.5 3L16.5 14.5L24 39M35.5 3L31.5 14.5L24 39M16.5 14.5L24 3L31.5 14.5"
        stroke={markColor}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variant === 'stacked') {
    return (
      <div
        className={`smh-logo smh-logo-stacked ${className}`}
        aria-label="SINGLA MARBLE HOUSE"
      >
        {emblem}
        <span
          className="smh-logo-primary"
          style={{ color: primaryColor, fontSize: '1.4rem', letterSpacing: '0.16em' }}
        >
          SINGLA
        </span>
        <span
          className="smh-logo-secondary"
          style={{ color: secondaryColor, fontSize: '0.8rem', letterSpacing: '0.19em' }}
        >
          MARBLE HOUSE
        </span>
        {showTagline && (
          <span
            className="smh-logo-tagline"
            style={{ color: markColor, fontSize: '0.68rem', letterSpacing: '0.2em', fontWeight: 600 }}
          >
            ELEVATE YOUR SPACE
          </span>
        )}
      </div>
    );
  }

  return (
    <span
      className={`smh-logo smh-logo-${variant} ${className}`}
      aria-label="SINGLA MARBLE HOUSE"
    >
      {emblem}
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
