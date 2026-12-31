import { Compass } from "./components/Compass";
import { useEffect, useState } from "react";
import { WorldsPage } from "./pages/WorldsPage";
import { WorldDetailPage } from "./pages/WorldDetailPage";
import { AuthLanding } from "./pages/AuthLanding";
import { useAuth } from "./hooks/useAuth";
import { AccountMenu } from "./components/AccountMenu";
export default function App() {
  const auth = useAuth();
  const [hash, setHash] = useState(window.location.hash);
  // Preserve the collection search while visiting a world, only for this session.
  const [worldQuery, setWorldQuery] = useState("");
  useEffect(() => {
    if (auth.status !== "authenticated") setWorldQuery("");
  }, [auth.status]);
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (
      hash === "#/explore" ||
      hash === "#/panorama" ||
      (auth.status === "authenticated" &&
        (hash === "#/register" || hash === "#/login"))
    ) {
      window.history.replaceState(null, "", "#/");
      setHash("#/");
    }
  }, [hash, auth.status]);
  const match = hash.match(/^#\/worlds\/(\d+)$/);
  const register = hash === "#/register";
  // Verification is public and must not wait for the session check.
  // EmailService sends a real path and query string.
  if (window.location.pathname === "/verify-email") {
    return (
      <AuthLanding
        register={false}
        login={auth.login}
        verificationToken={new URLSearchParams(window.location.search).get(
          "token",
        )}
      />
    );
  }
  if (auth.status === "loading") {
    return (
      <main className="entry-card">
        <p role="status">Checking your session…</p>
      </main>
    );
  }
  if (auth.status === "error") {
    return (
      <main className="entry-card">
        <p role="alert">
          Could not check your session. Check your connection and try again.
        </p>
        <button type="button" onClick={() => void auth.checkSession()}>
          Try again
        </button>
      </main>
    );
  }
  if (auth.status === "guest") {
    return (
      <AuthLanding
        register={register}
        login={auth.login}
        signedOut={auth.signedOut}
        sessionExpired={auth.sessionExpired}
      />
    );
  }
  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="workspace">
        <header className="topbar">
          <nav className="sidebar" aria-label="Workspace">
            <a href="#/" className="brand">
              <Compass />
              Archivum
            </a>
            <a
              className={match ? "nav-link back" : "nav-link"}
              href="#/"
              aria-current={match ? undefined : "page"}
            >
              {match ? "← All worlds" : "Worlds"}
            </a>
          </nav>
          <AccountMenu
            username={auth.username!}
            email={auth.email!}
            onSave={auth.saveAccount}
            signingOut={loggingOut}
            signOutError={logoutError}
            onSignOut={async () => {
              if (loggingOut) return;
              setLoggingOut(true);
              setLogoutError("");
              try {
                await auth.logout();
                window.history.replaceState(null, "", "#/login");
                setHash("#/login");
              } catch {
                setLogoutError(
                  "Could not sign out. Check your connection and try again.",
                );
              } finally {
                setLoggingOut(false);
              }
            }}
          />
        </header>
        <main id="main-content" tabIndex={-1}>
          {logoutError && (
            <p className="inline-error" role="alert">
              {logoutError}
            </p>
          )}
          {match ? (
            <WorldDetailPage key={match[1]} id={Number(match[1])} />
          ) : (
            <WorldsPage query={worldQuery} setQuery={setWorldQuery} />
          )}
        </main>
      </div>
    </div>
  );
}
