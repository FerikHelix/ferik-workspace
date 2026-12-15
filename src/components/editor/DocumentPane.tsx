import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ArrowRightLeft, Check, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useWorkspaceStore } from '@/app/stores';
import { docDisplayTitle, deriveTitle } from '@/app/domain/text';
import type { Doc } from '@/app/domain/schemas';

const MarkdownEditor = lazy(() => import('./MarkdownEditor'));

export interface DocumentPaneProps {
  doc: Doc;
  showTitleInput?: boolean;
  extraActions?: React.ReactNode;
  autoFocusEditor?: boolean;
}

export default function DocumentPane({
  doc,
  showTitleInput = false,
  extraActions,
  autoFocusEditor = false,
}: DocumentPaneProps) {
  const updateDoc = useWorkspaceStore((state) => state.updateDoc);
  const moveDocToCollection = useWorkspaceStore((state) => state.moveDocToCollection);
  const [titleDraft, setTitleDraft] = useState(doc.title);
  const [savedState, setSavedState] = useState<'saved' | 'saving'>('saved');
  const draftRef = useRef(doc.bodyMd);
  const lastSavedRef = useRef(doc.bodyMd);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const docIdRef = useRef(doc.id);
  docIdRef.current = doc.id;

  const persist = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const value = draftRef.current;
    if (value === lastSavedRef.current) {
      setSavedState('saved');
      return;
    }
    lastSavedRef.current = value;
    setSavedState('saving');
    try {
      await updateDoc(docIdRef.current, { bodyMd: value });
    } finally {
      setSavedState('saved');
    }
  }, [updateDoc]);

  const schedule = useCallback(
    (value: string) => {
      draftRef.current = value;
      setSavedState('saving');
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void persist();
      }, 400);
    },
    [persist],
  );

  const flush = useCallback(() => {
    void persist();
  }, [persist]);

  useEffect(() => {
    const onPageHide = () => {
      void persist();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void persist();
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
      // Flush pending edits when switching documents or unmounting.
      void persist();
    };
  }, [persist]);

  const saveTitle = async () => {
    const next = titleDraft.trim();
    if (next === doc.title) return;
    await updateDoc(doc.id, { title: next });
  };

  const targetCollection = doc.collection === 'page' ? 'note' : 'page';
  const moveLabel = doc.collection === 'page' ? 'Move to Notes' : 'Move to Pages';
  const titleForDisplay = showTitleInput ? doc.title : docDisplayTitle(doc);

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-5" data-testid="document-pane">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {showTitleInput ? (
            <Input
              aria-label="Page title"
              data-testid="page-title-input"
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={() => void saveTitle()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
              placeholder="Untitled page"
              className="h-10 border-transparent bg-transparent px-0 font-serif text-2xl focus-visible:border-input focus-visible:px-2"
            />
          ) : (
            <h2 className="font-serif text-2xl leading-tight tracking-tight break-words" data-testid="note-heading">
              {titleForDisplay}
            </h2>
          )}
          {!showTitleInput && !doc.title.trim() && (
            <p className="font-mono text-[11px] text-muted-foreground">
              Title comes from the first line
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {extraActions}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            data-testid="move-doc-button"
            onClick={() => void moveDocToCollection(doc.id, targetCollection)}
          >
            <ArrowRightLeft className="size-3.5" /> {moveLabel}
          </Button>
        </div>
      </header>

      {doc.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {doc.tags.map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
        </div>
      )}

      {!showTitleInput && (
        <span className="sr-only">Preview title: {deriveTitle(doc.bodyMd, 'Untitled')}</span>
      )}

      <Suspense
        fallback={
          <div className="rounded-md border border-border p-4 text-sm text-muted-foreground">
            Loading editor…
          </div>
        }
      >
        <MarkdownEditor
          initialMarkdown={doc.bodyMd}
          onChange={schedule}
          onBlur={flush}
          autoFocus={autoFocusEditor}
        />
      </Suspense>

      <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground" data-testid="doc-save-status">
        {savedState === 'saved' ? (
          <>
            <Check className="size-3" /> Saved
          </>
        ) : (
          <>
            <LoaderCircle className="size-3 animate-spin" /> Saving…
          </>
        )}
      </div>
    </section>
  );
}
