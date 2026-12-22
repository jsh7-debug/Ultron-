export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Keep browser authentication requests on the website's own origin.
    // The API call is made server-side, so browser CORS restrictions do not apply.
    if (url.pathname.startsWith("/api/")) {
      const upstream = new URL(
        "https://ultron-api-jsh7.jackshere2010.workers.dev" + url.pathname + url.search
      );
      const headers = new Headers(request.headers);
      headers.delete("Origin");
      headers.delete("Host");

      const init = {
        method: request.method,
        headers,
        redirect: "manual"
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      return fetch(new Request(upstream, init));
    }

    return env.ASSETS.fetch(request);
  }
};
