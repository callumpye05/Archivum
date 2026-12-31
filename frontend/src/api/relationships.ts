import { request } from "./client";
import { record, integer, string, listResponse } from "./responses";

export const types = [
  "FRIEND",
  "PARTNER",
  "SIBLING",
  "PARENT",
  "CHILD",
  "RIVAL",
  "ENEMY",
] as const;
export type RelationshipType = (typeof types)[number];
function typeOf(value: unknown) {
  const type = types.find((t) => t === value);
  if (!type) throw new Error("Unknown relationship type");
  return type;
}
export function graphResponse(value: unknown) {
  const graph = record(value);
  const nodes = listResponse((item) => {
    const n = record(item);
    return {
      characterId: integer(n.characterId),
      characterName: string(n.characterName).trim() || "Unnamed character",
    };
  })(graph.nodes);
  const ids = new Set(nodes.map((n) => n.characterId));
  const edges = listResponse((item) => {
    const e = record(item);
    const sourceId = integer(e.sourceId),
      targetId = integer(e.targetId);
    if (
      typeof e.symmetric !== "boolean" ||
      !ids.has(sourceId) ||
      !ids.has(targetId) ||
      sourceId === targetId
    )
      throw new Error("Invalid relationship");
    return {
      relationshipId: integer(e.relationshipId),
      sourceId,
      targetId,
      type: typeOf(e.type),
      symmetric: e.symmetric,
    };
  })(graph.edges);
  if (
    ids.size !== nodes.length ||
    new Set(edges.map((e) => e.relationshipId)).size !== edges.length
  )
    throw new Error("Duplicate graph entry");
  return { nodes, edges };
}
function pathResponse(value: unknown) {
  const p = record(value);
  const characterIds = listResponse(integer)(p.characterIds),
    relationshipIds = listResponse(integer)(p.relationshipIds);
  if (relationshipIds.length !== Math.max(0, characterIds.length - 1))
    throw new Error("Invalid path");
  return { characterIds, relationshipIds };
}
export type Graph = ReturnType<typeof graphResponse>;
export type Edge = Graph["edges"][number];
export type Route = ReturnType<typeof pathResponse>;
const base = (world: number) => "/worlds/" + world + "/relationships";
export const getGraph = (world: number) =>
  request(base(world) + "/graph", "GET", undefined, graphResponse);
export const getPath = (world: number, from: number, to: number) =>
  request(
    base(world) + "/graph/path/" + from + "/" + to,
    "GET",
    undefined,
    pathResponse,
  );
export const createRelationship = (
  world: number,
  fromCharacterId: number,
  toCharacterId: number,
  relationshipType: RelationshipType,
) =>
  request(base(world), "POST", {
    fromCharacterId,
    toCharacterId,
    relationshipType,
  });
export const updateRelationship = (
  world: number,
  id: number,
  relationshipType: RelationshipType,
) => request(base(world) + "/" + id, "PATCH", { relationshipType });
export const deleteRelationship = (world: number, id: number) =>
  request<void>(base(world) + "/" + id, "DELETE");
