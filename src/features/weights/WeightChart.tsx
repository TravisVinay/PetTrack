import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { kgToLb } from '../pets/petForm.ts'
import { axisTicks, formatDay, type WeighIn } from './weights.ts'

// Drawn in viewBox units; the SVG scales to the card's width.
const W = 320
const H = 168
const PAD = { top: 16, right: 40, bottom: 24, left: 36 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom

// Teal-600: validated as the series color (lightness, chroma, contrast on white).
// It reads on the dark surface too, so it stays the same in both themes.
const SERIES = '#0d9488'
// Grid (slate-200, one step off the surface), ink for ticks and labels (slate-600) and
// the marker ring (surface) are classes, so they follow the dark palette in index.css.
const GRID = 'stroke-slate-200'
const INK = 'fill-slate-600'

/**
 * A pet's weight over time: one line, the latest value labelled at its end,
 * and a crosshair with the date and weight under the finger (or pointer, or
 * arrow keys). The list of weigh-ins below the chart is its table view.
 * Expects at least two weigh-ins, oldest first.
 */
export default function WeightChart({
  entries,
  now,
}: {
  entries: WeighIn[]
  now: Date
}) {
  const [active, setActive] = useState<number | null>(null)
  const tooltipId = useId()

  const lbs = entries.map((e) => kgToLb(e.weight_kg))
  const times = entries.map((e) => new Date(e.measured_at).getTime())
  const t0 = times[0]
  const t1 = times[times.length - 1]
  const { min, max, ticks } = axisTicks(lbs)

  const x = (t: number) =>
    PAD.left + (t1 === t0 ? PLOT_W / 2 : ((t - t0) / (t1 - t0)) * PLOT_W)
  const y = (lb: number) =>
    PAD.top + PLOT_H - ((lb - min) / (max - min)) * PLOT_H
  const points = entries.map((_, i) => ({ x: x(times[i]), y: y(lbs[i]) }))
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  const lastIndex = entries.length - 1
  const last = points[lastIndex]

  // Snap to the nearest weigh-in along X: readers aim at a date, not a line.
  function nearest(clientX: number, svg: SVGSVGElement): number {
    const box = svg.getBoundingClientRect()
    if (box.width === 0) return lastIndex
    const vx = ((clientX - box.left) / box.width) * W
    let best = 0
    for (let i = 1; i < points.length; i++)
      if (Math.abs(points[i].x - vx) < Math.abs(points[best].x - vx)) best = i
    return best
  }

  function onPointer(event: PointerEvent<SVGSVGElement>) {
    setActive(nearest(event.clientX, event.currentTarget))
  }

  function onKey(event: KeyboardEvent<SVGSVGElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const step = event.key === 'ArrowLeft' ? -1 : 1
      setActive((i) =>
        Math.min(lastIndex, Math.max(0, (i ?? lastIndex) + step)),
      )
    } else if (event.key === 'Escape') setActive(null)
  }

  const shown = active ?? null
  const tip =
    shown === null
      ? null
      : `${formatDay(entries[shown].measured_at, now)}: ${lbs[shown]} lb`
  const first = formatDay(entries[0].measured_at, now)
  const lastDay = formatDay(entries[lastIndex].measured_at, now)

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full touch-pan-y select-none"
        role="img"
        aria-label={`Weight from ${first} to ${lastDay}: ${lbs[0]} lb to ${lbs[lastIndex]} lb. Use the left and right arrow keys to read each weigh-in.`}
        aria-describedby={tip ? tooltipId : undefined}
        tabIndex={0}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setActive(null)
        }}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        {/* Recessive grid: solid hairlines with tick labels. */}
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              className={GRID}
              strokeWidth={1}
            />
            <text
              x={PAD.left - 6}
              y={y(t)}
              dy="0.32em"
              textAnchor="end"
              fontSize={10}
              className={INK}
            >
              {t}
            </text>
          </g>
        ))}
        <text
          x={PAD.left}
          y={H - 6}
          fontSize={10}
          className={INK}
          textAnchor="start"
        >
          {first}
        </text>
        <text
          x={W - PAD.right}
          y={H - 6}
          fontSize={10}
          className={INK}
          textAnchor="end"
        >
          {lastDay}
        </text>

        {shown !== null && (
          <line
            x1={points[shown].x}
            x2={points[shown].x}
            y1={PAD.top}
            y2={PAD.top + PLOT_H}
            className="stroke-slate-600"
            strokeWidth={1}
          />
        )}

        <path
          d={path}
          fill="none"
          stroke={SERIES}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* Markers with a surface ring so they stay legible on the line. */}
        {points.map((p, i) => (
          <circle
            key={entries[i].id}
            cx={p.x}
            cy={p.y}
            r={i === shown ? 5.5 : 4}
            fill={SERIES}
            className="stroke-surface"
            strokeWidth={2}
          />
        ))}
        {/* Direct label on the latest weigh-in only. */}
        <text
          x={last.x + 8}
          y={last.y}
          dy="0.32em"
          fontSize={11}
          fontWeight={600}
          className="fill-slate-900"
        >
          {lbs[lastIndex]} lb
        </text>
      </svg>

      <p
        id={tooltipId}
        role="status"
        className={`mt-1 min-h-5 text-center text-sm ${tip ? 'font-medium text-slate-800' : 'text-slate-500'}`}
      >
        {tip ?? 'Tap the chart to see each weigh-in'}
      </p>
    </div>
  )
}
