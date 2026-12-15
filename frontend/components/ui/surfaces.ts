/*
 * BoardUI surface recipes shared by the Radix-based ui components (select,
 * dropdown, popover, hover card, tooltip, dialog, sheet). The Radix pieces keep
 * their APIs; these strings give them BoardUI's panels, rows and overlay.
 */
export const RADIX_POP_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"

/** Floating panel: menus, select lists, popovers. */
export const POPOVER_SURFACE =
  "rounded-2xl border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown outline-none"

/** One row in a menu or list. */
export const MENU_ROW = "relative flex cursor-pointer select-none items-center gap-2 rounded-2lg px-2 py-1.5 text-body-medium text-text-primary outline-none transition-colors focus:bg-dropdown-item-hover-background data-highlighted:bg-dropdown-item-hover-background data-disabled:pointer-events-none data-disabled:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0"

export const MENU_LABEL = "px-2 py-1.5 text-body-2-medium text-text-secondary"
export const MENU_SEPARATOR = "-mx-1 my-1 h-px bg-border-button-default"

/** Dimmed page behind dialogs and sheets. */
export const OVERLAY =
  "fixed inset-0 z-50 bg-black/40 motion-reduce:animate-none! data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"

/** Dialog and sheet body surface. */
export const DIALOG_SURFACE = "border border-separator-border bg-background-full text-text-primary shadow-xs"

export const DIALOG_TITLE = "text-title-3-medium tracking-tight text-text-primary"
export const DIALOG_DESCRIPTION = "text-body-regular text-text-secondary"

/** Small icon close button for dialogs and sheets. */
export const CLOSE_BUTTON =
  "absolute right-4 top-4 inline-flex size-7 items-center justify-center rounded-lg text-foreground-icon-secondary transition-colors hover:bg-background-primary-hover hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:pointer-events-none"
