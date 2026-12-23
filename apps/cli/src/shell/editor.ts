import type { Entry, Search } from './search.js';

/** Pure state of the input line; `reduce` handles one key press. */
export interface EditorState {
  readonly text: string;
  readonly cursor: number;
  readonly selected: number;
  /** True once the user moved through the suggestions with the arrows. */
  readonly picked: boolean;
  /** Position in history while browsing it, otherwise undefined. */
  readonly historyIndex: number | undefined;
}

export interface Key {
  readonly name?: string | undefined;
  readonly ctrl?: boolean | undefined;
  readonly meta?: boolean | undefined;
}

export interface Press {
  readonly chars: string | undefined;
  readonly key: Key;
}

/** Where suggestions and history come from. */
export interface Sources {
  readonly search: Search;
  readonly history: readonly string[];
}

export type Outcome = { readonly state: EditorState } | { readonly submit: string } | { readonly exit: true };

export const MAX_SUGGESTIONS = 6;

export const emptyState: EditorState = { text: '', cursor: 0, selected: 0, picked: false, historyIndex: undefined };

/** Suggestions are offered while the command name is being typed. */
export const suggestionsFor = (state: EditorState, search: Search): readonly Entry[] =>
  state.historyIndex !== undefined || /\s/.test(state.text) ? [] : search(state.text);

const edit = (text: string, cursor: number): EditorState => ({ ...emptyState, text, cursor });

const move = (state: EditorState, cursor: number): EditorState => ({
  ...state,
  cursor: Math.max(0, Math.min(state.text.length, cursor)),
});

const insert = ({ text, cursor }: EditorState, chars: string): EditorState =>
  edit(text.slice(0, cursor) + chars + text.slice(cursor), cursor + chars.length);

const erase = ({ text, cursor }: EditorState, from: number, to: number = cursor): EditorState =>
  edit(text.slice(0, from) + text.slice(to), from);

const previousWord = ({ text, cursor }: EditorState): number => text.slice(0, cursor).replace(/\S*\s*$/, '').length;

const browseHistory = (state: EditorState, history: readonly string[], step: -1 | 1): EditorState => {
  const index = (state.historyIndex ?? history.length) + step;
  if (index < 0) return state;
  const line = history[index];
  if (line === undefined) return emptyState;
  return { ...edit(line, line.length), historyIndex: index };
};

/** Up/down move through suggestions when some text is typed, through history otherwise. */
const vertical = (state: EditorState, step: -1 | 1, search: Search, history: readonly string[]): EditorState => {
  const count = suggestionsFor(state, search).length;
  if (!state.text || count === 0) return browseHistory(state, history, step);
  const selected = state.picked ? (state.selected + step + count) % count : step === 1 ? Math.min(1, count - 1) : count - 1;
  return { ...state, selected, picked: true };
};

const complete = (state: EditorState, search: Search): EditorState => {
  const entry = suggestionsFor(state, search)[state.selected];
  return entry ? edit(`${entry.name} `, entry.name.length + 1) : state;
};

const submit = (state: EditorState, search: Search): Outcome => {
  const line = state.text.trim();
  if (!line) return { state };
  const suggestions = suggestionsFor(state, search);
  const exact = suggestions.some(({ name }) => name === line);
  if (exact && !state.picked) return { submit: line };
  return { submit: suggestions[state.selected]?.name ?? line };
};

type Handler = (state: EditorState, search: Search, history: readonly string[]) => Outcome;

const to = (next: EditorState): Outcome => ({ state: next });

const CONTROL: Readonly<Record<string, Handler>> = {
  a: (state) => to(move(state, 0)),
  e: (state) => to(move(state, state.text.length)),
  u: (state) => to(erase(state, 0)),
  k: (state) => to(erase(state, state.cursor, state.text.length)),
  w: (state) => to(erase(state, previousWord(state))),
  c: (state) => (state.text ? to(emptyState) : { exit: true }),
  d: (state) => (state.text ? to(state) : { exit: true }),
};

const NAMED: Readonly<Record<string, Handler>> = {
  return: submit,
  enter: submit,
  tab: (state, search) => to(complete(state, search)),
  escape: () => to(emptyState),
  backspace: (state) => to(state.cursor > 0 ? erase(state, state.cursor - 1) : state),
  delete: (state) => to(erase(state, state.cursor, state.cursor + 1)),
  left: (state) => to(move(state, state.cursor - 1)),
  right: (state) => to(move(state, state.cursor + 1)),
  home: (state) => to(move(state, 0)),
  end: (state) => to(move(state, state.text.length)),
  up: (state, search, history) => to(vertical(state, -1, search, history)),
  down: (state, search, history) => to(vertical(state, 1, search, history)),
};

export const reduce = (state: EditorState, { chars, key }: Press, { search, history }: Sources): Outcome => {
  const handler = key.ctrl ? CONTROL[key.name ?? ''] : NAMED[key.name ?? ''];
  if (handler) return handler(state, search, history);
  // Printable input, including pasted text; control sequences are ignored.
  const printable = !(key.ctrl || key.meta) && chars && !/\p{Cc}/u.test(chars);
  return to(printable ? insert(state, chars) : state);
};
