// @vitest-environment jsdom
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";
import { request } from "./api/client";
import { world, character, location } from "./test/fixtures";
import type { World } from "./types";

let root: Root;
let host: HTMLDivElement;
const calls: {
  path: string;
  method: string;
  body: Record<string, unknown> | undefined;
}[] = [];
let failure = false;
let empty = false;
let authenticated = true;
let acceptLogin = true;
let apiFetch: ReturnType<typeof vi.fn>;
let deleteStatus = 204;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
  window.history.replaceState(null, "", "/#/");
  failure = false;
  empty = false;
  authenticated = false;
  acceptLogin = true;
  deleteStatus = 204;
  calls.length = 0;
  apiFetch = vi.fn(async (path: string, options: RequestInit) => {
    const method = options.method || "GET";
    calls.push({
      path,
      method,
      body: options.body
        ? path === "/api/auth/login"
          ? Object.fromEntries(new URLSearchParams(String(options.body)))
          : JSON.parse(String(options.body))
        : undefined,
    });
    if (path === "/api/auth/register")
      return new Response(
        JSON.stringify({ userName: "Archivist", email: "a@example.com" }),
      );
    if (path === "/api/auth/login") {
      const form = new URLSearchParams(String(options.body));
      if (
        !acceptLogin ||
        form.get("username") !== "Archivist" ||
        form.get("password") !== "password"
      )
        return new Response(null, { status: 401 });
      authenticated = true;
      return new Response(null);
    }
    if (path === "/api/auth/logout") {
      authenticated = false;
      return new Response(null, { status: 204 });
    }
    if (!authenticated) return new Response("Unauthorized", { status: 401 });
    if (failure) return new Response("Save rejected", { status: 400 });
    if (method === "DELETE")
      return new Response(null, { status: deleteStatus });
    if (path === "/api/users/me")
      return Response.json({
        userName: options.body
          ? JSON.parse(String(options.body)).userName || "Archivist"
          : "Archivist",
        email: "a@example.com",
      });
    let value: unknown = world;
    if (path === "/api/worlds") value = empty ? [] : [world];
    else if (path.endsWith("/characters"))
      value = method === "GET" ? [character] : character;
    else if (path.endsWith("/locations"))
      value = method === "GET" ? [location] : location;
    else if (path.endsWith("/characters/3")) value = character;
    else if (path.endsWith("/locations/2")) value = location;
    return new Response(JSON.stringify(value));
  });
  vi.stubGlobal("fetch", (path: string, options: RequestInit) =>
    path === "/api/auth/csrf"
      ? Promise.resolve(
          Response.json({ headerName: "X-CSRF-TOKEN", token: "test-csrf" }),
        )
      : apiFetch(path, options),
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function render(hash = "/") {
  window.location.hash = hash;
  await act(async () => root.render(<App />));
}
async function click(label: string, scope: ParentNode = host) {
  const button = Array.from(scope.querySelectorAll("button")).find(
    (button) => button.textContent?.trim() === label,
  );
  expect(button, `button ${label}`).toBeTruthy();
  await act(async () => button!.click());
}
async function clickLabel(label: string) {
  const button = host.querySelector<HTMLButtonElement>(
    `button[aria-label="${label}"]`,
  );
  expect(button, `button ${label}`).toBeTruthy();
  await act(async () => button!.click());
}
async function input(id: string, value: string) {
  const field = host.querySelector<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >(`#${id}`)!;
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : field instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(
      field,
      value,
    );
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
async function submit() {
  await act(async () =>
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
}

async function login() {
  await input("login-username", "Archivist");
  await input("login-password", "password");
  await submit();
}
async function renderSignedIn(hash = "/") {
  await render(hash);
  await login();
}
async function openAccount() {
  await act(async () =>
    host.querySelector<HTMLButtonElement>(".account-trigger")!.click(),
  );
  await click("Account", host.querySelector("#account-actions")!);
}

it("refreshes world cards after edits and deletion, then navigates to a newly created DTO", async () => {
  const respond = apiFetch.getMockImplementation()!;
  let saved: World | undefined = { ...world };
  apiFetch.mockImplementation(async (path: string, options: RequestInit) => {
    if (!path.startsWith("/api/worlds")) return respond(path, options);
    const body: Record<string, string> = options.body
      ? JSON.parse(String(options.body))
      : {};
    if (path === "/api/worlds") return Response.json(saved ? [saved] : []);
    if (path === "/api/worlds/create") {
      saved = {
        worldId: 19,
        worldName: body.worldName,
        worldDesc: body.worldDesc,
      };
      return Response.json(saved);
    }
    if (path === "/api/worlds/7" || path === "/api/worlds/19") {
      if (options.method === "DELETE") {
        saved = undefined;
        return new Response(null, { status: 204 });
      }
      if (options.method === "PUT" && saved)
        saved = {
          ...saved,
          worldName: body.worldName,
          worldDesc: body.worldDesc,
        };
      return Response.json(saved);
    }
    return respond(path, options);
  });
  await renderSignedIn();
  await click("Edit");
  await input("worldName", "Renamed world");
  await submit();
  expect(host.querySelector(".world-card h2")?.textContent).toBe(
    "Renamed world",
  );
  expect(host.querySelector(".feedback")?.textContent).toContain(
    "World updated.",
  );
  await click("Delete");
  await click("Delete world");
  expect(host.querySelector(".world-card")).toBeNull();
  expect(host.textContent).toContain("Every story begins with a world");
  expect(host.querySelector(".feedback")?.textContent).toContain(
    "World deleted.",
  );
  await click("＋ Create world");
  await input("worldName", "New archive");
  await input("worldDesc", "New description");
  await submit();
  await act(async () =>
    window.dispatchEvent(new HashChangeEvent("hashchange")),
  );
  expect(window.location.hash).toBe("#/worlds/19");
  expect(host.querySelector("h1")?.textContent).toBe("New archive");
  expect(host.querySelector(".description")?.textContent).toBe(
    "New description",
  );
});

it.each([
  {
    kind: "character",
    tab: "characters",
    fixture: character,
    idKey: "characterId",
    nameKey: "characterName",
    descKey: "characterDescription",
  },
  {
    kind: "location",
    tab: "locations",
    fixture: location,
    idKey: "locationId",
    nameKey: "locationName",
    descKey: "locationDesc",
  },
])(
  "refreshes $tab and counts after create, edit and delete using flat DTOs",
  async ({ kind, tab, fixture, idKey, nameKey, descKey }) => {
    const respond = apiFetch.getMockImplementation()!;
    let records: Record<string, unknown>[] = [fixture];
    apiFetch.mockImplementation(async (path: string, options: RequestInit) => {
      if (path !== `/api/worlds/7/${tab}` && path !== `/api/${tab}/83`)
        return respond(path, options);
      const body: Record<string, unknown> = options.body
        ? JSON.parse(String(options.body))
        : {};
      if (path === `/api/worlds/7/${tab}`) {
        if (options.method === "POST") {
          const created = { ...body, [idKey]: 83, worldId: 7 };
          records.push(created);
          return Response.json(created);
        }
        return Response.json(records);
      }
      if (path === `/api/${tab}/83`) {
        if (options.method === "DELETE") {
          records = records.filter((record) => record[idKey] !== 83);
          return new Response(null, { status: 204 });
        }
        const updated = { ...body, [idKey]: 83, worldId: 7 };
        records = records.map((record) =>
          record[idKey] === 83 ? updated : record,
        );
        return Response.json(updated);
      }
      return respond(path, options);
    });
    await renderSignedIn("/worlds/7");
    if (kind === "location") await click("Locations 1");
    await click(`＋ Create ${kind}`);
    await input(nameKey, "New record");
    await input(descKey, "Created description");
    if (kind === "character") {
      await input("characterSpecies", "Human");
      await input("age", "0");
    }
    await submit();
    expect(host.querySelectorAll(".entry-grid article")).toHaveLength(2);
    expect(
      host.querySelector('.tabs [aria-current="page"]')?.textContent,
    ).toContain("2");
    expect(host.querySelector(".entry-grid")?.textContent).toContain(
      "Created description",
    );
    expect(host.querySelector(".feedback")?.textContent).toContain("created.");
    await clickLabel("Edit New record");
    await input(descKey, "Edited description");
    await submit();
    expect(host.querySelector(".entry-grid")?.textContent).toContain(
      "Edited description",
    );
    expect(host.querySelector(".entry-grid")?.textContent).not.toContain(
      "Created description",
    );
    expect(host.querySelector(".feedback")?.textContent).toContain("updated.");
    await clickLabel("Delete New record");
    await click(`Delete ${kind}`);
    expect(host.querySelectorAll(".entry-grid article")).toHaveLength(1);
    expect(host.querySelector(".entry-grid")?.textContent).not.toContain(
      "New record",
    );
    expect(
      host.querySelector('.tabs [aria-current="page"]')?.textContent,
    ).toContain("1");
    expect(host.querySelector(".feedback")?.textContent).toContain("deleted.");
  },
);

it.each(["characters", "locations"])(
  "shows loading and empty %s and refreshes without changing worlds",
  async (tab) => {
    const respond = apiFetch.getMockImplementation()!;
    let finish!: (response: Response) => void;
    apiFetch.mockImplementation((path, options) =>
      path === `/api/worlds/7/${tab}`
        ? new Promise<Response>((resolve) => {
            finish = resolve;
          })
        : respond(path, options),
    );
    await renderSignedIn("/worlds/7");
    if (tab === "locations") await click("Locations —");
    expect(host.textContent).toContain("Opening the archive");
    const refresh = Array.from(host.querySelectorAll("button")).find(
      (button) => button.textContent === `Refresh ${tab}`,
    )!;
    expect(refresh.disabled).toBe(true);
    await act(async () => finish(Response.json([])));
    expect(host.textContent).toContain(`No ${tab} yet`);
    expect(refresh.disabled).toBe(false);
    await click(`Refresh ${tab}`);
    expect(refresh.disabled).toBe(true);
    await act(async () =>
      finish(Response.json([tab === "characters" ? character : location])),
    );
    expect(host.querySelectorAll(".entry-grid article")).toHaveLength(1);
    expect(window.location.hash).toBe("#/worlds/7");
  },
);

it("refreshes worlds after an uncertain save without resubmitting the draft", async () => {
  await renderSignedIn();
  await click("＋ Create world");
  await input("worldName", "Draft");
  apiFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "refresh the collection",
  );
  await click("Cancel");
  apiFetch.mockResolvedValueOnce(
    Response.json([world, { ...world, worldId: 8, worldName: "Draft" }]),
  );
  await click("Refresh worlds");
  expect(host.querySelectorAll(".world-card")).toHaveLength(2);
  expect(
    apiFetch.mock.calls.filter(
      ([path, options]) =>
        path === "/api/worlds/create" && options.method === "POST",
    ),
  ).toHaveLength(1);
});

it.each([
  ["character", "characterDescription", 400],
  ["character", "characterDescription", 403],
  ["character", "characterDescription", 404],
  ["location", "locationDesc", 400],
  ["location", "locationDesc", 403],
  ["location", "locationDesc", 404],
  ["location", "locationDesc", 500],
] as const)(
  "retains the %s draft (%s) and card after a failed HTTP %i edit",
  async (kind, description, status) => {
    await renderSignedIn("/worlds/7");
    if (kind === "location") await click("Locations 1");
    await click("Edit");
    await input(description, "Unsaved draft");
    apiFetch.mockResolvedValueOnce(
      Response.json({ errorMessage: "Description is invalid" }, { status }),
    );
    await submit();
    expect(host.querySelector("dialog [role=alert]")).toBeTruthy();
    expect(
      host.querySelector<HTMLTextAreaElement>(`#${description}`)?.value,
    ).toBe("Unsaved draft");
    expect(host.querySelector(".entry-grid")?.textContent).not.toContain(
      "Unsaved draft",
    );
    expect(host.querySelector(".feedback")?.textContent).toBe("");
    await submit();
    expect(host.querySelector("dialog")).toBeNull();
    expect(host.querySelector(".feedback")?.textContent).toContain("updated.");
  },
);

it.each(["character", "location"])(
  "keeps a failed %s deletion open without removing its card",
  async (kind) => {
    await renderSignedIn("/worlds/7");
    if (kind === "location") await click("Locations 1");
    await click("Delete");
    apiFetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await click(`Delete ${kind}`);
    expect(host.querySelector("dialog [role=alert]")?.textContent).toContain(
      "HTTP 503",
    );
    expect(host.querySelectorAll(".entry-grid article")).toHaveLength(1);
    expect(host.querySelector(".feedback")?.textContent).toBe("");
    await click(`Delete ${kind}`);
    expect(host.querySelector("dialog")).toBeNull();
    expect(host.querySelector(".feedback")?.textContent).toContain("deleted.");
  },
);

it.each([
  ["world", "/", world],
  ["character", "/worlds/7", character],
  ["location", "/worlds/7", location],
] as const)(
  "prevents duplicate %s saves and keeps the pending form open",
  async (kind, route, dto) => {
    await renderSignedIn(route);
    if (kind === "location") await click("Locations 1");
    await click("Edit");
    let finish!: (response: Response) => void;
    apiFetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    const form = host.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    expect(form.getAttribute("aria-busy")).toBe("true");
    expect(host.querySelector<HTMLFieldSetElement>("fieldset")?.disabled).toBe(
      true,
    );
    expect(
      apiFetch.mock.calls.filter(([, options]) => options.method === "PUT"),
    ).toHaveLength(1);
    await act(async () =>
      host
        .querySelector("dialog")!
        .dispatchEvent(new Event("cancel", { cancelable: true })),
    );
    expect(host.querySelector("form")).toBe(form);
    await act(async () => finish(Response.json(dto)));
    expect(host.querySelector("dialog")).toBeNull();
  },
);

it("never displays an earlier user's delayed collection after session expiry and login", async () => {
  await renderSignedIn();
  let finish!: (response: Response) => void;
  apiFetch.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  await click("Refresh worlds");
  apiFetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
  await act(async () => {
    await request("/users/me").catch(() => {});
  });
  expect(host.querySelector(".workspace")).toBeNull();
  const respond = apiFetch.getMockImplementation()!;
  apiFetch.mockImplementation((path, options) =>
    path === "/api/worlds"
      ? Promise.resolve(
          Response.json([
            { ...world, worldId: 20, worldName: "Second user's world" },
          ]),
        )
      : path === "/api/users/me"
        ? Promise.resolve(
            Response.json({
              userName: "Second user",
              email: "second@example.com",
            }),
          )
        : respond(path, options),
  );
  await login();
  expect(host.querySelector(".account-trigger")?.textContent).toContain(
    "Second user",
  );
  expect(host.querySelector(".world-card h2")?.textContent).toBe(
    "Second user's world",
  );
  await act(async () =>
    finish(
      Response.json([{ ...world, worldName: "First user's private world" }]),
    ),
  );
  expect(host.textContent).not.toContain("First user's private world");
  expect(host.querySelector(".world-card h2")?.textContent).toBe(
    "Second user's world",
  );
});

it.each(["/", "/worlds/7", "/register"])(
  "checks the session and displays the guest forms at %s",
  async (hash) => {
    await render(hash);
    expect(host.querySelector(".auth-landing")).toBeTruthy();
    expect(host.querySelector(".sidebar")).toBeNull();
    expect(host.querySelectorAll(".auth-navigation button")).toHaveLength(2);
    expect(host.querySelector(".auth-navigation a")).toBeNull();
    expect(calls).toEqual([
      { path: "/api/users/me", method: "GET", body: undefined },
    ]);
  },
);
it.each([false, true])(
  "restores the session after remount unless signed out = %s",
  async (signOut) => {
    const storage = vi.spyOn(Storage.prototype, "setItem");
    await renderSignedIn();
    expect(host.querySelector(".account-trigger")?.textContent).toContain(
      "Archivist",
    );
    if (signOut) {
      await openAccount();
      await click("Sign out", host.querySelector("dialog")!);
      expect(
        host.querySelector(".sidebar, .account-control, dialog"),
      ).toBeNull();
      expect(host.querySelector(".auth-landing")).toBeTruthy();
      expect(window.location.hash).toBe("#/login");
    }
    const count = calls.length;
    await act(async () => root.unmount());
    root = createRoot(host);
    await render("/worlds/7");
    expect(!!host.querySelector(".auth-landing")).toBe(signOut);
    expect(!!host.querySelector(".sidebar")).toBe(!signOut);
    expect(calls[count].path).toBe("/api/users/me");
    await act(async () => {
      await request("/worlds").catch(() => {});
    });
    expect(
      new Headers(apiFetch.mock.calls.at(-1)![1]?.headers).has("Authorization"),
    ).toBe(false);
    expect(storage).not.toHaveBeenCalled();
  },
);
it("renders change-oriented settings and restores focus after closing", async () => {
  await renderSignedIn();
  const trigger = host.querySelector<HTMLButtonElement>(".account-trigger")!;
  await openAccount();
  expect(host.querySelector("dialog")?.textContent).toContain(
    "Account settings",
  );
  expect(host.querySelector<HTMLInputElement>("#account-username")!.value).toBe(
    "Archivist",
  );
  expect(host.querySelector<HTMLInputElement>("#account-email")!.value).toBe(
    "",
  );
  expect(host.querySelector<HTMLInputElement>("#account-password")!.type).toBe(
    "password",
  );
  expect(host.querySelector<HTMLInputElement>("#account-password")!.value).toBe(
    "",
  );
  expect(calls.filter((call) => call.path === "/api/users/me")).toHaveLength(2);
  await act(async () =>
    host
      .querySelector<HTMLButtonElement>('[aria-label="Close dialog"]')!
      .click(),
  );
  expect(document.activeElement).toBe(trigger);
  await act(async () => trigger.click());
  await act(async () =>
    trigger.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(host.querySelector("#account-actions")).toBeNull();
  await act(async () => trigger.click());
  await act(async () =>
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })),
  );
  expect(host.querySelector("#account-actions")).toBeNull();
});
it.each([false, true])(
  "saves a username change and ends the old session; password change = %s",
  async (changePassword) => {
    await renderSignedIn();
    await openAccount();
    await input("account-username", "Renamed");
    if (changePassword) {
      await input("account-email", "new@example.com");
      await input("account-password", "new-password");
      await input("account-confirmation", "new-password");
    }
    await submit();
    expect(calls).toContainEqual({
      path: "/api/users/me",
      method: "PUT",
      body: changePassword
        ? {
            userName: "Renamed",
            email: "new@example.com",
            password: "new-password",
          }
        : { userName: "Renamed" },
    });
    expect(host.querySelector(".auth-landing")).toBeTruthy();
    expect(
      calls.some(
        (call) => call.path === "/api/auth/logout" && call.method === "POST",
      ),
    ).toBe(true);
    expect(authenticated).toBe(false);
  },
);
it("validates password confirmation before sending an update", async () => {
  await renderSignedIn();
  await openAccount();
  await input("account-password", "new-password");
  await input("account-confirmation", "different-password");
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "do not match",
  );
  expect(calls.some((call) => call.method === "PUT")).toBe(false);
});
it("preserves identity after a rejected update and clears password fields", async () => {
  await renderSignedIn();
  await openAccount();
  await input("account-username", "Rejected");
  await input("account-password", "new-password");
  await input("account-confirmation", "new-password");
  failure = true;
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "Unable to save",
  );
  expect(host.querySelector(".account-trigger")?.textContent).toContain(
    "Archivist",
  );
  expect(host.querySelector<HTMLInputElement>("#account-password")!.value).toBe(
    "",
  );
  failure = false;
  await request("/worlds");
  expect(
    new Headers(apiFetch.mock.calls.at(-1)![1]?.headers).get("Authorization"),
  ).toBeNull();
});

