import { useMemo, useState } from 'react';
import { FilePlus2, Pin, PinOff, Tag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useWorkspaceStore } from '@/app/stores';
import DocumentPane from '@/components/editor/DocumentPane';
import { docDisplayTitle } from '@/app/domain/text';
import type { Doc } from '@/app/domain/schemas';

export default function NotesTab() {
  const docs = useWorkspaceStore((state) => state.docs);
  const selectedNoteId = useWorkspaceStore((state) => state.selectedNoteId);
  const setSelectedNote = useWorkspaceStore((state) => state.setSelectedNote);
  const createDoc = useWorkspaceStore((state) => state.createDoc);
  const updateDoc = useWorkspaceStore((state) => state.updateDoc);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('all');
  const [tagDraft, setTagDraft] = useState('');
  const focusNoteId = useWorkspaceStore((state) => state.focusNoteId);
  const setFocusNote = useWorkspaceStore((state) => state.setFocusNote);

  const notes = useMemo(
    () =>
      docs
        .filter((doc) => doc.collection === 'note')
        .sort(
          (a, b) =>
            Number(b.pinned) - Number(a.pinned) ||
            b.updatedAt - a.updatedAt ||
            b.createdAt - a.createdAt,
        ),
    [docs],
  );
  const allTags = useMemo(
    () => [...new Set(notes.flatMap((note) => note.tags))].sort((a, b) => a.localeCompare(b)),
    [notes],
  );
  const query = search.trim().toLowerCase();
  const visibleNotes = useMemo(
    () =>
      notes.filter((note) => {
        if (tagFilter !== 'all' && !note.tags.includes(tagFilter)) return false;
        if (!query) return true;
        const haystack = `${note.title} ${note.bodyMd}`.toLowerCase();
        return haystack.includes(query);
      }),
    [notes, tagFilter, query],
  );
  const selectedNote: Doc | null =
    visibleNotes.find((note) => note.id === selectedNoteId) ?? visibleNotes[0] ?? null;

  const createNote = async () => {
    const doc = await createDoc({ collection: 'note' });
    setSelectedNote(doc.id);
    setFocusNote(doc.id);
    setSearch('');
    setTagFilter('all');
  };

  const addTag = async (note: Doc) => {
    const tags = tagDraft
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (tags.length === 0) return;
    const next = [...new Set([...note.tags, ...tags])];
    setTagDraft('');
    await updateDoc(note.id, { tags: next });
  };

  const removeTag = async (note: Doc, tag: string) => {
    await updateDoc(note.id, { tags: note.tags.filter((entry) => entry !== tag) });
  };

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row" data-testid="notes-view">
      <aside className="flex w-full shrink-0 flex-col border-b border-border md:w-72 md:border-r md:border-b-0">
        <div className="flex flex-col gap-2 border-b border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-sm font-semibold">Notes</h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="new-note"
              onClick={() => void createNote()}
            >
              <FilePlus2 className="size-3.5" /> New note
            </Button>
          </div>
          <Input
            type="search"
            aria-label="Search notes"
            placeholder="Search notes…"
            data-testid="notes-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            aria-label="Filter by tag"
            data-testid="notes-tag-filter"
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
          >
            <option value="all">All tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </Select>
        </div>
        <nav aria-label="Notes list" className="min-h-0 flex-1 overflow-auto p-2">
          {visibleNotes.length === 0 ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">
              {notes.length === 0
                ? 'No notes yet. Notes are quick captures you can search, tag, and pin.'
                : 'No notes match the current filter.'}
            </p>
          ) : (
            <ul className="m-0 list-none space-y-1 p-0" data-testid="notes-list">
              {visibleNotes.map((note) => {
                const isSelected = selectedNote?.id === note.id;
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      data-testid={`note-item-${note.id}`}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => setSelectedNote(note.id)}
                      className={`flex w-full flex-col gap-1 rounded-sm px-2 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none ${
                        isSelected ? 'bg-space-soft' : 'hover:bg-accent'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        {note.pinned && <Pin className="size-3 text-space" aria-label="Pinned" />}
                        <span className="truncate text-sm font-medium">
                          {docDisplayTitle(note)}
                        </span>
                      </span>
                      {note.bodyMd.trim() && (
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          {note.bodyMd}
                        </span>
                      )}
                      {note.tags.length > 0 && (
                        <span className="flex flex-wrap gap-1">
                          {note.tags.map((tag) => (
                            <Badge key={tag}>{tag}</Badge>
                          ))}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>
      </aside>

      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        {selectedNote ? (
          <DocumentPane
            key={selectedNote.id}
            doc={selectedNote}
            autoFocusEditor={focusNoteId === selectedNote.id}
            extraActions={
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={selectedNote.pinned ? 'secondary' : 'ghost'}
                  data-testid="toggle-pin"
                  onClick={() =>
                    void updateDoc(selectedNote.id, { pinned: !selectedNote.pinned })
                  }
                >
                  {selectedNote.pinned ? (
                    <>
                      <PinOff className="size-3.5" /> Unpin
                    </>
                  ) : (
                    <>
                      <Pin className="size-3.5" /> Pin
                    </>
                  )}
                </Button>
              </>
            }
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="font-serif text-lg">No note selected</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Choose a note on the left or create a new one to capture a quick thought.
            </p>
            <Button type="button" onClick={() => void createNote()}>
              <FilePlus2 className="size-4" /> New note
            </Button>
          </div>
        )}
        {selectedNote && (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 pb-6">
            <div className="flex flex-wrap items-center gap-2" data-testid="note-tags">
              <Tag className="size-3.5 text-muted-foreground" aria-hidden />
              {selectedNote.tags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1">
                  <Badge>{tag}</Badge>
                  <button
                    type="button"
                    aria-label={`Remove tag ${tag}`}
                    className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                    onClick={() => void removeTag(selectedNote, tag)}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <Input
                aria-label="Add tags"
                data-testid="tag-input"
                placeholder="Add tag, press Enter"
                value={tagDraft}
                onChange={(event) => setTagDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void addTag(selectedNote);
                  }
                }}
                className="h-7 w-44 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                data-testid="add-tag"
                onClick={() => void addTag(selectedNote)}
              >
                Add tag
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
