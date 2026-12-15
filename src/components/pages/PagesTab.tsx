import { useMemo, useState } from 'react';
import { ChevronRight, FilePlus2, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useWorkspaceStore } from '@/app/stores';
import DocumentPane from '@/components/editor/DocumentPane';
import {
  buildPageTree,
  descendantIds,
  pageAncestors,
  siblingPageIds,
  type PageNode,
} from '@/app/domain/page-tree';
import { docDisplayTitle } from '@/app/domain/text';
import type { Doc } from '@/app/domain/schemas';

function PageTreeItem({
  node,
  depth,
  activeId,
  onSelect,
  onCreateChild,
  onMove,
  onRequestDelete,
}: {
  node: PageNode;
  depth: number;
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreateChild: (parentId: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRequestDelete: (doc: Doc) => void;
}) {
  const { doc, children } = node;
  const title = docDisplayTitle(doc);
  return (
    <li>
      <div
        className="group flex items-center gap-1 rounded-sm pr-1"
        style={{ paddingLeft: `${depth * 12}px` }}
      >
        <button
          type="button"
          data-testid={`page-node-${doc.id}`}
          aria-current={activeId === doc.id ? 'page' : undefined}
          onClick={() => onSelect(doc.id)}
          className={`min-w-0 flex-1 truncate rounded-sm px-2 py-1.5 text-left text-sm focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none ${
            activeId === doc.id
              ? 'bg-space-soft font-medium text-foreground'
              : 'text-foreground/85 hover:bg-accent'
          }`}
        >
          {title}
        </button>
        <button
          type="button"
          title="Add child page"
          aria-label={`Add child page under ${title}`}
          data-testid={`page-add-child-${doc.id}`}
          onClick={() => onCreateChild(doc.id)}
          className="rounded-sm p-1 text-muted-foreground opacity-70 hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <Plus className="size-3.5" />
        </button>
        <div className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            title="Move up"
            aria-label={`Move ${title} up`}
            onClick={() => onMove(doc.id, -1)}
            className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            <ArrowUp className="size-3" />
          </button>
          <button
            type="button"
            title="Move down"
            aria-label={`Move ${title} down`}
            onClick={() => onMove(doc.id, 1)}
            className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            <ArrowDown className="size-3" />
          </button>
          <button
            type="button"
            title="Delete page"
            aria-label={`Delete page ${title}`}
            data-testid={`page-delete-${doc.id}`}
            onClick={() => onRequestDelete(doc)}
            className="rounded-sm p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
      </div>
      {children.length > 0 && (
        <ul className="m-0 list-none p-0">
          {children.map((child) => (
            <PageTreeItem
              key={child.doc.id}
              node={child}
              depth={depth + 1}
              activeId={activeId}
              onSelect={onSelect}
              onCreateChild={onCreateChild}
              onMove={onMove}
              onRequestDelete={onRequestDelete}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function PagesTab() {
  const docs = useWorkspaceStore((state) => state.docs);
  const activePageId = useWorkspaceStore((state) => state.activePageId);
  const createDoc = useWorkspaceStore((state) => state.createDoc);
  const deleteDoc = useWorkspaceStore((state) => state.deleteDoc);
  const reorderPage = useWorkspaceStore((state) => state.reorderPage);
  const setActivePage = useWorkspaceStore((state) => state.setActivePage);
  const setActiveTool = useWorkspaceStore((state) => state.setActiveTool);
  const [deleteTarget, setDeleteTarget] = useState<Doc | null>(null);

  const tree = useMemo(() => buildPageTree(docs), [docs]);
  const activeDoc = docs.find(
    (doc) => doc.id === activePageId && doc.collection === 'page',
  );
  const ancestors = activeDoc ? pageAncestors(docs, activeDoc.id) : [];
  const descendants = deleteTarget ? descendantIds(docs, deleteTarget.id) : [];
  const siblings = deleteTarget ? siblingPageIds(docs, deleteTarget.id) : [];

  const createPage = async (parentId: string | null = null) => {
    const doc = await createDoc({ collection: 'page', parentId });
    await setActivePage(doc.id);
    await setActiveTool('pages');
  };

  const selectPage = async (id: string) => {
    await setActivePage(id);
  };

  const movePage = async (id: string, direction: -1 | 1) => {
    const ids = siblingPageIds(docs, id);
    const index = ids.indexOf(id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    await reorderPage(id, target);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteDoc(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row" data-testid="pages-view">
      <aside className="flex w-full shrink-0 flex-col border-b border-border md:w-64 md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <h2 className="font-serif text-sm font-semibold">Pages</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="new-page"
            onClick={() => void createPage(null)}
          >
            <FilePlus2 className="size-3.5" /> New page
          </Button>
        </div>
        <nav aria-label="Page tree" className="min-h-0 flex-1 overflow-auto p-2">
          {tree.length === 0 ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">
              No pages yet. Pages are for longer docs you can nest and organize — create one to
              start writing.
            </p>
          ) : (
            <ul className="m-0 list-none space-y-0.5 p-0" data-testid="page-tree">
              {tree.map((node) => (
                <PageTreeItem
                  key={node.doc.id}
                  node={node}
                  depth={0}
                  activeId={activePageId}
                  onSelect={(id) => void selectPage(id)}
                  onCreateChild={(parentId) => void createPage(parentId)}
                  onMove={(id, direction) => void movePage(id, direction)}
                  onRequestDelete={setDeleteTarget}
                />
              ))}
            </ul>
          )}
        </nav>
      </aside>

      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        {activeDoc ? (
          <>
            <nav
              aria-label="Breadcrumb"
              data-testid="page-breadcrumb"
              className="flex flex-wrap items-center gap-1 px-4 pt-3 text-xs text-muted-foreground"
            >
              {[...ancestors, activeDoc].map((doc, index, list) => (
                <span key={doc.id} className="flex items-center gap-1">
                  {index > 0 && <ChevronRight className="size-3" />}
                  <button
                    type="button"
                    className="hover:text-foreground hover:underline"
                    onClick={() => void selectPage(doc.id)}
                  >
                    {docDisplayTitle(doc)}
                  </button>
                  {index === list.length - 1 && <span className="sr-only">(current)</span>}
                </span>
              ))}
            </nav>
            <DocumentPane key={activeDoc.id} doc={activeDoc} showTitleInput />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="font-serif text-lg">No page selected</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Pick a page from the tree or create a new one to start writing longer docs and notes.
            </p>
            <Button type="button" onClick={() => void createPage(null)}>
              <FilePlus2 className="size-4" /> New page
            </Button>
          </div>
        )}
      </div>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent data-testid="delete-page-dialog">
          <DialogHeader>
            <DialogTitle>Delete page?</DialogTitle>
            <DialogDescription>
              {deleteTarget ? (
                descendants.length > 0 ? (
                  <>
                    Deleting <strong>{docDisplayTitle(deleteTarget)}</strong> will also remove{' '}
                    {descendants.length} descendant page{descendants.length === 1 ? '' : 's'}.
                    This cannot be undone.
                  </>
                ) : (
                  <>
                    Delete <strong>{docDisplayTitle(deleteTarget)}</strong>? This cannot be undone.
                  </>
                )
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="confirm-delete-page"
              onClick={() => void confirmDelete()}
            >
              Delete page{descendants.length > 0 ? ` and ${descendants.length} child${descendants.length === 1 ? '' : 'ren'}` : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {siblings.length === 0 && null}
    </div>
  );
}
