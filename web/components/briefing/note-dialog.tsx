"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

export function NoteDialog({ open, onOpenChange, subject, initialNote = "", onSave }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: string;
  initialNote?: string;
  onSave: (note: string) => void;
}) {
  const [note, setNote] = useState(initialNote);
  return (
    <Dialog open={open} onOpenChange={next => { if (next) setNote(initialNote); onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a note</DialogTitle>
          <DialogDescription>{subject}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={event => {
          event.preventDefault();
          onSave(note.trim());
          onOpenChange(false);
        }}>
          <Field>
            <FieldLabel htmlFor="week-note">Note</FieldLabel>
            <Textarea id="week-note" value={note} onChange={event => setNote(event.target.value)} rows={4} autoFocus />
            <FieldDescription>Kept against the week and included in the report.</FieldDescription>
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancel</DialogClose>
            <Button type="submit" disabled={!note.trim()}>Save note</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
