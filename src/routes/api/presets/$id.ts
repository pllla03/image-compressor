import { createFileRoute } from "@tanstack/react-router";
import { asMember, notFound, readJson } from "@/server/http";
import * as presets from "@/server/presets";

type Args = { request: Request; params: { id: string } };

// One preset of the calling member; anyone else's is a 404.
export const Route = createFileRoute("/api/presets/$id")({
  server: {
    handlers: {
      GET: ({ request, params }: Args) =>
        asMember(request, async (user) => {
          const { id } = presets.presetIdInput.parse({ id: params.id });
          const preset = await presets.getPreset(user.id, id);
          return preset ? Response.json({ preset }) : notFound();
        }),
      PATCH: ({ request, params }: Args) =>
        asMember(request, async (user) => {
          const body = await readJson(request);
          const input = presets.updatePresetInput.parse({
            ...(typeof body === "object" && body ? body : {}),
            id: params.id,
          });
          const preset = await presets.updatePreset(user.id, input);
          return preset ? Response.json({ preset }) : notFound();
        }),
      DELETE: ({ request, params }: Args) =>
        asMember(request, async (user) => {
          const { id } = presets.presetIdInput.parse({ id: params.id });
          const deleted = await presets.deletePreset(user.id, id);
          return deleted ? Response.json(deleted) : notFound();
        }),
    },
  },
});
