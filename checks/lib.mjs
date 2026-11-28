// Shared helpers for the release checks. Run through try-release.mjs.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect } from "/home/user/oss-new/control/runtime/index.mjs";

export { expect };

const samples = fileURLToPath(new URL("../public/samples/", import.meta.url));

/** A bundled sample as a Playwright file payload, optionally renamed. */
export function sample(file, name = file) {
  const mimeType = file.endsWith(".png") ? "image/png" : "image/jpeg";
  return { name, mimeType, buffer: readFileSync(samples + file) };
}

export function rows(page) {
  return page.getByTestId("queue-row");
}

export function row(page, name) {
  return page.locator(`[data-testid="queue-row"][data-name="${name}"]`);
}

/** Waits until every queued row has finished. */
export async function allDone(page, count) {
  await expect(rows(page)).toHaveCount(count);
  await expect(
    page.locator('[data-testid="queue-row"][data-status="done"]'),
  ).toHaveCount(count, { timeout: 90_000 });
}

/** Picks an option from a Base UI select found by its label. */
export async function choose(scope, page, label, option) {
  await scope.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

export async function json(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `Expected JSON, got ${response.status}: ${text.slice(0, 300)}`,
    );
  }
}

export function send(runtime, path, role, method, body) {
  return runtime.fetch(path, {
    role,
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
