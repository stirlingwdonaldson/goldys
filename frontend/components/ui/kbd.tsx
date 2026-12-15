import * as React from "react"

import { cn } from "@/lib/utils"

const Kbd = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>(({ className, ...props }, ref) => (
  <kbd
    ref={ref}
    className={cn(
      "inline-flex min-w-5 items-center justify-center rounded-full bg-kbd-background px-1.5 py-0.5 font-sans text-caption-1-semibold whitespace-nowrap text-kbd-foreground",
      className,
    )}
    {...props}
  />
))
Kbd.displayName = "Kbd"

export { Kbd }
