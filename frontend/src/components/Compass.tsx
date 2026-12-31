export function Compass() {
  return (
    <svg
      className="compass"
      aria-hidden="true"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
    >
      <circle cx="24" cy="24" r="18" />
      <circle cx="24" cy="24" r="15" strokeDasharray="1 3" />
      <path d="M10 10l28 28M10 38l28-28" />
      <path d="M24 1l4 19 19 4-19 4-4 19-4-19-19-4 19-4Z" fill="#203e35" />
      <path
        d="M24 1v23l4-4ZM47 24H24l4 4ZM24 47V24l-4 4ZM1 24h23l-4-4Z"
        fill="currentColor"
      />
    </svg>
  );
}
