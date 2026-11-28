import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";

// An in-memory SQLite with the app's migrations stands in for D1.
const testDb = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/db", () => ({
  get db() {
    return testDb.current;
  },
}));

const presets = await import("./presets");

const settings = {
  format: "webp" as const,
  quality: 70,
  maxWidth: null,
  maxHeight: null,
  optimizePng: false,
};

beforeAll(async () => {
  const db = drizzle(createClient({ url: ":memory:" }), { schema });
  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)),
  });
  testDb.current = db;
  await presets.ensureUser({ id: "alice", email: "alice@example.com" });
  await presets.ensureUser({ id: "bob", email: "bob@example.com" });
});

describe("presets", () => {
  it("belong to the member who saved them", async () => {
    const mine = await presets.createPreset("alice", {
      name: "Mine",
      ...settings,
    });
    await presets.createPreset("bob", { name: "Bob's", ...settings });

    expect(await presets.listPresets("alice")).toEqual([mine]);
    expect(await presets.getPreset("bob", mine.id)).toBeNull();
    expect(
      await presets.updatePreset("bob", { id: mine.id, name: "x" }),
    ).toBeNull();
    expect(await presets.deletePreset("bob", mine.id)).toBeNull();
    expect(
      await presets.updatePreset("alice", { id: mine.id, name: "Renamed" }),
    ).toMatchObject({ name: "Renamed" });
  });

  it("keep one default per member", async () => {
    const a = await presets.createPreset("alice", { name: "A", ...settings });
    const b = await presets.createPreset("alice", { name: "B", ...settings });
    const bobs = await presets.createPreset("bob", {
      name: "Bob default",
      ...settings,
    });
    await presets.updatePreset("bob", { id: bobs.id, isDefault: true });
    await presets.updatePreset("alice", { id: a.id, isDefault: true });
    await presets.updatePreset("alice", { id: b.id, isDefault: true });
    const defaults = (await presets.listPresets("alice")).filter(
      (p) => p.isDefault,
    );
    expect(defaults.map((p) => p.id)).toEqual([b.id]);
    expect(await presets.getPreset("bob", bobs.id)).toMatchObject({
      isDefault: true,
    });
  });

  it("refuse invalid settings", () => {
    expect(
      presets.createPresetInput.safeParse({
        name: "x",
        ...settings,
        quality: 101,
      }).success,
    ).toBe(false);
    expect(
      presets.createPresetInput.safeParse({ name: " ", ...settings }).success,
    ).toBe(false);
    expect(
      presets.createPresetInput.safeParse({
        name: "x",
        ...settings,
        maxWidth: 0,
      }).success,
    ).toBe(false);
    expect(
      presets.createPresetInput.safeParse({
        name: "x",
        ...settings,
        format: "gif",
      }).success,
    ).toBe(false);
  });
});
