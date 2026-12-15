import { describe, expect, it } from 'vitest';
import {
  boardSchema,
  cardSchema,
  columnSchema,
  docSchema,
  exportEnvelopeSchema,
  spaceSchema,
  spaceTimerCfgSchema,
  timerLogSchema,
  timerRunSchema,
} from '@/app/domain/schemas';

const now = 1_700_000_000_000;

const fixtures = {
  space: {
    id: 'space-1',
    name: 'Personal',
    description: '',
    accent: 'clay',
    createdAt: now,
    updatedAt: now,
  },
  board: {
    id: 'board-1',
    spaceId: 'space-1',
    name: 'Roadmap',
    color: 'slate',
    order: 'a0',
    createdAt: now,
    updatedAt: now,
  },
  column: {
    id: 'col-1',
    boardId: 'board-1',
    title: 'Todo',
    order: 'a0',
    createdAt: now,
    updatedAt: now,
  },
  card: {
    id: 'card-1',
    boardId: 'board-1',
    columnId: 'col-1',
    title: 'Ship it',
    bodyMd: 'Some body',
    labels: ['urgent'],
    order: 'a0',
    createdAt: now,
    updatedAt: now,
  },
  doc: {
    id: 'doc-1',
    spaceId: 'space-1',
    collection: 'page',
    parentId: null,
    title: 'Home',
    bodyMd: '# Home',
    tags: [],
    pinned: false,
    order: 'a0',
    createdAt: now,
    updatedAt: now,
  },
  timerCfg: {
    spaceId: 'space-1',
    focusMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    roundsBeforeLong: 4,
  },
  timerRun: {
    id: 'active',
    spaceId: 'space-1',
    kind: 'focus',
    endsAt: now + 60_000,
    remainingMs: 60_000,
    round: 1,
    startedAt: now,
  },
  timerLog: {
    id: 'log-1',
    spaceId: 'space-1',
    kind: 'focus',
    startedAt: now,
    endedAt: now + 60_000,
    completed: true,
  },
};

describe('domain schemas', () => {
  it('accepts valid fixtures', () => {
    expect(spaceSchema.parse(fixtures.space)).toEqual(fixtures.space);
    expect(boardSchema.parse(fixtures.board)).toEqual(fixtures.board);
    expect(columnSchema.parse(fixtures.column)).toEqual(fixtures.column);
    expect(cardSchema.parse(fixtures.card)).toEqual(fixtures.card);
    expect(docSchema.parse(fixtures.doc)).toEqual(fixtures.doc);
    expect(spaceTimerCfgSchema.parse(fixtures.timerCfg)).toEqual(fixtures.timerCfg);
    expect(timerRunSchema.parse(fixtures.timerRun)).toEqual(fixtures.timerRun);
    expect(timerLogSchema.parse(fixtures.timerLog)).toEqual(fixtures.timerLog);
  });

  it('rejects missing fields and wrong types', () => {
    expect(spaceSchema.safeParse({ ...fixtures.space, name: undefined }).success).toBe(false);
    expect(spaceSchema.safeParse({ ...fixtures.space, accent: 'neon' }).success).toBe(false);
    expect(boardSchema.safeParse({ ...fixtures.board, order: 42 }).success).toBe(false);
    expect(cardSchema.safeParse({ ...fixtures.card, title: '' }).success).toBe(false);
    expect(cardSchema.safeParse({ ...fixtures.card, labels: 'urgent' }).success).toBe(false);
    expect(docSchema.safeParse({ ...fixtures.doc, collection: 'wiki' }).success).toBe(false);
    expect(docSchema.safeParse({ ...fixtures.doc, parentId: 5 }).success).toBe(false);
    expect(timerRunSchema.safeParse({ ...fixtures.timerRun, id: 'other' }).success).toBe(false);
    expect(timerLogSchema.safeParse({ ...fixtures.timerLog, completed: 'yes' }).success).toBe(
      false,
    );
  });

  it('rejects invalid timer settings', () => {
    expect(spaceTimerCfgSchema.safeParse({ ...fixtures.timerCfg, focusMin: 0 }).success).toBe(false);
    expect(spaceTimerCfgSchema.safeParse({ ...fixtures.timerCfg, focusMin: -5 }).success).toBe(
      false,
    );
    expect(spaceTimerCfgSchema.safeParse({ ...fixtures.timerCfg, focusMin: '25' }).success).toBe(
      false,
    );
    expect(
      spaceTimerCfgSchema.safeParse({ ...fixtures.timerCfg, roundsBeforeLong: 1.5 }).success,
    ).toBe(false);
  });

  it('validates the export envelope', () => {
    const envelope = {
      app: 'ferik-workspace',
      schemaVersion: 1,
      exportedAt: new Date(now).toISOString(),
      spaces: [
        {
          space: fixtures.space,
          boards: [
            {
              board: fixtures.board,
              columns: [fixtures.column],
              cards: [fixtures.card],
            },
          ],
          docs: [fixtures.doc],
          timer: { settings: fixtures.timerCfg, logs: [fixtures.timerLog] },
        },
      ],
    };
    expect(exportEnvelopeSchema.parse(envelope)).toEqual(envelope);
    expect(exportEnvelopeSchema.safeParse({ ...envelope, app: 'other' }).success).toBe(false);
    expect(exportEnvelopeSchema.safeParse({ ...envelope, schemaVersion: 0 }).success).toBe(false);
    expect(exportEnvelopeSchema.safeParse({ ...envelope, spaces: {} }).success).toBe(false);
  });
});
