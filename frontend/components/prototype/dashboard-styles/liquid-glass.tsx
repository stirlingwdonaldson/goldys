"use client";

// PROTOTYPE · Apple-style "liquid glass" panel. The edge refraction is an SVG
// displacement map generated per panel size from a rounded-rect distance field,
// applied as a backdrop filter: the backdrop bends inward across a curved bezel,
// like light through the rim of a convex lens. A specular rim and soft inner glow
// sit on top. Chromium renders the refraction; Safari/Firefox fall back to frost.
// Technique after kube.io's "Liquid Glass in the browser" write-up and the
// liquid-glass-react library (used for the floating controls in glass.tsx).
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const mapCache = new Map<string, string>();

function displacementMap(w: number, h: number, radius: number, bezel: number): string {
  const key = `${w}x${h}r${radius}b${bezel}`;
  const hit = mapCache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  const b = Math.min(bezel, r);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const px = x + 0.5, py = y + 0.5;
      // Vector from the inner (radius-shrunk) rect to this pixel.
      const qx = Math.min(Math.max(px, r), w - r);
      const qy = Math.min(Math.max(py, r), h - r);
      const vx = px - qx, vy = py - qy;
      const len = Math.hypot(vx, vy);
      const edge = r - len; // distance to the outer edge
      let dx = 0, dy = 0;
      if (len > 0 && edge >= 0 && edge < b) {
        const t = edge / b; // 0 at the rim, 1 where the flat face starts
        const mag = Math.pow(1 - t, 2.2); // convex "squircle" bezel profile
        dx = (-vx / len) * mag;
        dy = (-vy / len) * mag;
      }
      img.data[i] = 128 + dx * 127;
      img.data[i + 1] = 128 + dy * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  mapCache.set(key, url);
  return url;
}

export function LiquidPanel({
  children,
  className,
  style,
  radius = 28,
  bezel = 24,
  refraction = 46,
  frost = 6,
  tint = "rgba(255,255,255,0.22)",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  radius?: number;
  bezel?: number;
  refraction?: number;
  frost?: number;
  tint?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const id = `lg${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.borderBoxSize?.[0]?.inlineSize ?? el.offsetWidth);
      const h = Math.round(entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight);
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const map = useMemo(() => (size && size.w > 0 && size.h > 0 ? displacementMap(size.w, size.h, radius, bezel) : ""), [size, radius, bezel]);

  return (
    <div ref={ref} className={cn("relative isolate", className)} style={{ borderRadius: radius, ...style }}>
      {map && size ? (
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <filter id={id} x="0" y="0" width={size.w} height={size.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width={size.w} height={size.h} result="map" preserveAspectRatio="none" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={refraction} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      ) : null}
      {/* Refracted, lightly frosted backdrop */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          borderRadius: radius,
          background: tint,
          backdropFilter: `${map ? `url(#${id}) ` : ""}blur(${frost}px) saturate(175%) brightness(1.04)`,
          WebkitBackdropFilter: `blur(${frost + 6}px) saturate(175%)`,
        }}
      />
      {/* Specular rim: bright top-left, softer bottom-right, plus inner glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: radius,
          boxShadow:
            "inset 1.5px 1.5px 0 rgba(255,255,255,0.95), inset -1px -1px 0 rgba(255,255,255,0.55), inset 0 0 22px rgba(255,255,255,0.35), 0 10px 40px -12px rgba(30,36,70,0.28), 0 1px 2px rgba(30,36,70,0.08)",
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: radius,
          padding: 1,
          background: "linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,255,255,0.1) 40%, rgba(255,255,255,0.05) 60%, rgba(255,255,255,0.7))",
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}
