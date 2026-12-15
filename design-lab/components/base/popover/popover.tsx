"use client";

import { Children, createContext, isValidElement, useContext, useRef, useState } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";
import {
  Dialog as AriaDialog,
  DialogTrigger as AriaDialogTrigger,
  Heading as AriaHeading,
  OverlayArrow as AriaOverlayArrow,
  Popover as AriaPopover,
  Pressable,
} from "react-aria-components";
import type { DialogRenderProps, PopoverProps as AriaPopoverProps } from "react-aria-components";
import { TOOLTIP_CARETS } from "@/components/base/tooltip/tooltip";
import { useDirection } from "@/components/foundations/direction/direction";
import { cx } from "@/utils/cx";
import { useDismissOnOutsidePress, useTriggerToggle } from "@/utils/use-dismiss-on-outside-press";

interface PopoverContextValue {
  popoverRef: RefObject<HTMLElement | null>;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

export interface PopoverTriggerProps {
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  children: ReactNode;
}

export function PopoverTrigger({ isOpen: controlledOpen, defaultOpen = false, onOpenChange, children }: PopoverTriggerProps) {
  const triggerRef = useRef<HTMLElement>(null);
  const popoverRef = useRef<HTMLElement>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  useDismissOnOutsidePress(isOpen, () => setOpen(false), [triggerRef, popoverRef]);
  const allowOpenChange = useTriggerToggle(isOpen, triggerRef);

  const [trigger, ...rest] = Children.toArray(children);
  return (
    <PopoverContext.Provider value={{ popoverRef }}>
      <AriaDialogTrigger isOpen={isOpen} onOpenChange={(next) => allowOpenChange(next) && setOpen(next)}>
        {isValidElement(trigger) ? (
          <Pressable ref={triggerRef}>{trigger as ReactElement<Record<string, unknown>, string>}</Pressable>
        ) : (
          trigger
        )}
        {rest}
      </AriaDialogTrigger>
    </PopoverContext.Provider>
  );
}

export interface PopoverProps
  extends Pick<AriaPopoverProps, "placement" | "offset" | "crossOffset" | "shouldFlip" | "containerPadding" | "triggerRef" | "isOpen" | "onOpenChange"> {
  showArrow?: boolean;
  "aria-label"?: string;
  className?: string;
  dialogClassName?: string;
  children: ReactNode | ((renderProps: DialogRenderProps) => ReactNode);
}

export function Popover({
  showArrow = false,
  placement = "bottom",
  offset,
  "aria-label": ariaLabel,
  className,
  dialogClassName,
  children,
  ...props
}: PopoverProps) {
  const context = useContext(PopoverContext);
  const direction = useDirection();

  return (
    <AriaPopover
      {...props}
      ref={context?.popoverRef}
      dir={direction}
      // Standalone (triggerRef + isOpen) popovers keep React Aria's own
      // dismissal; inside PopoverTrigger the trigger restores it.
      isNonModal={context != null}
      placement={placement}
      offset={offset ?? (showArrow ? 10 : 8)}
      className={cx(
        "z-110 w-80 max-w-[calc(100vw-32px)]",
        "rounded-[20px] border border-border-button-default bg-background-primary-default p-1.5 shadow-dropdown",
        "origin-(--trigger-anchor-point) transition-[opacity,scale,filter] duration-150 ease-out",
        "data-[entering]:opacity-0 data-[exiting]:opacity-0",
        "motion-safe:data-[entering]:scale-95 motion-safe:data-[entering]:blur-[2px]",
        "motion-safe:data-[exiting]:scale-95 motion-safe:data-[exiting]:blur-[2px]",
        className,
      )}
    >
      {showArrow ? (
        <AriaOverlayArrow>
          {({ placement: side }) => {
            const caret = TOOLTIP_CARETS[side as keyof typeof TOOLTIP_CARETS] ?? TOOLTIP_CARETS.top;
            return (
              <svg
                width={caret.width}
                height={caret.height}
                viewBox={`0 0 ${caret.width} ${caret.height}`}
                className="block overflow-visible fill-background-primary-default stroke-border-button-default"
                style={{ filter: `drop-shadow(${caret.shadow} rgb(0 0 0 / 0.05))` }}
              >
                <path d={caret.path} />
              </svg>
            );
          }}
        </AriaOverlayArrow>
      ) : null}
      <AriaDialog aria-label={ariaLabel} className={cx("flex flex-col gap-3 p-2.5 outline-none", dialogClassName)}>
        {children}
      </AriaDialog>
    </AriaPopover>
  );
}

export interface PopoverHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  className?: string;
}

export function PopoverHeader({ title, description, className }: PopoverHeaderProps) {
  return (
    <div className={cx("flex flex-col gap-0.5", className)}>
      <AriaHeading slot="title" className="text-body-medium text-text-primary">
        {title}
      </AriaHeading>
      {description ? <p className="text-body-2-regular text-text-secondary">{description}</p> : null}
    </div>
  );
}

export function PopoverFooter({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("flex items-center justify-end gap-2", className)}>{children}</div>;
}
