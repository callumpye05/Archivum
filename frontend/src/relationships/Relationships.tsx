import { useCallback, useRef, useState } from "react";
import { ApiError } from "../api/client";
import * as api from "../api/relationships";
import type {
  Edge,
  Graph,
  RelationshipType,
  Route,
} from "../api/relationships";
import { useResource } from "../hooks/useResource";
import { Loading, Empty, ErrorState } from "../components/States";
import { DeleteDialog } from "../components/DeleteDialog";
import { Modal } from "../components/Modal";
import { StarMap } from "./StarMap";
import "./relationships.css";

const title = (t: string) => t[0] + t.slice(1).toLowerCase();
const options = api.types.map((t) => (
  <option key={t} value={t}>
    {title(t)}
  </option>
));
function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409) return "This relationship already exists.";
    if (error.status === 404)
      return "This entry is no longer available. Refresh the graph.";
    if (error.status !== 403 && error.status !== 401)
      return "Could not complete the request. Please try again.";
  }
  return error instanceof Error ? error.message : "Please try again.";
}
export function Relationships({
  world,
  onAddCharacter,
}: {
  world: number;
  onAddCharacter?: () => void;
}) {
  const resource = useResource(useCallback(() => api.getGraph(world), [world]));
  if (resource.loading) return <Loading />;
  if (!resource.data)
    return (
      <ErrorState
        message={
          resource.errorStatus
            ? "Could not load relationships. Check your access and try again."
            : resource.error
        }
        retry={resource.reload}
      />
    );
  if (!resource.data.nodes.length)
    return (
      <Empty
        title="No characters yet"
        action={
          <div className="empty-actions">
            <button onClick={resource.reload}>Refresh graph</button>
            {onAddCharacter && (
              <button className="primary" onClick={onAddCharacter}>
                Create character
              </button>
            )}
          </div>
        }
      >
        Create characters to start your relationship map.
      </Empty>
    );
  return (
    <Explorer world={world} graph={resource.data} reload={resource.reload} />
  );
}

function CharacterSearch({
  nodes,
  onFind,
}: {
  nodes: Graph["nodes"];
  onFind: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const matches = nodes.filter((n) =>
    n.characterName.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function find(id: number) {
    setQuery("");
    onFind(id);
  }
  return (
    <div
      className="map-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setQuery("");
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="10" cy="10" r="6.5" />
        <path d="M15 15l6 6" />
      </svg>
      <input
        type="search"
        aria-label="Find character"
        placeholder="Find a name"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches.length) find(matches[0].characterId);
          if (e.key === "Escape") setQuery("");
        }}
      />
      {query && (
        <div>
          {matches.map((n) => (
            <button key={n.characterId} onClick={() => find(n.characterId)}>
              {n.characterName}
            </button>
          ))}
          {!matches.length && <p>No matches</p>}
        </div>
      )}
    </div>
  );
}

