import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  ControlButton,
  getBezierPath,
  Position,
  useReactFlow,
  useStore,
  type Edge,
  type Node,
} from "@xyflow/react";
import type { Origin } from "../api/types";
import { relationshipKind } from "./relationships";
import { PIN_WIDTH, PIN_HEIGHT, threadHandles } from "./board-layout";
import { paperOutline } from "./paper-note";
import {
  cardKind,
  cardColors,
  markedOrigin,
  threadCategory,
  threadColors,
} from "./board-colors";
import {
  boundsOf,
  clampViewToContent,
  dragView,
  drawingTransform,
  flowToMap,
  frameContent,
  grabOffset,
  mapToFlow,
  unionBounds,
  viewRect,
  type Bounds,
  type MapFrame,
  type Point,
} from "./minimap-geometry";

export function nodeSize(node: Node) {
  return {
    width: node.measured?.width ?? node.width ?? PIN_WIDTH,
    height: node.measured?.height ?? node.height ?? PIN_HEIGHT,
  };
}

/** Current viewport in flow units. */
function useFlowView(): Bounds & { zoom: number } {
  const transform = useStore((state) => state.transform);
  const flowWidth = useStore((state) => state.width);
  const flowHeight = useStore((state) => state.height);
  const zoom = transform[2] || 1;
  return {
    x: -transform[0] / zoom,
    y: -transform[1] / zoom,
    width: Math.max(flowWidth, 1) / zoom,
    height: Math.max(flowHeight, 1) / zoom,
    zoom,
  };
}

const sameBounds = (a: Bounds, b: Bounds, tolerance = 0) =>
  Math.abs(a.x - b.x) <= tolerance &&
  Math.abs(a.y - b.y) <= tolerance &&
  Math.abs(a.width - b.width) <= tolerance &&
  Math.abs(a.height - b.height) <= tolerance;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Eases the framed extent toward its target, so the map rescales smoothly when
 * the view leaves the pins or comes back. Reduced motion jumps straight there.
 */
function useEasedBounds(target: Bounds): Bounds {
  const shown = useRef(target);
  const goal = useRef(target);
  goal.current = target;
  const frameRequest = useRef(0);
  const [, rerender] = useState(0);
  const { x, y, width, height } = target;
  useEffect(() => {
    const next = { x, y, width, height };
    if (sameBounds(shown.current, next)) return;
    if (
      prefersReducedMotion() ||
      typeof requestAnimationFrame === "undefined"
    ) {
      shown.current = next;
      rerender((tick) => tick + 1);
      return;
    }
    if (frameRequest.current) return; // the running loop reads `goal`
    let last = performance.now();
    const step = (now: number) => {
      const k = 1 - Math.exp(-Math.max(now - last, 0) / 70);
      last = now;
      const to = goal.current;
      const from = shown.current;
      const eased = {
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k,
        width: from.width + (to.width - from.width) * k,
        height: from.height + (to.height - from.height) * k,
      };
      if (sameBounds(eased, to, Math.max(to.width, to.height) / 1500)) {
        shown.current = to;
        frameRequest.current = 0;
      } else {
        shown.current = eased;
        frameRequest.current = requestAnimationFrame(step);
      }
      rerender((tick) => tick + 1);
    };
    frameRequest.current = requestAnimationFrame(step);
  }, [x, y, width, height]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frameRequest.current);
      frameRequest.current = 0;
    },
    [],
  );
  return shown.current;
}

/**
 * Overview of the pins. The map frames the pins and, once the view reaches past
 * them, the view as well, so the viewport rectangle is always on the map (as in
 * Excalidraw): zooming far out or panning away shrinks the pins instead of
 * losing the rectangle. The map's size follows the pins alone, the scale eases
 * between framings, and it holds still while the rectangle is dragged. Dragging
 * moves the board as if holding the rectangle. `frameNodes` (every pin of the
 * case) keeps the framing fixed while a replay reveals pins one by one.
 */
