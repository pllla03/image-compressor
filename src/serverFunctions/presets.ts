import { createServerFn } from "@tanstack/react-start";
import { ensureUserMiddleware } from "@every-app/sdk/tanstack-start";
import * as presets from "@/server/presets";

// Each runs behind ensureUserMiddleware: `context.user` is the member the
// Gateway signed in, and every query takes their id.

export const getPresets = createServerFn()
  .middleware([ensureUserMiddleware])
  .handler(async ({ context: { user } }) => {
    await presets.ensureUser(user);
    return presets.listPresets(user.id);
  });

export const createPreset = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => presets.createPresetInput.parse(data))
  .handler(async ({ data, context: { user } }) => {
    await presets.ensureUser(user);
    return presets.createPreset(user.id, data);
  });

export const updatePreset = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => presets.updatePresetInput.parse(data))
  .handler(async ({ data, context: { user } }) => {
    const preset = await presets.updatePreset(user.id, data);
    if (!preset) throw new Error("That preset no longer exists.");
    return preset;
  });

export const deletePreset = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => presets.presetIdInput.parse(data))
  .handler(async ({ data, context: { user } }) => {
    const deleted = await presets.deletePreset(user.id, data.id);
    if (!deleted) throw new Error("That preset no longer exists.");
    return deleted;
  });
