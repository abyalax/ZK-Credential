import type { NodeChange } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import { GRAPH_NODES } from '@/domain';
import { applyDimensionChanges, applyPositionChanges, defaultPositions } from '../src/features/simulator/layout';

const move = (id: string, x: number, y: number): NodeChange => ({ id, type: 'position', position: { x, y }, dragging: true });

describe('defaultPositions', () => {
  it('starts every node at the fixed topology coordinates', () => {
    const positions = defaultPositions();
    for (const { id, x, y } of GRAPH_NODES) expect(positions[id]).toEqual({ x, y });
  });
});

describe('applyPositionChanges', () => {
  it('moves only the node that was dragged', () => {
    const before = defaultPositions();
    const after = applyPositionChanges(before, [move('holder', 500, 40)]);
    expect(after.holder).toEqual({ x: 500, y: 40 });
    expect(after.issuer).toEqual(before.issuer);
    expect(after.verifier).toEqual(before.verifier);
    expect(after.contract).toEqual(before.contract);
  });

  it('does not mutate the previous positions', () => {
    const before = defaultPositions();
    const snapshot = structuredClone(before);
    applyPositionChanges(before, [move('issuer', 1, 2)]);
    expect(before).toEqual(snapshot);
  });

  it('applies several changes from one drag batch', () => {
    const after = applyPositionChanges(defaultPositions(), [
      move('issuer', 10, 10),
      move('contract', 20, 20),
      move('issuer', 30, 30),
    ]);
    expect(after.issuer).toEqual({ x: 30, y: 30 });
    expect(after.contract).toEqual({ x: 20, y: 20 });
  });

  it('ignores selection, dimension and unknown-node changes and keeps the same object', () => {
    const before = defaultPositions();
    const after = applyPositionChanges(before, [
      { id: 'holder', type: 'select', selected: true },
      { id: 'holder', type: 'dimensions', dimensions: { width: 256, height: 120 } },
      move('not-a-node', 5, 5),
      { id: 'holder', type: 'position', dragging: false },
    ]);
    expect(after).toBe(before);
  });

  it('keeps the same object when a node is reported at the position it already has', () => {
    const before = defaultPositions();
    expect(applyPositionChanges(before, [move('verifier', before.verifier.x, before.verifier.y)])).toBe(before);
  });
});

describe('applyDimensionChanges', () => {
  const measure = (id: string, width: number, height: number): NodeChange => ({
    id,
    type: 'dimensions',
    dimensions: { width, height },
  });

  it('stores the measured size per node without touching the others', () => {
    const sizes = applyDimensionChanges({}, [measure('issuer', 256, 120), measure('holder', 256, 140)]);
    expect(sizes).toEqual({ issuer: { width: 256, height: 120 }, holder: { width: 256, height: 140 } });
  });

  it('replaces a size when the node grows, for example when a rejection reason appears', () => {
    const before = applyDimensionChanges({}, [measure('verifier', 256, 120)]);
    expect(applyDimensionChanges(before, [measure('verifier', 256, 190)]).verifier).toEqual({ width: 256, height: 190 });
    expect(before.verifier).toEqual({ width: 256, height: 120 });
  });

  it('ignores other change types, unknown nodes and unchanged sizes, keeping the same object', () => {
    const before = applyDimensionChanges({}, [measure('contract', 256, 130)]);
    const after = applyDimensionChanges(before, [
      measure('contract', 256, 130),
      measure('not-a-node', 1, 1),
      { id: 'contract', type: 'select', selected: true },
      move('contract', 5, 5),
      { id: 'contract', type: 'dimensions' },
    ]);
    expect(after).toBe(before);
  });
});
