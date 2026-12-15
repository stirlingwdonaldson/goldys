import * as React from "react"

import { fieldClassName } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea className={cn(fieldClassName, "min-h-20 px-2.5 py-2", className)} ref={ref} {...props} />
  ),
)
Textarea.displayName = "Textarea"

export { Textarea }
