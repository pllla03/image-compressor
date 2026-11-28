// Authorization: private paths, preset ownership, no public routes and no
// sign-in of the app's own (X001).
import { startRuntime } from "/home/user/oss-new/control/runtime/index.mjs";
import { expect, json, send } from "./lib.mjs";

const preset = (name, extra = {}) => ({
  name,
  format: "webp",
  quality: 70,
  maxWidth: null,
  maxHeight: null,
  optimizePng: false,
  ...extra,
});

const runtime = await startRuntime();
try {
  await runtime.assertPrivateAccess(["/", "/presets", "/api/presets"]);

  // Anonymous and outsider can't write either, and /health isn't public.
  for (const role of [undefined, "outsider"]) {
    const write = await send(
      runtime,
      "/api/presets",
      role,
      "POST",
      preset("Sneaky"),
    );
    expect([401, 403]).toContain(write.status);
    const health = await runtime.fetch("/health", { role });
    expect([401, 403]).toContain(health.status);
  }

  // A member's presets are theirs alone.
  const mine = (
    await json(
      await send(
        runtime,
        "/api/presets",
        "member",
        "POST",
        preset("Member private"),
      ),
    )
  ).preset;
  await send(runtime, `/api/presets/${mine.id}`, "member", "PATCH", {
    isDefault: true,
  });
  const ownerList = await json(
    await runtime.fetch("/api/presets", { role: "owner" }),
  );
  expect(ownerList.presets.map((p) => p.id)).not.toContain(mine.id);
  expect(JSON.stringify(ownerList)).not.toContain("Member private");

  // The owner (an admin) can't read, rename, re-default or delete it either.
  expect(
    (await runtime.fetch(`/api/presets/${mine.id}`, { role: "owner" })).status,
  ).toBe(404);
  expect(
    (
      await send(runtime, `/api/presets/${mine.id}`, "owner", "PATCH", {
        name: "Taken over",
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await send(runtime, `/api/presets/${mine.id}`, "owner", "PATCH", {
        isDefault: false,
      })
    ).status,
  ).toBe(404);
  expect(
    (await send(runtime, `/api/presets/${mine.id}`, "owner", "DELETE")).status,
  ).toBe(404);

  // The owner's own default doesn't touch the member's.
  const theirs = (
    await json(
      await send(runtime, "/api/presets", "owner", "POST", preset("Owner own")),
    )
  ).preset;
  expect(
    (
      await send(runtime, `/api/presets/${theirs.id}`, "owner", "PATCH", {
        isDefault: true,
      })
    ).status,
  ).toBe(200);
  const memberList = await json(
    await runtime.fetch("/api/presets", { role: "member" }),
  );
  expect(memberList.presets).toHaveLength(1);
  expect(memberList.presets[0]).toMatchObject({
    id: mine.id,
    name: "Member private",
    isDefault: true,
  });
  expect(
    (await runtime.fetch(`/api/presets/${theirs.id}`, { role: "member" }))
      .status,
  ).toBe(404);
  expect(
    (await send(runtime, `/api/presets/${theirs.id}`, "member", "DELETE"))
      .status,
  ).toBe(404);

  // In the browser, the owner's presets page shows only the owner's preset.
  const page = await (await runtime.context("owner")).newPage();
  await page.goto("/presets");
  await expect(page.getByTestId("preset-row")).toHaveCount(1);
  await expect(page.getByTestId("preset-row")).toContainText("Owner own");
  await expect(page.getByText("Member private")).toHaveCount(0);

  // No sign-in of its own: no login pages and no password fields.
  for (const path of [
    "/login",
    "/signin",
    "/sign-in",
    "/signup",
    "/register",
    "/logout",
    "/auth/login",
  ]) {
    const response = await runtime.fetch(path, { role: "member" });
    expect(response.status, path).not.toBe(200);
    expect(await response.text(), path).not.toMatch(/type="password"/i);
  }
  const home = await runtime.fetch("/", { role: "member" });
  expect(await home.text()).not.toMatch(/type="password"|sign in|log in/i);
  console.log("authorization: ok");
} finally {
  await runtime.close();
}
