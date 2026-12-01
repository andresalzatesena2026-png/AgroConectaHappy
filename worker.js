const PUBLIC_ASSET_EXTENSIONS = /\.(?:html|css|js|json|txt|xml|ico|png|jpe?g|webp|svg|woff2?|ttf)$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { "Allow": "GET, HEAD" }
      });
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      url.pathname = "/frontend/pages/index.html";
      url.search = url.search;
      return Response.redirect(url.toString(), 302);
    }

    if (url.pathname === "/frontend" || url.pathname === "/frontend/index.html") {
      url.pathname = "/frontend/pages/index.html";
      return Response.redirect(url.toString(), 302);
    }

    let assetResponse;
    try {
      assetResponse = await env.ASSETS.fetch(request);
    } catch (error) {
      return new Response("AgroConecta no pudo cargar este recurso.", {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    if (assetResponse.status !== 404) {
      const headers = new Headers(assetResponse.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");

      if (PUBLIC_ASSET_EXTENSIONS.test(url.pathname) && !headers.has("Cache-Control")) {
        headers.set("Cache-Control", url.pathname.endsWith(".html")
          ? "public, max-age=300, must-revalidate"
          : "public, max-age=86400");
      }

      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers
      });
    }

    const notFoundURL = new URL("/frontend/pages/404.html", url.origin);
    const notFoundResponse = await env.ASSETS.fetch(notFoundURL);
    const headers = new Headers(notFoundResponse.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "no-store");
    return new Response(notFoundResponse.body, {
      status: 404,
      statusText: "Not Found",
      headers
    });
  }
};
