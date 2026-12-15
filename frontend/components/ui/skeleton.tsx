import { cn } from "@/lib/utils"

/** BoardUI's skeleton block (tinted shape with a light sheen) for any div-shaped placeholder. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("bui-skeleton relative rounded-xl bg-text-primary/8", className)} {...props} />
}

export { Skeleton }
