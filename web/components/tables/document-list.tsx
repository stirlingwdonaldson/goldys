import { RiDownloadLine, RiExternalLinkLine, RiFilePdf2Line, RiFileWarningLine } from "@remixicon/react";
import { EmptyState } from "@/components/states/empty-state";
import { LoadError } from "@/components/states/load-error";
import { PermissionDenied } from "@/components/states/permission-denied";
import { buttonVariants } from "@/components/ui/button";

export interface DocumentLink {
  id: string;
  name: string;
  detail?: string;
  openHref: string;
  downloadHref: string;
}

export type DocumentListState =
  | { kind: "ok"; documents: DocumentLink[] }
  | { kind: "missing"; reason: string }
  | { kind: "denied"; what: string }
  | { kind: "error"; what: string };

export function DocumentList({ title, state }: { title: string; state: DocumentListState }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {state.kind === "denied" ? <PermissionDenied what={state.what} className="items-start p-0 text-left" />
        : state.kind === "error" ? <LoadError what={state.what} className="items-start p-0 text-left" />
        : state.kind === "missing" ? <EmptyState message={state.reason} icon={RiFileWarningLine} className="items-start p-0 text-left" />
        : (
          <ul className="flex flex-col divide-y text-sm">
            {state.documents.map(document => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <RiFilePdf2Line aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block break-all">{document.name}</span>
                    {document.detail ? <span className="block text-xs text-muted-foreground">{document.detail}</span> : null}
                  </span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <a href={document.openHref} target="_blank" rel="noreferrer" aria-label={`Open ${document.name} in a new tab`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}>
                    <RiExternalLinkLine data-icon="inline-start" />
                    Open
                  </a>
                  <a href={document.downloadHref} download aria-label={`Download ${document.name}`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}>
                    <RiDownloadLine data-icon="inline-start" />
                    Download
                  </a>
                </span>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
