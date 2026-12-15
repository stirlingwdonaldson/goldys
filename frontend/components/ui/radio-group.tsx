"use client"

import * as React from "react"
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group"
import { Circle } from "lucide-react"

import { cn } from "@/lib/utils"

const RadioGroup = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => {
  return (
    <RadioGroupPrimitive.Root
      className={cn("grid gap-2", className)}
      {...props}
      ref={ref}
    />
  )
})
RadioGroup.displayName = RadioGroupPrimitive.Root.displayName

const RadioGroupItem = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>
>(({ className, ...props }, ref) => {
  return (
    <RadioGroupPrimitive.Item
      ref={ref}
      className={cn(
        "aspect-square size-4 rounded-full border border-border-checkbox-default bg-background-primary-default text-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-transparent data-[state=checked]:bg-linear-to-b data-[state=checked]:from-accent-500 data-[state=checked]:to-accent-600",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="flex items-center justify-center">
        <Circle className="size-1.5 fill-current text-current" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
})
RadioGroupItem.displayName = RadioGroupPrimitive.Item.displayName

const RadioCard = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement> & { selected?: boolean; disabled?: boolean }
>(({ className, selected, disabled, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "flex cursor-pointer items-center gap-3 rounded-2lg border border-border-button-default bg-background-primary-default py-3 pe-5 ps-4 text-body-medium transition-colors hover:bg-background-primary-hover",
      selected && "border-accent-500 ring-1 ring-accent-500",
      disabled && "cursor-not-allowed opacity-70 hover:bg-transparent",
      className
    )}
    {...props}
  />
))
RadioCard.displayName = "RadioCard"

export { RadioGroup, RadioGroupItem, RadioCard }
