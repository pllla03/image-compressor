// Behavior: every frozen feature's main path (F001-F005), in the browser
// and against the preset API, on the packaged release.
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { startRuntime } from "/home/user/oss-new/control/runtime/index.mjs";
import {
  allDone,
  choose,
  expect,
  json,
  row,
  rows,
  sample,
  send,
} from "./lib.mjs";

const runtime = await startRuntime();
try {
  // F002 over HTTP: a preset is saved and invalid values are refused.
  const created = await send(runtime, "/api/presets", "member", "POST", {
    name: "Newsletter",
    format: "jpeg",
    quality: 72,
    maxWidth: 1200,
    maxHeight: null,
    optimizePng: false,
  });
  expect(created.status).toBe(201);
  const newsletter = (await json(created)).preset;
  expect(newsletter).toMatchObject({
    name: "Newsletter",
    format: "jpeg",
    quality: 72,
    maxWidth: 1200,
    isDefault: false,
  });
  for (const bad of [
    {
      name: "Too sharp",
      format: "jpeg",
      quality: 101,
      maxWidth: null,
      maxHeight: null,
      optimizePng: false,
    },
    {
      name: "Odd format",
      format: "tiff",
      quality: 70,
      maxWidth: null,
      maxHeight: null,
      optimizePng: false,
    },
    {
      name: "",
      format: "webp",
      quality: 70,
      maxWidth: null,
      maxHeight: null,
      optimizePng: false,
    },
    {
      name: "Zero wide",
      format: "webp",
      quality: 70,
      maxWidth: 0,
      maxHeight: null,
      optimizePng: false,
    },
  ]) {
    const refused = await send(runtime, "/api/presets", "member", "POST", bad);
    expect(refused.status).toBe(400);
  }
  const listed = await json(
    await runtime.fetch("/api/presets", { role: "member" }),
  );
  expect(listed.presets.map((p) => p.name)).toEqual(["Newsletter"]);

  const context = await runtime.context("member");
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Image Compressor",
  );
  await runtime.assertBackLink(page);
  await expect(page.getByTestId("empty-queue")).toBeVisible();

  // F001: picker, with a non-image rejected and the images kept.
  await page
    .getByTestId("file-input")
    .setInputFiles([
      sample("harbor-dusk.jpg"),
      sample("city-grid.png"),
      {
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("not a picture"),
      },
    ]);
  await expect(page.getByTestId("rejected-alert")).toContainText("notes.txt");
  await allDone(page, 2);
  const harbor = row(page, "harbor-dusk.jpg");
  await expect(harbor.getByTestId("row-dims")).toHaveText("1600 × 1067");
  await expect(harbor.getByTestId("row-original")).toHaveText(
    /\d+(\.\d+)? (KB|MB)/,
  );
  await expect(harbor.getByTestId("row-thumb")).toBeVisible();

  // F001: paste and drop.
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    const g = canvas.getContext("2d");
    g.fillStyle = "#3a7";
    g.fillRect(0, 0, 320, 200);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const data = new DataTransfer();
    data.items.add(new File([blob], "pasted.png", { type: "image/png" }));
    document.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
    );
  });
  await expect(row(page, "pasted.png")).toBeVisible();
  await expect(row(page, "pasted.png").getByTestId("row-dims")).toHaveText(
    "320 × 200",
  );
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 240;
    canvas.getContext("2d").fillRect(0, 0, 240, 240);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const data = new DataTransfer();
    data.items.add(new File([blob], "dropped.png", { type: "image/png" }));
    const zone = document.querySelector('[data-testid="drop-zone"]');
    for (const type of ["dragenter", "dragover", "drop"]) {
      zone.dispatchEvent(
        new DragEvent(type, {
          dataTransfer: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
  });
  await expect(row(page, "dropped.png")).toBeVisible();
  await expect(rows(page)).toHaveCount(4);
  await page.getByRole("button", { name: "Remove pasted.png" }).click();
  await page.getByRole("button", { name: "Remove dropped.png" }).click();
  await allDone(page, 2);

  // F003: sizes, savings and the summary.
  await expect(harbor.getByTestId("row-output")).toHaveText(/\d/);
  await expect(harbor.getByTestId("row-saved")).toHaveText(/\d+%/);
  await expect(page.getByTestId("summary-before")).toHaveText(/\d/);
  await expect(page.getByTestId("summary-after")).toHaveText(/\d/);
  await expect(page.getByTestId("summary-saved")).toHaveText(/\d+%/);

  // F002 + F003: a changed setting re-processes the batch.
  await choose(page, page, "Output format", "JPEG");
  await expect(row(page, "city-grid.png").getByTestId("row-format")).toHaveText(
    "JPEG",
  );
  await allDone(page, 2);
  await page.getByLabel("Max width").fill("800");
  await expect(harbor.getByTestId("row-output-dims")).toHaveText("800 × 534", {
    timeout: 60_000,
  });
  await allDone(page, 2);
  await page.getByLabel("Quality", { exact: true }).fill("150");
  await expect(page.getByTestId("settings-error")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save as preset" }),
  ).toBeDisabled();

  // F003: a result larger than the original keeps the original.
  await page.getByLabel("Max width").fill("");
  await page.getByLabel("Quality", { exact: true }).fill("100");
  await expect(page.getByTestId("settings-error")).toBeHidden();
  await page
    .getByTestId("file-input")
    .setInputFiles([sample("alpine-meadow.jpg")]);
  await allDone(page, 3);
  const alpine = row(page, "alpine-meadow.jpg");
  await expect(alpine.getByTestId("row-note")).toBeVisible();
  await expect(alpine.getByTestId("row-output")).toHaveText(
    await alpine.getByTestId("row-original").innerText(),
  );

  // F002: save the current settings as a preset.
  await choose(page, page, "Output format", "WebP");
  await page.getByLabel("Quality", { exact: true }).fill("70");
  await page.getByLabel("Max width").fill("1200");
  await page.getByRole("button", { name: "Save as preset" }).click();
  const saveDialog = page.getByRole("dialog");
  await saveDialog.getByLabel("Preset name").fill("Web photos");
  await saveDialog.getByRole("button", { name: "Save" }).click();
  await expect(saveDialog).toBeHidden();

  // F002: rename, make default, delete on the presets page.
  await page.getByRole("link", { name: "Presets" }).click();
  await expect(page.getByTestId("preset-row")).toHaveCount(2);
  const web = page.locator('[data-testid="preset-row"]', {
    hasText: "Web photos",
  });
  await expect(web).toContainText("WebP");
  await web.getByRole("button", { name: "Rename" }).click();
  const renameDialog = page.getByRole("dialog");
  await renameDialog.getByLabel("Preset name").fill("Blog photos");
  await renameDialog.getByRole("button", { name: "Save" }).click();
  const blog = page.locator('[data-testid="preset-row"]', {
    hasText: "Blog photos",
  });
  await expect(blog).toBeVisible();
  await blog.getByRole("button", { name: "Make default" }).click();
  await expect(blog.getByTestId("default-badge")).toBeVisible();
  const news = page.locator('[data-testid="preset-row"]', {
    hasText: "Newsletter",
  });
  await news.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByTestId("preset-row")).toHaveCount(1);

  // F002: the default loads when the workspace opens.
  await page.getByRole("link", { name: "Compress" }).click();
  await expect(
    page.getByRole("combobox", { name: "Output format" }),
  ).toHaveText(/WebP/);
  await expect(page.getByLabel("Quality", { exact: true })).toHaveValue("70");
  await expect(page.getByLabel("Max width")).toHaveValue("1200");

  // F001: bundled samples.
  await page.getByRole("button", { name: "Add samples" }).click();
  await allDone(page, 3);
  const harbor2 = row(page, "harbor-dusk.jpg");
  await expect(harbor2.getByTestId("row-output-dims")).toHaveText("1200 × 800");

  // F005: one download, named after the original with the new extension.
  const [single] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download harbor-dusk.jpg" }).click(),
  ]);
  expect(single.suggestedFilename()).toBe("harbor-dusk.webp");

  // F004: compare, zoom, divider and a per-image override.
  await page.getByRole("button", { name: "Compare harbor-dusk.jpg" }).click();
  const compare = page.getByRole("dialog");
  await expect(compare.getByTestId("compare-original-dims")).toHaveText(
    "1600 × 1067",
  );
  await expect(compare.getByTestId("compare-result-dims")).toHaveText(
    "1200 × 800",
  );
  await expect(compare.getByTestId("compare-original-size")).toHaveText(/\d/);
  await expect(compare.getByTestId("compare-result-size")).toHaveText(/\d/);
  await compare.getByTestId("compare-divider").fill("30");
  await expect(compare.getByTestId("compare-divider")).toHaveValue("30");
  await compare.getByRole("button", { name: "Zoom in" }).click();
  await expect(compare.getByTestId("zoom-level")).toHaveText("200%");
  await compare.getByRole("button", { name: "Zoom out" }).click();
  await expect(compare.getByTestId("zoom-level")).toHaveText("100%");
  await choose(compare, page, "Output format", "AVIF");
  await compare.getByLabel("Quality", { exact: true }).fill("45");
  await expect(compare.getByTestId("compare-result-format")).toHaveText(
    "AVIF",
    { timeout: 90_000 },
  );
  await expect(compare.getByTestId("compare-status")).toHaveText("Done", {
    timeout: 90_000,
  });
  await page.keyboard.press("Escape");
  await expect(compare).toBeHidden();
  await expect(harbor2.getByTestId("override-badge")).toBeVisible();
  // The override stays when the batch settings change.
  await page.getByLabel("Quality", { exact: true }).fill("65");
  await allDone(page, 3);
  await expect(harbor2.getByTestId("row-format")).toHaveText("AVIF");

  // F005: download all, with duplicate names numbered.
  await page.getByTestId("file-input").setInputFiles([sample("city-grid.png")]);
  await allDone(page, 4);
  const [zip] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download all" }).click(),
  ]);
  expect(zip.suggestedFilename()).toMatch(/\.zip$/);
  const entries = Object.keys(
    unzipSync(new Uint8Array(readFileSync(await zip.path()))),
  ).sort();
  expect(entries).toEqual([
    "alpine-meadow.webp",
    "city-grid-2.webp",
    "city-grid.webp",
    "harbor-dusk.avif",
  ]);

  await expect(page.getByTestId("summary-saved")).toBeVisible();
  await page.getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
  await runtime.screenshot(page);

  // Phone-sized smoke.
  const phone = await runtime.context("member", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const small = await phone.newPage();
  await small.goto("/");
  await expect(small.getByRole("heading", { level: 1 })).toHaveText(
    "Image Compressor",
  );
  await small.getByRole("button", { name: "Add samples" }).click();
  await allDone(small, 3);
  await expect(rows(small).first()).toBeVisible();
  console.log("behavior: ok");
} finally {
  await runtime.close();
}
