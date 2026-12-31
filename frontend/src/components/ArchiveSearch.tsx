export function matchesText(query: string, ...values: (string | null)[]) {
  const term = query.trim().toLowerCase();
  return !term || values.some((value) => value?.toLowerCase().includes(term));
}

export function ArchiveSearch({
  collection,
  query,
  onChange,
}: {
  collection: string;
  query: string;
  onChange: (value: string) => void;
}) {
  const label = "Search " + collection;
  return (
    <div className="archive-search">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="6.5" />
        <path d="M15 15l6 6" />
      </svg>
      <input
        id="archive-search"
        type="search"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function SearchResults({
  count,
  total,
  clear,
}: {
  count: number;
  total: number;
  clear: () => void;
}) {
  return (
    <div className="search-results">
      <span role="status">
        {count ? `Showing ${count} of ${total}` : "No matches found"}
      </span>
      <button
        type="button"
        className="ghost"
        onClick={() => {
          clear();
          document.getElementById("archive-search")?.focus();
        }}
      >
        Clear filters
      </button>
    </div>
  );
}

export function Refresh({
  collection,
  loading,
  reload,
}: {
  collection: string;
  loading: boolean;
  reload: () => void;
}) {
  return (
    <button
      type="button"
      className="refresh"
      title={"Refresh " + collection}
      disabled={loading}
      onClick={reload}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <path d="M20 5v6h-6m6-1a8 8 0 1 0-1 7" />
      </svg>
      <span>Refresh {collection}</span>
    </button>
  );
}
