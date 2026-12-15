// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Editor } from '@tiptap/react';
import MarkdownEditor from '@/components/editor/MarkdownEditor';

function renderEditor(initialMarkdown: string, extra: Partial<React.ComponentProps<typeof MarkdownEditor>> = {}) {
  let editorInstance: Editor | null = null;
  const onChange = extra.onChange ?? vi.fn();
  const result = render(
    <MarkdownEditor
      initialMarkdown={initialMarkdown}
      onChange={onChange}
      onEditorReady={(editor) => {
        editorInstance = editor;
      }}
      {...extra}
    />,
  );
  return { ...result, onChange, getEditor: () => editorInstance };
}

describe('MarkdownEditor', () => {
  it('round-trips representative markdown fixtures', async () => {
    const fixtures = [
      '# Title\n\nSome **bold** and *italic* text.\n',
      '- one\n- two\n',
      '1. first\n2. second\n',
      '> A quote\n',
      '```\nconst x = 1;\n```\n',
      '- [ ] todo\n- [x] done\n',
    ];
    for (const fixture of fixtures) {
      const { getEditor } = renderEditor(fixture);
      await waitFor(() => expect(getEditor()).not.toBeNull());
      await waitFor(() => {
        const markdown = (getEditor()!.storage as any).markdown.getMarkdown();
        expect(markdown).toContain(fixture.trim().split('\n')[0].replace(/^#+ /, ''));
      });
      cleanup();
    }
    const { getEditor, onChange } = renderEditor('# Heading\n\nBody paragraph\n');
    await waitFor(() => expect(getEditor()).not.toBeNull());
    const editor = getEditor()!;
    expect((editor.storage as any).markdown.getMarkdown()).toContain('# Heading');
    expect((editor.storage as any).markdown.getMarkdown()).toContain('Body paragraph');
    expect(onChange).not.toHaveBeenCalled(); // initial content doesn't trigger a rewrite
  });

  it('opens a slash menu and inserts the chosen block', async () => {
    const { getEditor, onChange } = renderEditor('');
    await waitFor(() => expect(getEditor()).not.toBeNull());
    const editor = getEditor()!;
    editor.commands.focus();
    editor.commands.insertContent('/');
    await waitFor(() => expect(screen.getByTestId('slash-menu')).toBeTruthy());
    expect(screen.getByTestId('slash-command-h1')).toBeTruthy();
    fireEvent.mouseDown(screen.getByTestId('slash-command-h1'));
    await waitFor(() => {
      expect((editor.storage as any).markdown.getMarkdown()).toMatch(/^# /);
    });
    expect(onChange).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId('slash-menu')).toBeNull());
  });

  it('filters slash commands by typing after the slash', async () => {
    const { getEditor } = renderEditor('');
    await waitFor(() => expect(getEditor()).not.toBeNull());
    const editor = getEditor()!;
    editor.commands.focus();
    editor.commands.insertContent('/task');
    await waitFor(() => expect(screen.getByTestId('slash-menu')).toBeTruthy());
    expect(screen.getByTestId('slash-command-taskList')).toBeTruthy();
    expect(screen.queryByTestId('slash-command-table')).toBeNull();
    fireEvent.keyDown(screen.getByTestId('slash-menu').parentElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('slash-menu')).toBeNull());
  });

  it('rejects pasted image files with a notice', async () => {
    const onNotice = vi.fn();
    const { getEditor } = renderEditor('Body', { onNotice });
    await waitFor(() => expect(getEditor()).not.toBeNull());
    const content = screen.getByTestId('editor-content');
    const event = new Event('paste', { bubbles: true, cancelable: true });
    const file = new File(['binary'], 'photo.png', { type: 'image/png' });
    Object.defineProperty(event, 'clipboardData', {
      value: {
        files: [file],
        items: [{ type: 'image/png' }],
        getData: () => '',
        types: ['Files'],
      },
    });
    content.dispatchEvent(event);
    await waitFor(() => {
      expect(screen.getByTestId('editor-notice').textContent).toMatch(/Images aren't supported/i);
    });
    expect(onNotice).toHaveBeenCalledWith(expect.stringMatching(/Images aren't supported/i));
    const markdown = (getEditor()!.storage as any).markdown.getMarkdown();
    expect(markdown).not.toContain('![');
    expect(markdown).not.toContain('photo.png');
  });

  it('edits markdown source, warns on risky constructs, and preserves raw text', async () => {
    const onChange = vi.fn();
    renderEditor('# Title\n\nPlain text', { onChange });
    await waitFor(() => expect(screen.getByTestId('toggle-source')).toBeTruthy());
    fireEvent.click(screen.getByTestId('toggle-source'));
    const textarea = screen.getByTestId('markdown-source') as HTMLTextAreaElement;
    expect(textarea.value).toContain('# Title');
    fireEvent.change(textarea, { target: { value: '# Title\n\n<custom-widget>raw</custom-widget>' } });
    expect(onChange).toHaveBeenLastCalledWith('# Title\n\n<custom-widget>raw</custom-widget>');

    // Leaving source with risky markdown asks for confirmation.
    fireEvent.click(screen.getByTestId('toggle-source'));
    expect(screen.getByTestId('source-warning')).toBeTruthy();
    fireEvent.click(screen.getByTestId('source-stay'));
    expect(screen.queryByTestId('markdown-source')).toBeTruthy();

    fireEvent.click(screen.getByTestId('toggle-source'));
    fireEvent.click(screen.getByTestId('source-confirm'));
    await waitFor(() => expect(screen.queryByTestId('markdown-source')).toBeNull());

    // Raw content is still preserved when toggling back without rich edits.
    fireEvent.click(screen.getByTestId('toggle-source'));
    const again = screen.getByTestId('markdown-source') as HTMLTextAreaElement;
    expect(again.value).toContain('<custom-widget>raw</custom-widget>');
  });

  it('toggles plain markdown back to rich view without warning', async () => {
    const { getEditor } = renderEditor('Hello world');
    await waitFor(() => expect(getEditor()).not.toBeNull());
    fireEvent.click(screen.getByTestId('toggle-source'));
    fireEvent.change(screen.getByTestId('markdown-source'), {
      target: { value: '# Updated\n\nChanged source' },
    });
    fireEvent.click(screen.getByTestId('toggle-source'));
    expect(screen.queryByTestId('source-warning')).toBeNull();
    await waitFor(() =>
      expect((getEditor()!.storage as any).markdown.getMarkdown()).toContain('# Updated'),
    );
  });
});
