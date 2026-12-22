import {
  RiAlertLine,
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiGitMergeLine,
  RiHammerLine,
  RiLockLine,
  RiPlugLine,
  RiShieldCheckLine,
  RiSubtractLine,
  RiTimeLine,
  RiUserLine,
  RiFileList2Line,
  type RemixiconComponentType,
} from "@remixicon/react";
import { cn } from "@/lib/utils";

export type StatusKind =
  | "onTarget"
  | "offTarget"
  | "inBand"
  | "outOfBand"
  | "partial"
  | "conflict"
  | "missing"
  | "waiting"
  | "notYetAvailable"
  | "underDevelopment"
  | "denied"
  | "verified"
  | "singleSource"
  | "resolvedByRule"
  | "decidedByHand";

const STATUS: Record<StatusKind, { label: string; icon: RemixiconComponentType; tone: string }> = {
  onTarget: { label: "On target", icon: RiCheckLine, tone: "bg-good/12 text-good" },
  offTarget: { label: "Off target", icon: RiCloseLine, tone: "bg-bad/12 text-bad" },
  inBand: { label: "In band", icon: RiCheckLine, tone: "bg-good/12 text-good" },
  outOfBand: { label: "Out of band", icon: RiCloseLine, tone: "bg-bad/12 text-bad" },
  partial: { label: "Partial", icon: RiErrorWarningLine, tone: "bg-caution/12 text-caution" },
  conflict: { label: "Conflict", icon: RiAlertLine, tone: "bg-caution/12 text-caution" },
  missing: { label: "No data", icon: RiSubtractLine, tone: "bg-muted text-muted-foreground" },
  waiting: { label: "Waiting", icon: RiTimeLine, tone: "bg-muted text-muted-foreground" },
  notYetAvailable: { label: "Not yet available", icon: RiPlugLine, tone: "bg-muted text-muted-foreground" },
  underDevelopment: { label: "Under development", icon: RiHammerLine, tone: "bg-muted text-muted-foreground" },
  denied: { label: "No access", icon: RiLockLine, tone: "bg-muted text-muted-foreground" },
  verified: { label: "Verified", icon: RiShieldCheckLine, tone: "bg-good/12 text-good" },
  singleSource: { label: "Single source", icon: RiFileList2Line, tone: "bg-muted text-muted-foreground" },
  resolvedByRule: { label: "Resolved by rule", icon: RiGitMergeLine, tone: "bg-muted text-muted-foreground" },
  decidedByHand: { label: "Decided by hand", icon: RiUserLine, tone: "bg-muted text-muted-foreground" },
};

export function StatusBadge({ status, label, className }: { status: StatusKind; label?: string; className?: string }) {
  const { label: defaultLabel, icon: Icon, tone } = STATUS[status];
  return (
    <span className={cn("inline-flex h-5 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap", tone, className)}>
      <Icon aria-hidden className="size-3" />
      {label ?? defaultLabel}
    </span>
  );
}