export function CanvasMinimap({ frameNodes }: { frameNodes?: Node[] } = {}) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const view = useFlowView();
  const { setViewport } = useReactFlow();
  const framed = frameNodes?.length ? frameNodes : nodes;
  const pins = useMemo(
    () =>
      boundsOf(framed.map((node) => ({ ...node.position, ...nodeSize(node) }))),
    [framed],
  );
  // While the rectangle is dragged, the framing is frozen at the press.
  const [frozen, setFrozen] = useState<Bounds | null>(null);
  const extent = useEasedBounds(frozen ?? unionBounds(pins, view));
  const frame = useMemo(() => frameContent(extent, { pins }), [extent, pins]);
  const latest = useRef({ frame, view, pins });
  latest.current = { frame, view, pins };
  const drag = useRef<{
    offset: Point;
    pointerId: number;
    bounds: Bounds;
  } | null>(null);
  // Keep the drawing in a fixed coordinate system. Even while the map
  // eases beyond the pins, only the group transform and view overlay move.
  const drawing = useMemo(() => frameContent(pins), [pins]);
  const { x, y, scale } = drawingTransform(drawing, frame);
  const rect = viewRect(frame, view);

  function pointerToFlow(clientX: number, clientY: number, target: Element) {
    const box = target.getBoundingClientRect();
    const { frame: current } = latest.current;
    return mapToFlow(current, {
      x: ((clientX - box.left) / box.width) * current.width,
      y: ((clientY - box.top) / box.height) * current.height,
    });
  }

  function moveTo(origin: Point, duration = 0) {
    const zoom = latest.current.view.zoom;
    void setViewport(
      { x: -origin.x * zoom, y: -origin.y * zoom, zoom },
      duration ? { duration } : undefined,
    );
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const step = event.shiftKey ? 0.5 : 0.2;
    const { view: current, pins: currentPins } = latest.current;
    const delta =
      event.key === "ArrowLeft"
        ? { x: -current.width * step, y: 0 }
        : event.key === "ArrowRight"
          ? { x: current.width * step, y: 0 }
          : event.key === "ArrowUp"
            ? { x: 0, y: -current.height * step }
            : event.key === "ArrowDown"
              ? { x: 0, y: current.height * step }
              : null;
    if (!delta) return;
    event.preventDefault();
    // Arrow keys can centre on any edge of the pins so nothing stays trapped under overlays.
    moveTo(
      clampViewToContent(
        { ...current, x: current.x + delta.x, y: current.y + delta.y },
        currentPins,
      ),
      180,
    );
  }

  // Overlays that must clear the minimap (the Ask widget on narrow boards, the run panel) read its rendered height,
  // which follows the board's aspect ratio. Published on the board panel, which both share.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const host = root?.closest<HTMLElement>(".case-board-panel");
    if (!root || !host || typeof ResizeObserver === "undefined") return;
    const publish = () =>
      host.style.setProperty("--minimap-height", `${root.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(root);
    return () => {
      observer.disconnect();
      host.style.removeProperty("--minimap-height");
    };
  }, []);

  return (
    <div ref={rootRef} className="board-minimap nopan nodrag nowheel">
      <svg
        className="board-minimap-map"
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
        role="application"
        tabIndex={0}
        aria-label="Canvas overview. Drag the highlighted area, or use the arrow keys, to move the view."
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.stopPropagation();
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          const pointer = pointerToFlow(
            event.clientX,
            event.clientY,
            event.currentTarget,
          );
          const { view: current, pins: currentPins } = latest.current;
          const offset = grabOffset(current, pointer);
          // Freeze the framing at the press so the map holds still under the pointer;
          // dragging clamps against the pins (with half-viewport margin to clear docks/chrome)
          // so repeated drags never expand the map indefinitely.
          const frozenBounds = unionBounds(currentPins, current);
          drag.current = {
            offset,
            pointerId: event.pointerId,
            bounds: currentPins,
          };
          setFrozen(frozenBounds);
          moveTo(dragView(current, pointer, offset, currentPins));
        }}
        onPointerMove={(event) => {
          if (drag.current?.pointerId !== event.pointerId) return;
          const pointer = pointerToFlow(
            event.clientX,
            event.clientY,
            event.currentTarget,
          );
          moveTo(
            dragView(
              latest.current.view,
              pointer,
              drag.current.offset,
              drag.current.bounds,
            ),
          );
        }}
        onPointerUp={() => {
          drag.current = null;
          setFrozen(null);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setFrozen(null);
        }}
        onWheel={(event) => {
          event.stopPropagation();
        }}
      >
        <g transform={`translate(${x} ${y}) scale(${scale})`}>
          <MinimapDrawing nodes={nodes} edges={edges} frame={drawing} />
        </g>
        <path
          className="board-minimap-mask"
          fillRule="evenodd"
          d={`M0 0H${frame.width}V${frame.height}H0Z M${rect.x} ${rect.y}h${rect.width}v${rect.height}h${-rect.width}Z`}
        />
        <rect
          className="board-minimap-view"
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.height}
          rx={2}
        />
      </svg>
    </div>
  );
}

const MinimapDrawing = memo(function MinimapDrawing({
  nodes,
  edges,
  frame,
}: {
  nodes: Node[];
  edges: Edge[];
  frame: MapFrame;
}) {
  // Keep the entire drawing in one bitmap. Panning the viewport rectangle
  // otherwise makes the browser composite thousands of SVG paths per frame.
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const ratio = Math.max(2, window.devicePixelRatio);
    element.width = Math.ceil(frame.width * ratio);
    element.height = Math.ceil(frame.height * ratio);
    ctx.scale(element.width / frame.width, element.height / frame.height);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    for (const edge of edges) drawThread(ctx, edge, byId, frame);
    for (const node of nodes) drawPin(ctx, node, frame);
  }, [nodes, edges, frame]);

  return (
    <foreignObject
      width={frame.width}
      height={frame.height}
      pointerEvents="none"
    >
      <canvas
        ref={canvas}
        style={{ width: "100%", height: "100%", display: "block" }}
        aria-hidden="true"
      />
    </foreignObject>
  );
});

function drawPin(ctx: CanvasRenderingContext2D, node: Node, frame: MapFrame) {
  const { x, y } = flowToMap(frame, node.position);
  const size = nodeSize(node);
  const width = size.width * frame.scale;
  const height = size.height * frame.scale;
  const { ink } = cardColors[cardKind(String(node.data.type))];
  const active = node.data.active || node.data.isFocused;
  const shape = new Path2D();
  shape.addPath(
    new Path2D(paperOutline(node.id)),
    new DOMMatrix()
      .translate(x, y)
      .scale(width / PIN_WIDTH, height / PIN_HEIGHT),
  );
  ctx.fillStyle = `color-mix(in srgb, ${ink} 24%, #faf8f1)`;
  ctx.fill(shape);
  ctx.strokeStyle = active
    ? "#c28a2e"
    : node.data.gapId
      ? "#9a6418"
      : `color-mix(in srgb, ${ink} 60%, #9c9584)`;
  ctx.lineWidth = active ? 2 : node.data.gapId ? 1.5 : 0.75;
  ctx.setLineDash(node.data.certainty === "inferred" ? [2.5, 1.5] : []);
  ctx.stroke(shape);
  if (markedOrigin(node.data.origin as Origin | undefined)) {
    const w = Math.max(3, 14 * frame.scale);
    const h = Math.max(2, 6 * frame.scale);
    ctx.fillStyle = "#33373d";
    ctx.fillRect(x + width - w, y + height - h, w, h);
  }
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(
    x + width / 2,
    y + (9.5 * height) / PIN_HEIGHT,
    Math.max(0.9, 4 * frame.scale),
    0,
    2 * Math.PI,
  );
  ctx.fill();
}

/** Zoom readout inside the zoom controls; pressing it returns to 100%. */
export function ZoomReadout() {
  const zoom = useStore((state) => state.transform[2] || 1);
  const { zoomTo } = useReactFlow();
  const percent = Math.round(zoom * 100);
  return (
    <ControlButton
      className="zoom-readout"
      onClick={() => void zoomTo(1, { duration: 200 })}
      aria-label={`Zoom ${percent}%. Reset zoom to 100%`}
      title="Reset zoom to 100%"
    >
      <span>{percent}%</span>
    </ControlButton>
  );
}

function drawThread(
  ctx: CanvasRenderingContext2D,
  edge: Edge,
  nodes: Map<string, Node>,
  frame: MapFrame,
) {
  const source = nodes.get(edge.source);
  const target = nodes.get(edge.target);
  if (!source || !target) return;
  const handles = threadHandles(source.position, target.position);
  const sourceSide = handles.sourceHandle.slice("source-".length) as Position;
  const targetSide = handles.targetHandle.slice("target-".length) as Position;
  const attachment = (node: Node, side: Position) => {
    const size = nodeSize(node);
    return flowToMap(frame, {
      x:
        node.position.x +
        (side === Position.Left
          ? 0
          : side === Position.Right
            ? size.width
            : size.width / 2),
      y:
        node.position.y +
        (side === Position.Top
          ? 0
          : side === Position.Bottom
            ? size.height
            : size.height / 2),
    });
  };
  const start = attachment(source, sourceSide);
  const end = attachment(target, targetSide);
  const [path] = getBezierPath({
    sourceX: start.x,
    sourceY: start.y,
    sourcePosition: sourceSide,
    targetX: end.x,
    targetY: end.y,
    targetPosition: targetSide,
    curvature: 0.22,
  });
  const kind = edge.data?.kind ?? relationshipKind(edge.type ?? "");
  const isEdgeActive = Boolean(edge.selected || edge.data?.isFocused);
  const category = threadCategory(
    String(edge.data?.category ?? edge.type ?? ""),
  );
  const ink = threadColors[category].ink;
  ctx.strokeStyle = ink;
  ctx.lineWidth = isEdgeActive ? 2 : 1.2;
  ctx.lineCap = "round";
  ctx.setLineDash(
    kind === "claim" ? [1, 2] : kind === "inference" ? [3, 2] : [],
  );
  ctx.stroke(new Path2D(path));
  if (!edge.data?.directed) return;
  ctx.save();
  ctx.translate(end.x, end.y);
  ctx.rotate(arrowAngle[targetSide]);
  ctx.scale(ctx.lineWidth, ctx.lineWidth);
  ctx.fillStyle = ink;
  ctx.fill(new Path2D("M-3.5 -2 L0.5 0 L-3.5 2 Z"));
  ctx.restore();
}

const arrowAngle = {
  [Position.Left]: 0,
  [Position.Right]: Math.PI,
  [Position.Top]: Math.PI / 2,
  [Position.Bottom]: -Math.PI / 2,
};
