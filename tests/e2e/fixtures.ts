const baseTime = 1_700_000_000_000;

export interface FixtureOptions {
  id: string;
  name: string;
  accent?: 'clay' | 'moss' | 'indigo' | 'ochre' | 'plum' | 'slate';
  description?: string;
  withData?: boolean;
  schemaVersion?: number;
  legacy?: boolean;
  extraLogs?: boolean;
}

export function makeSpaceFixture(options: FixtureOptions) {
  const {
    id,
    name,
    accent = 'clay',
    description = '',
    withData = true,
    extraLogs = true,
  } = options;
  const space = {
    id,
    name,
    description,
    accent,
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  if (!withData) {
    return {
      space,
      boards: [],
      docs: [],
      timer: {
        settings: { spaceId: id, focusMin: 25, shortBreakMin: 5, longBreakMin: 15, roundsBeforeLong: 4 },
        logs: [],
      },
    };
  }
  const board = {
    id: `${id}-board-1`,
    spaceId: id,
    name: `${name} Board`,
    color: 'moss',
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const colTodo = {
    id: `${id}-col-todo`,
    boardId: board.id,
    title: 'Todo',
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const colDone = {
    id: `${id}-col-done`,
    boardId: board.id,
    title: 'Done',
    order: 'a1',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const card1 = {
    id: `${id}-card-1`,
    boardId: board.id,
    columnId: colTodo.id,
    title: 'Imported Card One',
    bodyMd: 'First body',
    labels: ['imported', 'alpha'],
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const card2 = {
    id: `${id}-card-2`,
    boardId: board.id,
    columnId: colTodo.id,
    title: 'Imported Card Two',
    bodyMd: 'Second body',
    labels: [],
    order: 'a1',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const card3 = {
    id: `${id}-card-3`,
    boardId: board.id,
    columnId: colDone.id,
    title: 'Imported Card Done',
    bodyMd: '',
    labels: ['done'],
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const parentPage = {
    id: `${id}-page-parent`,
    spaceId: id,
    collection: 'page',
    parentId: null,
    title: 'Imported Parent Page',
    bodyMd: 'Parent body',
    tags: [],
    pinned: false,
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const childPage = {
    id: `${id}-page-child`,
    spaceId: id,
    collection: 'page',
    parentId: parentPage.id,
    title: 'Imported Child Page',
    bodyMd: 'Child body',
    tags: [],
    pinned: false,
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const note = {
    id: `${id}-note-1`,
    spaceId: id,
    collection: 'note',
    parentId: null,
    title: '',
    bodyMd: 'Imported note first line\nSecond line',
    tags: ['fixture-tag', 'keep'],
    pinned: true,
    order: 'a0',
    createdAt: baseTime,
    updatedAt: baseTime,
  };
  const settings = {
    spaceId: id,
    focusMin: 17,
    shortBreakMin: 3,
    longBreakMin: 9,
    roundsBeforeLong: 2,
  };
  const logs = [
    {
      id: `${id}-log-1`,
      spaceId: id,
      kind: 'focus',
      startedAt: baseTime,
      endedAt: baseTime + 60_000,
      completed: true,
    },
  ];
  if (extraLogs) {
    logs.push({
      id: `${id}-log-2`,
      spaceId: id,
      kind: 'shortBreak',
      startedAt: baseTime + 61_000,
      endedAt: baseTime + 121_000,
      completed: true,
    });
  }
  return {
    space,
    boards: [
      {
        board,
        columns: [colTodo, colDone],
        cards: [card1, card2, card3],
      },
    ],
    docs: [parentPage, childPage, note],
    timer: { settings, logs },
  };
}

export function makeEnvelope(options: FixtureOptions[]) {
  return {
    app: 'ferik-workspace',
    schemaVersion: 1,
    exportedAt: new Date(baseTime).toISOString(),
    spaces: options.map(makeSpaceFixture),
  };
}

export function makeLegacyV0Envelope(options: FixtureOptions[]) {
  const current = makeEnvelope(options);
  return {
    version: 0,
    exportedAt: current.exportedAt,
    spaces: current.spaces,
  };
}
