import { describe, expect, it } from 'vitest';
import { advance, emptyPlayback, flush, type RunEvent, receive, setMode } from '@/domain';

const event = (seq: number): RunEvent => ({
  runId: 'r',
  seq,
  node: 'holder',
  step: 'proof.generated',
  status: 'completed',
  at: 0,
});

/** Replays the events in arrival order through the playback reducer. */
const playbackOf = (events: readonly RunEvent[], mode: Parameters<typeof emptyPlayback>[0] = 'auto') =>
  events.reduce(receive, emptyPlayback(mode));

const appliedSeqs = (state: ReturnType<typeof playbackOf>): number[] => state.applied.map((e) => e.seq);

describe('playback', () => {
  it('shows events at once in auto mode, ordered by seq', () => {
    const state = playbackOf([event(1), event(0)], 'auto');
    expect(appliedSeqs(state)).toEqual([0, 1]);
    expect(state.pending).toEqual([]);
  });

  it('holds events in step mode until advance', () => {
    let state = playbackOf([event(0), event(1)], 'step');
    expect(state.applied).toEqual([]);
    state = advance(state);
    expect(appliedSeqs(state)).toEqual([0]);
    expect(state.pending.map((e) => e.seq)).toEqual([1]);
  });

  it('drops an event whose seq was already received', () => {
    const state = playbackOf([event(0), event(0), event(1)], 'auto');
    expect(appliedSeqs(state)).toEqual([0, 1]);
  });

  it('advance on an empty queue changes nothing', () => {
    const state = emptyPlayback('step');
    expect(advance(state)).toBe(state);
  });

  it('flushes pending events when switching to auto', () => {
    const state = setMode(playbackOf([event(0), event(1)], 'step'), 'auto');
    expect(state.mode).toBe('auto');
    expect(state.applied).toHaveLength(2);
    expect(state.pending).toEqual([]);
  });

  it('flush applies everything that is pending', () => {
    expect(flush(playbackOf([event(0)], 'step')).applied).toHaveLength(1);
  });
});
