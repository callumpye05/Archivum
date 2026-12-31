// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Relationships } from "./Relationships";
import { labelSpace, layout, nameLabel } from "./layout";
import { graphResponse } from "../api/relationships";

const graph = graphResponse({
  nodes: ["Lyra", "Orion", "Sol"].map((characterName, i) => ({
    characterId: i + 1,
    characterName,
  })),
  edges: [
    {
      relationshipId: 51,
      sourceId: 1,
      targetId: 2,
      type: "RIVAL",
      symmetric: false,
    },
    {
      relationshipId: 52,
      sourceId: 2,
      targetId: 1,
      type: "FRIEND",
      symmetric: true,
    },
  ],
});
const base = "/api/worlds/7/relationships";
let host: HTMLDivElement, root: Root;
const calls: { url: string; method: string; body?: unknown }[] = [];
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value() {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value() {
        this.open = false;
      },
    },
  });
  calls.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const method = init.method!;
    calls.push({
      url,
      method,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    if (url === "/api/auth/csrf")
      return Response.json({ headerName: "X-CSRF", token: "test" });
    if (url === base + "/graph") return Response.json(graph);
    if (url === base + "/graph/path/1/2")
      return Response.json({ characterIds: [1, 2], relationshipIds: [52] });
    if (url === base + "/graph/path/2/1")
      return Response.json({ characterIds: [2, 1], relationshipIds: [52] });
    if (url === base + "/graph/path/1/1")
      return Response.json({ characterIds: [1], relationshipIds: [] });
    if (url === base + "/graph/path/1/3")
      return Response.json({ characterIds: [], relationshipIds: [] });
    if (method !== "GET" && new Headers(init.headers).get("X-CSRF") === "test")
      return new Response(null, { status: 204 });
    throw Error("Unexpected request");
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<Relationships world={7} />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
async function click(label: string) {
  const button = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === label,
  );
  expect(button).toBeDefined();
  await act(async () => button!.click());
}
async function select(selector: string, value: string) {
  const el = host.querySelector<HTMLSelectElement>(selector)!;
  el.value = value;
  await act(async () => {
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
async function activate(selector: string) {
  await act(async () => {
    host
      .querySelector(selector)!
      .dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
  });
}
it("renders separate reverse lanes, a single directed arrow and an isolated character", async () => {
  const paths = host.querySelectorAll(".strand");
  expect(paths).toHaveLength(2);
  expect(paths[0].hasAttribute("marker-end")).toBe(true);
  expect(paths[1].hasAttribute("marker-end")).toBe(false);
  expect(paths[0].getAttribute("d")!.split("Q")[1].split(" ")[0]).not.toBe(
    paths[1].getAttribute("d")!.split("Q")[1].split(" ")[0],
  );
  await activate('[aria-label="Lyra"]');
  expect(host.querySelectorAll(".thread.lit")).toHaveLength(2);
  expect(host.querySelector(".star.faint")?.getAttribute("aria-label")).toBe(
    "Sol",
  );
  await select(".map-tools select", "RIVAL");
  expect(host.querySelectorAll(".thread")).toHaveLength(1);
  expect(host.querySelectorAll(".star")).toHaveLength(3);
});
it("lights only the returned parallel edge and clears the path", async () => {
  await click("Shortest path");
  await click("Find path");
  expect(host.querySelector(".thread.lit")?.classList.contains("FRIEND")).toBe(
    true,
  );
  expect(host.querySelectorAll(".thread.lit")).toHaveLength(1);
  expect(host.querySelector("[role=status]")?.textContent).toMatch(
    /1 connection.*Lyra.*Friend.*Orion/,
  );
  await click("Clear path");
  expect(host.querySelector(".lit")).toBeNull();
});
it("traces the selected lane and leaves a visible constellation in place", async () => {
  const positions = () =>
    Array.from(host.querySelectorAll(".star"), (node) =>
      node.getAttribute("transform"),
    );
  const before = positions();
  await click("Shortest path");
  await click("Find path");
  expect(positions()).toEqual(before);
  expect(host.querySelector(".FRIEND .trace")?.getAttribute("d")).toBe(
    host.querySelector(".FRIEND .strand")?.getAttribute("d"),
  );
  expect(host.querySelector(".RIVAL .trace")).toBeNull();
  await click("Clear path");
  expect(host.querySelector(".trace")).toBeNull();
});

it("traces both directions of a mutual link with the destination lighting last", async () => {
  await click("Shortest path");
  await select(".map-panel label:first-child select", "2");
  await select(".map-panel label:nth-child(2) select", "1");
  await click("Find path");
  const delay = (selector: string) =>
    parseFloat(
      host
        .querySelector<SVGElement>(selector)!
        .style.getPropertyValue("--start"),
    );
  expect(delay('[aria-label="Orion"]')).toBe(0);
  expect(delay(".mutual")).toBeGreaterThan(0);
  expect(delay('[aria-label="Lyra"]')).toBeGreaterThan(delay(".mutual"));
  expect(
    host.querySelector<SVGElement>(".mutual .trace")!.style.animationDirection,
  ).toBe("normal");
  await select(".map-panel label:first-child select", "1");
  await select(".map-panel label:nth-child(2) select", "2");
  await click("Find path");
  expect(delay('[aria-label="Lyra"]')).toBe(0);
  expect(delay('[aria-label="Orion"]')).toBeGreaterThan(delay(".mutual"));
  expect(
    host.querySelector<SVGElement>(".mutual .trace")!.style.animationDirection,
  ).toBe("reverse");
  expect(
    host.querySelector(".directed .strand")!.hasAttribute("marker-end"),
  ).toBe(true);
});

it("reserves name space before accepting a relationship caption", () => {
  const reserve = labelSpace(350, 480, [{ x: 100, y: 145, half: 25, h: 25 }]);
  const label = nameLabel("Lyra", { x: 100, y: 100 }, 25, 16, reserve);
  expect(label!.dy).toBeLessThan(0);
  expect(reserve({ x: 100, y: 100 + label!.dy }, 35, 12)).toBe(false);
  expect(reserve({ x: 200, y: 140 }, 35, 12)).toBe(true);
});

it("moves a star with the keyboard and restores its position on reset", async () => {
  const star = host.querySelector(".star")!;
  const before = star.getAttribute("transform");
  await act(async () => {
    star.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowRight",
        shiftKey: true,
        bubbles: true,
      }),
    );
  });
  expect(star.getAttribute("transform")).not.toBe(before);
  await click("Reset view");
  expect(star.getAttribute("transform")).toBe(before);
});

it("uses the server for identical and disconnected endpoints", async () => {
  await click("Shortest path");
  await select(".map-panel label:nth-child(2) select", "1");
  await click("Find path");
  expect(host.textContent).toContain("0 connections");
  await select(".map-panel label:nth-child(2) select", "3");
  await click("Find path");
  expect(host.textContent).toContain("No path in this direction");
  expect(calls.map((c) => c.url)).toContain(base + "/graph/path/1/1");
});
it("creates, patches only the type and confirms removal with a graph refresh after each write", async () => {
  await click("＋ Relationship");
  await select("dialog label:nth-child(2) select", "PARENT");
  await click("Save relationship");
  await activate(".RIVAL");
  await click("Edit type");
  await select("dialog label:nth-child(2) select", "ENEMY");
  await click("Save relationship");
  await activate(".FRIEND");
  await click("Delete");
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  await click("Delete relationship");
  expect(calls.filter((c) => c.method !== "GET")).toEqual([
    {
      url: base,
      method: "POST",
      body: {
        fromCharacterId: 1,
        toCharacterId: 2,
        relationshipType: "PARENT",
      },
    },
    { url: base + "/51", method: "PATCH", body: { relationshipType: "ENEMY" } },
    { url: base + "/52", method: "DELETE" },
  ]);
  expect(calls.filter((c) => c.url === base + "/graph")).toHaveLength(4);
});
it.each([
  [350, 480, 5],
  [350, 480, 35],
  [980, 600, 5],
  [980, 600, 35],
])("fits a stable %i × %i map with %i characters", (w, h, count) => {
  const nodes = Array.from({ length: count }, (_, i) => ({
    characterId: i + 1,
    characterName: "Character",
  }));
  const edges = nodes.slice(1).map((n) => ({
    ...graph.edges[0],
    targetId: n.characterId,
    relationshipId: n.characterId,
  }));
  const result = layout({ nodes, edges }, w, h);
  expect(result).toEqual(layout({ nodes, edges }, w, h));
  expect(result.positions.size).toBe(count);
  for (const { x, y } of result.positions.values()) {
    expect(x).toBeGreaterThan(60);
    expect(x).toBeLessThan(w - 60);
    expect(y).toBeGreaterThan(40);
    expect(y).toBeLessThan(h - 80);
  }
});
