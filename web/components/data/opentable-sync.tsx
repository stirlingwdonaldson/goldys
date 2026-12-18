"use client";

import { RiLoader4Line, RiLogoutBoxRLine, RiRefreshLine } from "@remixicon/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SegmentedControl } from "@/components/controls/segmented-control";
import { Notice } from "@/components/states/notice";
import { PermissionDenied } from "@/components/states/permission-denied";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OPENTABLE_TEXT_CHUNK } from "@/lib/api/opentable";
import type { OpenTableFrame, OpenTableInput, OpenTableSessionState, OpenTableSyncMode } from "@/lib/api/types";
import { chunkText, classifyKey, modifierBits, toRemotePoint } from "@/lib/data/opentable-input";
import { endSession, getSession, OpenTableFailure, sendInput, startSession, watchSession, type OpenTableProblem } from "./opentable-client";

const MOVE_INTERVAL_MS = 80;

const MODES = [
  { value: "INCREMENTAL", label: "Recent and upcoming" },
  { value: "FULL", label: "Full history" },
] as const satisfies readonly { value: OpenTableSyncMode; label: string }[];

const MODE_HINT: Record<OpenTableSyncMode, string> = {
  INCREMENTAL: "Last 60 days, upcoming bookings and recent reviews. Under a minute.",
  FULL: "Everything since 2020. Takes about 5 minutes.",
};

function buttonName(button: number): "left" | "middle" | "right" {
  return button === 1 ? "middle" : button === 2 ? "right" : "left";
}

function problemOf(error: unknown): { problem: OpenTableProblem; detail: string | null } {
  return error instanceof OpenTableFailure ? { problem: error.problem, detail: error.detail } : { problem: "failed", detail: null };
}

export function OpenTableSync() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" className="self-start" onClick={() => setOpen(true)}>
        <RiRefreshLine data-icon="inline-start" />
        Sync OpenTable
      </Button>
      <p className="text-xs text-muted-foreground">Opens OpenTable here so you can sign in. The sync then runs on its own.</p>
      {open ? <OpenTableSyncDialog onClose={() => setOpen(false)} onSynced={() => router.refresh()} /> : null}
    </div>
  );
}

