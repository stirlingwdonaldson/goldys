import * as React from "react"

import { cn } from "@/lib/utils"
import { FIELD_SURFACE } from "./surfaces"

/** BoardUI's field look (tinted well, inset ring on hover and focus) on a native input. */
export const fieldClassName = cn(
  "flex w-full rounded-xl text-body-regular placeholder:text-text-tertiary disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-input-disabled-text",
  FIELD_SURFACE,
)

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(fieldClassName, "h-10 px-4 file:border-0 file:bg-transparent file:text-body-medium", className)}
      ref={ref}
      {...props}
    />
  ),
)
Input.displayName = "Input"

export { Input }
