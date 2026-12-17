"use client";

import { RiKeyLine, RiPencilLine, RiUserAddLine, RiUserForbidLine, RiUserFollowLine } from "@remixicon/react";
import { useState } from "react";
import { ActionMenu, type MenuAction } from "@/components/controls/action-menu";
import { DataTable, type Column } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MIN_PASSWORD_LENGTH } from "@/lib/account/password";
import type { ManagedUser } from "@/lib/api/types";

type Editing = { kind: "create" } | { kind: "rename" | "reset" | "deactivate" | "reactivate"; user: ManagedUser } | null;

const ACTION = "/settings/users/save";

function TemporaryPassword() {
  return (
    <Field>
      <FieldLabel htmlFor="user-password">Temporary password</FieldLabel>
      <Input id="user-password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
      <FieldDescription>They choose their own at next sign-in.</FieldDescription>
    </Field>
  );
}

function UserDialog({ editing, onClose }: { editing: NonNullable<Editing>; onClose: () => void }) {
  const user = editing.kind === "create" ? null : editing.user;
  const title = { create: "Add user", rename: "Rename", reset: "Reset password", deactivate: "Deactivate", reactivate: "Reactivate" }[editing.kind];
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {user ? <DialogDescription>{user.email}</DialogDescription> : null}
        </DialogHeader>
        <form method="post" action={ACTION} className="flex flex-col gap-4">
          <input type="hidden" name="intent" value={editing.kind} />
          {user ? <input type="hidden" name="id" value={user.id} /> : null}
          <FieldGroup>
            {editing.kind === "create" || editing.kind === "rename" ? (
              <Field>
                <FieldLabel htmlFor="user-name">Name</FieldLabel>
                <Input id="user-name" name="displayName" defaultValue={user?.displayName} required autoFocus />
              </Field>
            ) : null}
            {editing.kind === "create" ? (
              <Field>
                <FieldLabel htmlFor="user-email">Email</FieldLabel>
                <Input id="user-email" name="email" type="email" autoComplete="off" required />
              </Field>
            ) : null}
            {editing.kind === "create" || editing.kind === "reset" ? <TemporaryPassword /> : null}
            {editing.kind === "deactivate" ? <p className="text-sm">They&apos;re signed out and can&apos;t sign in until reactivated.</p> : null}
            {editing.kind === "reactivate" ? <p className="text-sm">They can sign in again with their existing password.</p> : null}
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancel</DialogClose>
            <Button type="submit" variant={editing.kind === "deactivate" ? "destructive" : "default"}>{title}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddUserButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}><RiUserAddLine data-icon="inline-start" />Add user</Button>
      {open ? <UserDialog editing={{ kind: "create" }} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function UsersTable({ users }: { users: ManagedUser[] }) {
  const [editing, setEditing] = useState<Editing>(null);
  const actions = (user: ManagedUser): MenuAction[] => [
    { label: "Rename", icon: RiPencilLine, onSelect: () => setEditing({ kind: "rename", user }) },
    { label: "Reset password", icon: RiKeyLine, onSelect: () => setEditing({ kind: "reset", user }) },
    ...(user.self ? [] : [user.active
      ? { label: "Deactivate", icon: RiUserForbidLine, destructive: true, onSelect: () => setEditing({ kind: "deactivate", user }) }
      : { label: "Reactivate", icon: RiUserFollowLine, onSelect: () => setEditing({ kind: "reactivate", user }) }]),
  ];
  const columns: Column<ManagedUser>[] = [
    {
      id: "name", header: "Name", value: user => user.displayName,
      cell: user => <>{user.displayName}{user.self ? <span className="ml-2 text-xs text-muted-foreground">You</span> : null}</>,
    },
    { id: "email", header: "Email", value: user => user.email },
    {
      id: "status", header: "Status", value: user => (user.active ? 0 : 1),
      cell: user => (user.active ? "Active" : <span className="text-muted-foreground">Deactivated</span>),
    },
    {
      id: "actions", header: "", value: () => null, sortable: false,
      cell: user => <div className="flex justify-end"><ActionMenu label={`Actions for ${user.displayName}`} actions={actions(user)} /></div>,
    },
  ];
  return (
    <>
      <DataTable columns={columns} rows={users} rowKey={user => user.id} caption="Users" initialSort={{ column: "status", direction: "asc" }} />
      {editing ? <UserDialog editing={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
