import { useEffect, useMemo, useRef, useState } from "react";
import type { Edge, Graph, Route } from "../api/relationships";
import { ChartPlate } from "./ChartPlate";
import {
  curve,
  lanes,
  layout,
  labelSpace,
  nameLabel,
  type Point,
} from "./layout";

const initial = { x: 0, y: 0, z: 1 };
type Props = {
  children?: React.ReactNode;
  graph: Graph;
  edges: Edge[];
  selected?: number;
  edge?: Edge;
  path?: Route;
  describe: (e: Edge) => string;
  choose: (id?: number) => void;
  inspect: (e: Edge) => void;
  locate?: { id: number };
};
export function StarMap({
  children,
  graph,
  edges,
  selected,
  edge,
  path,
  describe,
  choose,
  inspect,
  locate,
}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 800, height: 500 });
  const { width, height } = size;
  const { positions, scale } = useMemo(
    () => layout(graph, width, height),
    [graph, width, height],
  );
  const offsets = useMemo(() => lanes(graph.edges), [graph]);
  const [moves, setMoves] = useState(new Map<number, Point>());
  const [view, setView] = useState(initial);
  const drag = useRef<{
    start: Point;
    origin: Point;
    id?: number;
    pointer: number;
    moved: boolean;
  } | null>(null);
  const skipClick = useRef(false);
  // Store dragged positions as fractions so opening an inspector keeps the arrangement.
  function position(id: number) {
    const moved = moves.get(id);
    return moved
      ? { x: moved.x * width, y: moved.y * height }
      : positions.get(id)!;
  }
  function move(id: number, x: number, y: number) {
    setMoves(new Map(moves).set(id, { x: x / width, y: y / height }));
  }
  function reset() {
    setMoves(new Map());
    setView(initial);
  }
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 150 && height > 160) {
        setSize({ width, height });
        setView(initial);
      }
    });
    observer.observe(svg.current!);
    return () => observer.disconnect();
  }, []);
  function zoom(factor: number, x = width / 2, y = height / 2) {
    setView((v) => {
      const z = Math.max(0.4, Math.min(10, v.z * factor));
      return { z, x: x - ((x - v.x) * z) / v.z, y: y - ((y - v.y) * z) / v.z };
    });
  }
  useEffect(() => {
    const el = svg.current!;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoom(
        e.deltaY > 0 ? 0.88 : 1 / 0.88,
        e.clientX - rect.left,
        e.clientY - rect.top,
      );
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [width, height]);
  function center(p: Point) {
    const z = Math.max(view.z, Math.min(6, 1 / scale));
    setView({ z, x: width / 2 - p.x * z, y: height / 2 - p.y * z });
  }
  useEffect(() => {
    if (locate && locate.id === selected) center(position(locate.id));
  }, [locate, width, height]);
  const adjacent = new Set<number>();
  for (const e of edges)
    if (e.sourceId === selected || e.targetId === selected || e === edge) {
      adjacent.add(e.sourceId);
      adjacent.add(e.targetId);
    }
  const route = path?.characterIds.length ? path : undefined;
  const focused = !!route || selected !== undefined || !!edge;
  const unit = Math.min(1.27, Math.max(0.4, scale * view.z * 0.95));
  const radius = 26 * unit;
  function screen(id: number) {
    const p = position(id);
    return { x: p.x * view.z + view.x, y: p.y * view.z + view.y };
  }
  const font = Math.max(12, 16 * Math.min(1.1, unit));
  const stars = graph.nodes.map((n) => screen(n.characterId));
  const links = edges.map((e) => {
    const a = screen(e.sourceId),
      b = screen(e.targetId);
    const bend = offsets.get(e.relationshipId)!;
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const arc = curve(
      a,
      b,
      bend *
        (Math.abs(bend) === 30
          ? Math.min(1.6, distance / 210)
          : Math.max(0.7, unit)),
      radius + 5,
    );
    const index = route?.relationshipIds.indexOf(e.relationshipId) ?? -1;
    const hot = route
      ? index >= 0
      : e === edge || e.sourceId === selected || e.targetId === selected;
    return { e, a, b, arc, index, hot };
  });
  const reserve = labelSpace(width, height, [
    ...stars.map((p) => ({ ...p, half: radius + 3, h: radius + 3 })),
    ...links
      .filter((l) => !l.e.symmetric)
      .map((l) => ({ ...l.arc.tip, half: 12, h: 12 })),
  ]);
  const labels = graph.nodes.map(({ characterName }, i) =>
    nameLabel(characterName, stars[i], radius, font, reserve),
  );
  const step = Math.min(
    430,
    3000 / Math.max(1, route?.relationshipIds.length ?? 1),
  );

  useEffect(() => {
    if (!path?.characterIds.length) return;
    // Keep the surrounding constellation in place when the route is already legible.
    if (
      scale >= 0.55 &&
      path.characterIds.every((id) => {
        const { x, y } = position(id);
        return x >= 60 && x <= width - 60 && y >= 40 && y <= height - 80;
      })
    ) {
      setView(initial);
      return;
    }
    // Bring a route back into view after searching, dragging or zooming.
    const points = path.characterIds.map(position);
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const z = Math.min(
      Math.max(1, Math.min(5, 1 / scale)),
      (width - 144) / (right - left || 1),
      (height - 175) / (bottom - top || 1),
    );
    setView({
      z,
      x: width / 2 - ((left + right) * z) / 2,
      y: height / 2 - 30 - ((top + bottom) * z) / 2,
    });
  }, [path, width, height]);
  function activate(event: React.KeyboardEvent, action: () => void) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
    }
  }
  return (
    <div className={unit < 0.7 ? "star-map compact" : "star-map"}>
      <svg
        ref={svg}
        aria-label="Character map. Arrow keys pan, Shift and arrows move a focused character, plus and minus zoom, Home resets."
        tabIndex={0}
        onKeyDown={(e) => {
          const pan: Record<string, number[]> = {
            ArrowLeft: [40, 0],
            ArrowRight: [-40, 0],
            ArrowUp: [0, 40],
            ArrowDown: [0, -40],
          };
          if (pan[e.key]) {
            e.preventDefault();
            const [x, y] = pan[e.key];
            const node = (e.target as SVGElement).closest("[data-node]");
            if (node && e.shiftKey) {
              const id = Number(node.getAttribute("data-node"));
              const p = position(id);
              move(id, p.x - x / (2 * view.z), p.y - y / (2 * view.z));
            } else setView({ ...view, x: view.x + x, y: view.y + y });
          } else if (e.key === "+" || e.key === "=") zoom(1.25);
          else if (e.key === "-") zoom(0.8);
          else if (e.key === "Home") {
            e.preventDefault();
            reset();
          } else if (e.key === "Escape") choose();
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          skipClick.current = false;
          const target = e.target as SVGElement;
          const node = target.closest("[data-node]");
          const id = node ? Number(node.getAttribute("data-node")) : undefined;
          drag.current = {
            pointer: e.pointerId,
            start: { x: e.clientX, y: e.clientY },
            origin: id === undefined ? view : position(id),
            id,
            moved: false,
          };
          target.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.pointer !== e.pointerId) return;
          const dx = e.clientX - d.start.x,
            dy = e.clientY - d.start.y;
          if (!d.moved && Math.hypot(dx, dy) < 4) return;
          d.moved = true;
          if (d.id === undefined)
            setView({ ...view, x: d.origin.x + dx, y: d.origin.y + dy });
          else move(d.id, d.origin.x + dx / view.z, d.origin.y + dy / view.z);
        }}
        onPointerUp={(e) => {
          if (drag.current?.pointer === e.pointerId) {
            skipClick.current = drag.current.moved;
            drag.current = null;
          }
        }}
        onPointerCancel={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (skipClick.current) {
            e.stopPropagation();
            skipClick.current = false;
          }
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) choose();
        }}
      >
        <ChartPlate width={width} height={height} compact={unit < 0.7} />
        {links.map(({ e, a, b, arc, index, hot }) => {
          const { d } = arc;
          const direction =
            route?.characterIds[index] === e.sourceId ? "normal" : "reverse";
          return (
            <g
              key={e.relationshipId}
              role="button"
              aria-label={describe(e)}
              tabIndex={0}
              className={
                "thread " +
                e.type +
                (e.symmetric ? " mutual" : " directed") +
                (index >= 0 ? " traversed" : "") +
                (hot ? " lit" : focused ? " faint" : "")
              }
              style={
                {
                  "--start": (index >= 0 ? index * step + 110 : 0) + "ms",
                  "--duration": step + "ms",
                } as React.CSSProperties
              }
              onFocus={(ev) => {
                if (
                  ev.currentTarget.matches(":focus-visible") &&
                  (Math.min(a.x, b.x) < 0 ||
                    Math.max(a.x, b.x) > width ||
                    Math.min(a.y, b.y) < 0 ||
                    Math.max(a.y, b.y) > height)
                )
                  setView(initial);
              }}
              onClick={() => inspect(e)}
              onKeyDown={(ev) => activate(ev, () => inspect(e))}
            >
              <title>{describe(e)}</title>
              <path d={d} stroke="transparent" strokeWidth="18" />
              <path
                className="strand"
                d={d}
                markerEnd={e.symmetric ? undefined : "url(#tip)"}
              />
              {(!e.symmetric || index >= 0) && (
                <path
                  className={index >= 0 ? "trace" : "pulse"}
                  pathLength="1"
                  d={d}
                  style={{
                    animationDirection: index >= 0 ? direction : "normal",
                  }}
                />
              )}
            </g>
          );
        })}
        {/* Captions are painted above every line, with the original path as the keyboard target. */}
        {links.map(({ e, arc, hot: active }) => {
          if (!active && (focused || unit < 0.68)) return null;
          const caption = [0.5, 0.38, 0.62]
            .map(arc.at)
            .find((p) => reserve(p, 35, 12));
          return (
            caption && (
              <g
                key={e.relationshipId}
                className={active ? "caption active" : "caption"}
                aria-hidden="true"
                transform={`translate(${caption.x} ${caption.y})`}
                onClick={() => inspect(e)}
              >
                <title>{describe(e)}</title>
                <rect x="-32" y="-10" width="64" height="20" rx="3" />
                <text className="thread-label" y="4">
                  {e.type[0] + e.type.slice(1).toLowerCase()}
                </text>
              </g>
            )
          );
        })}
        {graph.nodes.map(({ characterId: id, characterName: name }, i) => {
          const { x, y } = stars[i];
          const index = route?.characterIds.indexOf(id) ?? -1;
          const hot = route ? index >= 0 : selected === id || adjacent.has(id);
          const label = labels[i];
          return (
            <g
              key={id}
              role="button"
              aria-label={name}
              aria-pressed={selected === id}
              tabIndex={0}
              data-node={id}
              onFocus={(ev) => {
                if (
                  ev.currentTarget.matches(":focus-visible") &&
                  (x < 54 || x > width - 54 || y < 30 || y > height - 60)
                )
                  center(position(id));
              }}
              onKeyDown={(e) => activate(e, () => choose(id))}
              onClick={() => choose(id)}
              className={
                "star" +
                (hot ? " lit" : focused ? " faint" : "") +
                (selected === id || index >= 0 ? " marked" : "") +
                (index >= 0 ? " traversed" : "")
              }
              style={
                {
                  "--start": index > 0 ? index * step + "ms" : "0ms",
                } as React.CSSProperties
              }
              transform={`translate(${x} ${y})`}
            >
              <title>{name}</title>
              <circle r={Math.max(radius + 3, 14)} fill="transparent" />
              <g transform={`scale(${unit})`}>
                <circle
                  className="aura"
                  r="52"
                  fill="url(#halo)"
                  pointerEvents="none"
                />
                <circle r="26" fill="#10322c" />
                <circle r="21" fill="none" stroke="#b09a66" strokeWidth=".75" />
                <use className="dial" href="#dial" />
                <circle className="core" r="18.5" />
                <text className="initial" y="6" fontSize="19">
                  {Array.from(name)[0].toUpperCase()}
                </text>
                <path
                  className="needle"
                  d="M0 -37L4 -30 0 -25-4-30Z M-34 0l4-2v4Z M34 0l-4-2v4Z"
                />
              </g>
              <text
                className="star-name"
                x={label?.dx ?? 0}
                y={label?.dy ?? radius + font + 6}
                fontSize={font}
              >
                {label?.text ?? ""}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="map-foot">
        {children || (
          <>
            <div className="map-key">
              <span>Directed</span>
              <span>Mutual</span>
            </div>
            <span className="map-hint">Drag to arrange · Scroll to zoom</span>
          </>
        )}
        <div className="map-zoom">
          <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
            −
          </button>
          <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
            +
          </button>
          <button onClick={reset}>Reset view</button>
        </div>
      </div>
    </div>
  );
}
