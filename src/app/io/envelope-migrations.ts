import { APP_SLUG, SCHEMA_VERSION, exportEnvelopeSchema, type ExportEnvelope } from '@/app/domain/schemas';
import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = SCHEMA_VERSION;

type RawRecord = Record<string, unknown>;

export type EnvelopeMigration = (raw: RawRecord, now: Date) => RawRecord;

/**
 * In-memory migration registry for imported workspace files.
 * Version 0 is the pre-release envelope shape that used `version` instead of
 * `schemaVersion` and omitted the `app` slug.
 */
export const envelopeMigrations: Record<number, EnvelopeMigration> = {
  0: (raw, now) => ({
    app: APP_SLUG,
    schemaVersion: 1,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : now.toISOString(),
    spaces: Array.isArray(raw.spaces) ? raw.spaces : [],
  }),
};

export class ImportError extends Error {
  constructor(
    public readonly code:
      | 'malformed-json'
      | 'invalid-shape'
      | 'newer-version'
      | 'migration-failed'
      | 'backup-failed'
      | 'write-failed',
    message: string,
  ) {
    super(message);
    this.name = 'ImportError';
  }
}

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function detectSchemaVersion(raw: RawRecord): number | null {
  if (typeof raw.schemaVersion === 'number' && Number.isInteger(raw.schemaVersion)) {
    return raw.schemaVersion;
  }
  if (raw.schemaVersion === undefined && raw.version === 0) return 0;
  return null;
}

// Import schema allows IDs to be absent; they are generated while materializing.
const looseId = z.string().min(1).optional();
const looseSpaceSchema = z.object({
  id: looseId,
  name: z.string(),
  description: z.string().default(''),
  accent: z.enum(['clay', 'moss', 'indigo', 'ochre', 'plum', 'slate']).default('clay'),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});
const looseBoardSchema = z.object({
  id: looseId,
  spaceId: looseId,
  name: z.string(),
  color: z.enum(['clay', 'moss', 'indigo', 'ochre', 'plum', 'slate']).default('slate'),
  order: z.string().min(1),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});
const looseColumnSchema = z.object({
  id: looseId,
  boardId: looseId,
  title: z.string(),
  order: z.string().min(1),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});
const looseCardSchema = z.object({
  id: looseId,
  boardId: looseId,
  columnId: looseId,
  title: z.string().min(1),
  bodyMd: z.string().default(''),
  labels: z.array(z.string()).default([]),
  order: z.string().min(1),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});
const looseDocSchema = z.object({
  id: looseId,
  spaceId: looseId,
  collection: z.enum(['page', 'note']),
  parentId: z.string().min(1).nullable().default(null),
  title: z.string().default(''),
  bodyMd: z.string().default(''),
  tags: z.array(z.string()).default([]),
  pinned: z.boolean().default(false),
  order: z.string().min(1),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});
const looseTimerCfgSchema = z.object({
  spaceId: looseId,
  focusMin: z.number().finite().positive(),
  shortBreakMin: z.number().finite().positive(),
  longBreakMin: z.number().finite().positive(),
  roundsBeforeLong: z.number().int().positive(),
});
const looseTimerLogSchema = z.object({
  id: looseId,
  spaceId: looseId,
  kind: z.enum(['focus', 'shortBreak', 'longBreak']),
  startedAt: z.number().int().nonnegative(),
  endedAt: z.number().int().nonnegative(),
  completed: z.boolean(),
});

export const importEnvelopeSchema = z.object({
  app: z.literal('ferik-workspace'),
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  exportedAt: z.string().min(1),
  spaces: z.array(
    z.object({
      space: looseSpaceSchema,
      boards: z.array(
        z.object({
          board: looseBoardSchema,
          columns: z.array(looseColumnSchema),
          cards: z.array(looseCardSchema),
        }),
      ),
      docs: z.array(looseDocSchema),
      timer: z.object({
        settings: looseTimerCfgSchema,
        logs: z.array(looseTimerLogSchema),
      }),
    }),
  ),
});

/**
 * Parse and validate import text. Throws ImportError with a user-facing message.
 */
export function parseImportText(text: string, now: Date = new Date()): ExportEnvelope {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ImportError(
      'malformed-json',
      'This file is not a valid workspace export: it is not valid JSON.',
    );
  }
  return parseImportObject(raw, now);
}

