import type { Doc } from './schemas';

export interface PageNode {
  doc: Doc;
  children: PageNode[];
}

function compareOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Build the page tree from flat docs, order-stable and tolerant of orphans/cycles. */
export function buildPageTree(docs: Doc[]): PageNode[] {
  const pages = docs
    .filter((doc) => doc.collection === 'page')
    .sort((a, b) => compareOrder(a.order, b.order));
  const ids = new Set(pages.map((page) => page.id));
  const childrenByParent = new Map<string | null, Doc[]>();
  for (const page of pages) {
    const parentKey = page.parentId && ids.has(page.parentId) ? page.parentId : null;
    const list = childrenByParent.get(parentKey) ?? [];
    list.push(page);
    childrenByParent.set(parentKey, list);
  }
  const visited = new Set<string>();
  const build = (parentId: string | null): PageNode[] => {
    const list = childrenByParent.get(parentId) ?? [];
    const nodes: PageNode[] = [];
    for (const doc of list) {
      if (visited.has(doc.id)) continue;
      visited.add(doc.id);
      nodes.push({ doc, children: build(doc.id) });
    }
    return nodes;
  };
  const tree = build(null);
  // Defensive: attach pages trapped in a cycle as top-level nodes.
  for (const page of pages) {
    if (!visited.has(page.id)) {
      visited.add(page.id);
      tree.push({ doc: page, children: [] });
    }
  }
  return tree;
}

/** Ancestors from root to the parent of `id`. */
export function pageAncestors(docs: Doc[], id: string): Doc[] {
  const byId = new Map(docs.filter((d) => d.collection === 'page').map((doc) => [doc.id, doc]));
  const chain: Doc[] = [];
  const seen = new Set<string>();
  let current = byId.get(id);
  while (current && current.parentId && !seen.has(current.parentId)) {
    seen.add(current.parentId);
    const parent = byId.get(current.parentId);
    if (!parent) break;
    chain.unshift(parent);
    current = parent;
  }
  return chain;
}

export function descendantIds(docs: Doc[], id: string): string[] {
  const pages = docs.filter((doc) => doc.collection === 'page');
  const result: string[] = [];
  const queue = [id];
  const seen = new Set<string>();
  while (queue.length) {
    const current = queue.shift()!;
    for (const doc of pages) {
      if (doc.parentId === current && !seen.has(doc.id)) {
        seen.add(doc.id);
        result.push(doc.id);
        queue.push(doc.id);
      }
    }
  }
  return result;
}

export function siblingPageIds(docs: Doc[], id: string): string[] {
  const target = docs.find((doc) => doc.id === id && doc.collection === 'page');
  if (!target) return [];
  return docs
    .filter(
      (doc) =>
        doc.collection === 'page' &&
        doc.parentId === target.parentId,
    )
    .sort((a, b) => compareOrder(a.order, b.order))
    .map((doc) => doc.id);
}
