"use client";

import { Calendar as AriaCalendar, RangeCalendar as AriaRangeCalendar } from "react-aria-components";
import type {
  CalendarProps as AriaCalendarProps,
  DateValue,
  RangeCalendarProps as AriaRangeCalendarProps,
} from "react-aria-components";
import { MonthPanel } from "@/components/base/date-picker/shared";
import { cx } from "@/utils/cx";

export interface DateCalendarProps<T extends DateValue> extends Omit<AriaCalendarProps<T>, "className" | "children" | "visibleDuration"> {
  showToday?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function DateCalendar<T extends DateValue>({ showToday = true, fullWidth = false, className, ...props }: DateCalendarProps<T>) {
  return (
    <AriaCalendar {...props} className={cx(fullWidth ? "flex w-full outline-none" : "inline-flex outline-none", className)}>
      <MonthPanel offset={0} showPrev showNext showToday={showToday} fullWidth={fullWidth} />
    </AriaCalendar>
  );
}

export interface DateRangeCalendarProps<T extends DateValue>
  extends Omit<AriaRangeCalendarProps<T>, "className" | "children" | "visibleDuration"> {
  visibleMonths?: 1 | 2;
  showToday?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function DateRangeCalendar<T extends DateValue>({
  visibleMonths = 2,
  showToday = true,
  fullWidth = false,
  className,
  ...props
}: DateRangeCalendarProps<T>) {
  return (
    <AriaRangeCalendar
      {...props}
      visibleDuration={{ months: visibleMonths }}
      className={cx(fullWidth ? "flex w-full outline-none" : "inline-flex outline-none", className)}
    >
      <div className={cx("flex flex-wrap justify-center gap-2", fullWidth && "w-full")}>
        {visibleMonths === 2 ? (
          <>
            <MonthPanel offset={0} showPrev showToday={showToday} fullWidth={fullWidth} />
            <MonthPanel offset={1} showNext showToday={showToday} fullWidth={fullWidth} />
          </>
        ) : (
          <MonthPanel offset={0} showPrev showNext showToday={showToday} fullWidth={fullWidth} />
        )}
      </div>
    </AriaRangeCalendar>
  );
}
