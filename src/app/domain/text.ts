/** Derive a human title from the first non-empty markdown line. */
export function deriveTitle(bodyMd: string, fallback = 'Untitled'): string {
  for (const rawLine of bodyMd.split(/\r?\n/)) {
    const line = rawLine
      .trim()
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s*/, '')
      .replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+\.\s+/, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim();
    if (line) return line.length > 120 ? line.slice(0, 117).trimEnd() + '…' : line;
  }
  return fallback;
}

/** Display title for a document: explicit title, else derived from body. */
export function docDisplayTitle(doc: { title: string; bodyMd: string }): string {
  const explicit = doc.title.trim();
  return explicit || deriveTitle(doc.bodyMd, 'Untitled');
}

/** Simple case-insensitive subsequence match for the command palette. */
export function fuzzyScore(query: string, text: string): number | null {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  let qi = 0;
  let score = 0;
  let lastMatch = -1;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      score += lastMatch === ti - 1 ? 4 : 1;
      if (ti === 0 || /\s|\/|-|_/.test(t[ti - 1] ?? '')) score += 2;
      lastMatch = ti;
      qi++;
    }
  }
  if (qi < q.length) return null;
  score -= Math.min(4, Math.floor(t.length / 20));
  return score;
}

export function fuzzyFilter<T>(query: string, items: T[], getText: (item: T) => string): T[] {
  if (!query.trim()) return items;
  return items
    .map((item) => ({ item, score: fuzzyScore(query, getText(item)) }))
    .filter((entry): entry is { item: T; score: number } => entry.score !== null)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}
