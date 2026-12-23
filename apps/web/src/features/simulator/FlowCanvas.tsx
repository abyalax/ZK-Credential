import { Background, MarkerType, type OnNodesChange, ReactFlow } from '@xyflow/react';
import { useAtom, useAtomValue } from 'jotai';
import { useCallback, useMemo, useRef } from 'react';
import { GRAPH_EDGES, GRAPH_NODES, type GraphState } from '@/domain';
import { cn } from '@/ui/lib/cn';
import { CanvasToolbar, INITIAL_FIT } from './CanvasToolbar';
import { applyDimensionChanges, applyPositionChanges, type NodePositions, type NodeSizes } from './layout';
import { graphAtom, nodePositionsAtom, nodeSizesAtom } from './model';
import { PayloadEdge, type PayloadFlowEdge } from './PayloadEdge';
import { type RoleFlowNode, RoleNode } from './RoleNode';
import { useFullscreen } from './use-fullscreen';

const nodeTypes = { role: RoleNode };
const edgeTypes = { payload: PayloadEdge };

/** Handle ids per edge: [source handle, target handle, label side]. Two edges join holder and verifier, one per side. */
const ROUTES = {
  'issuer->holder': ['r-s', 'l-t', 'center'],
  'verifier->holder': ['tl-s', 'bl-t', 'left'],
  'holder->verifier': ['br-s', 'tr-t', 'right'],
  'verifier->contract': ['l-s', 'r-t', 'center'],
} as const;

const useFlowNodes = (graph: GraphState, positions: NodePositions, sizes: NodeSizes): RoleFlowNode[] =>
  useMemo(
    () =>
      GRAPH_NODES.map(({ id, label, caption }) => ({
        id,
        type: 'role',
        position: positions[id],
        measured: sizes[id],
        data: { id, label, caption, state: graph.nodes[id] },
      })),
    [graph.nodes, positions, sizes],
  );

const useFlowEdges = (graph: GraphState): PayloadFlowEdge[] =>
  useMemo(
    () =>
      GRAPH_EDGES.map(({ id, source, target, label }) => {
        const [sourceHandle, targetHandle, side] = ROUTES[id];
        const state = graph.edges[id];
        return {
          id,
          source,
          target,
          sourceHandle,
          targetHandle,
          type: 'payload',
          markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
          data: { label, status: state.status, payload: state.payload, side },
        };
      }),
    [graph.edges],
  );

export function FlowCanvas() {
  const graph = useAtomValue(graphAtom);
  const [positions, setPositions] = useAtom(nodePositionsAtom);
  const [sizes, setSizes] = useAtom(nodeSizesAtom);
  const nodes = useFlowNodes(graph, positions, sizes);
  const edges = useFlowEdges(graph);
  const section = useRef<HTMLElement>(null);
  const fullscreen = useFullscreen(section);

  const onNodesChange: OnNodesChange<RoleFlowNode> = useCallback(
    (changes) => {
      const list = changes.toArray();
      setPositions((current) => applyPositionChanges(current, list));
      setSizes((current) => applyDimensionChanges(current, list));
    },
    [setPositions, setSizes],
  );

  return (
    <section
      ref={section}
      className={cn(
        'overflow-hidden bg-card',
        fullscreen.active ? 'fixed inset-0 z-50 h-dvh w-full' : 'h-[clamp(560px,75vh,920px)] rounded-lg border',
      )}
      aria-label="Alur Issuer, Holder, Verifier, dan Contract"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        fitView
        fitViewOptions={INITIAL_FIT}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable={false}
        panOnDrag
        // A plain wheel scrolls the page; Ctrl/Cmd + wheel (and trackpad pinch) zooms. Fullscreen has no page to scroll.
        zoomOnScroll={fullscreen.active}
        zoomOnPinch
        zoomOnDoubleClick={false}
        preventScrolling={fullscreen.active}
        minZoom={0.3}
        maxZoom={2.5}
      >
        <Background gap={24} size={1.2} color="var(--border)" />
        <CanvasToolbar fullscreen={fullscreen.active} onToggleFullscreen={fullscreen.toggle} />
      </ReactFlow>
    </section>
  );
}
