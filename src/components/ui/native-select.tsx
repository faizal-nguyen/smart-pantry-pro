import * as React from "react"

import { cn } from "@/lib/utils"

export interface NativeSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "defaultValue" | "onChange"> {
  value?: string
  onValueChange?: (value: string) => void
  /** Shown while nothing is chosen; never offered as a choice. */
  placeholder?: string
}

/**
 * Adapt 2026-12-07: the system picker (the iOS wheel or menu) rather than a web list, styled like
 * the app's other native selects. 16 px text on the phone, so Safari does not zoom on focus.
 */
const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, value, onValueChange, placeholder, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-[max(2.75rem,calc(var(--type-base)*1.5+1rem))] w-full min-w-0 rounded-md border border-input bg-background px-3 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className
      )}
      {...(value === undefined ? { defaultValue: placeholder ? "" : undefined } : { value })}
      onChange={event => onValueChange?.(event.target.value)}
      {...props}
    >
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {children}
    </select>
  )
)
NativeSelect.displayName = "NativeSelect"

export { NativeSelect }
