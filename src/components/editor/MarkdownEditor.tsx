import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { TableKit } from '@tiptap/extension-table';
import { Markdown } from 'tiptap-markdown';
import { ImageOff, Code2, Eye, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { filterSlashCommands, mayLoseConstructs, type SlashCommand } from './markdown-guard';
import { cn } from '@/lib/utils';

export interface MarkdownEditorProps {
  initialMarkdown: string;
  onChange: (markdown: string) => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  onNotice?: (message: string) => void;
  onEditorReady?: (editor: Editor) => void;
}

interface SlashState {
  query: string;
  from: number;
  to: number;
  left: number;
  top: number;
  index: number;
}

function getMarkdown(editor: Editor): string {
  const storage = editor.storage as unknown as {
    markdown?: { getMarkdown?: () => string };
  };
  return storage.markdown?.getMarkdown?.() ?? editor.getText();
}

function runSlashCommand(editor: Editor, command: SlashCommand['run']): void {
  const chain = editor.chain().focus();
  switch (command) {
    case 'h1':
      chain.toggleHeading({ level: 1 }).run();
      break;
    case 'h2':
      chain.toggleHeading({ level: 2 }).run();
      break;
    case 'h3':
      chain.toggleHeading({ level: 3 }).run();
      break;
    case 'bulletList':
      chain.toggleBulletList().run();
      break;
    case 'orderedList':
      chain.toggleOrderedList().run();
      break;
    case 'taskList':
      chain.toggleTaskList().run();
      break;
    case 'blockquote':
      chain.toggleBlockquote().run();
      break;
    case 'codeBlock':
      chain.toggleCodeBlock().run();
      break;
    case 'table':
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      break;
  }
}

export default function MarkdownEditor({
  initialMarkdown,
  onChange,
  onBlur,
  autoFocus = false,
  onNotice,
  onEditorReady,
}: MarkdownEditorProps) {
  const onChangeRef = useRef(onChange);
  const onBlurRef = useRef(onBlur);
  const onNoticeRef = useRef(onNotice);
  const onEditorReadyRef = useRef(onEditorReady);
  onChangeRef.current = onChange;
  onBlurRef.current = onBlur;
  onNoticeRef.current = onNotice;
  onEditorReadyRef.current = onEditorReady;

  const currentMarkdownRef = useRef(initialMarkdown);
  const [sourceMode, setSourceMode] = useState(false);
  const [sourceValue, setSourceValue] = useState(initialMarkdown);
  const [warnPending, setWarnPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [slash, setSlash] = useState<SlashState | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const suppressUpdateRef = useRef(false);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    onNoticeRef.current?.(message);
  }, []);

  const updateSlash = useCallback((editor: Editor) => {
    const { selection } = editor.state;
    if (!selection.empty) {
      setSlash(null);
      return;
    }
    const { $from } = selection;
    if ($from.parent.type.name !== 'paragraph') {
      setSlash(null);
      return;
    }
    const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
    const match = /^\/(\w*)$/.exec(textBefore);
    if (!match) {
      setSlash(null);
      return;
    }
    let coords: { left: number; top: number; bottom: number } = { left: 0, top: 0, bottom: 0 };
    try {
      const rect = editor.view.coordsAtPos($from.pos);
      coords = { left: rect.left, top: rect.top, bottom: rect.bottom };
    } catch {
      coords = { left: 0, top: 0, bottom: 0 };
    }
    setSlash((previous) => ({
      query: match[1],
      from: $from.start(),
      to: $from.pos,
      left: coords.left,
      top: coords.bottom + 6,
      index: previous?.query === match[1] ? previous.index : 0,
    }));
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    autofocus: autoFocus ? 'end' : false,
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: false } }),
      Markdown.configure({
        html: false,
        tightLists: true,
        transformPastedText: true,
        transformCopiedText: true,
        linkify: true,
      }),
    ],
    content: initialMarkdown,
    editorProps: {
      attributes: {
        class: 'tiptap focus:outline-none',
        'aria-label': 'Document content',
        'data-testid': 'editor-content',
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        const items = Array.from(event.clipboardData?.items ?? []);
        const hasImage =
          files.some((file) => file.type.startsWith('image/')) ||
          items.some((item) => item.type.startsWith('image/'));
        if (hasImage) {
          showNotice("Images aren't supported yet — paste ignored.");
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.some((file) => file.type.startsWith('image/'))) {
          showNotice("Images aren't supported yet — drop ignored.");
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: current }) => {
      if (suppressUpdateRef.current) return;
      const markdown = getMarkdown(current);
      currentMarkdownRef.current = markdown;
      onChangeRef.current(markdown);
      updateSlash(current);
    },
    onSelectionUpdate: ({ editor: current }) => {
      updateSlash(current);
    },
    onBlur: () => {
      onBlurRef.current?.();
    },
  });

  editorRef.current = editor;

  useEffect(() => {
    if (editor) onEditorReadyRef.current?.(editor);
  }, [editor]);

  const slashCommands = useMemo(
    () => (slash ? filterSlashCommands(slash.query) : []),
    [slash],
  );

  const chooseSlashCommand = useCallback(
    (command: SlashCommand) => {
      if (!editor || !slash) return;
      editor.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
      runSlashCommand(editor, command.run);
      setSlash(null);
    },
    [editor, slash],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!slash || sourceMode) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setSlash(null);
      return;
    }
    if (slashCommands.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      setSlash({ ...slash, index: (slash.index + 1) % slashCommands.length });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      setSlash({
        ...slash,
        index: (slash.index - 1 + slashCommands.length) % slashCommands.length,
      });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      chooseSlashCommand(slashCommands[slash.index] ?? slashCommands[0]);
    }
  };

  const enterSourceMode = () => {
    // Prefer the canonical stored markdown; the rich editor may normalize or drop
    // constructs the user hasn't actually changed.
    const markdown = currentMarkdownRef.current;
    setSourceValue(markdown);
    setWarnPending(false);
    setSlash(null);
    setSourceMode(true);
  };

  const leaveSourceMode = (force = false) => {
    if (!force && mayLoseConstructs(sourceValue)) {
      setWarnPending(true);
      return;
    }
    currentMarkdownRef.current = sourceValue;
    setWarnPending(false);
    if (editor) {
      suppressUpdateRef.current = true;
      try {
        editor.commands.setContent(sourceValue, { emitUpdate: false });
      } finally {
        suppressUpdateRef.current = false;
      }
    }
    setSourceMode(false);
  };

  const toggleSource = () => {
    if (sourceMode) leaveSourceMode(false);
    else enterSourceMode();
  };

  const handleSourceChange = (next: string) => {
    setSourceValue(next);
    currentMarkdownRef.current = next;
    onChangeRef.current(next);
  };

  return (
    <div className="flex min-h-0 flex-col gap-2" data-testid="markdown-editor">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={toggleSource}
          data-testid="toggle-source"
          aria-pressed={sourceMode}
        >
          {sourceMode ? <Eye className="size-3.5" /> : <Code2 className="size-3.5" />}
          {sourceMode ? 'Rich text' : 'Markdown source'}
        </Button>
        <span className="font-mono text-[11px] text-muted-foreground">
          {sourceMode ? 'Editing raw markdown' : 'Autosaves as you type · type / for blocks'}
        </span>
      </div>

      {notice && (
        <div
          role="status"
          data-testid="editor-notice"
          className="flex items-center justify-between gap-2 rounded-md border border-border bg-secondary px-2.5 py-1.5 text-xs"
        >
          <span className="flex items-center gap-1.5">
            <ImageOff className="size-3.5" /> {notice}
          </span>
          <Button type="button" size="sm" variant="ghost" onClick={() => setNotice(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {warnPending && (
        <div
          role="alert"
          data-testid="source-warning"
          className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs"
        >
          <p className="flex items-center gap-1.5 font-medium">
            <TriangleAlert className="size-3.5" /> Some markdown here may not render in the rich
            editor.
          </p>
          <p className="mt-1 text-muted-foreground">
            Unknown constructs are preserved in source view until you edit their content in rich
            view.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => leaveSourceMode(true)}
              data-testid="source-confirm"
            >
              Switch to rich view anyway
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setWarnPending(false)}
              data-testid="source-stay"
            >
              Keep editing source
            </Button>
          </div>
        </div>
      )}

      <div
        className="relative min-h-[18rem] flex-1"
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            onBlurRef.current?.();
          }
        }}
      >
        {sourceMode ? (
          <textarea
            aria-label="Markdown source"
            data-testid="markdown-source"
            value={sourceValue}
            onChange={(event) => handleSourceChange(event.target.value)}
            onBlur={() => onBlurRef.current?.()}
            className="min-h-[18rem] w-full resize-y rounded-md border border-input bg-card p-3 font-mono text-[13px] leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            spellCheck={false}
          />
        ) : (
          <>
            <EditorContent editor={editor} className="tiptap-shell min-h-[18rem]" />
            {slash && slashCommands.length > 0 && (
              <ul
                role="listbox"
                aria-label="Insert block"
                data-testid="slash-menu"
                className="fixed z-50 m-0 w-52 list-none rounded-md border border-border bg-popover p-1 shadow-md"
                style={{ left: Math.min(slash.left, (globalThis.innerWidth ?? 800) - 220), top: slash.top }}
              >
                {slashCommands.map((command, index) => (
                  <li key={command.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={index === slash.index}
                      data-testid={`slash-command-${command.id}`}
                      className={cn(
                        'flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm',
                        index === slash.index ? 'bg-accent text-accent-foreground' : 'hover:bg-accent',
                      )}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        chooseSlashCommand(command);
                      }}
                    >
                      {command.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
