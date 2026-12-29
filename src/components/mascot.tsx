// "Pilly" — the MedSaver pill mascot. Pure SVG + CSS so it works in server components
// (route loaders) and client pages alike. `loading` swaps to a busy animation.
export default function Mascot({
  size = 36,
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
      aria-hidden
    >
      <svg viewBox="0 0 40 40" width={size} height={size}>
        <rect x="9" y="5" width="22" height="30" rx="11" fill="#10b981" />
        <path d="M9 20 h22 v4 a11 11 0 0 1 -11 11 h0 a11 11 0 0 1 -11 -11 z" fill="#ffffff" fillOpacity="0.92" />
        <rect x="9" y="5" width="22" height="30" rx="11" fill="none" stroke="#0b1220" strokeOpacity="0.15" strokeWidth="1" />
        <circle className="eye" cx="16" cy="15" r="2.3" fill="#0b1220" />
        <circle className="eye" cx="24" cy="15" r="2.3" fill="#0b1220" />
        <path d="M15.5 20.5 q4.5 3.5 9 0" stroke="#0b1220" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    </span>
  );
}
