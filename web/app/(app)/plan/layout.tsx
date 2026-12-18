import { PlanTabs } from "@/components/templates/plan-tabs";

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return <PlanTabs>{children}</PlanTabs>;
}
