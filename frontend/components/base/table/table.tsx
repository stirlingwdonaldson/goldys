"use client";

import { useEffect, useRef } from "react";
import type { Ref, RefObject } from "react";
import {
  Cell,
  Column,
  Row,
  Table as AriaTable,
  TableBody,
  TableHeader,
} from "react-aria-components";
import type { TableProps as AriaTableProps } from "react-aria-components";
import { cx } from "@/utils/cx";

export type TableSize = "sm" | "md";

export interface TableProps extends Omit<AriaTableProps, "className"> {
  size?: TableSize;
  className?: string;
  containerClassName?: string;
  ref?: Ref<HTMLTableElement>;
}

const EDGE_FADE_WIDTH = 32;
const EDGE_FADE_DISTANCE = 24;
const MIN_THUMB_WIDTH = 32;
const SCROLL_IDLE_MS = 800;

function useOverlayScrollbar(
  rootRef: RefObject<HTMLDivElement | null>,
  scrollerRef: RefObject<HTMLDivElement | null>,
  trackRef: RefObject<HTMLDivElement | null>,
  thumbRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const root = rootRef.current;
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!root || !scroller || !track || !thumb) return;

    let rtl = false;
    let lastScrollLeft = scroller.scrollLeft;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let drag: { pointerId: number; startX: number; startScroll: number } | null = null;

    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      if (max < 1) {
        delete root.dataset.overflow;
        return;
      }
      root.dataset.overflow = "";

      const hiddenLeft = Math.min(max, Math.max(0, rtl ? max + scroller.scrollLeft : scroller.scrollLeft));
      const hiddenRight = max - hiddenLeft;
      const fade = (hidden: number) => `${Math.min(1, hidden / EDGE_FADE_DISTANCE) * EDGE_FADE_WIDTH}px`;
      scroller.style.setProperty("--bui-table-fade-left", fade(hiddenLeft));
      scroller.style.setProperty("--bui-table-fade-right", fade(hiddenRight));

      const trackWidth = track.clientWidth;
      const thumbWidth = Math.min(
        trackWidth,
        Math.max(MIN_THUMB_WIDTH, (trackWidth * scroller.clientWidth) / scroller.scrollWidth),
      );
      thumb.style.width = `${thumbWidth}px`;
      thumb.style.transform = `translateX(${(hiddenLeft / max) * (trackWidth - thumbWidth)}px)`;
    };

    const measure = () => {
      rtl = getComputedStyle(scroller).direction === "rtl";
      update();
    };

    const onScroll = () => {
      if (scroller.scrollLeft === lastScrollLeft) return;
      lastScrollLeft = scroller.scrollLeft;
      update();
      root.dataset.scrolling = "";
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => delete root.dataset.scrolling, SCROLL_IDLE_MS);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      thumb.setPointerCapture(event.pointerId);
      drag = { pointerId: event.pointerId, startX: event.clientX, startScroll: scroller.scrollLeft };
      root.dataset.dragging = "";
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const max = scroller.scrollWidth - scroller.clientWidth;
      const range = track.clientWidth - thumb.offsetWidth;
      if (max < 1 || range <= 0) return;
      scroller.scrollLeft = drag.startScroll + ((event.clientX - drag.startX) * max) / range;
    };

    const endDrag = () => {
      drag = null;
      delete root.dataset.dragging;
    };

    measure();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    thumb.addEventListener("pointerdown", onPointerDown);
    thumb.addEventListener("pointermove", onPointerMove);
    thumb.addEventListener("pointerup", endDrag);
    thumb.addEventListener("pointercancel", endDrag);
    thumb.addEventListener("lostpointercapture", endDrag);

    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);

    return () => {
      clearTimeout(idleTimer);
      observer.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      thumb.removeEventListener("pointerdown", onPointerDown);
      thumb.removeEventListener("pointermove", onPointerMove);
      thumb.removeEventListener("pointerup", endDrag);
      thumb.removeEventListener("pointercancel", endDrag);
      thumb.removeEventListener("lostpointercapture", endDrag);
    };
  }, [rootRef, scrollerRef, trackRef, thumbRef]);
}

export function Table({ size = "md", className, containerClassName, ref, ...props }: TableProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  useOverlayScrollbar(rootRef, scrollerRef, trackRef, thumbRef);

  return (
    <div ref={rootRef} className="group/table-scroll relative isolate w-full">
      <div ref={scrollerRef} className={cx("bui-table-scroller w-full overflow-x-auto", containerClassName)}>
        <AriaTable
          ref={ref}
          {...props}
          className={cx("bui-table", size === "sm" && "bui-table-sm", className)}
        />
      </div>
      <div
        ref={trackRef}
        aria-hidden
        className={cx(
          "pointer-events-none absolute inset-x-1 -bottom-px z-10 hidden h-3 opacity-0 transition-opacity duration-500",
          "group-data-[overflow]/table-scroll:block",
          "has-[>div:hover]:opacity-100 has-[>div:hover]:duration-150",
          "group-data-[scrolling]/table-scroll:opacity-100 group-data-[scrolling]/table-scroll:duration-150",
          "group-data-[dragging]/table-scroll:opacity-100",
        )}
      >
        <div
          ref={thumbRef}
          className={cx(
            "group/thumb pointer-events-none absolute inset-y-0 left-0 flex touch-none items-center",
            "group-data-[scrolling]/table-scroll:pointer-events-auto group-data-[dragging]/table-scroll:pointer-events-auto hover:pointer-events-auto",
          )}
        >
          <div
            className={cx(
              "h-1 w-full rounded-full bg-background-quaternary-default transition-[height,background-color] duration-150",
              "group-hover/thumb:h-1.5 group-hover/thumb:bg-background-quaternary-hover",
              "group-data-[dragging]/table-scroll:h-1.5 group-data-[dragging]/table-scroll:bg-background-quaternary-hover",
            )}
          />
        </div>
      </div>
    </div>
  );
}

export {
  TableHeader,
  Column as TableColumn,
  TableBody,
  Row as TableRow,
  Cell as TableCell,
};
