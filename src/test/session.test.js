import { afterEach, expect, test, vi } from "vitest";
import { login, getMe, getToken, logout, clearToken } from "../services/api";

const reply = (status, body) => ({ status, ok: status < 400, json: async () => body });
afterEach(() => {
  clearToken();
  vi.unstubAllGlobals();
});

test("le JWT reste en mémoire et une requête expirée est rejouée une fois", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(reply(200, { token: "old" }))
    .mockResolvedValueOnce(reply(401, {}))
    .mockResolvedValueOnce(reply(200, { token: "new" }))
    .mockResolvedValueOnce(reply(200, { user: { role: "user" } }))
    .mockResolvedValueOnce(reply(204));
  vi.stubGlobal("fetch", fetch);
  await login("user@example.org", "test");
  expect(localStorage.getItem("token")).toBeNull();
  expect(await getMe()).toEqual({ role: "user" });
  expect(fetch.mock.calls[2][0]).toMatch(/auth\/refresh$/);
  expect(fetch.mock.calls[2][1].credentials).toBe("include");
  expect(fetch.mock.calls[3][1].headers.Authorization).toBe("Bearer new");
  await logout();
  expect(getToken()).toBeNull();
  expect(localStorage.getItem("catalogue.session")).toBeNull();
});

test("après rechargement deux appels partagent un seul renouvellement", async () => {
  localStorage.setItem("catalogue.session", "1");
  const fetch = vi.fn().mockResolvedValueOnce(reply(200, { token: "new" }))
    .mockResolvedValue(reply(200, { user: {} }));
  vi.stubGlobal("fetch", fetch);
  await Promise.all([getMe(), getMe()]);
  expect(fetch).toHaveBeenCalledTimes(3);
});

test("un renouvellement refusé ferme la session sans boucle", async () => {
  localStorage.setItem("catalogue.session", "1");
  const fetch = vi.fn().mockResolvedValue(reply(401, {}));
  vi.stubGlobal("fetch", fetch);
  await expect(getMe()).rejects.toMatchObject({ status: 401 });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem("catalogue.session")).toBeNull();
});
