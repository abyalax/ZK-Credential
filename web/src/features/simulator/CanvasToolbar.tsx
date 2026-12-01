import { Panel, useReactFlow, useViewport } from '@xyflow/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { LayoutGrid, Maximize, Minimize, Play, ScanSearch, SkipForward, Square, ZoomIn, ZoomOut } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { CONFIGURATIONS } from '@/domain';
import { Button } from '@/ui/components/button';
import { defaultPositions } from './layout';
import {
  configurationAtom,
  nextStepAtom,
  nodePositionsAtom,
  playbackAtom,
  runAtom,
  scenarioIdAtom,
  scenariosAtom,
  startRunAtom,
  stopRunAtom,
} from './model';
import { OutcomeBanner } from './OutcomeBanner';

/**
 * In @xyflow/react 13 a bare number is pixels, so `0.25` meant no padding at all. The percentage leaves room for the
 * toolbar and the edge labels, which stick out past the node bounds React Flow measures. `maxZoom` keeps the nodes from
 * ballooning on a very wide screen or in fullscreen.
 */
export const INITIAL_FIT = { padding: '15%', maxZoom: 1.5 } as const;
export const FIT_OPTIONS = { ...INITIAL_FIT, duration: 250 } as const;

interface CanvasToolbarProps {
  readonly fullscreen: boolean;
  readonly onToggleFullscreen: () => void;
}

/** The canvas changes size when fullscreen toggles, and React Flow does not refit by itself. */
function useRefitOnToggle(fullscreen: boolean) {
  const { fitView } = useReactFlow();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => fitView(FIT_OPTIONS), 80);
    return () => clearTimeout(timer);
  }, [fullscreen, fitView]);
}

function ToolButton({
  label,
  onClick,
  children,
}: {
  readonly label: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Button variant="ghost" size="icon" className="size-8" onClick={onClick} aria-label={label} title={label}>
      {children}
    </Button>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-border" aria-hidden />;

function ZoomControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();
  return (
    <>
      <ToolButton label="Perkecil" onClick={() => zoomOut({ duration: 150 })}>
        <ZoomOut />
      </ToolButton>
      <button
        type="button"
        onClick={() => fitView(FIT_OPTIONS)}
        className="min-w-12 rounded-md px-1 text-center text-xs font-medium tabular-nums hover:bg-accent"
        aria-label="Sesuaikan tampilan"
        title="Klik untuk menyesuaikan tampilan"
      >
        {Math.round(zoom * 100)}%
      </button>
      <ToolButton label="Perbesar" onClick={() => zoomIn({ duration: 150 })}>
        <ZoomIn />
      </ToolButton>
    </>
  );
}

/** Zoom, fit, reset layout and fullscreen. Rendered inside <ReactFlow>, so the viewport hooks are available. */
function ViewControls({ fullscreen, onToggleFullscreen }: CanvasToolbarProps) {
  const { fitView } = useReactFlow();
  const setPositions = useSetAtom(nodePositionsAtom);
  useRefitOnToggle(fullscreen);

  const resetLayout = () => {
    setPositions(defaultPositions());
    requestAnimationFrame(() => fitView(FIT_OPTIONS));
  };

  return (
    <Panel position="top-right" className="flex items-center gap-0.5 rounded-md border bg-card p-1 shadow-sm">
      <ZoomControls />
      <Divider />
      <ToolButton label="Sesuaikan tampilan" onClick={() => fitView(FIT_OPTIONS)}>
        <ScanSearch />
      </ToolButton>
      <ToolButton label="Reset posisi node" onClick={resetLayout}>
        <LayoutGrid />
      </ToolButton>
      <Divider />
      <ToolButton label={fullscreen ? 'Keluar layar penuh (Esc)' : 'Layar penuh'} onClick={onToggleFullscreen}>
        {fullscreen ? <Minimize /> : <Maximize />}
      </ToolButton>
    </Panel>
  );
}

/** Fullscreen hides the page controls, so the minimum needed to run a scenario is repeated on the canvas. */
function FullscreenRunBar() {
  const configuration = useAtomValue(configurationAtom);
  const scenarioId = useAtomValue(scenarioIdAtom);
  const scenarios = useAtomValue(scenariosAtom);
  const run = useAtomValue(runAtom);
  const playback = useAtomValue(playbackAtom);
  const start = useSetAtom(startRunAtom);
  const stop = useSetAtom(stopRunAtom);
  const next = useSetAtom(nextStepAtom);
  const running = run.status === 'running';
  const scenario = scenarios.find((item) => item.id === scenarioId);
  const label = CONFIGURATIONS.find((item) => item.id === configuration)?.label;

  return (
    <Panel position="top-left" className="flex items-center gap-3 rounded-md border bg-card p-2 shadow-sm">
      <div className="min-w-0 max-w-72 text-xs leading-tight">
        <p className="truncate font-medium">{scenario?.title ?? scenarioId}</p>
        <p className="truncate text-muted-foreground">
          {configuration}
          {label ? ` · ${label}` : ''}
        </p>
      </div>
      {playback.mode === 'step' && (
        <Button variant="outline" size="sm" onClick={() => next()} disabled={playback.pending.length === 0}>
          <SkipForward /> Langkah berikutnya
        </Button>
      )}
      {running ? (
        <Button variant="destructive" size="sm" onClick={() => stop()}>
          <Square /> Hentikan
        </Button>
      ) : (
        <Button size="sm" onClick={() => start()} disabled={scenarios.length === 0}>
          <Play /> Jalankan
        </Button>
      )}
    </Panel>
  );
}

export function CanvasToolbar({ fullscreen, onToggleFullscreen }: CanvasToolbarProps) {
  return (
    <>
      <ViewControls fullscreen={fullscreen} onToggleFullscreen={onToggleFullscreen} />
      {fullscreen && <FullscreenRunBar />}
      {fullscreen && (
        <Panel position="bottom-center" className="w-[min(36rem,calc(100%-2rem))]">
          <OutcomeBanner />
        </Panel>
      )}
      <Panel position="bottom-left" className="pointer-events-none rounded bg-card/80 px-2 py-1 text-xs text-muted-foreground">
        {fullscreen
          ? 'Seret node untuk memindahkan · scroll untuk zoom · Esc untuk keluar'
          : 'Seret node untuk memindahkan · Ctrl/⌘ + scroll untuk zoom'}
      </Panel>
    </>
  );
}
