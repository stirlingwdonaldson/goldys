import { RiHammerLine } from "@remixicon/react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export function UnderDevelopment({ title, description, children }: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <Empty className="glass border bg-card" aria-label={`${title}: under development`}>
      <EmptyHeader>
        <EmptyMedia variant="icon"><RiHammerLine /></EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>Under development. {description}</EmptyDescription>
      </EmptyHeader>
      {children}
    </Empty>
  );
}
