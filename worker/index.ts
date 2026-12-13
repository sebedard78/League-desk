/**
 * The deployed League Desk: the built app and the eShoe results proxy.
 *
 * A browser cannot post to eShoe directly — it sends no CORS headers — so the
 * app posts to `/eshoe-api/eventresults` on its own origin and this Worker
 * forwards that one path. The proxy takes POST only, and only from this site's
 * own origin, so no other page can post league results through this deployment.
 */
const UPSTREAM = "https://www.nhpa-eshoe.com/api";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
};

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function forward(request: Request, pathname: string): Promise<Response> {
  if (request.method !== "POST") {
    return json({ error: "The results post takes POST only." }, 405);
  }

  const origin = request.headers.get("origin");
  const here = new URL(request.url).origin;
  if (origin && origin !== here) {
    return json({ error: "This proxy only answers its own site." }, 403);
  }

  const target = `${UPSTREAM}${pathname.replace(/^\/eshoe-api/, "")}`;
  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: await request.text(),
    });

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return json(
      { error: `eShoe did not answer: ${error instanceof Error ? error.message : String(error)}` },
      502,
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/eshoe-api/")) return forward(request, url.pathname);

    const response = await env.ASSETS.fetch(request);

    // The app shell names the current build, so it must never sit in a cache.
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) return response;

    const headers = new Headers(response.headers);
    headers.set("cache-control", "no-cache");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
