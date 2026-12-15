import * as React from "react"

import { cn } from "@/lib/utils"

/** BoardUI's field look (tinted well, inset ring on hover and focus) on a native input. */
export const fieldClassName =
  "flex w-full rounded-2lg bg-background-tertiary-default text-body-regular text-text-primary ring-2 ring-inset ring-transparent transition-[background-color,box-shadow] placeholder:text-text-tertiary hover:ring-border-button-hover focus-visible:outline-none focus-visible:ring-border-button-active disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-input-disabled-text aria-invalid:bg-background-tertiary-error"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(fieldClassName, "h-9 px-2.5 file:border-0 file:bg-transparent file:text-body-medium", className)}
      ref={ref}
      {...props}
    />
  ),
)
Input.displayName = "Input"

export { Input }
