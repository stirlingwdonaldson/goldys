import * as React from "react"

import { CHIP_COLORS } from "@/components/base/badges/chip"
import { cn } from "@/lib/utils"

/*
 * Badge keeps its variant names (status words the screens already use) and
 * draws as a BoardUI Chip. Goldy's status variants use the app status tokens
 * so success, conflict, missing and failed read the same everywhere.
 */
const VARIANT = {
  default: "bg-ink text-stone",
  secondary: CHIP_COLORS.gray,
  destructive: CHIP_COLORS.rose,
  outline: "bg-transparent text-text-primary ring-1 ring-inset ring-border-button-default",
  success: "bg-status-success-soft text-status-success",
  conflict: "bg-status-conflict-soft text-status-conflict",
  missing: "bg-status-missing-soft text-status-missing",
  info: "bg-status-info-soft text-status-info",
  failed: "bg-destructive-soft text-destructive",
  neutral: CHIP_COLORS.neutral,
  brand: CHIP_COLORS.orange,
} as const

export type BadgeVariant = keyof typeof VARIANT

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant | null
}

function badgeVariants({ variant = "default" }: { variant?: BadgeVariant | null } = {}) {
  return cn(
    "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-caption-1-medium [&_svg]:size-3",
    VARIANT[variant ?? "default"],
  )
}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
