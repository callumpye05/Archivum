import {
  ArchiveSearch,
  matchesText,
  Refresh,
  SearchResults,
} from "../components/ArchiveSearch";
import { Relationships } from "../relationships/Relationships";
import { useCallback, useState, useRef, useEffect } from "react";
import * as api from "../api";
import {
  isLocationType,
  type LocationType,
  type WorldCharacter,
  type Location,
} from "../types";
import { useResource } from "../hooks/useResource";
import { Empty, ErrorState, Loading } from "../components/States";
import { FeedbackMessage } from "../components/FeedbackMessage";
import {
  EntryForm,
  worldFields,
  characterFields,
  locationFields,
} from "../components/EntryForm";
import { DeleteDialog } from "../components/DeleteDialog";
import { EntryDetail } from "../components/EntryDetail";

type EditTarget =
  | { kind: "world" }
  | { kind: "characters"; entry?: WorldCharacter }
  | { kind: "locations"; entry?: Location };
type DeleteTarget = {
  kind: "world" | "characters" | "locations";
  id: number;
  name: string;
};

const landmarks: Record<LocationType, string> = {
  CITY: "M3 27h26M5 27V12h7v15m0-16 5-7 5 7v16m0-12h5v12M8 16v3m9-7v3m0 12v-6",
  VILLAGE:
    "M2 17 12 7l10 10M5 15v12h14V15m-9 12v-7h4v7M17 11l4-4 9 10m-3-3v13h-5",
  DISTRICT:
    "M3 7l8-3 10 3 8-3v21l-8 3-10-3-8 3V7Zm8-3v21M21 7v21M3 18l8-4 10 3 8-5",
  LANDMARK:
    "M1 26 13 6 25 26ZM16 11l3-5 12 20h-6M9 13l3 2 2-3 5 4M28 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  FACILITY: "M2 12 16 4l14 8H2ZM4 26h24M2 29h28M7 15v8m6-8v8m6-8v8m6-8v8",
};
function LocationMark({ type }: { type: LocationType }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    >
      <path d={landmarks[type]} />
    </svg>
  );
}

function WorldDescription({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const paragraph = ref.current;
    if (!paragraph || expanded || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() =>
      setLong(paragraph.scrollHeight > paragraph.clientHeight + 1),
    );
    observer.observe(paragraph);
    return () => observer.disconnect();
  }, [expanded, text]);
  return (
    <div className="synopsis">
      <p
        ref={ref}
        id="world-description"
        className={expanded ? "description expanded" : "description"}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          className="ghost"
          aria-expanded={expanded}
          aria-controls="world-description"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : "Read full description"}
        </button>
      )}
    </div>
  );
}

