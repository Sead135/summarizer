type LogoProps = {
  className?: string
}

export function Logo({ className = '' }: LogoProps) {
  return (
    <svg
      className={['logo-mark', className].filter(Boolean).join(' ')}
      width="80"
      height="80"
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        className="logo-tile"
        x="1"
        y="1"
        width="78"
        height="78"
        rx="18"
        fill="var(--color-surface)"
        stroke="currentColor"
        strokeOpacity="0.12"
      />
      <g transform="translate(40 40.5)">
        <g className="logo-brain">
          <g
            transform="translate(-27.6 -27.6) scale(2.3)"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.65"
          >
            <path className="logo-brain-stem" pathLength={1} d="M12 18V5" />
            <path
              className="logo-brain-side"
              pathLength={1}
              d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4"
            />
            <path
              className="logo-brain-top"
              pathLength={1}
              d="M12 5A3 3 0 1 1 17.598 6.5"
            />
            <path
              className="logo-brain-top"
              pathLength={1}
              d="M12 5A3 3 0 1 0 6.402 6.5"
            />
            <path d="M17.997 5.125a4 4 0 0 1 2.526 5.77" />
            <path
              className="logo-brain-lower"
              pathLength={1}
              d="M18 18a4 4 0 0 0 2-7.464"
            />
            <path d="M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517" />
            <path
              className="logo-brain-lower"
              pathLength={1}
              d="M6 18a4 4 0 0 1-2-7.464"
            />
            <path d="M6.003 5.125a4 4 0 0 0-2.526 5.77" />
          </g>
        </g>
      </g>
    </svg>
  )
}