it("switches forms without advancing the panorama and redirects legacy routes", async () => {
  authenticated = false;
  await render("/register");
  const landing = host.querySelector(".auth-landing");
  expect(
    host.querySelector(".auth-register-panel")?.hasAttribute("inert"),
  ).toBe(false);
  expect(host.querySelector(".auth-login-panel")?.hasAttribute("inert")).toBe(
    true,
  );
  expect(host.querySelector(".sidebar")).toBeNull();
  const image = host.querySelector(".is-active img")?.getAttribute("src");
  await act(async () => {
    window.location.hash = "/explore";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(window.location.hash).toBe("#/");
  expect(host.querySelector(".auth-landing")).toBe(landing);
  expect(host.querySelector(".auth-login-panel")?.hasAttribute("inert")).toBe(
    false,
  );
  expect(
    host.querySelector(".auth-register-panel")?.hasAttribute("inert"),
  ).toBe(true);
  expect(host.querySelector(".is-active img")?.getAttribute("src")).toBe(image);
  expect(host.querySelector('[aria-roledescription="carousel"]')).toBeNull();
  expect(calls).toEqual([
    { path: "/api/users/me", method: "GET", body: undefined },
  ]);
});

it.each(["/", "/login", "/register", "/explore", "/panorama"])(
  "hides all guest controls for an authenticated visitor at %s",
  async (hash) => {
    await render();
    await login();
    await act(async () => {
      window.location.hash = hash;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(host.textContent).toContain("Test world");
    expect(
      host.querySelector(
        '.auth-landing, a[href="#/register"], a[href="#/login"], a[href="#/explore"]',
      ),
    ).toBeNull();
    expect(window.location.hash).toBe("#/");
  },
);

it("logs in through session form login, handles rejection, and resumes a world deep link", async () => {
  authenticated = false;
  acceptLogin = true;
  const storage = vi.spyOn(Storage.prototype, "setItem");
  await render("/worlds/7");
  const username = host.querySelector<HTMLInputElement>("#login-username")!;
  const password = host.querySelector<HTMLInputElement>("#login-password")!;
  username.value = "Archivist";
  password.value = "wrong";
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "wasn't recognized",
  );
  expect(password.value).toBe("");
  password.value = "password";
  await submit();
  expect(host.textContent).toContain("People of this world");
  expect(window.location.hash).toBe("#/worlds/7");
  expect(host.querySelector(".auth-landing")).toBeNull();
  expect(calls.some((call) => call.path.includes("auth/login"))).toBe(true);
  expect(storage).not.toHaveBeenCalled();
  storage.mockRestore();
  // A later protected request returning 401 removes the workspace immediately.
  authenticated = false;
  acceptLogin = false;
  await act(async () => {
    await request("/worlds").catch(() => {});
  });
  expect(host.querySelector(".auth-landing")).toBeTruthy();
  expect(host.querySelector(".sidebar")).toBeNull();
});

it.each([
  ["INVALID_CREDENTIALS", "The username or password wasn't recognized"],
  ["EMAIL_NOT_VERIFIED", "Please verify your email before logging in"],
])(
  "explains login error %s and keeps protected pages hidden",
  async (code, message) => {
    await render("/worlds/7");
    apiFetch.mockResolvedValueOnce(Response.json({ code }, { status: 401 }));
    await login();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      message,
    );
    expect(host.querySelector(".sidebar")).toBeNull();
    expect(authenticated).toBe(false);
    expect(host.querySelector<HTMLInputElement>("#login-password")?.value).toBe(
      "",
    );
    expect(
      apiFetch.mock.calls.filter(([path]) => path === "/api/users/me"),
    ).toHaveLength(1);
    // A rejected login must still allow another attempt after correcting the issue.
    await login();
    expect(host.querySelector(".sidebar")).toBeTruthy();
  },
);

it("keeps a newly registered visitor in the shared guest flow until login", async () => {
  authenticated = false;
  await render("/register");
  const panel = host.querySelector(".auth-register-panel")!;
  (panel.querySelector('[name="userName"]') as HTMLInputElement).value =
    "Archivist";
  (panel.querySelector('[name="email"]') as HTMLInputElement).value =
    "a@example.com";
  (panel.querySelector('[name="password"]') as HTMLInputElement).value =
    "password";
  await act(async () => {
    panel
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(panel.textContent).toContain("Account created successfully.");
  expect(panel.querySelector('button[type="button"]')?.textContent).toContain(
    "Continue to login",
  );
  expect(host.querySelector(".sidebar")).toBeNull();
});

it("loads worlds and keeps selection in a reloadable URL", async () => {
  await renderSignedIn();
  expect(host.textContent).toContain("Test world");
  expect(host.querySelector('a[href="#/worlds/7"]')).toBeTruthy();
  await render("/worlds/7");
  await act(async () =>
    window.dispatchEvent(new HashChangeEvent("hashchange")),
  );
  expect(host.textContent).toContain("People of this world");
  expect(calls.map((call) => call.path)).toContain("/api/worlds/7/characters");
  expect(calls.map((call) => call.path)).toContain("/api/worlds/7/locations");
});

it("shows empty and recoverable error states", async () => {
  empty = true;
  await renderSignedIn();
  expect(host.textContent).toContain("Every story begins with a world");
  failure = true;
  await act(async () => {
    window.location.hash = "/worlds/7";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(host.querySelector('[role="alert"]')).toBeTruthy();
  failure = false;
  await click("Try again");
  expect(host.textContent).toContain("People of this world");
});

it("creates a world using exact DTO fields and selects the result", async () => {
  await renderSignedIn();
  await click("＋ Create world");
  await input("worldName", "New test world");
  await input("worldDesc", "New description");
  await submit();
  expect(calls).toContainEqual({
    path: "/api/worlds/create",
    method: "POST",
    body: { worldName: "New test world", worldDesc: "New description" },
  });
  expect(window.location.hash).toBe("#/worlds/7");
});

it("retains form data after failure and permits a retry", async () => {
  await renderSignedIn();
  await click("Edit");
  await input("worldName", "Changed name");
  failure = true;
  await submit();
  expect(host.textContent).toContain("Save rejected");
  expect(host.querySelector<HTMLInputElement>("#worldName")!.value).toBe(
    "Changed name",
  );
  failure = false;
  await submit();
  expect(host.querySelector("dialog")).toBeNull();
  expect(calls).toContainEqual({
    path: "/api/worlds/7",
    method: "PUT",
    body: { worldName: "Changed name", worldDesc: world.worldDesc },
  });
});

it.each([
  ["/", 200],
  ["/", 204],
  ["/worlds/7", 200],
  ["/worlds/7", 204],
] as const)(
  "confirms cascade deletion with one request from %s and empty HTTP %i",
  async (route, status) => {
    deleteStatus = status;
    await renderSignedIn(route);
    const openLabel = route === "/" ? "Delete" : "Delete world";
    await click(openLabel);
    const dialog = host.querySelector("dialog")!;
    expect(dialog.textContent).toContain("Delete “Test world”?");
    expect(dialog.textContent).toContain(
      "all characters and locations associated with it",
    );
    expect(dialog.textContent).toContain("This action cannot be undone.");
    expect(calls.filter((call) => call.method === "DELETE")).toEqual([]);
    expect(document.activeElement?.textContent).toBe("Cancel");
    await click("Cancel", dialog);
    expect(host.querySelector("dialog")).toBeNull();
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    await click(openLabel);
    empty = true;
    await click("Delete world", host.querySelector("dialog")!);
    await act(async () =>
      window.dispatchEvent(new HashChangeEvent("hashchange")),
    );
    expect(calls.filter((call) => call.method === "DELETE")).toEqual([
      {
        path: "/api/worlds/7",
        method: "DELETE",
        body: undefined,
      },
    ]);
    expect(window.location.hash).toBe("#/");
    expect(host.querySelector("dialog")).toBeNull();
    expect(host.textContent).toContain("Your worlds");
    expect(host.textContent).toContain("Every story begins with a world");
  },
);

it("keeps a failed world deletion open, hides raw server errors and allows retry", async () => {
  await renderSignedIn("/worlds/7");
  await click("Delete world");
  const dialog = host.querySelector("dialog")!;
  apiFetch.mockResolvedValueOnce(
    new Response("java.lang.IllegalStateException: internal detail", {
      status: 500,
    }),
  );
  await click("Delete world", dialog);
  expect(host.querySelector("dialog")).toBe(dialog);
  expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
    "The server could not delete this world",
  );
  expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
    "HTTP 500",
  );
  expect(dialog.querySelector('[role="alert"]')?.textContent).not.toContain(
    "connection",
  );
  expect(host.textContent).not.toContain("java.lang");
  expect(host.querySelector(".feedback")?.textContent).toBe("");
  expect(window.location.hash).toBe("#/worlds/7");
  expect(
    dialog.querySelector<HTMLButtonElement>(".danger-confirm")!.disabled,
  ).toBe(false);
  await click("Delete world", dialog);
  expect(host.querySelector("dialog")).toBeNull();
  expect(window.location.hash).toBe("#/");
});

it.each([403, 404, 409, 503])(
  "keeps HTTP %i deletion failures distinct from connectivity errors",
  async (status) => {
    await renderSignedIn("/worlds/7");
    await click("Delete world");
    const dialog = host.querySelector("dialog")!;
    const credential = "private-server-detail";
    apiFetch.mockResolvedValueOnce(
      new Response(`Authorization: ${credential}`, { status }),
    );
    await click("Delete world", dialog);
    expect(host.querySelector("dialog")).toBe(dialog);
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
      `HTTP ${status}`,
    );
    expect(dialog.textContent).not.toContain(credential);
    expect(dialog.textContent).not.toContain("Authorization");
    expect(dialog.textContent).not.toContain("check your connection");
    expect(window.location.hash).toBe("#/worlds/7");
  },
);

it("keeps transport failures open and advises checking the result before retrying", async () => {
  await renderSignedIn("/worlds/7");
  await click("Delete world");
  const dialog = host.querySelector("dialog")!;
  apiFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await click("Delete world", dialog);
  expect(host.querySelector("dialog")).toBe(dialog);
  expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
    "Could not confirm whether this world was deleted",
  );
  expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
    "refresh the collection before retrying",
  );
  expect(
    dialog.querySelector<HTMLButtonElement>(".danger-confirm")!.disabled,
  ).toBe(false);
  expect(window.location.hash).toBe("#/worlds/7");
});

it("retains navigation links and uses explicit buttons for world actions", async () => {
  await renderSignedIn();
  expect(host.querySelector(".brand")?.getAttribute("href")).toBe("#/");
  expect(host.querySelector(".nav-link")?.getAttribute("href")).toBe("#/");
  expect(host.querySelector(".world-card > a")?.getAttribute("href")).toBe(
    "#/worlds/7",
  );
  expect(
    Array.from(host.querySelectorAll("main button")).every(
      (button) => button.getAttribute("type") === "button",
    ),
  ).toBe(true);
  await act(async () => {
    window.location.hash = "/worlds/7";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(host.querySelector(".back")?.getAttribute("href")).toBe("#/");
  expect(host.querySelectorAll(".tabs a, .actions a")).toHaveLength(0);
  expect(
    Array.from(host.querySelectorAll("main button")).every(
      (button) => button.getAttribute("type") === "button",
    ),
  ).toBe(true);
  const route = window.location.hash;
  const skip = host.querySelector<HTMLAnchorElement>(".skip-link")!;
  await act(async () => skip.click());
  expect(document.activeElement).toBe(host.querySelector("main"));
  expect(window.location.hash).toBe(route);
});

it("does not persist or log credentials across failed login, navigation, logout and remount", async () => {
  const storage = vi.spyOn(Storage.prototype, "setItem");
  const database = vi.fn();
  vi.stubGlobal("indexedDB", { open: database });
  const consoleCalls = ["log", "info", "warn", "error", "debug"].map((method) =>
    vi.spyOn(console, method as "log" | "info" | "warn" | "error" | "debug"),
  );
  authenticated = false;
  acceptLogin = true;
  await render("/worlds/7");
  await input("login-username", "Archivist");
  await input("login-password", "wrong-password");
  await submit();
  expect(host.querySelector(".sidebar")).toBeNull();
  await login();
  expect(host.textContent).toContain("People of this world");
  await act(async () => {
    window.location.hash = "/";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(host.querySelector(".account-name")?.textContent).toBe("Archivist");
  await openAccount();
  await click("Sign out", host.querySelector("dialog")!);
  const count = calls.length;
  await act(async () => root.unmount());
  root = createRoot(host);
  await render("/worlds/7");
  expect(host.querySelector(".sidebar")).toBeNull();
  expect(calls).toHaveLength(count + 1);
  expect(storage).not.toHaveBeenCalled();
  expect(database).not.toHaveBeenCalled();
  expect(document.cookie).toBe("");
  for (const spy of consoleCalls) expect(spy).not.toHaveBeenCalled();
});

it("guards pending deletion against rapid double clicks and Escape", async () => {
  await renderSignedIn("/worlds/7");
  await click("Delete world");
  let finish!: (response: Response) => void;
  apiFetch.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  const dialog = host.querySelector("dialog")!;
  const confirm = dialog.querySelector<HTMLButtonElement>(".danger-confirm")!;
  await act(async () => {
    confirm.click();
    confirm.click();
  });
  expect(confirm.disabled).toBe(true);
  expect(confirm.textContent).toBe("Deleting…");
  expect(
    Array.from(dialog.querySelectorAll("button")).every(
      (button) => button.disabled,
    ),
  ).toBe(true);
  await act(async () =>
    dialog.dispatchEvent(new Event("cancel", { cancelable: true })),
  );
  expect(host.querySelector("dialog")).toBe(dialog);
  expect(
    apiFetch.mock.calls
      .filter((call) => call[1]?.method === "DELETE")
      .map((call) => call[0]),
  ).toEqual(["/api/worlds/7"]);
  await act(async () => finish(new Response(null, { status: 204 })));
  expect(host.querySelector("dialog")).toBeNull();
});

it("labels the modal, traps Tab at both ends and restores focus on Escape", async () => {
  await renderSignedIn("/worlds/7");
  const trigger = host.querySelector<HTMLButtonElement>(
    ".world-heading .danger",
  )!;
  trigger.focus();
  await act(async () => trigger.click());
  const dialog = host.querySelector("dialog")!;
  expect(dialog.getAttribute("role")).toBe("dialog");
  expect(dialog.getAttribute("aria-modal")).toBe("true");
  expect(
    document.getElementById(dialog.getAttribute("aria-labelledby")!)
      ?.textContent,
  ).toContain("Test world");
  expect(
    document.getElementById(dialog.getAttribute("aria-describedby")!)
      ?.textContent,
  ).toContain("characters and locations");
  expect(document.activeElement?.textContent).toBe("Cancel");
  expect(dialog.querySelector("form")).toBeNull();
  const buttons = Array.from(dialog.querySelectorAll("button"));
  expect(buttons.every((button) => button.type === "button")).toBe(true);
  buttons.at(-1)!.focus();
  await act(async () =>
    buttons.at(-1)!.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Tab",
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  expect(document.activeElement).toBe(buttons[0]);
  await act(async () =>
    buttons[0].dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  expect(document.activeElement).toBe(buttons.at(-1));
  // Native <dialog> translates Escape to the cancel event; jsdom does not.
  await act(async () =>
    dialog.dispatchEvent(new Event("cancel", { cancelable: true })),
  );
  expect(host.querySelector("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(calls.some((call) => call.method === "DELETE")).toBe(false);
});

it("creates a character with numeric age and validates input bounds", async () => {
  await renderSignedIn("/worlds/7");
  await click("＋ Create character");
  const age = host.querySelector<HTMLInputElement>("#age")!;
  expect(age.checkValidity()).toBe(false);
  await input("age", "-1");
  expect(age.checkValidity()).toBe(false);
  await input("age", "1.5");
  expect(age.checkValidity()).toBe(false);
  await input("age", "2147483648");
  expect(age.checkValidity()).toBe(false);
  await input("age", "0");
  expect(age.checkValidity()).toBe(true);
  expect(
    host.querySelector<HTMLInputElement>("#characterName")!.maxLength,
  ).toBe(100);
  expect(
    host.querySelector<HTMLTextAreaElement>("#characterDescription")!.maxLength,
  ).toBe(500);
  await input("characterName", "New person");
  await input("characterSpecies", "Human");
  await submit();
  expect(calls).toContainEqual({
    path: "/api/worlds/7/characters",
    method: "POST",
    body: {
      characterName: "New person",
      characterSpecies: "Human",
      age: 0,
      characterNationality: "",
      characterDescription: "",
    },
  });
});

it("views, edits and deletes a character within its world", async () => {
  await renderSignedIn("/worlds/7");
  await click("View");
  expect(calls.map((call) => call.path)).toContain(
    "/api/worlds/7/characters/3",
  );
  expect(host.querySelector("dialog")!.textContent).toContain("Test world");
  expect(host.querySelector("dialog")!.textContent).not.toContain("Created");
  expect(
    Array.from(
      host.querySelectorAll("dialog .details > div"),
      (field) => field.textContent,
    ),
  ).toContain(`Name${character.characterName}`);
  expect(
    Array.from(
      host.querySelectorAll("dialog .details > div"),
      (field) => field.textContent,
    ),
  ).toContain(`World${world.worldName}`);
  expect(host.querySelector("dialog .details")!.textContent).not.toMatch(/\bID\b/);
  await click("×");
  await click("Edit");
  await input("characterDescription", "Updated");
  await submit();
  expect(calls).toContainEqual({
    path: "/api/characters/3",
    method: "PUT",
    body: {
      characterName: character.characterName,
      characterSpecies: "Human",
      age: 0,
      characterNationality: "",
      characterDescription: "Updated",
    },
  });
  await click("Delete");
  expect(host.querySelector("dialog")!.textContent).toContain(
    "This character will be permanently removed.",
  );
  await click("Delete character");
  expect(calls).toContainEqual({
    path: "/api/characters/3",
    method: "DELETE",
    body: undefined,
  });
});

it("creates, views, edits and deletes locations using locationId and locationDesc", async () => {
  await renderSignedIn("/worlds/7");
  const locationsTab = Array.from(host.querySelectorAll("button")).find(
    (button) => button.textContent?.startsWith("Locations"),
  )!;
  await act(async () => locationsTab.click());
  await click("＋ Create location");
  expect(
    Array.from(host.querySelectorAll("option")).map((option) => option.value),
  ).toEqual(["CITY", "VILLAGE", "DISTRICT", "LANDMARK", "FACILITY"]);
  await input("locationName", "New place");
  await input("locationType", "LANDMARK");
  await input("locationDesc", "New description");
  await submit();
  expect(calls).toContainEqual({
    path: "/api/worlds/7/locations",
    method: "POST",
    body: {
      locationName: "New place",
      locationType: "LANDMARK",
      locationDesc: "New description",
    },
  });
  await click("View");
  expect(calls.map((call) => call.path)).toContain("/api/worlds/7/locations/2");
  expect(host.querySelector("dialog")!.textContent).toContain(
    "A place description",
  );
  expect(
    Array.from(
      host.querySelectorAll("dialog .details > div"),
      (field) => field.textContent,
    ),
  ).toContain(`Name${location.locationName}`);
  expect(
    Array.from(
      host.querySelectorAll("dialog .details > div"),
      (field) => field.textContent,
    ),
  ).toContain(`World${world.worldName}`);
  expect(host.querySelector("dialog .details")!.textContent).not.toMatch(/\bID\b/);
  expect(host.querySelector("dialog")!.textContent).not.toContain("Created");
  await click("×");
  await click("Edit");
  expect(host.querySelector<HTMLTextAreaElement>("#locationDesc")!.value).toBe(
    location.locationDesc,
  );
  await input("locationDesc", "Edited place");
  await submit();
  expect(calls).toContainEqual({
    path: "/api/locations/2",
    method: "PUT",
    body: {
      locationName: "Test place",
      locationType: "CITY",
      locationDesc: "Edited place",
    },
  });
  await click("Delete");
  expect(host.querySelector("dialog")!.textContent).toContain(
    "This location will be permanently removed.",
  );
  await click("Delete location");
  expect(calls).toContainEqual({
    path: "/api/locations/2",
    method: "DELETE",
    body: undefined,
  });
});

it("does not send unchanged account values and enforces password length", async () => {
  await renderSignedIn();
  await openAccount();
  await submit();
  expect(host.querySelector('dialog [role="status"]')?.textContent).toContain(
    "No changes",
  );
  await input("account-password", "short");
  await input("account-confirmation", "short");
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "8 and 100",
  );
  expect(calls.some((call) => call.method === "PUT")).toBe(false);
});

it("auth action buttons retain hash navigation, back/forward, and independent panorama state", async () => {
  await render("/login");
  const requestCount = apiFetch.mock.calls.length;
  const navigation = host.querySelector(".auth-navigation")!;
  const image = host.querySelector(".is-active img");
  expect(host.querySelector(".auth-landing a")).toBeNull();
  expect(
    Array.from(navigation.querySelectorAll("button")).every(
      (button) => button.type === "button",
    ),
  ).toBe(true);
  async function navigate(action: () => void) {
    await act(async () => {
      const changed = new Promise((resolve) =>
        window.addEventListener("hashchange", resolve, { once: true }),
      );
      action();
      await changed;
    });
  }
  await navigate(() =>
    (navigation.querySelectorAll("button")[1] as HTMLButtonElement).click(),
  );
  expect(window.location.hash).toBe("#/register");
  expect(
    host.querySelector(".auth-landing")?.classList.contains("is-register"),
  ).toBe(true);
  expect(document.activeElement).toBe(
    host.querySelector(".auth-register-panel"),
  );
  expect(host.querySelector(".is-active img")).toBe(image);
  await navigate(() => window.history.back());
  expect(window.location.hash).toBe("#/login");
  expect(
    host.querySelector(".auth-landing")?.classList.contains("is-register"),
  ).toBe(false);
  await navigate(() => window.history.forward());
  expect(window.location.hash).toBe("#/register");
  await navigate(() =>
    (navigation.querySelectorAll("button")[0] as HTMLButtonElement).click(),
  );
  expect(window.location.hash).toBe("#/login");
  expect(host.querySelector(".is-active img")).toBe(image);
  expect(apiFetch.mock.calls).toHaveLength(requestCount);
});

it("uses readable world labels while retaining database IDs in navigation", async () => {
  await renderSignedIn();
  expect(host.querySelector(".world-card .eyebrow")?.textContent).toBe("WORLD");
  const link = host.querySelector<HTMLAnchorElement>(".world-card a")!;
  expect(link.hash).toBe("#/worlds/7");
  await act(async () => {
    const changed = new Promise((resolve) =>
      window.addEventListener("hashchange", resolve, { once: true }),
    );
    link.click();
    await changed;
  });
  expect(host.querySelector(".world-heading .eyebrow")?.textContent).toBe("WORLD ARCHIVE");
  expect(calls.map((call) => call.path)).toContain("/api/worlds/7");
});

it("keeps the workspace hidden while checking a session, then restores it", async () => {
  let finish!: (response: Response) => void;
  apiFetch.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  await render("/worlds/7");
  expect(host.textContent).toContain("Checking your session");
  expect(host.querySelector(".auth-landing, .sidebar")).toBeNull();
  authenticated = true;
  await act(async () =>
    finish(Response.json({ userName: "Archivist", email: "a@example.com" })),
  );
  expect(host.textContent).toContain("People of this world");
  expect(calls.some((call) => call.path === "/api/auth/login")).toBe(false);
});

it("allows retry after a startup connection error without redirecting", async () => {
  apiFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await render("/worlds/7");
  expect(host.textContent).toContain("Could not check your session");
  expect(host.querySelector(".auth-landing, .sidebar")).toBeNull();
  authenticated = true;
  await click("Try again");
  expect(host.textContent).toContain("People of this world");
  expect(window.location.hash).toBe("#/worlds/7");
});

it("waits for backend logout, keeps a failed logout visible, and permits retry", async () => {
  await renderSignedIn();
  await openAccount();
  let finish!: (response: Response) => void;
  apiFetch.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  const dialog = host.querySelector("dialog")!;
  await click("Sign out", dialog);
  expect(host.querySelector(".sidebar")).toBeTruthy();
  const button = Array.from(dialog.querySelectorAll("button")).find((button) =>
    button.textContent?.includes("Signing out"),
  )!;
  expect(button.disabled).toBe(true);
  await act(async () => finish(new Response(null, { status: 503 })));
  expect(dialog.textContent).toContain("Could not sign out");
  expect(authenticated).toBe(true);
  await click("Sign out", dialog);
  expect(authenticated).toBe(false);
  expect(host.querySelector(".auth-landing")).toBeTruthy();
});

it("processes the real email URL once in StrictMode and does not log the visitor in", async () => {
  const token = "a".repeat(64);
  const respond = apiFetch.getMockImplementation()!;
  apiFetch.mockImplementation((path, options) =>
    path === "/api/auth/verify-email"
      ? Promise.resolve(new Response(null))
      : respond(path, options),
  );
  window.history.replaceState(null, "", "/verify-email?token=" + token);
  await act(async () =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  );
  expect(host.textContent).toContain("Your email has been verified");
  expect(host.textContent).toContain("Continue to login");
  expect(host.querySelector(".sidebar, form")).toBeNull();
  expect(authenticated).toBe(false);
  const verification = apiFetch.mock.calls.filter(
    ([path]) => path === "/api/auth/verify-email",
  );
  expect(verification).toHaveLength(1);
  expect(verification[0][1]).toMatchObject({
    method: "POST",
    body: JSON.stringify({ token }),
  });
  expect(apiFetch.mock.calls.some(([path]) => path === "/api/auth/login")).toBe(
    false,
  );
});

it.each([
  ["", "missing its token"],
  ["?token=", "missing its token"],
  ["?token=not-a-token", "link is invalid"],
])(
  "handles a malformed email link %s without submitting it",
  async (query, message) => {
    window.history.replaceState(null, "", "/verify-email" + query);
    await render();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      message,
    );
    expect(
      apiFetch.mock.calls.some(([path]) => path === "/api/auth/verify-email"),
    ).toBe(false);
  },
);

it.each([
  [400, "This Email Verification Token Has Expired", "link has expired"],
  [
    404,
    "Email Verification Token not found",
    "invalid or has already been used",
  ],
  [403, "Forbidden", "could not confirm"],
  [500, "Server error", "could not confirm"],
])(
  "handles verification HTTP %i without exposing the token",
  async (status, body, message) => {
    const token = "b".repeat(64);
    const respond = apiFetch.getMockImplementation()!;
    apiFetch.mockImplementation((path, options) =>
      path === "/api/auth/verify-email"
        ? Promise.resolve(new Response(body + token, { status }))
        : respond(path, options),
    );
    window.history.replaceState(null, "", "/verify-email?token=" + token);
    await render();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      message,
    );
    expect(host.textContent).not.toContain(token);
    expect(host.querySelector(".sidebar")).toBeNull();
  },
);

it("handles a lost verification response without claiming it failed on the server", async () => {
  const respond = apiFetch.getMockImplementation()!;
  apiFetch.mockImplementation((path, options) =>
    path === "/api/auth/verify-email"
      ? Promise.reject(new TypeError("Failed to fetch"))
      : respond(path, options),
  );
  window.history.replaceState(
    null,
    "",
    "/verify-email?token=" + "c".repeat(64),
  );
  await render();
  expect(host.textContent).toContain(
    "could not confirm your email verification",
  );
  expect(host.textContent).toContain("If it already succeeded");
});

it("verifies a public email link without waiting for a stalled session check", async () => {
  const respond = apiFetch.getMockImplementation()!;
  let finish!: (response: Response) => void;
  apiFetch.mockImplementation((path, options) => {
    if (path === "/api/users/me")
      return new Promise<Response>((resolve) => {
        finish = resolve;
      });
    if (path === "/api/auth/verify-email")
      return Promise.resolve(new Response(null));
    return respond(path, options);
  });
  window.history.replaceState(
    null,
    "",
    "/verify-email?token=" + "a".repeat(64),
  );
  await render();
  expect(host.textContent).toContain("Your email has been verified");
  await act(async () => finish(new Response(null, { status: 401 })));
  expect(host.textContent).toContain("Your email has been verified");
});

it("describes a lost login response in terms of sign-in and clears the password", async () => {
  await render();
  apiFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await login();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "Could not confirm your sign-in",
  );
  expect(host.querySelector<HTMLInputElement>("#login-password")!.value).toBe(
    "",
  );
});

it("uses the returned email after an account update", async () => {
  await renderSignedIn();
  await openAccount();
  await input("account-email", "new@example.com");
  apiFetch.mockResolvedValueOnce(
    Response.json({ userName: "Archivist", email: "new@example.com" }),
  );
  await submit();
  expect(host.textContent).toContain("Current email: new@example.com");
  expect(host.querySelector<HTMLInputElement>("#account-email")!.value).toBe(
    "",
  );
});

it.each([
  ["/", "＋ Create world", "worldName"],
  ["/worlds/7", "＋ Create character", "characterName"],
  ["/worlds/7", "＋ Create character", "characterSpecies"],
  ["/worlds/7", "＋ Create location", "locationName"],
])(
  "blocks blank %s / %s / %s and focuses an accessible field error",
  async (route, button, field) => {
    await renderSignedIn(route);
    if (field === "locationName") await click("Locations 1");
    await click(button);
    if (field === "characterSpecies") await input("characterName", "Person");
    await input(field, "   ");
    const count = calls.length;
    await submit();
    expect(calls).toHaveLength(count);
    const invalid = host.querySelector<HTMLInputElement>(`#${field}`)!;
    expect(invalid.getAttribute("aria-invalid")).toBe("true");
    expect(invalid.getAttribute("aria-describedby")).toContain(
      `${field}-error`,
    );
    expect(document.activeElement).toBe(invalid);
    expect(host.querySelector(`#${field}-error`)?.textContent).toContain(
      "required",
    );
  },
);

it.each(["-1", "1.5", "2147483648"])(
  "rejects invalid age %s in the submit handler",
  async (age) => {
    await renderSignedIn("/worlds/7");
    await click("＋ Create character");
    await input("characterName", "Person");
    await input("characterSpecies", "Human");
    await input("age", age);
    const count = calls.length;
    await submit();
    expect(calls).toHaveLength(count);
    expect(host.querySelector("#age-error")?.textContent).toContain(
      "whole number",
    );
  },
);

it("preserves input and shows backend validation before a successful correction", async () => {
  await renderSignedIn();
  await click("＋ Create world");
  await input("worldName", "Existing name");
  apiFetch.mockResolvedValueOnce(
    Response.json(
      { errorMessage: "World name cannot be blank" },
      { status: 400 },
    ),
  );
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "World name cannot be blank",
  );
  expect(host.querySelector<HTMLInputElement>("#worldName")!.value).toBe(
    "Existing name",
  );
  await input("worldName", "Corrected");
  await submit();
  expect(host.querySelector("dialog")).toBeNull();
});

it("explains uncertain save outcomes and keeps the draft open without automatically retrying", async () => {
  await renderSignedIn();
  await click("＋ Create world");
  await input("worldName", "Draft");
  const count = apiFetch.mock.calls.length;
  apiFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await submit();
  expect(apiFetch.mock.calls.length).toBe(count + 1);
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "refresh the collection before retrying",
  );
  expect(host.querySelector<HTMLInputElement>("#worldName")!.value).toBe(
    "Draft",
  );
});

it("explains session expiry, clears private views and resumes the world after login", async () => {
  await renderSignedIn("/worlds/7");
  apiFetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
  await act(async () => {
    await request("/worlds").catch(() => {});
  });
  expect(host.textContent).toContain("Your session expired");
  expect(host.querySelector(".workspace")).toBeNull();
  expect(window.location.hash).toBe("#/worlds/7");
  await login();
  expect(host.textContent).toContain("Test world");
  expect(host.textContent).not.toContain("Your session expired");
});

it("keeps back navigation available while a world loads and after a missing-world response", async () => {
  authenticated = true;
  const respond = apiFetch.getMockImplementation()!;
  let finish!: (response: Response) => void;
  apiFetch.mockImplementation((path, options) =>
    path === "/api/worlds/7"
      ? new Promise<Response>((resolve) => {
          finish = resolve;
        })
      : respond(path, options),
  );
  await render("/worlds/7");
  expect(host.querySelector<HTMLAnchorElement>(".back")!.hash).toBe("#/");
  expect(host.querySelector('[role="status"]')).toBeTruthy();
  await act(async () =>
    finish(Response.json({ errorMessage: "World not found" }, { status: 404 })),
  );
  expect(host.querySelector<HTMLAnchorElement>(".back")!.hash).toBe("#/");
  expect(host.textContent).toContain(
    "no longer available or you do not have access",
  );
});

it("displays current email and does not send it as an unchanged update", async () => {
  await renderSignedIn();
  await openAccount();
  expect(host.textContent).toContain("Current email: a@example.com");
  await input("account-email", "a@example.com");
  await submit();
  expect(calls.some((call) => call.method === "PUT")).toBe(false);
  expect(host.textContent).toContain("No changes to save");
});

it("retries verification explicitly and keys single-use requests by token in StrictMode", async () => {
  const verify = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValue(new Response(null));
  const respond = apiFetch.getMockImplementation()!;
  apiFetch.mockImplementation((path, options) =>
    path === "/api/auth/verify-email"
      ? verify(options)
      : respond(path, options),
  );
  await act(async () =>
    root.render(
      <StrictMode>
        <VerifyEmailPage token={"a".repeat(64)} />
      </StrictMode>,
    ),
  );
  expect(verify).toHaveBeenCalledTimes(1);
  await click("Try again");
  expect(verify).toHaveBeenCalledTimes(2);
  expect(host.textContent).toContain("Your email has been verified");
  await act(async () =>
    root.render(
      <StrictMode>
        <VerifyEmailPage token={"b".repeat(64)} />
      </StrictMode>,
    ),
  );
  expect(verify).toHaveBeenCalledTimes(3);
  expect(JSON.parse(verify.mock.calls[2][0].body)).toEqual({
    token: "b".repeat(64),
  });
});

it("searches descriptions and filters by species without fetching again", async () => {
  const respond = apiFetch.getMockImplementation()!;
  apiFetch.mockImplementation(async (path: string, options: RequestInit) =>
    path === "/api/worlds/7/characters"
      ? Response.json([character, {
          ...character, characterId: 8, characterName: "Lyra",
          characterSpecies: "Elf", characterDescription: "A cartographer",
        }])
      : respond(path, options),
  );
  await renderSignedIn("/worlds/7");
  const count = calls.length;
  await input("archive-search", " CARTOGRAPHER ");
  expect(host.querySelectorAll(".entry-grid article")).toHaveLength(1);
  expect(host.querySelector(".entry-grid h2")?.textContent).toBe("Lyra");
  await input("category-filter", "Human");
  expect(host.textContent).toContain("No matches found");
  await click("Clear filters");
  expect(host.querySelectorAll(".entry-grid article")).toHaveLength(2);
  expect(document.activeElement?.id).toBe("archive-search");
  expect(calls).toHaveLength(count);
});

it("opens the current record in the editor without losing the detail trigger", async () => {
  await renderSignedIn("/worlds/7");
  const trigger = host.querySelector<HTMLButtonElement>('[aria-label="View Test person"]')!;
  trigger.focus();
  apiFetch.mockResolvedValueOnce(Response.json({...character, characterDescription:"A revised biography"}));
  await click("View");
  await click("Edit character", host.querySelector("dialog")!);
  expect(host.querySelector<HTMLTextAreaElement>("#characterDescription")?.value).toBe("A revised biography");
  await click("Cancel");
  expect(document.activeElement).toBe(trigger);
});

it("shows a single creation action for an empty archive", async () => {
  empty = true;
  await renderSignedIn();
  expect(host.querySelectorAll("main .primary")).toHaveLength(1);
  await click("＋ Create world");
  expect(document.activeElement?.id).toBe("worldName");
});
