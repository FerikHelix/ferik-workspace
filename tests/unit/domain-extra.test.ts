import { describe, expect, it, vi } from 'vitest';
import {
  filterSlashCommands,
  mayLoseConstructs,
  SLASH_COMMANDS,
} from '@/components/editor/markdown-guard';
import { buildCommands } from '@/app/commands';
import { isEditableTarget, resolveShortcut } from '@/app/shortcuts';
import {
  buildPageTree,
  descendantIds,
  pageAncestors,
  siblingPageIds,
} from '@/app/domain/page-tree';
import { deriveTitle, docDisplayTitle, fuzzyFilter, fuzzyScore } from '@/app/domain/text';
import { requestPersistentStorage } from '@/app/domain/persistence';
import type { Doc, Space, Board } from '@/app/domain/schemas';

const now = 1_700_000_000_000;

describe('markdown guard and slash commands', () => {
  it('detects constructs the rich editor cannot faithfully round-trip', () => {
    expect(mayLoseConstructs('# Heading\n\n- item\n\n`code`')).toBe(false);
    expect(mayLoseConstructs('<details>raw</details>')).toBe(true);
    expect(mayLoseConstructs('A footnote[^1]')).toBe(true);
    expect(mayLoseConstructs('![alt](image.png)')).toBe(true);
    expect(mayLoseConstructs('$$\nx = 1\n$$')).toBe(true);
    expect(mayLoseConstructs('Term\n:  definition')).toBe(true);
    expect(mayLoseConstructs('==highlight==')).toBe(true);
    expect(mayLoseConstructs('')).toBe(false);
  });

  it('filters slash commands by label and keywords', () => {
    expect(filterSlashCommands('')).toEqual(SLASH_COMMANDS);
    expect(filterSlashCommands('task').map((command) => command.id)).toContain('taskList');
    expect(filterSlashCommands('h2').map((command) => command.id)).toEqual(['h2']);
    expect(filterSlashCommands('zzzz')).toEqual([]);
  });
});

describe('commands registry', () => {
  const spaces: Space[] = [
    { id: 's1', name: 'Work', description: 'Day job', accent: 'clay', createdAt: now, updatedAt: now },
  ];
  const boards: Board[] = [
    { id: 'b1', spaceId: 's1', name: 'Roadmap', color: 'slate', order: 'a0', createdAt: now, updatedAt: now },
  ];
  const docs: Doc[] = [
    { id: 'p1', spaceId: 's1', collection: 'page', parentId: null, title: 'Plan', bodyMd: '', tags: [], pinned: false, order: 'a0', createdAt: now, updatedAt: now },
    { id: 'n1', spaceId: 's1', collection: 'note', parentId: null, title: '', bodyMd: 'Quick thought', tags: [], pinned: false, order: 'a1', createdAt: now, updatedAt: now },
  ];

  it('includes actions, tools, spaces and active-space entities', () => {
    const actions = {
      switchSpace: vi.fn(),
      switchTool: vi.fn(),
      openBoard: vi.fn(),
      openPage: vi.fn(),
      openNote: vi.fn(),
      newBoard: vi.fn(),
      newPage: vi.fn(),
      newNote: vi.fn(),
      newSpace: vi.fn(),
      importWorkspace: vi.fn(),
      exportWorkspace: vi.fn(),
    };
    const commands = buildCommands({ spaces, activeSpaceId: 's1', boards, docs, actions });
    const ids = commands.map((command) => command.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'action-new-note',
        'action-new-page',
        'action-new-board',
        'action-new-space',
        'action-import',
        'action-export',
        'tool-board',
        'tool-pages',
        'tool-notes',
        'tool-timer',
        'space-s1',
        'board-b1',
        'page-p1',
        'note-n1',
      ]),
    );
    const note = commands.find((command) => command.id === 'note-n1')!;
    expect(note.title).toBe('Quick thought');
    expect(note.subtitle).toContain('Note');
    note.run();
    expect(actions.openNote).toHaveBeenCalledWith('n1');
    commands.find((command) => command.id === 'action-new-note')!.run();
    expect(actions.newNote).toHaveBeenCalled();
    commands.find((command) => command.id === 'action-import')!.run();
    expect(actions.importWorkspace).toHaveBeenCalled();
  });

  it('fuzzy-filters commands by query', () => {
    const items = ['New note', 'New board', 'Go to Timer', 'Export workspace'];
    expect(fuzzyFilter('note', items, (item) => item)).toEqual(['New note']);
    expect(fuzzyFilter('', items, (item) => item)).toEqual(items);
    expect(fuzzyScore('xyz', 'New note')).toBeNull();
    expect(fuzzyScore('nn', 'New note')).not.toBeNull();
  });
});

