// The one icon Phosphor has no match for, drawn at its stroke weight. The
// rest of the app's icons come from @phosphor-icons/react.

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

/** Two linked rings: this person has other marriages. */
export function RingsIcon({
  size = 14,
  strokeWidth = 1.4,
}: { size?: number; strokeWidth?: number } = {}) {
  return (
    <svg
      {...base}
      width={size}
      height={size}
      viewBox="0 0 14 14"
      strokeWidth={strokeWidth}
    >
      <circle cx="5" cy="7" r="3.25" />
      <circle cx="9" cy="7" r="3.25" />
    </svg>
  );
}
