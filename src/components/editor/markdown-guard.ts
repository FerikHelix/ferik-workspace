/**
 * Heuristics for markdown constructs the rich editor cannot faithfully round-trip.
 * When the source contains any of these we warn before switching back to rich view.
 */
export function mayLoseConstructs(markdown: string): boolean {
  if (!markdown) return false;
  const checks: RegExp[] = [
    /<\/?[a-zA-Z][^>]*>/, // raw HTML blocks/inline tags
    /\[\^[^\]]+\]/, // footnotes
    /!\[[^\]]*\]\([^)]+\)/, // images are not supported
    /\$\$[\s\S]+?\$\$/, // math blocks
    /^\s*:\s{2,}\S/m, // definition lists
    /^\s*\[[^\]]+\]:\s+\S+/m, // reference link definitions
    /==[^=\n]+==/, // highlight syntax
    /^```mermaid\b/m, // unsupported code block language
  ];
  return checks.some((pattern) => pattern.test(markdown));
}

export interface SlashCommand {
  id: string;
  label: string;
  keywords: string;
  run: 'h1' | 'h2' | 'h3' | 'bulletList' | 'orderedList' | 'taskList' | 'blockquote' | 'codeBlock' | 'table';
}

export const SLASH_COMMANDS: SlashCommand[] = [
  { id: 'h1', label: 'Heading 1', keywords: 'h1 title heading', run: 'h1' },
  { id: 'h2', label: 'Heading 2', keywords: 'h2 subtitle heading', run: 'h2' },
  { id: 'h3', label: 'Heading 3', keywords: 'h3 heading', run: 'h3' },
  { id: 'bulletList', label: 'Bullet list', keywords: 'ul bullets list', run: 'bulletList' },
  { id: 'orderedList', label: 'Numbered list', keywords: 'ol numbers list', run: 'orderedList' },
  { id: 'taskList', label: 'Task list', keywords: 'todo checkbox tasks', run: 'taskList' },
  { id: 'blockquote', label: 'Quote', keywords: 'quote blockquote', run: 'blockquote' },
  { id: 'codeBlock', label: 'Code block', keywords: 'code pre', run: 'codeBlock' },
  { id: 'table', label: 'Table', keywords: 'table grid rows columns', run: 'table' },
];

export function filterSlashCommands(query: string): SlashCommand[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (command) =>
      command.label.toLowerCase().includes(q) || command.keywords.toLowerCase().includes(q),
  );
}
