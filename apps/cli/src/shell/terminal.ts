import { clearScreenDown, cursorTo, emitKeypressEvents, moveCursor } from 'node:readline';
import { type EditorState, emptyState, type Key, reduce } from './editor.js';
import { type Frame, renderFrame } from './render.js';
import type { Search } from './search.js';

export interface Terminal {
  /** Prints a line above the prompt (service logs arrive at any time). */
  readonly write: (line: string) => void;
  /** Buffers `write` while another renderer (Clack) owns the screen. */
  readonly hold: () => void;
  readonly release: () => void;
  /** Resolves with the submitted line, or undefined when the user quits. */
  readonly readLine: (search: Search, history: readonly string[], status: () => string) => Promise<string | undefined>;
  /** Raw mode without a prompt: Ctrl+C calls `onInterrupt` instead of signalling every process. */
  readonly watchInterrupt: (onInterrupt: () => void) => () => void;
}

/** Owns the rows of the prompt block, so other output can be printed above it. */
const createScreen = (output: NodeJS.WriteStream) => {
  let frame: (() => Frame) | undefined;
  let drawnRow = 0;
  let held: string[] | undefined;

  const clear = (): void => {
    moveCursor(output, 0, -drawnRow);
    cursorTo(output, 0);
    clearScreenDown(output);
    drawnRow = 0;
  };

  const draw = (): void => {
    if (!frame) return;
    const { lines, cursorRow, cursorColumn } = frame();
    output.write(lines.join('\n'));
    moveCursor(output, 0, cursorRow - (lines.length - 1));
    cursorTo(output, cursorColumn);
    drawnRow = cursorRow;
  };

  return {
    redraw: (): void => {
      clear();
      draw();
    },
    /** Shows the block produced by `next`; undefined removes it. */
    show: (next: (() => Frame) | undefined): void => {
      if (frame) clear();
      frame = next;
      draw();
    },
    write: (line: string): void => {
      if (held) {
        held.push(line);
        return;
      }
      if (frame) clear();
      output.write(`${line}\n`);
      draw();
    },
    hold: (): void => {
      held ??= [];
    },
    release: (): void => {
      const lines = held ?? [];
      held = undefined;
      for (const line of lines) output.write(`${line}\n`);
    },
  };
};

export const createTerminal = (
  input: NodeJS.ReadStream = process.stdin,
  output: NodeJS.WriteStream = process.stdout,
): Terminal => {
  const screen = createScreen(output);

  const listen = (onKey: (chars: string | undefined, key: Key | undefined) => void): (() => void) => {
    emitKeypressEvents(input);
    input.setRawMode(true);
    input.on('keypress', onKey);
    input.resume();
    return () => {
      input.off('keypress', onKey);
      input.setRawMode(false);
      input.pause();
    };
  };

  return {
    write: screen.write,
    hold: screen.hold,
    release: screen.release,
    readLine: (search, history, status) =>
      new Promise((resolve) => {
        let state: EditorState = emptyState;
        const view = (): Frame => renderFrame(state, search, status(), output.columns || 80);
        // Service states change without a key press; redraw only then, so text selection survives.
        let shown = status();
        const ticker = setInterval(() => {
          if (status() === shown) return;
          shown = status();
          screen.redraw();
        }, 500);
        const finish = (result: string | undefined): void => {
          clearInterval(ticker);
          output.off('resize', screen.redraw);
          stopListening();
          screen.show(undefined);
          resolve(result);
        };
        const stopListening = listen((chars, key = {}) => {
          const outcome = reduce(state, { chars, key }, { search, history });
          if ('submit' in outcome) finish(outcome.submit);
          else if ('exit' in outcome) finish(undefined);
          else {
            state = outcome.state;
            screen.redraw();
          }
        });
        output.on('resize', screen.redraw);
        screen.show(view);
      }),
    watchInterrupt: (onInterrupt) =>
      listen((_chars, key) => {
        if (key?.ctrl && key.name === 'c') onInterrupt();
      }),
  };
};
