import { useId, type CSSProperties } from "react"

import { cn } from "@/lib/utils"

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  /** Names the choice, shown above the segments like the other field labels. */
  legend: string
  options: readonly SegmentedOption<T>[]
  value: T
  onValueChange: (value: T) => void
  /** Grays the whole choice out; the reason belongs in the text right after it. */
  disabled?: boolean
  className?: string
}

/**
 * Sheets 2026-12-07: an iOS segmented control for a short exclusive choice. Native radios, so the
 * arrow keys move between segments and assistive technologies announce « bouton radio, 2 sur 3 »;
 * the selected segment is a thumb that slides under the labels (`index.css`, `.segmented`). When the
 * text grows too large for the row, the segments stack and the thumb slides down instead.
 */
export function SegmentedControl<T extends string>({ legend, options, value, onValueChange, disabled = false, className }: SegmentedControlProps<T>) {
  const name = useId()
  const index = Math.max(0, options.findIndex(option => option.value === value))
  const track = { "--segments": options.length, "--index": index } as CSSProperties
  return (
    <fieldset disabled={disabled} className={cn("segmented", disabled && "opacity-50", className)}>
      <legend className="segmented-legend">{legend}</legend>
      {/* The size container lives on a div: a fieldset makes a poor one. */}
      <div className="segmented-body">
        <div className="segmented-track" style={track}>
          <span className="segmented-thumb" aria-hidden="true" />
          {options.map(option => (
            <label key={option.value} className="segmented-option">
              <input type="radio" className="sr-only" name={name} value={option.value} checked={option.value === value} onChange={() => onValueChange(option.value)} />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  )
}
