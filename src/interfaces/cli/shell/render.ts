import { styleText } from 'node:util';
import { type EditorState, MAX_SUGGESTIONS, suggestionsFor } from './editor.js';
import type { Search } from './search.js';

export interface Frame {
  readonly lines: readonly string[];
  readonly cursorRow: number;
  readonly cursorColumn: number;
}

const PROMPT = 'zk › ';
const HINT = 'enter run · tab complete · ↑↓ select/history · ctrl+c clear/quit';

/** Every line is cut to the terminal width, so one line is always one row and redraws stay exact. */
const clip = (text: string, width: number): string => (text.length > width ? `${text.slice(0, Math.max(0, width - 1))}…` : text);

export const renderFrame = (state: EditorState, search: Search, status: string, columns: number): Frame => {
  const width = Math.max(20, columns - 1);
  const room = width - PROMPT.length;
  // Horizontal scroll keeps the cursor visible in long lines.
  const offset = Math.max(0, state.cursor - room + 1);
  const input = `${styleText(['bold', 'green'], PROMPT)}${state.text.slice(offset, offset + room)}`;

  const all = suggestionsFor(state, search);
  const first = Math.max(0, state.selected - MAX_SUGGESTIONS + 1);
  const suggestions = all.slice(first, first + MAX_SUGGESTIONS).map((entry, index) => {
    const line = clip(`  ${entry.name.padEnd(24)}${entry.description}`, width);
    const active = state.text !== '' && first + index === state.selected;
    return active ? styleText('inverse', line) : styleText('dim', line);
  });

  return {
    lines: [styleText('dim', clip(status, width)), input, ...suggestions, styleText('dim', clip(HINT, width))],
    cursorRow: 1,
    cursorColumn: PROMPT.length + state.cursor - offset,
  };
};
