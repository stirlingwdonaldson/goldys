"use client"

import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"

import { CheckboxGlyph } from "@/components/base/checkbox/checkbox-glyph"
import { cn } from "@/lib/utils"

/** Radix checkbox behaviour (checked / onCheckedChange) drawn with BoardUI's glyph. */
const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, checked, defaultChecked, onCheckedChange, disabled, ...props }, ref) => {
  const [uncontrolled, setUncontrolled] = React.useState<CheckboxPrimitive.CheckedState>(defaultChecked ?? false)
  const value = checked ?? uncontrolled
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      checked={value}
      disabled={disabled}
      onCheckedChange={(next) => {
        if (checked === undefined) setUncontrolled(next)
        onCheckedChange?.(next)
      }}
      className={cn(
        "peer inline-flex shrink-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    >
      <CheckboxGlyph
        state={{
          isSelected: value === true,
          isIndeterminate: value === "indeterminate",
          isFocusVisible: false,
          isDisabled: Boolean(disabled),
          isHovered: false,
        }}
      />
    </CheckboxPrimitive.Root>
  )
})
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }
