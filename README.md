# NEPTUNE

**Networked Entity for Protection, Thought, Understanding and Nurturing Excellence.**

NEPTUNE is a mobile-first personal AI workspace built around two goals: providing a capable, useful assistant and keeping human wellbeing and human oversight central to its design.

## Current capabilities
- Mobile-friendly chat interface
- Live AI responses through a Cloudflare Worker
- Persistent profile memory and saved conversation history
- Conversation history browsing with server-side pagination
- Fresh chat sessions while retaining earlier conversations
- Owner-controlled pause and restore controls
- Streamed, progressively rendered assistant replies
- Session-based sign-in

## Project structure
- `index.html` — app layout and branding
- `style.css` — responsive ocean-inspired interface
- `app.js` — chat interface, streaming, and conversation management
- `worker.js` — AI API, memory, and chat handling
- `site-worker.js` — website worker and API routing
- `wrangler.jsonc` / `wrangler-site.jsonc` — Cloudflare deployment configuration

## Design principles
1. Help the owner with useful, accurate assistance.
2. Prioritise human wellbeing and responsible behaviour.
3. Keep consequential decisions under appropriate human oversight.
4. Be transparent about limitations and uncertainty.
5. Protect continuity through useful long-term memory and accessible conversation history.

## Development roadmap
1. Reliability and speed
2. Intelligence and memory
3. Chat and conversation management
4. Additional capabilities and tools
5. Interface and personalisation

The existing deployment names, API addresses, storage keys, and authentication bindings remain unchanged during the visual rebrand so the live service continues to work.
