
export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "https://jsh7-debug.github.io",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return Response.json({
        name: "ULTRON",
        status: "online",
        aiConnected: false
      }, { headers: cors });
    }

    if (request.method === "POST" && url.pathname === "/api/chat") {
      try {
        const body = await request.json();

        if (typeof body.message !== "string" || !body.message.trim()) {
          return Response.json(
            { error: "Message required" },
            { status: 400, headers: cors }
          );
        }

        return Response.json({
          reply: "ULTRON is online. My AI brain is not connected yet."
        }, { headers: cors });

      } catch {
        return Response.json(
          { error: "Invalid request" },
          { status: 400, headers: cors }
        );
      }
    }

    return Response.json(
      { error: "Not found" },
      { status: 404, headers: cors }
    );
  }
};
