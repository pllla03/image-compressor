import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { presets, users } from "@/db/schema";
import { presetName, settingsSchema, type Settings } from "@/shared/settings";

export const createPresetInput = settingsSchema.extend({ name: presetName });

export const presetIdInput = z.object({ id: z.string().uuid() }).strict();

export const updatePresetInput = settingsSchema
  .partial()
  .extend({
    id: z.string().uuid(),
    name: presetName.optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export interface Preset extends Settings {
  id: string;
  name: string;
  isDefault: boolean;
}

const shown = {
  id: presets.id,
  name: presets.name,
  format: presets.format,
  quality: presets.quality,
  maxWidth: presets.maxWidth,
  maxHeight: presets.maxHeight,
  optimizePng: presets.optimizePng,
  isDefault: presets.isDefault,
};

/** Records a member the first time they're seen, keyed by the Gateway's user id. */
export async function ensureUser(user: {
  id: string;
  email: string;
}): Promise<void> {
  await db
    .insert(users)
    .values({ id: user.id, email: user.email })
    .onConflictDoUpdate({ target: users.id, set: { email: user.email } });
}

// Every query below filters by the owner's id.

export function listPresets(ownerId: string): Promise<Preset[]> {
  return db
    .select(shown)
    .from(presets)
    .where(eq(presets.ownerId, ownerId))
    .orderBy(asc(presets.name), asc(presets.id));
}

export async function getPreset(
  ownerId: string,
  id: string,
): Promise<Preset | null> {
  const [preset] = await db
    .select(shown)
    .from(presets)
    .where(and(eq(presets.id, id), eq(presets.ownerId, ownerId)));
  return preset ?? null;
}

export async function createPreset(
  ownerId: string,
  input: z.infer<typeof createPresetInput>,
): Promise<Preset> {
  const [preset] = await db
    .insert(presets)
    .values({ id: crypto.randomUUID(), ownerId, ...input })
    .returning(shown);
  return preset!;
}

/** The changed preset, or null when the owner has no preset with this id. */
export async function updatePreset(
  ownerId: string,
  { id, isDefault, ...change }: z.infer<typeof updatePresetInput>,
): Promise<Preset | null> {
  const mine = and(eq(presets.id, id), eq(presets.ownerId, ownerId));
  const now = new Date().toISOString();
  const [existing] = await db
    .select({ id: presets.id })
    .from(presets)
    .where(mine);
  if (!existing) return null;
  const edit = db
    .update(presets)
    .set({
      ...change,
      ...(isDefault === undefined ? {} : { isDefault }),
      updatedAt: now,
    })
    .where(mine);
  if (isDefault) {
    // One default per owner: clear the others and set this one together.
    await db.batch([
      db
        .update(presets)
        .set({ isDefault: false })
        .where(and(eq(presets.ownerId, ownerId), ne(presets.id, id))),
      edit,
    ]);
  } else {
    await edit;
  }
  return getPreset(ownerId, id);
}

/** The deleted preset's id, or null when the owner has no preset with this id. */
export async function deletePreset(
  ownerId: string,
  id: string,
): Promise<{ id: string } | null> {
  const [deleted] = await db
    .delete(presets)
    .where(and(eq(presets.id, id), eq(presets.ownerId, ownerId)))
    .returning({ id: presets.id });
  return deleted ?? null;
}