function OpenTableSyncDialog({ onClose, onSynced }: { onClose: () => void; onSynced: () => void }) {
  const [session, setSession] = useState<OpenTableSessionState | null>(null);
  const [frame, setFrame] = useState<OpenTableFrame | null>(null);
  const [failure, setFailure] = useState<{ problem: OpenTableProblem; detail: string | null } | null>(null);
  const [mode, setMode] = useState<OpenTableSyncMode>("INCREMENTAL");
  const [starting, setStarting] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const lastMove = useRef(0);
  const onSyncedRef = useRef(onSynced);
  useEffect(() => {
    onSyncedRef.current = onSynced;
  }, [onSynced]);

  useEffect(() => {
    const controller = new AbortController();
    let previous: string | null = null;
    getSession().then(state => {
      if (!controller.signal.aborted) setSession(state);
    }, error => {
      if (!controller.signal.aborted) setFailure(problemOf(error));
    });
    const watch = async () => {
      for await (const event of watchSession(controller.signal)) {
        if (event.type === "frame") {
          setFrame(event.frame);
          continue;
        }
        setSession(event.state);
        if (event.state.state !== "LOGIN_REQUIRED") setFrame(null);
        const finished = event.state.state === "DONE" || event.state.state === "FAILED";
        if (finished && previous === "SYNCING") onSyncedRef.current();
        previous = event.state.state;
      }
    };
    watch().catch(() => {});
    return () => controller.abort();
  }, []);

  const send = useCallback((input: OpenTableInput) => {
    sendInput(input).catch(() => {});
  }, []);

  useEffect(() => {
    const image = imageRef.current;
    if (!image || !frame) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      send({ type: "wheel", ...toRemotePoint(e.clientX, e.clientY, image.getBoundingClientRect(), frame), deltaX: e.deltaX, deltaY: e.deltaY });
    };
    image.addEventListener("wheel", onWheel, { passive: false });
    return () => image.removeEventListener("wheel", onWheel);
  }, [frame, send]);

  async function start() {
    setStarting(true);
    try {
      setSession(await startSession(mode));
      requestAnimationFrame(() => viewRef.current?.focus());
    } catch (error) {
      setFailure(problemOf(error));
    } finally {
      setStarting(false);
    }
  }

  async function close(signOut: boolean) {
    if (signOut || session?.state === "LOGIN_REQUIRED") await endSession(signOut).catch(() => {});
    onClose();
  }

  function pointer(e: React.PointerEvent<HTMLImageElement>, action: "down" | "up" | "move") {
    if (!frame) return;
    if (action === "move") {
      const now = performance.now();
      if (now - lastMove.current < MOVE_INTERVAL_MS) return;
      lastMove.current = now;
    } else {
      e.preventDefault();
      viewRef.current?.focus();
    }
    send({
      type: "mouse",
      action,
      ...toRemotePoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), frame),
      button: action === "move" ? "none" : buttonName(e.button),
      clickCount: action === "move" ? 0 : 1,
    });
  }

  function keyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const kind = classifyKey(e);
    if (kind === null) return;
    e.preventDefault();
    send(kind === "key" ? { type: "key", action: "down", key: e.key, modifiers: modifierBits(e) } : { type: "text", text: e.key });
  }

  function keyUp(e: React.KeyboardEvent<HTMLDivElement>) {
    if (classifyKey(e) !== "key") return;
    e.preventDefault();
    send({ type: "key", action: "up", key: e.key, modifiers: modifierBits(e) });
  }

  function paste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    for (const text of chunkText(e.clipboardData.getData("text/plain"), OPENTABLE_TEXT_CHUNK)) send({ type: "text", text });
  }

  const state = session?.state ?? "DISCONNECTED";
  const idle = state === "DISCONNECTED" || state === "DONE" || state === "FAILED";

  return (
    <Dialog open onOpenChange={next => { if (!next) void close(false); }}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Sync OpenTable</DialogTitle>
          <DialogDescription>Sign in to OpenTable below. Once you&apos;re in, the sync runs on its own and you can close this window.</DialogDescription>
        </DialogHeader>

        {failure?.problem === "denied" ? (
          <PermissionDenied what="the OpenTable sign-in" />
        ) : failure?.problem === "unconfigured" ? (
          <Notice tone="caution">This server isn&apos;t running the OpenTable browser, so OpenTable can&apos;t be synced from here.</Notice>
        ) : failure ? (
          <Notice tone="bad">Couldn&apos;t reach the OpenTable browser. {failure.detail ?? "Try again in a minute."}</Notice>
        ) : (
          <div className="flex flex-col gap-4">
            <StateLine session={session} />
            {state === "LOGIN_REQUIRED" ? (
              <div ref={viewRef} tabIndex={0} role="application" aria-label="OpenTable sign-in. Click to focus, then type as normal."
                onKeyDown={keyDown} onKeyUp={keyUp} onPaste={paste}
                className="overflow-hidden rounded-lg border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {frame ? (
                  // eslint-disable-next-line @next/next/no-img-element -- live screencast frames as data: URLs, not a static asset
                  <img ref={imageRef} src={`data:image/jpeg;base64,${frame.jpegBase64}`} alt="Live view of the OpenTable sign-in page"
                    draggable={false} style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
                    className="block w-full cursor-default select-none"
                    onPointerDown={e => pointer(e, "down")} onPointerUp={e => pointer(e, "up")} onPointerMove={e => pointer(e, "move")}
                    onContextMenu={e => e.preventDefault()} />
                ) : (
                  <div className="flex aspect-[16/10] items-center justify-center gap-2 text-sm text-muted-foreground">
                    <RiLoader4Line aria-hidden className="size-4 animate-spin" />
                    Opening OpenTable…
                  </div>
                )}
              </div>
            ) : null}
            {idle ? (
              <div className="flex flex-col gap-2">
                <SegmentedControl ariaLabel="What to sync" size="sm" className="self-start" options={MODES} value={mode} onValueChange={setMode} />
                <p className="text-xs text-muted-foreground">{MODE_HINT[mode]}</p>
              </div>
            ) : null}
          </div>
        )}

        <DialogFooter className="sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => void close(true)}>
            <RiLogoutBoxRLine data-icon="inline-start" />
            Sign out of OpenTable
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => void close(false)}>Close</Button>
            {failure === null && idle ? (
              <Button type="button" onClick={() => void start()} disabled={starting}>
                {starting ? <RiLoader4Line data-icon="inline-start" className="animate-spin" /> : null}
                {starting ? "Starting…" : "Start sync"}
              </Button>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StateLine({ session }: { session: OpenTableSessionState | null }) {
  if (!session || session.state === "DISCONNECTED") {
    return <p className="text-sm text-muted-foreground">{session?.detail ?? "Choose what to sync, then Start sync. If OpenTable still has you signed in, it starts straight away."}</p>;
  }
  if (session.state === "LOGIN_REQUIRED") {
    return <p className="text-sm">Click the page below, then sign in as you normally would.{session.detail ? <span className="text-muted-foreground"> {session.detail}</span> : null}</p>;
  }
  if (session.state === "SYNCING") return <Notice tone="info">Signed in. Syncing now. You can close this window; the sync keeps going.</Notice>;
  if (session.state === "DONE") return <Notice tone="good">Sync complete. {session.detail ?? "OpenTable data is up to date."}</Notice>;
  return <Notice tone="bad">The sync didn&apos;t finish cleanly. {session.detail ?? "The latest run on this page shows what went wrong."}</Notice>;
}
