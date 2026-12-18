"use client";

import { useRef } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export interface RecordField {
  label: string;
  value: React.ReactNode;
}

const WIDTH = { default: "sm:max-w-md data-[side=right]:sm:max-w-md", wide: "sm:max-w-3xl data-[side=right]:sm:max-w-3xl" } as const;

export function RecordSheet({ open, onClose, title, description, fields, children, size = "default" }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  fields: RecordField[];
  children?: React.ReactNode;
  size?: keyof typeof WIDTH;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Sheet open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <SheetContent side="right" initialFocus={titleRef} className={`w-full gap-0 ${WIDTH[size]}`}>
        <SheetHeader className="border-b">
          <SheetTitle ref={titleRef} tabIndex={-1} className="outline-none">{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="flex flex-col gap-6 overflow-y-auto p-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            {fields.map(field => (
              <div key={field.label} className="contents">
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="text-right font-medium">{field.value}</dd>
              </div>
            ))}
          </dl>
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
