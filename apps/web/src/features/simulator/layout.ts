import type { Dimensions, NodeChange, XYPosition } from '@xyflow/react';
import { GRAPH_NODES, type NodeId } from '@/domain';

/** Where each role node sits on the canvas. The topology is fixed; only the positions can be moved by the viewer. */
export type NodePositions = Readonly<Record<NodeId, XYPosition>>;

const origin = (id: NodeId): XYPosition => {
  const node = GRAPH_NODES.find((item) => item.id === id);
  return { x: node?.x ?? 0, y: node?.y ?? 0 };
};

export const defaultPositions = (): NodePositions => ({
  issuer: origin('issuer'),
  holder: origin('holder'),
  verifier: origin('verifier'),
  contract: origin('contract'),
});

const isNodeId = (id: string): id is NodeId => GRAPH_NODES.some((node) => node.id === id);

/**
 * Folds React Flow's drag output into the stored positions. Anything that is not a position change of one of our
 * nodes (selection, measured dimensions, ...) is ignored, and the same object comes back when nothing moved so
 * that Jotai does not re-render for nothing.
 */
export const applyPositionChanges = (positions: NodePositions, changes: readonly NodeChange[]): NodePositions => {
  const next: Record<NodeId, XYPosition> = { ...positions };
  let moved = false;
  for (const change of changes) {
    if (change.type !== 'position' || !change.position || !isNodeId(change.id)) continue;
    const current = next[change.id];
    if (current.x === change.position.x && current.y === change.position.y) continue;
    next[change.id] = { x: change.position.x, y: change.position.y };
    moved = true;
  }
  return moved ? next : positions;
};

/** Sizes React Flow measured for each node. A controlled flow has to hand them back, or dragging logs error 015. */
export type NodeSizes = Readonly<Partial<Record<NodeId, Dimensions>>>;

export const applyDimensionChanges = (sizes: NodeSizes, changes: readonly NodeChange[]): NodeSizes => {
  let next: Partial<Record<NodeId, Dimensions>> | undefined;
  for (const change of changes) {
    if (change.type !== 'dimensions' || !change.dimensions || !isNodeId(change.id)) continue;
    const { width, height } = change.dimensions;
    const current = (next ?? sizes)[change.id];
    if (current?.width === width && current.height === height) continue;
    next ??= { ...sizes };
    next[change.id] = { width, height };
  }
  return next ?? sizes;
};
