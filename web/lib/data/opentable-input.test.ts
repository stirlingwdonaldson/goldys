import { describe, expect, it } from "vitest";
import { sseToOpenTableEvent } from "@/lib/api/opentable";
import { chunkText, classifyKey, modifierBits, toRemotePoint } from "./opentable-input";

describe("toRemotePoint", () => {
  it("scales the displayed frame to the remote viewport", () => {
    expect(toRemotePoint(420, 250, { left: 100, top: 50, width: 640, height: 400 }, { width: 1280, height: 800 })).toEqual({ x: 640, y: 400 });
  });

  it("clamps points outside the frame", () => {
    expect(toRemotePoint(-20, 900, { left: 0, top: 0, width: 640, height: 400 }, { width: 1280, height: 800 })).toEqual({ x: 0, y: 800 });
  });
});

describe("classifyKey", () => {
  const plain = { ctrlKey: false, metaKey: false, altKey: false };

  it("sends editing keys as key events and printable keys as text", () => {
    expect(classifyKey({ key: "Enter", ...plain })).toBe("key");
    expect(classifyKey({ key: "a", ...plain })).toBe("text");
  });

  it("leaves shortcuts to the local browser", () => {
    expect(classifyKey({ key: "v", ...plain, metaKey: true })).toBeNull();
    expect(classifyKey({ key: "Shift", ...plain })).toBeNull();
  });
});

describe("input helpers", () => {
  it("packs modifiers the way the backend expects", () => {
    expect(modifierBits({ altKey: true, ctrlKey: false, metaKey: true, shiftKey: true })).toBe(13);
  });

  it("splits pasted text into chunks the backend accepts", () => {
    expect(chunkText("abcde", 2)).toEqual(["ab", "cd", "e"]);
  });
});

describe("sseToOpenTableEvent", () => {
  it("reads state and frame events and skips heartbeats", () => {
    expect(sseToOpenTableEvent('event:state\ndata:{"state":"SYNCING","mode":"FULL","runStatus":null,"detail":null,"at":"2026-12-18T00:00:00Z"}'))
      .toEqual({ type: "state", state: { state: "SYNCING", mode: "FULL", runStatus: null, detail: null, at: "2026-12-18T00:00:00Z" } });
    expect(sseToOpenTableEvent('event:frame\ndata:{"jpegBase64":"AA==","width":10,"height":5}'))
      .toEqual({ type: "frame", frame: { jpegBase64: "AA==", width: 10, height: 5 } });
    expect(sseToOpenTableEvent("event:ping\ndata:{}")).toBeNull();
  });
});
