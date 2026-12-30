import css from './clash.module.css'

/** The golden star of the Generation Cup. A number sits in its middle. */
export const Star = ({ size, n, className }: { size: number; n?: number; className?: string }) => (
  <span className={`${css.star} ${className ?? ''}`} style={{ width: size, height: size }}>
    <svg viewBox="0 0 100 100" aria-hidden>
      <defs><linearGradient id="clash-star" x1=".2" x2=".8" y2="1"><stop offset="0" stopColor="#fff0b0" /><stop offset=".45" stopColor="#ffc24d" /><stop offset="1" stopColor="#e08a1c" /></linearGradient></defs>
      <path d="M50 7 L62.5 34 L92 37.5 L70 57.5 L76 87 L50 72 L24 87 L30 57.5 L8 37.5 L37.5 34Z" fill="url(#clash-star)" stroke="#a8590c" strokeWidth="7" strokeLinejoin="round" />
      <path d="M50 7 L62.5 34 L92 37.5 L70 57.5 L76 87 L50 72 L24 87 L30 57.5 L8 37.5 L37.5 34Z" fill="url(#clash-star)" stroke="#ffd877" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M50 14 L41 36.5 L19 40" fill="none" stroke="#fffbe6" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
    </svg>
    {n !== undefined && <b style={{ fontSize: size * (n > 9 ? 0.3 : 0.38) }}>{n}</b>}
  </span>
)