describe('shortcuts resolution', () => {
  const target = {} as EventTarget;
  it('maps tool and creation shortcuts outside editable targets', () => {
    expect(resolveShortcut({ key: 'b', target })).toEqual({ type: 'tool', tool: 'board' });
    expect(resolveShortcut({ key: 'p', target })).toEqual({ type: 'tool', tool: 'pages' });
    expect(resolveShortcut({ key: 'n', target })).toEqual({ type: 'tool', tool: 'notes' });
    expect(resolveShortcut({ key: 't', target })).toEqual({ type: 'tool', tool: 'timer' });
    expect(resolveShortcut({ key: '?', shiftKey: true, target })).toEqual({ type: 'shortcuts-help' });
    expect(resolveShortcut({ key: 'N', shiftKey: true, target })).toEqual({ type: 'new-note' });
    expect(resolveShortcut({ key: 'P', shiftKey: true, target })).toEqual({ type: 'new-page' });
    expect(resolveShortcut({ key: 'B', shiftKey: true, target })).toEqual({ type: 'new-board' });
    expect(resolveShortcut({ key: 'k', metaKey: true, target })).toEqual({ type: 'palette' });
    expect(resolveShortcut({ key: 'k', ctrlKey: true, target })).toEqual({ type: 'palette' });
  });

  it('ignores shortcuts in editable targets and with modifiers', () => {
    const input = { tagName: 'INPUT', getAttribute: () => null } as unknown as EventTarget;
    const textarea = { tagName: 'TEXTAREA', getAttribute: () => null } as unknown as EventTarget;
    const editor = { tagName: 'DIV', isContentEditable: true, getAttribute: () => null } as unknown as EventTarget;
    const roleTextbox = {
      tagName: 'DIV',
      getAttribute: (name: string) => (name === 'role' ? 'textbox' : null),
    } as unknown as EventTarget;
    for (const editable of [input, textarea, editor, roleTextbox]) {
      expect(isEditableTarget(editable)).toBe(true);
      expect(resolveShortcut({ key: 'n', target: editable })).toBeNull();
      expect(resolveShortcut({ key: ' ? ', target: editable })).toBeNull();
      expect(resolveShortcut({ key: 'b', shiftKey: true, target: editable })).toBeNull();
      // Command palette still opens from inside inputs.
      expect(resolveShortcut({ key: 'k', metaKey: true, target: editable })).toEqual({ type: 'palette' });
    }
    expect(resolveShortcut({ key: 'b', altKey: true, target })).toBeNull();
    expect(resolveShortcut({ key: 'b', metaKey: true, target })).toBeNull();
    expect(resolveShortcut({ key: 'b', defaultPrevented: true, target })).toBeNull();
  });
});

describe('page tree and text helpers', () => {
  const makeDoc = (id: string, parentId: string | null, order: string, title = id): Doc => ({
    id, spaceId: 's1', collection: 'page', parentId, title, bodyMd: '', tags: [],
    pinned: false, order, createdAt: now, updatedAt: now,
  });

  it('builds ordered trees, orphans, ancestors, descendants and siblings', () => {
    const docs = [
      makeDoc('b', null, 'a1', 'B'),
      makeDoc('a', null, 'a0', 'A'),
      makeDoc('a1', 'a', 'a0', 'A1'),
      makeDoc('a2', 'a', 'a1', 'A2'),
      makeDoc('orphan', 'missing', 'a2', 'Orphan'),
    ];
    const tree = buildPageTree(docs);
    expect(tree.map((node) => node.doc.id)).toEqual(['a', 'b', 'orphan']);
    expect(tree[0].children.map((node) => node.doc.id)).toEqual(['a1', 'a2']);
    expect(pageAncestors(docs, 'a1').map((doc) => doc.id)).toEqual(['a']);
    expect(descendantIds(docs, 'a')).toEqual(['a1', 'a2']);
    expect(siblingPageIds(docs, 'b')).toEqual(['a', 'b']);
    expect(siblingPageIds(docs, 'a2')).toEqual(['a1', 'a2']);
  });

  it('derives titles and display names', () => {
    expect(deriveTitle('\n  # My **note**\nBody')).toBe('My note');
    expect(deriveTitle('- [ ] task item')).toBe('task item');
    expect(deriveTitle('', 'Untitled')).toBe('Untitled');
    expect(docDisplayTitle({ title: '  ', bodyMd: 'First line\nsecond' })).toBe('First line');
    expect(docDisplayTitle({ title: 'Explicit', bodyMd: 'Body' })).toBe('Explicit');
  });
});

describe('persistent storage request', () => {
  it('returns false when unsupported and requests when available', async () => {
    expect(await requestPersistentStorage(null)).toBe(false);
    expect(await requestPersistentStorage({})).toBe(false);
    const persist = vi.fn(async () => true);
    expect(await requestPersistentStorage({ persist })).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
    const persisted = vi.fn(async () => true);
    persist.mockClear();
    expect(await requestPersistentStorage({ persist, persisted })).toBe(true);
    expect(persist).not.toHaveBeenCalled();
    expect(persisted).toHaveBeenCalledTimes(1);
    expect(await requestPersistentStorage({ persist: async () => { throw new Error('denied'); } })).toBe(false);
  });
});