export function WorldDetailPage({ id }: { id: number }) {
  const world = useResource(useCallback(() => api.getWorld(id), [id]));
  const characters = useResource(
    useCallback(() => api.getCharactersByWorld(id), [id]),
  );
  const locations = useResource(
    useCallback(() => api.getLocationsByWorld(id), [id]),
  );
  const [tab, setTab] = useState<"characters" | "locations" | "relationships">(
    "characters",
  );
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const [viewing, setViewing] = useState<{
    kind: "characters" | "locations";
    id: number;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [savedId, setSavedId] = useState<number>();
  const resource = tab === "characters" ? characters : locations;
  const savedButton = useRef<HTMLButtonElement>(null);
  // Restore the writer's place after the updated list has replaced the old rows.
  useEffect(() => {
    if (resource.loading || savedId === undefined) return;
    const target = savedButton.current;
    if (target && document.activeElement === document.body) {
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: "center" });
    }
    setSavedId(undefined);
  }, [resource.data, resource.loading]);

  const [category, setCategory] = useState("");
  function clearSearch() {
    setQuery("");
    setCategory("");
  }
  function changeSection(section: typeof tab) {
    if (tab !== section) {
      clearSearch();
      setSavedId(undefined);
    }
    setTab(section);
  }
  if (world.loading || world.error || !world.data)
    return (
      <>
        {world.loading ? (
          <Loading />
        ) : (
          <ErrorState
            message={
              world.errorStatus === 404
                ? "This world is no longer available or you do not have access to it. Return to your worlds to choose another."
                : world.error || "This world could not be loaded."
            }
            retry={world.reload}
          />
        )}
      </>
    );
  const selectedWorld = world.data;
  const categories = Array.from(
    new Set(
      resource.data
        ?.map((item) =>
          "characterSpecies" in item
            ? item.characterSpecies
            : item.locationType,
        )
        .filter(Boolean),
    ),
  ).sort();
  const matchesCharacter = (c: WorldCharacter) =>
    (!category || c.characterSpecies === category) &&
    matchesText(
      query,
      c.characterName,
      c.characterSpecies,
      c.characterNationality,
      c.characterDescription,
    );
  const matchesLocation = (l: Location) =>
    (!category || l.locationType === category) &&
    matchesText(query, l.locationName, l.locationType, l.locationDesc);
  const people =
    tab === "characters"
      ? characters.data?.filter(matchesCharacter)
      : undefined;
  const places =
    tab === "locations" ? locations.data?.filter(matchesLocation) : undefined;
  const initial: Record<string, string | number | null> =
    editing?.kind === "world"
      ? {
          worldName: selectedWorld.worldName,
          worldDesc: selectedWorld.worldDesc,
        }
      : editing?.kind === "characters" && editing.entry
        ? {
            characterName: editing.entry.characterName,
            characterSpecies: editing.entry.characterSpecies,
            age: editing.entry.age,
            characterNationality: editing.entry.characterNationality,
            characterDescription: editing.entry.characterDescription,
          }
        : editing?.kind === "locations" && editing.entry
          ? {
              locationName: editing.entry.locationName,
              locationType: editing.entry.locationType,
              locationDesc: editing.entry.locationDesc,
            }
          : {};

  async function save(values: Record<string, string>) {
    if (!editing) return;
    if (editing.kind === "world") {
      await api.updateWorld(id, {
        worldName: values.worldName,
        worldDesc: values.worldDesc,
      });
      world.reload();
    } else if (editing.kind === "characters") {
      const dto = {
        characterName: values.characterName,
        characterSpecies: values.characterSpecies,
        age: Number(values.age),
        characterNationality: values.characterNationality,
        characterDescription: values.characterDescription,
      };
      const saved = editing.entry
        ? await api.updateCharacter(editing.entry.characterId, dto)
        : await api.createCharacter(id, dto);
      if (!matchesCharacter(saved)) clearSearch();
      setSavedId(saved.characterId);
      characters.reload();
    } else {
      if (!isLocationType(values.locationType))
        throw new Error("Choose a location type.");
      const dto = {
        locationName: values.locationName,
        locationType: values.locationType,
        locationDesc: values.locationDesc,
      };
      const saved = editing.entry
        ? await api.updateLocation(editing.entry.locationId, dto)
        : await api.createLocation(id, dto);
      if (!matchesLocation(saved)) clearSearch();
      setSavedId(saved.locationId);
      locations.reload();
    }

    setEditing(null);
    setNotice(
      editing.kind === "world"
        ? "World updated."
        : `${editing.kind === "characters" ? "Character" : "Location"} ${editing.entry ? "updated" : "created"}.`,
    );
  }
  async function remove() {
    if (!deleting) return;
    if (deleting.kind === "world") {
      await api.deleteWorld(id);
      window.location.hash = "/";
    } else if (deleting.kind === "characters") {
      await api.deleteCharacter(deleting.id);
      characters.reload();
    } else {
      await api.deleteLocation(deleting.id);
      locations.reload();
    }
    clearSearch();
    setDeleting(null);
    if (deleting.kind !== "world")
      setNotice(
        `${deleting.kind === "characters" ? "Character" : "Location"} deleted.`,
      );
  }
  return (
    <>
      <header className="page-heading world-heading">
        <div>
          <p className="eyebrow">WORLD ARCHIVE</p>
          <h1>{selectedWorld.worldName || "Untitled world"}</h1>
        </div>
        <div className="actions">
          <button type="button" onClick={() => setEditing({ kind: "world" })}>
            Edit world
          </button>
          <button
            type="button"
            className="danger"
            onClick={() =>
              setDeleting({ kind: "world", id, name: selectedWorld.worldName })
            }
          >
            Delete world
          </button>
        </div>
      </header>
      {selectedWorld.worldDesc && tab !== "relationships" && (
        <WorldDescription text={selectedWorld.worldDesc} />
      )}
      <FeedbackMessage message={notice} onDismiss={setNotice} />
      <nav className="tabs" aria-label="World sections">
        <button
          type="button"
          aria-current={tab === "characters" ? "page" : undefined}
          onClick={() => changeSection("characters")}
        >
          Characters <span>{characters.data?.length ?? "—"}</span>
        </button>
        <button
          type="button"
          aria-current={tab === "locations" ? "page" : undefined}
          onClick={() => changeSection("locations")}
        >
          Locations <span>{locations.data?.length ?? "—"}</span>
        </button>
        <button
          type="button"
          aria-current={tab === "relationships" ? "page" : undefined}
          onClick={() => changeSection("relationships")}
        >
          Relationships
        </button>
      </nav>
      {tab === "relationships" ? (
        <div className="relations">
          <Relationships
            world={id}
            onAddCharacter={() => {
              changeSection("characters");
              setEditing({ kind: "characters" });
            }}
          />
        </div>
      ) : (
        <>
          <div className="toolbar">
            <div>
              <h2>
                {tab === "characters" ? "People" : "Places"}
                <span> of this world</span>
              </h2>
            </div>
            {((resource.data?.length ?? 0) > 1 || category || query) && (
              <div className="record-search">
                <ArchiveSearch
                  collection={tab}
                  query={query}
                  onChange={setQuery}
                />
                {(categories.length > 1 || category) && (
                  <select
                    id="category-filter"
                    aria-label={
                      tab === "characters"
                        ? "Filter by species"
                        : "Filter by location type"
                    }
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">
                      {tab === "characters" ? "All species" : "All types"}
                    </option>
                    {categories.map((value) => (
                      <option key={value} value={value}>
                        {tab === "characters"
                          ? value
                          : value[0] + value.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
            <div className="actions">
              <Refresh
                collection={tab}
                loading={resource.loading}
                reload={resource.reload}
              />
              {resource.data?.length !== 0 && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => setEditing({ kind: tab })}
                >
                  ＋{" "}
                  {tab === "characters"
                    ? "Create character"
                    : "Create location"}
                </button>
              )}
            </div>
          </div>
          {resource.loading ? (
            <Loading />
          ) : resource.error ? (
            <ErrorState message={resource.error} retry={resource.reload} />
          ) : !resource.data?.length ? (
            <Empty
              title={`No ${tab} yet`}
              action={
                <button
                  className="primary"
                  type="button"
                  onClick={() => setEditing({ kind: tab })}
                >
                  Create {tab === "characters" ? "character" : "location"}
                </button>
              }
            >
              Add the first {tab === "characters" ? "character" : "location"} to{" "}
              {selectedWorld.worldName || "this world"}.
            </Empty>
          ) : (
            <>
              {(category || query.trim()) && (
                <SearchResults
                  count={people?.length ?? places?.length ?? 0}
                  total={resource.data.length}
                  clear={clearSearch}
                />
              )}
              <div className={`entry-grid ${tab}`}>
                {tab === "characters"
                  ? people?.map((c) => (
                      <article className="entry-card" key={c.characterId}>
                        <span aria-hidden="true" className="seal">
                          {Array.from(c.characterName || "?")[0]}
                        </span>
                        <p className="eyebrow">
                          {c.characterSpecies || "Species unrecorded"}
                        </p>
                        <h2>{c.characterName || "Unnamed character"}</h2>
                        <p
                          className={`excerpt${c.characterDescription ? "" : " placeholder"}`}
                        >
                          {c.characterDescription || "No description yet."}
                        </p>
                        <div className="actions">
                          <button
                            type="button"
                            ref={c.characterId === savedId ? savedButton : null}
                            aria-label={`View ${c.characterName || "character"}`}
                            onClick={() =>
                              setViewing({
                                kind: "characters",
                                id: c.characterId,
                              })
                            }
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="ghost"
                            aria-label={`Edit ${c.characterName || "character"}`}
                            onClick={() =>
                              setEditing({ kind: "characters", entry: c })
                            }
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="danger"
                            aria-label={`Delete ${c.characterName || "character"}`}
                            onClick={() =>
                              setDeleting({
                                kind: "characters",
                                id: c.characterId,
                                name: c.characterName,
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))
                  : places?.map((l) => (
                      <article className="entry-card" key={l.locationId}>
                        <span aria-hidden="true" className="seal">
                          <LocationMark type={l.locationType} />
                        </span>
                        <p className="eyebrow">{l.locationType}</p>
                        <h2>{l.locationName || "Unnamed location"}</h2>
                        <p
                          className={`excerpt${l.locationDesc ? "" : " placeholder"}`}
                        >
                          {l.locationDesc || "No description yet."}
                        </p>
                        <div className="actions">
                          <button
                            type="button"
                            ref={l.locationId === savedId ? savedButton : null}
                            aria-label={`View ${l.locationName || "location"}`}
                            onClick={() =>
                              setViewing({
                                kind: "locations",
                                id: l.locationId,
                              })
                            }
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="ghost"
                            aria-label={`Edit ${l.locationName || "location"}`}
                            onClick={() =>
                              setEditing({ kind: "locations", entry: l })
                            }
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="danger"
                            aria-label={`Delete ${l.locationName || "location"}`}
                            onClick={() =>
                              setDeleting({
                                kind: "locations",
                                id: l.locationId,
                                name: l.locationName,
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))}
              </div>
            </>
          )}
        </>
      )}
      {editing && (
        <EntryForm
          title={
            editing.kind === "world"
              ? "Edit world"
              : `${editing.entry ? "Edit" : "Create"} ${editing.kind === "characters" ? "character" : "location"}`
          }
          context={
            editing.kind === "world"
              ? "World names must be unique."
              : `Belongs to ${selectedWorld.worldName || "this world"}.`
          }

          fields={
            editing.kind === "world"
              ? worldFields
              : editing.kind === "characters"
                ? characterFields
                : locationFields
          }
          initial={initial}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          name={deleting.name}
          kind={
            deleting.kind === "world"
              ? "world"
              : deleting.kind === "characters"
                ? "character"
                : "location"
          }
          onDelete={remove}
          onClose={() => setDeleting(null)}
        />
      )}
      {viewing && (
        <EntryDetail
          worldId={id}
          worldName={selectedWorld.worldName}
          {...viewing}
          onEdit={(entry) => {
            setViewing(null);
            setEditing(
              "characterId" in entry
                ? { kind: "characters", entry }
                : { kind: "locations", entry },
            );
          }}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}
