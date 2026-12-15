import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const tokens = readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
const globals = readFileSync(path.resolve(process.cwd(), 'src/styles/globals.css'), 'utf8');

describe('design tokens', () => {
  it('defines clean neutral white light tokens and dark theme token overrides', () => {
    const [light, dark] = tokens.split('.dark {');
    expect(light).toContain(':root {');
    expect(light).toMatch(/--background:\s*#ffffff;/);
    expect(light).toMatch(/--card:\s*#ffffff;/);
    expect(light).toMatch(/--foreground:\s*#111111;/);
    expect(light).toMatch(/color-scheme:\s*light;/);
    for (const variable of [
      '--background',
      '--foreground',
      '--card',
      '--primary',
      '--secondary',
      '--muted',
      '--muted-foreground',
      '--destructive',
      '--border',
      '--input',
      '--ring',
      '--radius',
      '--font-ui',
      '--font-display',
      '--font-code',
      '--space-accent',
      '--space-accent-soft',
      '--motion-fast',
      '--motion-base',
    ]) {
      expect(light, variable).toContain(`${variable}:`);
    }
    expect(dark).toBeDefined();
    expect(dark).toMatch(/color-scheme:\s*dark;/);
    expect(dark).toMatch(/--background:\s*#0a0a0a;/);
    expect(dark).toMatch(/--card:\s*#171717;/);
    expect(dark).toMatch(/--foreground:\s*#fafafa;/);
    for (const variable of [
      '--background',
      '--foreground',
      '--card',
      '--border',
      '--space-accent',
      '--space-accent-soft',
    ]) {
      expect(dark).toContain(`${variable}:`);
    }
  });

  it('defines the curated space accents for both themes and consumes tokens in Tailwind', () => {
    for (const accent of ['clay', 'moss', 'indigo', 'ochre', 'plum', 'slate']) {
      expect(tokens).toContain(`[data-accent='${accent}']`);
      expect(tokens).toContain(`.dark [data-accent='${accent}']`);
    }
    expect(globals).toContain("import './tokens.css'");
    expect(globals).toContain('--color-space: var(--space-accent)');
    expect(globals).toContain('prefers-reduced-motion: reduce');
  });
});
