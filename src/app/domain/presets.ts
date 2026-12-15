import type { Accent, Collection, SpaceTimerCfg } from '@/app/domain/schemas';

export const SPACE_PRESET_IDS = [
  'blank',
  'todo',
  'project-tracker',
  'personal-planner',
  'study',
] as const;
export type SpacePresetId = (typeof SPACE_PRESET_IDS)[number];

export interface PresetBoard {
  name: string;
  color: Accent;
  columns: string[];
}

export interface PresetDoc {
  collection: Collection;
  title: string;
  bodyMd: string;
  tags: string[];
  pinned: boolean;
}

export type PresetTimer = Partial<Omit<SpaceTimerCfg, 'spaceId'>>;

export interface SpacePresetDefinition {
  id: SpacePresetId;
  name: string;
  description: string;
  preview: string[];
  boards: PresetBoard[];
  docs: PresetDoc[];
  timer: PresetTimer;
}

export const SPACE_PRESETS: readonly SpacePresetDefinition[] = [
  {
    id: 'blank',
    name: 'Blank',
    description: 'An empty space — start from scratch.',
    preview: ['No starter boards, pages, or notes', 'Default 25/5/15 minute timer'],
    boards: [],
    docs: [],
    timer: {},
  },
  {
    id: 'todo',
    name: 'Todo',
    description: 'A simple task board for keeping everyday work moving.',
    preview: ['Board "Todo" with 3 columns: Todo, In progress, Done'],
    boards: [{ name: 'Todo', color: 'moss', columns: ['Todo', 'In progress', 'Done'] }],
    docs: [],
    timer: {},
  },
  {
    id: 'project-tracker',
    name: 'Project tracker',
    description: 'Plan a project from backlog to done with a brief and meeting notes.',
    preview: [
      'Board "Roadmap" with 4 columns: Backlog, Next, In progress, Done',
      'Page "Project brief"',
      'Note "Meeting notes"',
    ],
    boards: [
      {
        name: 'Roadmap',
        color: 'indigo',
        columns: ['Backlog', 'Next', 'In progress', 'Done'],
      },
    ],
    docs: [
      {
        collection: 'page',
        title: 'Project brief',
        bodyMd: [
          '# Project brief',
          '',
          '## Goal',
          'What are we building, and why?',
          '',
          '## Scope',
          '- In scope:',
          '- Out of scope:',
          '',
          '## Milestones',
          '- [ ] Milestone 1',
          '- [ ] Milestone 2',
          '',
          '## Open questions',
          '- ',
        ].join('\n'),
        tags: [],
        pinned: false,
      },
      {
        collection: 'note',
        title: 'Meeting notes',
        bodyMd: [
          '# Meeting notes',
          '',
          '- Date:',
          '- Attendees:',
          '- Decisions:',
          '- Action items:',
        ].join('\n'),
        tags: [],
        pinned: false,
      },
    ],
    timer: {},
  },
  {
    id: 'personal-planner',
    name: 'Personal planner',
    description: 'Organize your week with a simple board, review page, and inbox note.',
    preview: [
      'Board "This week" with 3 columns: To do, Doing, Done',
      'Page "Weekly review"',
      'Note "Inbox"',
    ],
    boards: [
      { name: 'This week', color: 'ochre', columns: ['To do', 'Doing', 'Done'] },
    ],
    docs: [
      {
        collection: 'page',
        title: 'Weekly review',
        bodyMd: [
          '# Weekly review',
          '',
          '## Wins',
          '- ',
          '',
          '## What moved forward',
          '- ',
          '',
          '## Blockers',
          '- ',
          '',
          '## Next week',
          '- [ ] ',
        ].join('\n'),
        tags: [],
        pinned: false,
      },
      {
        collection: 'note',
        title: 'Inbox',
        bodyMd: 'Capture quick thoughts here, then move them into the right place.',
        tags: [],
        pinned: false,
      },
    ],
    timer: {},
  },
  {
    id: 'study',
    name: 'Study',
    description: 'Track study topics and keep longer focus sessions.',
    preview: [
      'Board "Study plan" with 3 columns: To study, Studying, Reviewed',
      'Page "Lecture notes"',
      'Timer: 50 min focus, 10 min short break, 20 min long break, 3 rounds',
    ],
    boards: [
      {
        name: 'Study plan',
        color: 'plum',
        columns: ['To study', 'Studying', 'Reviewed'],
      },
    ],
    docs: [
      {
        collection: 'page',
        title: 'Lecture notes',
        bodyMd: [
          '# Lecture notes',
          '',
          '## Key ideas',
          '- ',
          '',
          '## Questions',
          '- ',
          '',
          '## Summary',
          '',
        ].join('\n'),
        tags: [],
        pinned: false,
      },
    ],
    timer: {
      focusMin: 50,
      shortBreakMin: 10,
      longBreakMin: 20,
      roundsBeforeLong: 3,
    },
  },
];

export function isSpacePresetId(value: unknown): value is SpacePresetId {
  return typeof value === 'string' && (SPACE_PRESET_IDS as readonly string[]).includes(value);
}

export function getSpacePreset(id: SpacePresetId | undefined = 'blank'): SpacePresetDefinition {
  const preset = SPACE_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`Unknown space preset: ${String(id)}`);
  return preset;
}
