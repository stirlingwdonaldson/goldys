import { cn } from "@/lib/utils";

const COLUMNS = {
  3: "@xl:grid-cols-3",
  4: "@md:grid-cols-2 @3xl:grid-cols-4",
  5: "@md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-5",
} as const;

export function MetricGrid({ columns = 3, children, className }: {
  columns?: keyof typeof COLUMNS;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="@container">
      <div className={cn("grid grid-cols-1 gap-3 @lg:gap-4", COLUMNS[columns], className)}>{children}</div>
    </div>
  );
}
