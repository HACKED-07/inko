"use client";

interface InkoLogoProps {
  size?: number;
  className?: string;
}

/**
 * Stylistic inko logo — an ink drop morphing into a pen nib.
 * Hand-crafted SVG, not AI-generated.
 */
export function InkoLogo({ size = 32, className = "" }: InkoLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
    >
      {/* Background rounded square */}
      <rect width="40" height="40" rx="10" fill="#e76f51" />

      {/* Ink drop / pen nib shape */}
      <path
        d="M20 8
           C16 8, 12 12, 12 17
           C12 22, 16 25, 18 28
           L20 32
           L22 28
           C24 25, 28 22, 28 17
           C28 12, 24 8, 20 8Z"
        fill="white"
        opacity="0.95"
      />

      {/* Nib slit */}
      <path
        d="M20 22 L20 30"
        stroke="#e76f51"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Ink splatter dots */}
      <circle cx="10" cy="30" r="1.5" fill="white" opacity="0.4" />
      <circle cx="31" cy="28" r="1" fill="white" opacity="0.3" />
      <circle cx="8" cy="25" r="0.8" fill="white" opacity="0.25" />
    </svg>
  );
}

export function InkoWordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`text-xl tracking-tight text-deep dark:text-sand-pale ${className}`}
      style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}
    >
      inko
    </span>
  );
}
