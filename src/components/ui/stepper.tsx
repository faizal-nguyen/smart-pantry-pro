import { useId } from "react"
import { Minus, Plus } from "lucide-react"

import { cn } from "@/lib/utils"

interface StepperProps {
  label: string
  /** The chosen count, or null while the default applies. */
  value: number | null
  /** The count the default stands for, when known: the first step starts from it. */
  base?: number | null
  min: number
  max: number
  onValueChange: (value: number) => void
  /** How the count reads, e.g. « 3 personnes »; `null` is the default. */
  format: (value: number | null) => string
  decreaseLabel: string
  increaseLabel: string
  className?: string
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Sheets 2026-12-07: an iOS stepper, − and + side by side, for a small count. The group is named by
 * its label and its value; the value is announced politely as it changes.
 */
export function Stepper({ label, value, base, min, max, onValueChange, format, decreaseLabel, increaseLabel, className }: StepperProps) {
  const id = useId()
  const current = value ?? (base == null ? null : clamp(base, min, max))
  const step = (delta: number) => onValueChange(clamp(current === null ? (delta > 0 ? min + 1 : min) : current + delta, min, max))
  return (
    <div role="group" aria-labelledby={`${id}-label ${id}-value`} className={cn("stepper", className)}>
      <div className="stepper-text">
        <span id={`${id}-label`} className="stepper-label">{label}</span>
        <output id={`${id}-value`} aria-live="polite" className="stepper-value">{format(value)}</output>
      </div>
      <div className="stepper-control">
        <button type="button" className="stepper-button" aria-label={decreaseLabel} disabled={current !== null && current <= min} onClick={() => step(-1)}><Minus aria-hidden="true" /></button>
        <span className="stepper-divider" aria-hidden="true" />
        <button type="button" className="stepper-button" aria-label={increaseLabel} disabled={current !== null && current >= max} onClick={() => step(1)}><Plus aria-hidden="true" /></button>
      </div>
    </div>
  )
}