export function parseImportObject(rawInput: unknown, now: Date = new Date()): ExportEnvelope {
  if (!isRecord(rawInput)) {
    throw new ImportError('invalid-shape', 'This file is not a valid workspace export.');
  }
  const version = detectSchemaVersion(rawInput);
  if (version === null) {
    throw new ImportError(
      'invalid-shape',
      'This file is not a valid workspace export: missing schema version.',
    );
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new ImportError(
      'newer-version',
      `This file was created by a newer version of the app (schema v${version}); this app supports up to schema v${CURRENT_SCHEMA_VERSION}.`,
    );
  }
  let current: RawRecord = rawInput;
  let migratingVersion = version;
  try {
    while (migratingVersion < CURRENT_SCHEMA_VERSION) {
      const migration = envelopeMigrations[migratingVersion];
      if (!migration) {
        throw new Error(`No migration registered from schema v${migratingVersion}`);
      }
      current = migration(current, now);
      migratingVersion += 1;
    }
  } catch (error) {
    throw new ImportError(
      'migration-failed',
      `This workspace export could not be migrated: ${error instanceof Error ? error.message : 'unknown error'}`,
    );
  }

  const parsed = importEnvelopeSchema.safeParse(current);
  if (!parsed.success) {
    throw new ImportError(
      'invalid-shape',
      'This file is not a valid workspace export: required fields are missing or have the wrong type.',
    );
  }
  return materializeEnvelope(parsed.data, now);
}

function materializeEnvelope(
  data: z.infer<typeof importEnvelopeSchema>,
  _now: Date,
): ExportEnvelope {
  const newId = () => crypto.randomUUID();
  const spaces: ExportEnvelope['spaces'] = data.spaces.map((entry) => {
    const spaceId = entry.space.id ?? newId();
    const space = { ...entry.space, id: spaceId };
    const boards = entry.boards.map((boardEntry) => {
      const boardId = boardEntry.board.id ?? newId();
      const board = { ...boardEntry.board, id: boardId, spaceId };
      const columns = boardEntry.columns.map((column) => ({
        ...column,
        id: column.id ?? newId(),
        boardId,
      }));
      const cards = boardEntry.cards.map((card) => ({
        ...card,
        id: card.id ?? newId(),
        boardId,
        columnId: card.columnId ?? columns[0]?.id ?? newId(),
      }));
      return { board, columns, cards };
    });
    const docs = entry.docs.map((doc) => ({
      ...doc,
      id: doc.id ?? newId(),
      spaceId,
    }));
    const settings = {
      ...entry.timer.settings,
      spaceId,
    };
    const logs = entry.timer.logs.map((log) => ({
      ...log,
      id: log.id ?? newId(),
      spaceId,
    }));
    return { space, boards, docs, timer: { settings, logs } };
  });

  // Validate the materialized result with the strict domain schema.
  return exportEnvelopeSchema.parse({
    app: data.app,
    schemaVersion: data.schemaVersion,
    exportedAt: data.exportedAt,
    spaces,
  });
}

export interface ImportPreviewSpace {
  name: string;
  boards: number;
  pages: number;
  notes: number;
  cards: number;
}

export function summarizeEnvelope(envelope: ExportEnvelope): {
  spaces: ImportPreviewSpace[];
  totals: ImportPreviewSpace;
} {
  const spaces = envelope.spaces.map((entry) => ({
    name: entry.space.name,
    boards: entry.boards.length,
    pages: entry.docs.filter((doc) => doc.collection === 'page').length,
    notes: entry.docs.filter((doc) => doc.collection === 'note').length,
    cards: entry.boards.reduce((sum, board) => sum + board.cards.length, 0),
  }));
  const totals = spaces.reduce(
    (acc, space) => ({
      name: `${spaces.length} space${spaces.length === 1 ? '' : 's'}`,
      boards: acc.boards + space.boards,
      pages: acc.pages + space.pages,
      notes: acc.notes + space.notes,
      cards: acc.cards + space.cards,
    }),
    { name: `${spaces.length} space${spaces.length === 1 ? '' : 's'}`, boards: 0, pages: 0, notes: 0, cards: 0 },
  );
  return { spaces, totals };
}
