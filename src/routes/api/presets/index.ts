import { createFileRoute } from "@tanstack/react-router";
import { asMember, readJson } from "@/server/http";
import * as presets from "@/server/presets";

// The member's own presets, for scripts using a Gateway access token.
export const Route = createFileRoute("/api/presets/")({
  server: {
    handlers: {
      GET: ({ request }: { request: Request }) =>
        asMember(request, async (user) =>
          Response.json({ presets: await presets.listPresets(user.id) }),
        ),
      POST: ({ request }: { request: Request }) =>
        asMember(request, async (user) => {
          const input = presets.createPresetInput.parse(
            await readJson(request),
          );
          const preset = await presets.createPreset(user.id, input);
          return Response.json({ preset }, { status: 201 });
        }),
    },
  },
});
