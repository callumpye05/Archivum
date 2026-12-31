import {
  ArchiveSearch,
  matchesText,
  Refresh,
  SearchResults,
} from "../components/ArchiveSearch";
import { useState } from "react";
import * as api from "../api";
import type { World } from "../types";
import { useResource } from "../hooks/useResource";
import { Empty, ErrorState, Loading } from "../components/States";
import { FeedbackMessage } from "../components/FeedbackMessage";
import { EntryForm, worldFields } from "../components/EntryForm";
import { DeleteDialog } from "../components/DeleteDialog";

export function WorldsPage({
  query,
  setQuery,
}: {
  query: string;
  setQuery: (value: string) => void;
}) {
  const { data, error, loading, reload } = useResource(api.getWorlds);
  const [editing, setEditing] = useState<World | "new" | null>(null);
  const [deleting, setDeleting] = useState<World | null>(null);
  const [notice, setNotice] = useState("");

  const worlds =
    data
      ?.map((world, index) => ({ world, tone: index % 5 }))
      .filter(({ world }) =>
        matchesText(query, world.worldName, world.worldDesc),
      ) ?? [];
  return (
    <>
      <header className="page-heading collection-heading">
        <div>
          <p className="eyebrow">
            Personal archive{" "}
            {data &&
              ` · ${data.length} ${data.length === 1 ? "world" : "worlds"}`}
          </p>
          <h1>Your worlds</h1>
        </div>
        {((data?.length ?? 0) > 1 || query) && (
          <ArchiveSearch
            collection="worlds"
            query={query}
            onChange={setQuery}
          />
        )}
        <div className="actions">
          <Refresh collection="worlds" loading={loading} reload={reload} />
          {data?.length !== 0 && (
            <button
              type="button"
              className="primary"
              onClick={() => setEditing("new")}
            >
              ＋ Create world
            </button>
          )}
        </div>
      </header>
      <FeedbackMessage message={notice} onDismiss={setNotice} />

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : !data?.length ? (
        <Empty
          title="Every story begins with a world"
          action={
            <button
              type="button"
              className="primary"
              onClick={() => setEditing("new")}
            >
              ＋ Create world
            </button>
          }
        >
          A place for your people, your landscapes, your unwritten stories.
        </Empty>
      ) : (
        <>
          {query.trim() && (
            <SearchResults
              count={worlds.length}
              total={data.length}
              clear={() => setQuery("")}
            />
          )}
          <div className="world-grid">
            {worlds.map(({ world, tone }) => (
              <article className="world-card" key={world.worldId}>
                <a href={`#/worlds/${world.worldId}`}>
                  <div
                    className={`world-art tone-${tone}`}
                    aria-hidden="true"
                  />
                  <div className="card-body">
                    <p className="eyebrow">WORLD</p>
                    <h2>{world.worldName || "Untitled world"}</h2>
                    {world.worldDesc && (
                      <p className="excerpt">{world.worldDesc}</p>
                    )}
                    <footer>
                      <span>Explore world →</span>
                    </footer>
                  </div>
                </a>
                <div className="world-actions">
                  <button
                    type="button"
                    aria-label={`Edit ${world.worldName || "world"}`}
                    onClick={() => setEditing(world)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="danger"
                    aria-label={`Delete ${world.worldName || "world"}`}
                    onClick={() => setDeleting(world)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {editing && (
        <EntryForm
          title={editing === "new" ? "Create a world" : "Edit world"}
          context="Choose a unique name. You can add a description later."
          fields={worldFields}
          initial={
            editing === "new"
              ? {}
              : { worldName: editing.worldName, worldDesc: editing.worldDesc }
          }
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            const dto = {
              worldName: values.worldName,
              worldDesc: values.worldDesc,
            };
            if (editing === "new") {
              const world = await api.createWorld(dto);
              setEditing(null);
              setQuery("");
              window.location.hash = `/worlds/${world.worldId}`;
            } else {
              await api.updateWorld(editing.worldId, dto);
              setEditing(null);
              setQuery("");
              setNotice("World updated.");
              reload();
            }
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          name={deleting.worldName}
          kind="world"
          onClose={() => setDeleting(null)}
          onDelete={async () => {
            await api.deleteWorld(deleting.worldId);
            setDeleting(null);
            setQuery("");
            setNotice("World deleted.");
            reload();
          }}
        />
      )}
    </>
  );
}
