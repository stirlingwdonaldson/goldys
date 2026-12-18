const KEY_EVENTS = new Set(["Enter", "Backspace", "Tab", "Escape", "Delete", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

export function toRemotePoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  frame: { width: number; height: number },
): { x: number; y: number } {
  const x = ((clientX - rect.left) / rect.width) * frame.width;
  const y = ((clientY - rect.top) / rect.height) * frame.height;
  return {
    x: Math.round(Math.min(Math.max(x, 0), frame.width)),
    y: Math.round(Math.min(Math.max(y, 0), frame.height)),
  };
}

export function classifyKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): "key" | "text" | null {
  if (KEY_EVENTS.has(e.key)) return "key";
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) return "text";
  return null;
}

export function modifierBits(e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): number {
  return (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);
}

export function chunkText(text: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) chunks.push(text.slice(i, i + size));
  return chunks;
}
