import { useEffect, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { registerImportPicker } from '@/app/import-picker';
import {
  ImportError,
  parseImportText,
  summarizeEnvelope,
} from '@/app/io/envelope-migrations';
import { applyImportAction } from '@/app/io/actions';
import { notify } from '@/app/stores/toast';
import type { ExportEnvelope } from '@/app/domain/schemas';
import type { ImportMode } from '@/app/io/import';

export default function ImportExportController() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ExportEnvelope | null>(null);
  const [applying, setApplying] = useState<ImportMode | null>(null);
  const [dialogError, setDialogError] = useState('');

  useEffect(() => {
    return registerImportPicker(() => {
      const input = inputRef.current;
      if (!input) return;
      input.value = '';
      input.click();
    });
  }, []);

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const envelope = parseImportText(text);
      setDialogError('');
      setPreview(envelope);
    } catch (error) {
      const message =
        error instanceof ImportError
          ? error.message
          : 'This file is not a valid workspace export.';
      notify('error', message);
    }
  };

  const apply = async (mode: ImportMode) => {
    if (!preview) return;
    setApplying(mode);
    setDialogError('');
    const result = await applyImportAction(preview, mode);
    setApplying(null);
    if (result.ok) {
      setPreview(null);
    } else {
      setDialogError(result.error ?? 'Import failed; nothing was changed.');
    }
  };

  const summary = preview ? summarizeEnvelope(preview) : null;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Choose workspace export file"
        data-testid="import-file-input"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <Dialog open={preview !== null} onOpenChange={(open) => !open && !applying && setPreview(null)}>
        <DialogContent className="w-[min(94vw,38rem)]" data-testid="import-preview-dialog">
          <DialogHeader>
            <DialogTitle>Import preview</DialogTitle>
            <DialogDescription>
              Review what is in this backup file, then choose how to bring it in.
            </DialogDescription>
          </DialogHeader>
          {summary && preview && (
            <div className="grid gap-3">
              <div className="overflow-auto rounded-md border border-border">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-secondary text-left">
                    <tr>
                      <th className="px-2 py-1.5 font-medium">Space</th>
                      <th className="px-2 py-1.5 text-right font-medium">Boards</th>
                      <th className="px-2 py-1.5 text-right font-medium">Pages</th>
                      <th className="px-2 py-1.5 text-right font-medium">Notes</th>
                      <th className="px-2 py-1.5 text-right font-medium">Cards</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.spaces.map((space, index) => (
                      <tr
                        key={`${space.name}-${index}`}
                        data-testid="import-preview-space"
                        className="border-t border-border"
                      >
                        <td className="max-w-48 truncate px-2 py-1.5 font-medium">{space.name}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{space.boards}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{space.pages}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{space.notes}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{space.cards}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-border bg-secondary/60 font-mono">
                    <tr data-testid="import-preview-totals">
                      <td className="px-2 py-1.5">Total</td>
                      <td className="px-2 py-1.5 text-right">{summary.totals.boards}</td>
                      <td className="px-2 py-1.5 text-right">{summary.totals.pages}</td>
                      <td className="px-2 py-1.5 text-right">{summary.totals.notes}</td>
                      <td className="px-2 py-1.5 text-right">{summary.totals.cards}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ul className="m-0 list-none space-y-1 pl-0 text-xs text-muted-foreground">
                <li>
                  <strong className="text-foreground">Replace workspace:</strong> downloads a safety
                  backup of current data first, then replaces everything.
                </li>
                <li>
                  <strong className="text-foreground">Add as new spaces:</strong> keeps existing data
                  and adds imported spaces with fresh IDs and “ (imported)” on name collisions.
                </li>
              </ul>
              {dialogError && (
                <p role="alert" data-testid="import-dialog-error" className="text-xs text-destructive">
                  {dialogError}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              data-testid="import-cancel"
              disabled={Boolean(applying)}
              onClick={() => {
                setPreview(null);
                setDialogError('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              data-testid="import-add"
              disabled={Boolean(applying)}
              onClick={() => void apply('add')}
            >
              <FileUp className="size-3.5" /> Add as new spaces
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="import-replace"
              disabled={Boolean(applying)}
              onClick={() => void apply('replace')}
            >
              {applying === 'replace' ? 'Replacing…' : 'Replace workspace'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
