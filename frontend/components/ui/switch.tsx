"use client"

import * as React from "react"

import { SwitchTrack } from "@/components/base/switch/switch"
import { cn } from "@/lib/utils"

interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/** Controlled switch drawn with BoardUI's track and thumb. */
const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ checked, onCheckedChange, className, disabled, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "inline-flex shrink-0 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    >
      <SwitchTrack size="sm" state={{ isSelected: checked, isDisabled: Boolean(disabled), isFocusVisible: false }} />
    </button>
  ),
)
Switch.displayName = "Switch"

export { Switch }
