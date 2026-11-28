// The app's tools for AI clients, served by the Gateway at /mcp. Images never
// leave the browser, so the tools cover the member's saved presets only.
import { defineTools } from "@every-app/sdk/server";
import { z } from "zod";
import * as presets from "@/server/presets";

export const tools = defineTools({
  list_presets: {
    description:
      "List the user's saved image compression presets: format, quality, maximum size, and which is their default.",
    risk: "read",
    input: z.object({}).strict(),
    handler: (_input, { user }) => presets.listPresets(user.id),
  },
});
