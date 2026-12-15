import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("bui-skeleton relative rounded-xl bg-text-primary/8", className)} {...props} />
}

export { Skeleton }
