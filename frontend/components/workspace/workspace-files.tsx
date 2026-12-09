"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { WorkspaceApi, WorkspaceFile } from "@/lib/api/workspace";
import { Plus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/states/inline-error";

function useFileAction(jobId?: string) {
  const client = useQueryClient();
  return useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), retry: false,
    onSettled: () => client.invalidateQueries({ queryKey: ["workspace", "files", jobId] }) });
}

function WorkspaceFiles({ api, jobId, action }: { api: WorkspaceApi; jobId: string; action: ReturnType<typeof useFileAction> }) {
  const files = useQuery({ queryKey: ["workspace", "files", jobId], queryFn: ({ signal }) => api.listWorkspaceFiles(jobId, { signal }), staleTime: 0, refetchOnMount: "always", refetchInterval: 10000, retry: false });
  const download = (file: WorkspaceFile) => action.mutate(async () => {
    const url = await api.workspaceFileDownloadUrl(jobId, file.id);
    const link = document.createElement("a"); link.href = url; link.download = file.name; link.rel = "noopener"; link.click();
  });
  return <section className="space-y-3" aria-label="Private investigation files">
    <h3 className="text-sm font-medium">Attachments & files</h3>
    <p className="text-xs text-muted-foreground">Up to five files, 25 MB each and 100 MB total. Files expire after 30 days unless kept. Upload, then ask a follow-up to analyse the file. Original uploads are untrusted; extraction may be partial.</p>
    {files.error ? <InlineError>Files are unavailable or access has changed. Saved filenames are hidden.</InlineError> : !files.isFetchedAfterMount ? <p role="status">Checking file access…</p> : <>
      <label className="block text-sm">Upload a file<input className="mt-2 block w-full text-xs" type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.csv,.tsv,.txt" disabled={action.isPending} onChange={event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
        if (file) action.mutate(() => api.uploadWorkspaceFile(jobId, file));
      }} /></label>
      {(files.data ?? []).map(file => <div key={file.id} className="space-y-1 rounded-md border p-3 text-sm">
        <p className="break-all font-medium">{file.name}</p>
        <p className="text-xs tabular-nums text-muted-foreground">{file.kind === "UPLOAD" ? "Original upload" : "Generated artifact"} · {Math.ceil(file.byteLength / 1024)} KB · {!file.available ? "Expired or deleted" : file.kept ? "Kept" : `Expires ${new Date(file.expiresAt).toLocaleDateString("en-AU")}`}</p>
        {file.available ? <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => download(file)}>Download</Button>
          <Button size="sm" variant="ghost" disabled={action.isPending} onClick={() => action.mutate(() => api.keepWorkspaceFile(jobId, file.id, !file.kept))}>{file.kept ? "Allow expiry" : "Keep"}</Button>
          <Button size="sm" variant="ghost" disabled={action.isPending} onClick={() => { if (window.confirm(`Delete ${file.name}? This removes its stored bytes.`)) action.mutate(() => api.deleteWorkspaceFile(jobId, file.id)); }}>Delete</Button>
        </div> : null}
      </div>)}
    </>}
    {action.isPending ? <p role="status" className="text-sm text-status-info">Updating files…</p> : null}
    {action.error ? <InlineError>{action.error.message}</InlineError> : null}
  </section>;
}

export function WorkspaceAttachments({ api, jobId, disabled }: { api: WorkspaceApi; jobId?: string; disabled: boolean }) {
  // Keep mutation feedback alive when the popover closes during an upload.
  const action = useFileAction(jobId);
  let content;
  if (process.env.NEXT_PUBLIC_WORKSPACE_FILES_ENABLED === "false") content = <p className="text-sm text-muted-foreground">Attachments are unavailable in this environment.</p>;
  else if (!jobId) content = <p className="text-sm text-muted-foreground">Send your first question to start an investigation, then add files here and ask a follow-up.</p>;
  else content = <WorkspaceFiles api={api} jobId={jobId} action={action} />;
  return <Popover>
    <PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full" aria-label="Add attachments" disabled={disabled}><Plus aria-hidden="true" /></Button></PopoverTrigger>
    <PopoverContent align="start" side="top" className="max-h-96 w-80 max-w-full overflow-y-auto">{content}</PopoverContent>
  </Popover>;
}
