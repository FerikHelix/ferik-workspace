import { describe, expect, it } from 'vitest';
import {
  SPACE_PRESETS,
  SPACE_PRESET_IDS,
  getSpacePreset,
  isSpacePresetId,
} from '@/app/domain/presets';

describe('space presets catalog', () => {
  it('exposes the five built-in presets with metadata and previews', () => {
    expect(SPACE_PRESETS.map((preset) => preset.id)).toEqual([
      'blank',
      'todo',
      'project-tracker',
      'personal-planner',
      'study',
    ]);
    expect(SPACE_PRESET_IDS).toEqual(SPACE_PRESETS.map((preset) => preset.id));
    for (const preset of SPACE_PRESETS) {
      expect(preset.name.length).toBeGreaterThan(0);
      expect(preset.description.length).toBeGreaterThan(10);
      expect(preset.preview.length).toBeGreaterThan(0);
    }
    expect(isSpacePresetId('todo')).toBe(true);
    expect(isSpacePresetId('unknown')).toBe(false);
    expect(getSpacePreset(undefined).id).toBe('blank');
    expect(getSpacePreset('study').id).toBe('study');
    expect(() => getSpacePreset('unknown' as never)).toThrow(/unknown space preset/i);
  });

  it('defines blank and todo seed structure', () => {
    const blank = getSpacePreset('blank');
    expect(blank.boards).toEqual([]);
    expect(blank.docs).toEqual([]);
    expect(blank.timer).toEqual({});

    const todo = getSpacePreset('todo');
    expect(todo.boards.map((board) => board.name)).toEqual(['Todo']);
    expect(todo.boards[0].columns).toEqual(['Todo', 'In progress', 'Done']);
    expect(todo.docs).toEqual([]);
  });

  it('defines project tracker, planner, and study seeds', () => {
    const project = getSpacePreset('project-tracker');
    expect(project.boards[0]).toMatchObject({
      name: 'Roadmap',
      columns: ['Backlog', 'Next', 'In progress', 'Done'],
    });
    expect(project.docs.map((doc) => [doc.collection, doc.title])).toEqual([
      ['page', 'Project brief'],
      ['note', 'Meeting notes'],
    ]);
    expect(project.docs.every((doc) => doc.bodyMd.trim().length > 0)).toBe(true);

    const planner = getSpacePreset('personal-planner');
    expect(planner.boards[0]).toMatchObject({
      name: 'This week',
      columns: ['To do', 'Doing', 'Done'],
    });
    expect(planner.docs.map((doc) => [doc.collection, doc.title])).toEqual([
      ['page', 'Weekly review'],
      ['note', 'Inbox'],
    ]);

    const study = getSpacePreset('study');
    expect(study.boards[0]).toMatchObject({
      name: 'Study plan',
      columns: ['To study', 'Studying', 'Reviewed'],
    });
    expect(study.docs.map((doc) => [doc.collection, doc.title])).toEqual([
      ['page', 'Lecture notes'],
    ]);
    expect(study.timer).toEqual({
      focusMin: 50,
      shortBreakMin: 10,
      longBreakMin: 20,
      roundsBeforeLong: 3,
    });
  });
});
