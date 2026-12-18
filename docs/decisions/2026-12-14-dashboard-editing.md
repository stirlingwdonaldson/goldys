# Dashboard editing: autosave, revisions and new-block defaults

Custom dashboards edit like a document: changes save on their own, blocks are dragged
into place and resized from their edge, and new blocks go where the person asked for them.

- **Autosave folds into one revision per editing stretch.** The editor saves about 1.5s
  after the last change with `PUT /api/dashboards/{id}?autosave=true`. An autosave replaces
  the latest revision instead of adding one when that revision is the dashboard's current
  one, was written by the same person, is not the creation revision, and is less than 10
  minutes old. Otherwise it writes a new revision as before. A save without the flag ("Save
  version", Ctrl+S, the AI draft tool and the API) always writes its own revision, so a
  person can keep a point to return to. Without this, saving every pause in typing would
  bury revision history.
- **An autosave can overwrite a restore revision.** Editing within 10 minutes of restoring
  folds those edits into the restore revision. The revision that was restored from is
  unchanged, so nothing is lost. Recording the kind of each revision would need a new
  column, which is not justified yet.
- **A failed autosave is not retried until the edits change.** The error stays on screen
  with "Retry save", so a rejected save never loops. Leaving the editor saves first instead
  of asking, and still asks when the dashboard can't be saved.
- **Undo is local to the editing session.** Undo and redo step through this session's edits.
  Quick bursts such as typing count as one step. Loading or restoring a revision clears the
  history. Revision history stays the way back across sessions.
- **New metric blocks use the dashboard's dates, else the last 7 days in the browser's
  date.** The frontend has no venue clock, and the owners and managers using it are at the
  venue. The range can be seen and changed in the block's settings. Dashboard date
  variables, when built, should replace this with ranges relative to the venue's date.
- **Every catalogue metric can be added; locked ones are shown, not hidden.** A metric the
  viewer cannot read appears in the block picker marked "No access" and cannot be chosen.
- **Reordering has a keyboard path.** Pointer dragging uses the block handle; the same
  handle's menu keeps "Move up" and "Move down". The width handle is a slider: arrow keys
  change the width by one of 12 columns, Home and End jump to the narrowest (3) and full
  width.
