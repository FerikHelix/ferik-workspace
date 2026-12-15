import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useUiStore } from '@/app/stores/ui';
import { appRepo, useWorkspaceStore } from '@/app/stores';
import { exportWorkspaceAction } from '@/app/io/actions';
import { ACCENTS, type Accent } from '@/app/domain/schemas';
import { SPACE_PRESETS, type SpacePresetId } from '@/app/domain/presets';
import type { SpaceCounts } from '@/app/db/repositories';
import { cn } from '@/lib/utils';

function SpaceFormDialog() {
  const dialog = useUiStore((state) => state.spaceDialog);
  const close = useUiStore((state) => state.closeSpaceDialog);
  const createSpace = useWorkspaceStore((state) => state.createSpace);
  const updateSpace = useWorkspaceStore((state) => state.updateSpace);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState<Accent>('clay');
  const [preset, setPreset] = useState<SpacePresetId>('blank');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dialog) return;
    if (dialog.mode === 'edit') {
      setName(dialog.space.name);
      setDescription(dialog.space.description);
      setAccent(dialog.space.accent);
    } else {
      setName('');
      setDescription('');
      setAccent('clay');
      setPreset('blank');
    }
    setError('');
    setSaving(false);
  }, [dialog]);

  const submit = async () => {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    setSaving(true);
    try {
      if (dialog?.mode === 'edit') {
        await updateSpace(dialog.space.id, { name, description, accent });
      } else {
        await createSpace({ name, description, accent, preset });
      }
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save space');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={dialog !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent data-testid="space-dialog">
        <DialogHeader>
          <DialogTitle>{dialog?.mode === 'edit' ? 'Edit space' : 'New space'}</DialogTitle>
          <DialogDescription>
            A space is a separate project container. Each space keeps its own boards, pages,
            notes, and timer, and the Tools list below Spaces always shows the active space&apos;s
            tools.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="grid gap-1">
            <Label htmlFor="space-name">Name</Label>
            <Input
              id="space-name"
              data-testid="space-name-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Personal"
              autoFocus
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="space-description">Description</Label>
            <Textarea
              id="space-description"
              data-testid="space-description-input"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What lives in this space?"
              className="min-h-16"
            />
          </div>
          <div className="grid gap-1">
            <Label>Accent</Label>
            <div role="group" aria-label="Space accent" className="flex flex-wrap gap-1.5">
              {ACCENTS.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  data-accent={entry}
                  aria-label={`Accent: ${entry}`}
                  aria-pressed={accent === entry}
                  data-testid={`space-accent-${entry}`}
                  onClick={() => setAccent(entry)}
                  className={cn(
                    'size-7 rounded-md border-2 bg-space transition-transform focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none',
                    accent === entry
                      ? 'scale-110 border-foreground'
                      : 'border-transparent hover:scale-105',
                  )}
                />
              ))}
            </div>
          </div>
          {dialog?.mode !== 'edit' && (
            <fieldset className="grid gap-1.5 border-0 p-0">
              <legend className="mb-1 text-sm font-medium">Start from</legend>
              <div className="grid max-h-64 gap-1.5 overflow-auto pr-0.5" data-testid="preset-list">
                {SPACE_PRESETS.map((entry) => {
                  const selected = preset === entry.id;
                  return (
                    <label
                      key={entry.id}
                      className={cn(
                        'flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-2 transition-colors duration-150',
                        selected
                          ? 'border-foreground bg-secondary'
                          : 'border-border hover:bg-accent',
                      )}
                    >
                      <input
                        type="radio"
                        name="space-preset"
                        value={entry.id}
                        checked={selected}
                        onChange={() => setPreset(entry.id)}
                        data-testid={`preset-${entry.id}`}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-sm font-medium">
                          {entry.name}
                          {entry.id === 'blank' && (
                            <span className="font-mono text-[10px] text-muted-foreground">
                              DEFAULT
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {entry.description}
                        </span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          {entry.preview.join(' · ')}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {error && (
            <p role="alert" data-testid="space-form-error" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" data-testid="space-save" disabled={saving}>
              {dialog?.mode === 'edit' ? 'Save space' : 'Create space'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteSpaceDialog() {
  const target = useUiStore((state) => state.deleteSpaceTarget);
  const close = useUiStore((state) => state.closeDeleteSpace);
  const spaces = useWorkspaceStore((state) => state.spaces);
  const deleteSpace = useWorkspaceStore((state) => state.deleteSpace);
  const [counts, setCounts] = useState<SpaceCounts | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const isLastSpace = spaces.length <= 1;

  useEffect(() => {
    let cancelled = false;
    if (!target) {
      setCounts(null);
      setError('');
      return;
    }
    setError('');
    void appRepo.spaceCounts(target.id).then((result) => {
      if (!cancelled) setCounts(result);
    });
    return () => {
      cancelled = true;
    };
  }, [target]);

  const confirmDelete = async () => {
    if (!target) return;
    if (isLastSpace) {
      setError('At least one space must exist. Create another space before deleting this one.');
      return;
    }
    try {
      await deleteSpace(target.id);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete space');
    }
  };

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent data-testid="delete-space-dialog">
        <DialogHeader>
          <DialogTitle>Delete space?</DialogTitle>
          <DialogDescription>
            {target ? (
              <>
                Deleting <strong>{target.name}</strong> removes everything it owns. Export it first
                if you want a backup.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        {counts && (
          <ul className="m-0 grid grid-cols-2 gap-1.5 rounded-md border border-border bg-secondary p-3 text-xs list-none" data-testid="space-delete-counts">
            <li>Boards: {counts.boards}</li>
            <li>Pages: {counts.pages}</li>
            <li>Notes: {counts.notes}</li>
            <li>Cards: {counts.cards}</li>
            <li className="col-span-2">Timer history entries: {counts.logs}</li>
          </ul>
        )}
        {isLastSpace && (
          <p role="alert" data-testid="last-space-warning" className="text-xs text-destructive">
            At least one space must exist, so the last remaining space cannot be deleted.
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="mr-auto"
            data-testid="export-space-first"
            disabled={exporting || !target}
            onClick={async () => {
              if (!target) return;
              setExporting(true);
              await exportWorkspaceAction(target.id);
              setExporting(false);
            }}
          >
            <Download className="size-3.5" /> Export this space first
          </Button>
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            data-testid="confirm-delete-space"
            disabled={isLastSpace}
            onClick={() => void confirmDelete()}
          >
            Delete space
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SpaceDialogs() {
  return (
    <>
      <SpaceFormDialog />
      <DeleteSpaceDialog />
    </>
  );
}
