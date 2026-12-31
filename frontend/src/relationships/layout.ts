import type { Edge, Graph } from "../api/relationships";
export type Point = { x: number; y: number };
export function layout({ nodes, edges }: Graph, width: number, height: number) {
  const degree = new Map<number, number>();
  for (const e of edges)
    for (const id of [e.sourceId, e.targetId])
      degree.set(id, (degree.get(id) ?? 0) + 1);
  const ranked = [...nodes].sort(
    (a, b) =>
      (degree.get(b.characterId) ?? 0) - (degree.get(a.characterId) ?? 0) ||
      a.characterId - b.characterId,
  );
  // Seed a golden-angle spiral, then relax springs and label collisions before painting.
  const aspect = Math.min(2, Math.max(0.5, width / height));
  const points = ranked.map((n, i) => {
    const r = Math.sqrt(i) * 105,
      angle = i * 2.4 + 0.7;
    return {
      id: n.characterId,
      x: r * Math.cos(angle) * aspect,
      y: r * Math.sin(angle),
    };
  });
  const positions = new Map(points.map((p) => [p.id, p]));
  for (let step = 0; step < 50; step++) {
    for (const e of edges) {
      const a = positions.get(e.sourceId)!,
        b = positions.get(e.targetId)!;
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const pull =
        Math.max(0, 1 - 185 / Math.hypot(dx, dy)) *
        (nodes.length > 10 ? 0.21 : 0.055) *
        (1 - step / 50);
      a.x += dx * pull;
      a.y += dy * pull;
      b.x -= dx * pull;
      b.y -= dy * pull;
    }
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = 0; j < i; j++) {
        const b = points[j],
          dx = a.x - b.x,
          dy = a.y - b.y;
        if (Math.abs(dx) > 165 || Math.abs(dy) > 116) continue;
        const d = Math.hypot(dx / 165, dy / 116);
        if (d >= 1) continue;
        const push = ((1 - d) * 0.5) / (d || 1);
        a.x += dx * push;
        a.y += dy * push;
        b.x -= dx * push;
        b.y -= dy * push;
      }
    }
  }
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const left = Math.min(...xs),
    top = Math.min(...ys),
    w = Math.max(...xs) - left,
    h = Math.max(...ys) - top;
  // Fit each axis independently so a wide chart and a tall phone both use
  // the available space. Limit the stretch of almost horizontal pairs.
  const inset =
    nodes.length <= 8
      ? Math.max(66, width * 0.17)
      : Math.max(66, width * 0.075);
  const fitX = (width - 2 * inset) / (w || 1);
  const fitY = (height - 152) / (h || 1);
  const scale = Math.min(fitX, fitY, 1.8);
  const sx = Math.min(fitX, scale * 3, 3);
  const sy = Math.min(fitY, scale * 3, 2.4);
  for (const p of points) {
    p.x = width / 2 + (p.x - left - w / 2) * sx;
    p.y = height / 2 - 12 + (p.y - top - h / 2) * sy;
  }
  return { positions, scale: Math.min(Math.sqrt(sx * sy), scale * 1.35) };
}

// Use a canonical pair so reversing a directed edge never mirrors it onto another lane.
export function lanes(edges: Edge[]) {
  const groups = new Map<string, Edge[]>();
  for (const e of edges) {
    const key = [e.sourceId, e.targetId].sort().join("/");
    const group = groups.get(key) ?? [];
    group.push(e);
    groups.set(key, group);
  }
  const offsets = new Map<number, number>();
  for (const group of groups.values())
    group.forEach((e, i) => {
      const bend = group.length === 1 ? 30 : (i - (group.length - 1) / 2) * 76;
      offsets.set(e.relationshipId, e.sourceId < e.targetId ? bend : -bend);
    });
  return offsets;
}
export function curve(a: Point, b: Point, bend: number, r: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy) || 1;
  const x = (a.x + b.x) / 2 - (dy / d) * bend,
    y = (a.y + b.y) / 2 + (dx / d) * bend;
  const trim = Math.min(0.8, r / Math.hypot(d / 2, bend));
  const end = (p: Point) => ({
    x: p.x + (x - p.x) * trim,
    y: p.y + (y - p.y) * trim,
  });
  const start = end(a),
    tip = end(b);
  return {
    d: `M${start.x},${start.y} Q${x},${y} ${tip.x},${tip.y}`,
    tip,
    // Alternative points allow captions to slide along the arc.
    at(t: number) {
      const u = 1 - t;
      return {
        x: u * u * start.x + 2 * u * t * x + t * t * tip.x,
        y: u * u * start.y + 2 * u * t * y + t * t * tip.y,
      };
    },
  };
}

type Box = Point & { half: number; h: number };

// Reserve stars and arrowheads first, then names, then optional captions.
// When zoomed far out, leave crowded names to search, focus and zoom.
export function labelSpace(width: number, height: number, boxes: Box[]) {
  return (p: Point, half: number, h: number) => {
    if (
      p.x < half + 5 ||
      p.x > width - half - 5 ||
      p.y < h + 5 ||
      p.y > height - h - 5
    )
      return false;
    if (
      boxes.some(
        (b) =>
          Math.abs(p.x - b.x) < half + b.half && Math.abs(p.y - b.y) < h + b.h,
      )
    )
      return false;
    boxes.push({ ...p, half, h });
    return true;
  };
}

export function nameLabel(
  name: string,
  point: Point,
  r: number,
  font: number,
  reserve: ReturnType<typeof labelSpace>,
) {
  const letters = Array.from(name);
  for (const limit of [20, 12, 7]) {
    const text =
      letters.length > limit
        ? letters.slice(0, limit - 1).join("") + "…"
        : name;
    const half =
      (Array.from(text).reduce(
        (sum, c) =>
          sum + (/[ilj .']/u.test(c) ? 0.32 : /[a-z]/u.test(c) ? 0.54 : 0.81),
        0,
      ) *
        font) /
        2 +
      4;
    for (const side of [1, -1]) {
      const dy = side * (r + font * 0.6 + 7);
      if (reserve({ x: point.x, y: point.y + dy }, half, font * 0.6 + 2))
        return { text, dx: 0, dy: dy + font * 0.32 };
    }
    // A name can sit beside its star when rows are close together.
    for (const side of [1, -1]) {
      const dx = side * (r + half + 5);
      if (reserve({ x: point.x + dx, y: point.y }, half, font * 0.6 + 2))
        return { text, dx, dy: font * 0.32 };
    }
    if (letters.length <= 7) break;
  }
  return null;
}
