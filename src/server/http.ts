import { getEveryAppUser, type EveryAppUser } from "@every-app/sdk/server";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { ensureUser } from "@/server/presets";

/**
 * Runs an API handler as the member the Gateway signed in. The route is
 * private, so the perimeter already refused anyone else; null here means the
 * identity didn't verify. A body that fails its schema is a 400.
 */
export async function asMember(
  request: Request,
  handle: (user: EveryAppUser) => Promise<Response>,
): Promise<Response> {
  const user = await getEveryAppUser(request, env);
  if (!user)
    return Response.json({ error: "unauthenticated" }, { status: 401 });
  await ensureUser(user);
  try {
    return await handle(user);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "invalid", issues: error.issues.map((i) => i.message) },
        { status: 400 },
      );
    }
    throw error;
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export const notFound = () =>
  Response.json({ error: "not_found" }, { status: 404 });
