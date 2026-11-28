// Persistence: presets and the default survive a restart.
import { startRuntime } from "/home/user/oss-new/control/runtime/index.mjs";
import { expect, json, send } from "./lib.mjs";

const runtime = await startRuntime();
try {
  const created = await send(runtime, "/api/presets", "member", "POST", {
    name: "Shop listings",
    format: "avif",
    quality: 55,
    maxWidth: 1000,
    maxHeight: 1000,
    optimizePng: false,
  });
  expect(created.status).toBe(201);
  const { preset } = await json(created);
  expect(
    (
      await send(runtime, `/api/presets/${preset.id}`, "member", "PATCH", {
        isDefault: true,
        name: "Shop photos",
      })
    ).status,
  ).toBe(200);

  await runtime.restart();

  const { presets } = await json(
    await runtime.fetch("/api/presets", { role: "member" }),
  );
  expect(presets).toEqual([
    expect.objectContaining({
      id: preset.id,
      name: "Shop photos",
      format: "avif",
      quality: 55,
      maxWidth: 1000,
      maxHeight: 1000,
      isDefault: true,
    }),
  ]);

  const page = await (await runtime.context("member")).newPage();
  await page.goto("/");
  await expect(
    page.getByRole("combobox", { name: "Output format" }),
  ).toHaveText(/AVIF/);
  await expect(page.getByLabel("Quality", { exact: true })).toHaveValue("55");
  console.log("persistence: ok");
} finally {
  await runtime.close();
}
