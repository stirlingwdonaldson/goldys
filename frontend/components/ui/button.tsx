import * as React from "react"
import { Slot } from "@radix-ui/react-slot"

import { buttonStyles } from "@/components/base/buttons/button"
import { cn } from "@/lib/utils"

/*
 * The app's Button keeps its shadcn-style API (variant, size, asChild) and
 * draws with BoardUI's button recipe, so every existing call site picks up the
 * BoardUI look. `default` and `brand` are BoardUI primary (the orange action).
 */
type Variant = "default" | "brand" | "destructive" | "outline" | "secondary" | "ghost" | "link"
type Size = "default" | "sm" | "lg" | "icon" | "icon-sm"

const VARIANT: Record<Variant, string> = {
  default: buttonStyles.variant.primary,
  brand: buttonStyles.variant.primary,
  destructive: buttonStyles.variant.danger,
  outline: buttonStyles.variant.secondary,
  secondary: buttonStyles.variant.secondary,
  ghost: "bg-transparent text-text-primary hover:bg-background-primary-hover active:bg-background-primary-active disabled:text-text-tertiary",
  link: "h-auto p-0 text-accent-600 underline-offset-4 hover:underline",
}

const SIZE: Record<Size, string> = {
  default: "h-10 rounded-xl px-4 text-body-medium",
  sm: "h-8 rounded-lg px-2 text-body-medium",
  lg: "h-12 rounded-xl px-6 text-body-medium",
  icon: "size-10 shrink-0 rounded-xl p-0",
  "icon-sm": "size-8 shrink-0 rounded-lg p-0",
}

function buttonVariants({
  variant = "default",
  size = "default",
  className,
}: { variant?: Variant | null; size?: Size | null; className?: string } = {}) {
  const v = variant ?? "default"
  return cn(
    buttonStyles.base,
    "gap-2 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
    v !== "link" && SIZE[size ?? "default"],
    VARIANT[v],
    className,
  )
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant | null
  size?: Size | null
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={buttonVariants({ variant, size, className })}
        ref={ref}
        {...props}
      />
    )
  },
)
Button.displayName = "Button"

export { Button, buttonVariants }
