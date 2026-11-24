import { useId, type SVGProps } from "react";

/** The Effortless Reading mark: an open book with the brand gradient. */
export function Logo(props: SVGProps<SVGSVGElement>) {
  const gradientId = useId();

  return (
    <svg viewBox="0 0 560 490" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient
          id={gradientId}
          x1="10"
          y1="0"
          x2="550"
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#1b365d" />
          <stop offset="0.3" stopColor="#005a9c" />
          <stop offset="0.6" stopColor="#60c1e5" />
          <stop offset="1" stopColor="#a0e0ef" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradientId})`} strokeWidth="20" strokeLinejoin="round">
        <path d="M47 72H20V394C120 382 210 413 280 468" />
        <path d="M264 124C230 56 155 26 71 22V342C160 346 230 388 280 436" />
        <path d="M280 436V178C280 84 372 26 488 22V342C400 346 330 388 280 436" />
        <path d="M500 72H540V394C440 382 350 413 280 468" />
      </g>
    </svg>
  );
}
