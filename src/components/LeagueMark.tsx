/** The League Desk mark: a green crest with a white shoe and a gold stake. */
export function LeagueMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="League Desk">
      <defs>
        <linearGradient id="ld-mark-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <path
        d="M22 10h56a8 8 0 0 1 8 8v32c0 18-16 30-36 38-20-8-36-20-36-38V18a8 8 0 0 1 8-8z"
        fill="url(#ld-mark-shield)"
      />
      <rect x="47.3" y="22" width="5.4" height="46" rx="2.7" fill="#fef9c3" />
      <path
        d="M62 56a16 16 0 1 0-24 0"
        fill="none"
        stroke="#ffffff"
        strokeWidth="8"
        strokeLinecap="round"
      />
    </svg>
  );
}