function Explorer({
  world,
  graph,
  reload,
}: {
  world: number;
  graph: Graph;
  reload: () => void;
}) {
  const { nodes, edges } = graph;
  const [selected, setSelected] = useState<number>();
  const [locate, setLocate] = useState<{ id: number }>();
  const [edge, setEdge] = useState<Edge>();
  const [filter, setFilter] = useState("");

  const [tools, setTools] = useState(true);
  const [routing, setRouting] = useState(false);
  const [from, setFrom] = useState(nodes[0].characterId);
  const [to, setTo] = useState((nodes[1] ?? nodes[0]).characterId);
  const [path, setPath] = useState<Route>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<"create" | "edit" | "delete">();
  const version = useRef(0);
  const names = new Map(nodes.map((n) => [n.characterId, n.characterName]));
  const byId = new Map(edges.map((e) => [e.relationshipId, e]));
  const describe = (e: Edge) =>
    names.get(e.sourceId) +
    " · " +
    title(e.type) +
    (e.symmetric ? " — " : " → ") +
    names.get(e.targetId);
  const visible = edges.filter((e) => !filter || filter === e.type);
  const connections = visible.filter(
    (e) => e.sourceId === selected || e.targetId === selected,
  );
  const choices = nodes.map((n) => (
    <option key={n.characterId} value={n.characterId}>
      {n.characterName}
    </option>
  ));
  function clear() {
    version.current++;
    setPath(undefined);
    setError("");
    setBusy(false);
  }
  function choose(id?: number) {
    clear();
    setSelected(id);
    setEdge(undefined);
    setRouting(false);
  }
  function inspect(e: Edge) {
    choose();
    setEdge(e);
  }
  function find(id: number) {
    choose(id);
    setLocate({ id });
  }
  async function trace() {
    clear();
    const current = version.current;
    setBusy(true);
    setFilter("");
    try {
      const result = await api.getPath(world, from, to);
      if (current !== version.current) return;
      const ids = result.characterIds;
      if (
        ids.length &&
        (ids[0] !== from ||
          ids.at(-1) !== to ||
          result.relationshipIds.some((id, i) => {
            const e = byId.get(id);
            return (
              !e ||
              !(
                (e.sourceId === ids[i] && e.targetId === ids[i + 1]) ||
                (e.symmetric &&
                  e.targetId === ids[i] &&
                  e.sourceId === ids[i + 1])
              )
            );
          }))
      )
        throw new Error(
          "The graph has changed. Refresh the graph and try again.",
        );
      setPath(result);
    } catch (e) {
      if (version.current === current) setError(message(e));
    } finally {
      if (version.current === current) setBusy(false);
    }
  }
  return (
    <section className="observatory" aria-label="Relationships">
      <div className="map-tools">
        <button
          aria-expanded={tools}
          onClick={() => {
            setTools(!tools);
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M2 7h5m5 0h10M2 17h10m5 0h5" />
            <circle cx="9.5" cy="7" r="2.5" />
            <circle cx="14.5" cy="17" r="2.5" />
          </svg>
          Filters {tools ? "−" : "+"}
        </button>
        {tools && (
          <>
            <CharacterSearch nodes={nodes} onFind={find} />{" "}
            <select
              aria-label="Filter by relationship type"
              value={filter}
              onChange={(e) => {
                choose();
                setFilter(e.target.value);
              }}
            >
              <option value="">All types</option>
              {options}
            </select>
            <button
              aria-label="Refresh graph"
              title="Refresh graph"
              onClick={reload}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M20 5v6h-6m6-1a8 8 0 1 0-1 7" />
              </svg>
            </button>
          </>
        )}
        <button
          aria-expanded={routing}
          onClick={() => {
            if (selected !== undefined) setFrom(selected);
            choose();
            setRouting(!routing);
            setFilter("");
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="4" cy="17" r="2.5" />
            <circle cx="12" cy="6" r="2.5" />
            <circle cx="20" cy="16" r="2.5" />
            <path d="M6 15l5-7m3 0 5 6" />
          </svg>
          Shortest path
        </button>
        <button
          className="primary"
          disabled={nodes.length < 2}
          onClick={() => setDialog("create")}
        >
          ＋ Relationship
        </button>
      </div>
      {nodes.length === 1 && (
        <p className="form-note">
          Add another character to create a relationship.
        </p>
      )}
      {routing && (
        <div className="map-panel">
          <label>
            From
            <select
              value={from}
              onChange={(e) => {
                clear();
                setFrom(Number(e.target.value));
              }}
            >
              {choices}
            </select>
          </label>
          <label>
            To
            <select
              value={to}
              onChange={(e) => {
                clear();
                setTo(Number(e.target.value));
              }}
            >
              {choices}
            </select>
          </label>
          <button className="primary" disabled={busy} onClick={trace}>
            {busy ? "Finding…" : "Find path"}
          </button>
          <button onClick={clear}>Clear path</button>
          {error && <p role="alert">{error}</p>}
          {path && (
            <div role="status">
              {path.characterIds.length ? (
                <>
                  <strong>
                    {path.relationshipIds.length}{" "}
                    {path.relationshipIds.length === 1
                      ? "connection"
                      : "connections"}
                  </strong>{" "}
                  ·{" "}
                  {path.characterIds.map((id, i) => (
                    <span key={id}>
                      {i > 0 && (
                        <em>
                          {" "}
                          → {title(
                            byId.get(path.relationshipIds[i - 1])!.type,
                          )}{" "}
                          →{" "}
                        </em>
                      )}
                      {names.get(id)}
                    </span>
                  ))}
                </>
              ) : (
                "No path in this direction."
              )}
            </div>
          )}
        </div>
      )}
      <StarMap
        {...{ graph, selected, edge, choose, inspect, path, describe, locate }}
        edges={visible}
      >
        {(selected !== undefined || edge) && (
          <aside className="map-panel" aria-label="Inspector">
            {edge ? (
              <>
                <h3>{describe(edge)}</h3>
                <span>{edge.symmetric ? "Mutual" : "Directed"}</span>
                <button onClick={() => setDialog("edit")}>Edit type</button>
                <button className="danger" onClick={() => setDialog("delete")}>
                  Delete
                </button>
              </>
            ) : (
              <>
                <h3>{names.get(selected!)}</h3>
                <div className="connections">
                  {connections.map((e) => (
                    <button
                      key={e.relationshipId}
                      aria-label={describe(e)}
                      onClick={() => inspect(e)}
                    >
                      {title(e.type)}
                      {e.symmetric
                        ? " — "
                        : e.sourceId === selected
                          ? " → "
                          : " ← "}
                      {names.get(
                        e.sourceId === selected ? e.targetId : e.sourceId,
                      )}
                    </button>
                  ))}
                  {!connections.length &&
                    (filter
                      ? "No matching relationships"
                      : "No relationships yet")}
                </div>
              </>
            )}
            <button aria-label="Close inspector" onClick={() => choose()}>
              ×
            </button>
          </aside>
        )}
      </StarMap>
      {dialog === "delete" && edge && (
        <DeleteDialog
          name={describe(edge)}
          kind="relationship"
          onClose={() => setDialog(undefined)}
          onDelete={async () => {
            await api.deleteRelationship(world, edge.relationshipId);
            reload();
          }}
        />
      )}
      {(dialog === "create" || dialog === "edit") && (
        <Editor
          world={world}
          graph={graph}
          initial={selected}
          edge={dialog === "edit" ? edge : undefined}
          close={() => setDialog(undefined)}
          reload={reload}
        />
      )}
    </section>
  );
}

function Editor({
  world,
  graph,
  initial,
  edge,
  close,
  reload,
}: {
  world: number;
  graph: Graph;
  initial?: number;
  edge?: Edge;
  close: () => void;
  reload: () => void;
}) {
  const [from, setFrom] = useState(
    edge?.sourceId ?? initial ?? graph.nodes[0].characterId,
  );
  const [to, setTo] = useState(
    edge?.targetId ??
      graph.nodes.find((n) => n.characterId !== from)!.characterId,
  );
  const [type, setType] = useState<RelationshipType>(edge?.type ?? "FRIEND");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mutual = ["FRIEND", "SIBLING", "PARTNER"].includes(type);
  const choices = graph.nodes.map((n) => (
    <option key={n.characterId} value={n.characterId}>
      {n.characterName}
    </option>
  ));
  async function save() {
    if (busy || from === to) return;
    setBusy(true);
    setError("");
    try {
      if (edge) await api.updateRelationship(world, edge.relationshipId, type);
      else await api.createRelationship(world, from, to, type);
      reload();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={edge ? "Edit relationship" : "Create relationship"}
      busy={busy}
      onClose={close}
    >
      <form
        className="relationship-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label>
          From
          <select
            disabled={!!edge || busy}
            value={from}
            onChange={(e) => setFrom(Number(e.target.value))}
          >
            {choices}
          </select>
        </label>
        <label>
          Relationship type
          <select
            disabled={busy}
            value={type}
            onChange={(e) => setType(e.target.value as RelationshipType)}
          >
            {options}
          </select>
        </label>
        <label>
          To
          <select
            disabled={!!edge || busy}
            value={to}
            onChange={(e) => setTo(Number(e.target.value))}
          >
            {choices}
          </select>
        </label>
        <span className="form-note">
          {from === to
            ? "Choose two different characters."
            : mutual
              ? "Mutual relationship"
              : "Directed from the first character to the second."}
        </span>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy || from === to}>
            {busy ? "Saving…" : "Save relationship"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
