import { describe, expect, it } from 'vitest';
import { commandNames } from '../../../src/interfaces/cli/index.js';
import { resolveServices } from '../../../src/interfaces/cli/services/definitions.js';
import { REQUIRED_INPUTS } from '../../../src/interfaces/cli/shell/catalog.js';
import { type EditorState, emptyState, type Key, reduce } from '../../../src/interfaces/cli/shell/editor.js';
import { createSearch } from '../../../src/interfaces/cli/shell/search.js';
import { formatArgv, tokenize } from '../../../src/interfaces/cli/shell/tokenize.js';

const search = createSearch([
  { name: 'issue', description: 'Issue a credential' },
  { name: 'issuer-info', description: 'Show the issuer' },
  { name: 'challenge', description: 'Issue a challenge' },
]);

const type = (text: string): EditorState =>
  [...text].reduce<EditorState>((state, char) => {
    const outcome = reduce(state, { chars: char, key: {} }, { search, history: [] });
    return 'state' in outcome ? outcome.state : state;
  }, emptyState);

const press = (state: EditorState, name: string, history: readonly string[] = [], ctrl = false) =>
  reduce(state, { chars: undefined, key: { name, ctrl } satisfies Key }, { search, history });

describe('shell editor', () => {
  it('runs an exact name, and the best fuzzy match for a typo', () => {
    expect(press(type('issue'), 'return')).toEqual({ submit: 'issue' });
    expect(press(type('chalenge'), 'return')).toEqual({ submit: 'challenge' });
  });

  it('runs the entry chosen with the arrows', () => {
    const moved = press(type('issue'), 'down');
    expect('state' in moved && press(moved.state, 'return')).toEqual({ submit: 'issuer-info' });
  });

  it('keeps inline arguments', () => {
    expect(press(type('issue --gpa 3.75'), 'return')).toEqual({ submit: 'issue --gpa 3.75' });
  });

  it('browses history on an empty line and quits with ctrl+c', () => {
    expect(press(emptyState, 'up', ['status'])).toMatchObject({ state: { text: 'status' } });
    expect(press(emptyState, 'c', [], true)).toEqual({ exit: true });
  });
});

describe('shell helpers', () => {
  it('splits quoted arguments and hides passwords', () => {
    expect(tokenize(`issue --name "Ani Putri" --gpa=3.5`)).toEqual(['issue', '--name', 'Ani Putri', '--gpa=3.5']);
    expect(formatArgv(['user-create', '--password=secret'])).toBe('user-create --password=***');
  });

  it('only prompts for registered commands', () => {
    expect(Object.keys(REQUIRED_INPUTS).filter((name) => !commandNames.includes(name))).toEqual([]);
  });

  it('orders services by dependency', () => {
    expect(resolveServices(['web', 'chain'])).toEqual(['chain', 'web']);
    expect(resolveServices(['db'])).toBeUndefined();
  });
});
