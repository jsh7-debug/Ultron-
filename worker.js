
const ALLOWED_ORIGIN = "https://jsh7-debug.github.io";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (origin && origin !== ALLOWED_ORIGIN) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return json({
        name: "ULTRON",
        status: "online",
        aiConnected: true
      });
    }

    if (request.method === "POST" && url.pathname === "/api/chat") {
      try {
        
const body = await request.json();
        const userId = body.userId;
        if (typeof userId !== "string" || userId.length > 100) {
  return json({ error: "Invalid user ID" }, 400);
}
const history = Array.isArray(body.history) ? body.history : [];
        if (
          typeof body.message !== "string" ||
          !body.message.trim() ||
          body.message.length > 4000
        ) {
          return json({ error: "Invalid message" }, 400);
        }
        const memoryKey = `chat:${userId}`;
const profileKey = `profile:${userId}`;
        const savedProfile = await env.MEMORY.get(profileKey, "json");
const savedMemory = await env.MEMORY.get(memoryKey, "json");

const previousMessages = Array.isArray(savedMemory)
  ? savedMemory
  : history
      .filter(msg =>
        msg &&
        ["user", "assistant"].includes(msg.role) &&
        typeof msg.content === "string"
      )
      .slice(-20);
const currentDate = new Date().toLocaleString("en-GB", {
  timeZone: "Europe/London",
  dateStyle: "full",
  timeStyle: "short"
});

const updatedProfile =
  savedProfile && typeof savedProfile === "object"
    ? savedProfile
    : {};

let forgetHandled = false;

try {
  const forgetRequest = await env.AI.run(
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    {
      messages: [
        {
          role: "system",
          content: `Check whether the user explicitly asks ULTRON to forget a stored personal fact. Return only JSON:
{"forget":true,"key":"keyname"}
Otherwise return:
{"forget":false,"key":""}
Only identify a key that exists in the profile.`
        },
        {
          role: "user",
          content: `Profile: ${JSON.stringify(updatedProfile)}
Message: ${body.message.trim()}`
        }
      ],
      max_tokens: 80
    }
  );

  const forgetData = JSON.parse(forgetRequest.response);

  if (
    forgetData.forget === true &&
    typeof forgetData.key === "string" &&
    Object.prototype.hasOwnProperty.call(updatedProfile, forgetData.key)
  ) {
    delete updatedProfile[forgetData.key];
    forgetHandled = true;
  }
} catch (error) {
  // Keep existing memories if detection fails.
}

if (!forgetHandled) {
  try {
    const extraction = await env.AI.run(
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      {
        messages: [
          {
            role: "system",
            content: `Extract useful, non-sensitive facts explicitly stated by the user.
Update corrected facts and preferences.
Never invent or infer facts.
Ignore sensitive information.
Return only JSON: {"facts":{"key":"value"}}`
          },
          {
            role: "user",
            content: `Existing profile:
${JSON.stringify(updatedProfile)}

Latest message:
${body.message.trim()}`
          }
        ],
        max_tokens: 200
      }
    );

    const extracted = JSON.parse(extraction.response);

    if (
      extracted.facts &&
      typeof extracted.facts === "object" &&
      !Array.isArray(extracted.facts)
    ) {
      for (const [key, value] of Object.entries(extracted.facts)) {
        if (
          /^[a-zA-Z]{2,30}$/.test(key) &&
          typeof value === "string" &&
          value.length <= 150
        ) {
          updatedProfile[key.toLowerCase()] = value.trim();
        }
      }
    }
  } catch (error) {
    // Keep existing profile if extraction fails.
  }
}

await env.MEMORY.put(
  profileKey,
  JSON.stringify(updatedProfile)
);
               const result = await env.AI.run(
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          {
           messages: [
  {
    role: "system",
    content: `Today's date and time is ${currentDate}. You are ULTRON. Always use this date when answering questions about the current date or time.`
  },
  {
    role: "system",
    content: `You are ULTRON, a helpful, intelligent and friendly AI assistant. Be honest, clear and useful. You are an independent AI project, not the fictional Marvel character. Remember the conversation context provided to you. Pay attention to useful facts the user shares about their preferences, interests, projects and goals. Use those facts naturally when relevant. Never claim to remember something unless it is present in the conversation or saved memory. Do not treat temporary comments as permanent facts.

USER PROFILE:
${JSON.stringify(updatedProfile)}`
  },
  ...(forgetHandled ? [] : previousMessages.slice(-20)),
  {
    role: "user",
    content: body.message.trim()
  }
],
            max_tokens: 300
          }
        ); 


        const reply = result.response || "I couldn't generate a response.";

const updatedMemory = forgetHandled
  ? []
  : [
      ...previousMessages,
      {
        role: "user",
        content: body.message.trim()
      },
      {
        role: "assistant",
        content: reply
      }
    ].slice(-40);

await env.MEMORY.put(
  memoryKey,
  JSON.stringify(updatedMemory)
);

return json({ reply });

      } catch (error) {
        return json({
          error: error.message || String(error)
        }, 500);
      }
    }

    return json({ error: "Not found" }, 404);
  }
};

