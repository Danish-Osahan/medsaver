// Optical Reticle-Capsule emblem for MedSaver. Pure SVG + CSS for server & client use.
export default function Mascot({
  size = 32,
  loading = false,
  className = "",
}: {
  size?: number;
  loading?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`mascot ${loading ? "mascot--loading" : ""} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 36" width={size} height={size} fill="none">
        {/* Outer optical viewfinder corners */}
        <path d="M3 10V3H10" stroke="#6bff8e" strokeWidth="2" strokeLinecap="square" />
        <path d="M26 3H33V10" stroke="#6bff8e" strokeWidth="2" strokeLinecap="square" />
        <path d="M33 26V33H26" stroke="#6bff8e" strokeWidth="2" strokeLinecap="square" />
        <path d="M10 33H3V26" stroke="#6bff8e" strokeWidth="2" strokeLinecap="square" />
        {/* Split capsule: thermal amber top (branded) vs phosphor green bottom (generic) */}
        <rect x="12" y="7" width="12" height="22" rx="6" stroke="#edf5ef" strokeOpacity="0.28" strokeWidth="1.2" />
        <path d="M12.6 18V13C12.6 9.9 15 7.6 18 7.6C21 7.6 23.4 9.9 23.4 13V18H12.6Z" fill="#ffb547" />
        <path d="M12.6 18H23.4V23C23.4 26.1 21 28.4 18 28.4C15 28.4 12.6 26.1 12.6 23V18Z" fill="#6bff8e" />
        {/* Center calibration hairline */}
        <line x1="8" y1="18" x2="28" y2="18" stroke="#070b09" strokeWidth="1.5" />
      </svg>
    </span>
  );
}
