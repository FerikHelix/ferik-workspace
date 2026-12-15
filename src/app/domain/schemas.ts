import { z } from 'zod';

export const ACCENTS = ['clay', 'moss', 'indigo', 'ochre', 'plum', 'slate'] as const;
export const accentSchema = z.enum(ACCENTS);
export type Accent = z.infer<typeof accentSchema>;

export const COLLECTIONS = ['page', 'note'] as const;
export const collectionSchema = z.enum(COLLECTIONS);
export type Collection = z.infer<typeof collectionSchema>;

export const TOOLS = ['board', 'pages', 'notes', 'timer'] as const;
export const toolSchema = z.enum(TOOLS);
export type Tool = z.infer<typeof toolSchema>;

export const TIMER_KINDS = ['focus', 'shortBreak', 'longBreak'] as const;
export const timerKindSchema = z.enum(TIMER_KINDS);
export type TimerKind = z.infer<typeof timerKindSchema>;

const idSchema = z.string().min(1);
const timestampSchema = z.number().int().nonnegative();

export const spaceSchema = z.object({
  id: idSchema,
  name: z.string(),
  description: z.string(),
  accent: accentSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Space = z.infer<typeof spaceSchema>;

export const boardSchema = z.object({
  id: idSchema,
  spaceId: idSchema,
  name: z.string(),
  color: accentSchema,
  order: z.string().min(1),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Board = z.infer<typeof boardSchema>;

export const columnSchema = z.object({
  id: idSchema,
  boardId: idSchema,
  title: z.string(),
  order: z.string().min(1),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Column = z.infer<typeof columnSchema>;

export const cardSchema = z.object({
  id: idSchema,
  boardId: idSchema,
  columnId: idSchema,
  title: z.string().min(1),
  bodyMd: z.string(),
  labels: z.array(z.string()),
  order: z.string().min(1),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Card = z.infer<typeof cardSchema>;

export const docSchema = z.object({
  id: idSchema,
  spaceId: idSchema,
  collection: collectionSchema,
  parentId: idSchema.nullable(),
  title: z.string(),
  bodyMd: z.string(),
  tags: z.array(z.string()),
  pinned: z.boolean(),
  order: z.string().min(1),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Doc = z.infer<typeof docSchema>;

export const spaceTimerCfgSchema = z.object({
  spaceId: idSchema,
  focusMin: z.number().finite().positive().max(1440),
  shortBreakMin: z.number().finite().positive().max(1440),
  longBreakMin: z.number().finite().positive().max(1440),
  roundsBeforeLong: z.number().int().positive().max(100),
});
export type SpaceTimerCfg = z.infer<typeof spaceTimerCfgSchema>;

export const DEFAULT_TIMER_CFG = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  roundsBeforeLong: 4,
} as const;

export const timerRunSchema = z.object({
  id: z.literal('active'),
  spaceId: idSchema,
  kind: timerKindSchema,
  endsAt: z.number().int().nullable(),
  remainingMs: z.number().int().nonnegative(),
  round: z.number().int().nonnegative(),
  startedAt: z.number().int().nonnegative(),
});
export type TimerRun = z.infer<typeof timerRunSchema>;

export const timerLogSchema = z.object({
  id: idSchema,
  spaceId: idSchema,
  kind: timerKindSchema,
  startedAt: timestampSchema,
  endedAt: timestampSchema,
  completed: z.boolean(),
});
export type TimerLog = z.infer<typeof timerLogSchema>;

export const appMetaSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
});
export type AppMeta = z.infer<typeof appMetaSchema>;

export const exportedSpaceSchema = z.object({
  space: spaceSchema,
  boards: z.array(
    z.object({
      board: boardSchema,
      columns: z.array(columnSchema),
      cards: z.array(cardSchema),
    }),
  ),
  docs: z.array(docSchema),
  timer: z.object({
    settings: spaceTimerCfgSchema,
    logs: z.array(timerLogSchema),
  }),
});
export type ExportedSpace = z.infer<typeof exportedSpaceSchema>;

export const exportEnvelopeSchema = z.object({
  app: z.literal('ferik-workspace'),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string().min(1),
  spaces: z.array(exportedSpaceSchema),
});
export type ExportEnvelope = z.infer<typeof exportEnvelopeSchema>;

export const BACKUP_STATE_KEY = 'backupState';
export const LAST_SPACE_KEY = 'lastSpaceId';
export const LAST_TOOL_KEY = 'lastToolBySpace';
export const LAST_BOARD_KEY = 'lastBoardBySpace';
export const LAST_PAGE_KEY = 'lastPageBySpace';
export const PERSISTENCE_REQUESTED_KEY = 'persistenceRequested';
export const ORIENTATION_HINT_DISMISSED_KEY = 'orientationHintDismissed';
export const SCHEMA_VERSION = 1;
export const APP_SLUG = 'ferik-workspace';
