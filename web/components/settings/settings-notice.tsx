import { Notice, type NoticeTone } from "@/components/states/notice";
import type { UsersResult, VenueResult } from "@/lib/url-state/settings";

const VENUE: Record<VenueResult, { text: string; tone: NoticeTone }> = {
  saved: { text: "Saved.", tone: "good" },
  invalid: { text: "Nothing saved. Check the hours, or reload if someone else saved first.", tone: "bad" },
  denied: { text: "Nothing saved. Only an owner can change venue details.", tone: "bad" },
  failed: { text: "Nothing saved. The server couldn't be reached; try again.", tone: "bad" },
};

const USERS: Record<UsersResult, { text: string; tone: NoticeTone }> = {
  created: { text: "User added.", tone: "good" },
  renamed: { text: "Renamed.", tone: "good" },
  deactivated: { text: "Deactivated.", tone: "good" },
  reactivated: { text: "Reactivated.", tone: "good" },
  reset: { text: "Password reset.", tone: "good" },
  invalid: { text: "Nothing changed. The email may already have an account, or an owner can't deactivate themselves or the last owner.", tone: "bad" },
  denied: { text: "Nothing changed. Only an owner can manage users.", tone: "bad" },
  failed: { text: "Nothing changed. The server couldn't be reached; try again.", tone: "bad" },
};

export function VenueNotice({ result }: { result: VenueResult | null }) {
  return result ? <Notice tone={VENUE[result].tone}>{VENUE[result].text}</Notice> : null;
}

export function UsersNotice({ result }: { result: UsersResult | null }) {
  return result ? <Notice tone={USERS[result].tone}>{USERS[result].text}</Notice> : null;
}
