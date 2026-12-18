# ULTRON — iPhone-friendly starter

This version is a mobile-first web interface. You can edit it and preview it in a browser-based coding workspace such as Replit from your iPhone.

## What works immediately
- Responsive chat interface designed for phone screens
- Local conversation history in the browser (localStorage)
- Editable ULTRON personality prompt
- Clear-chat control
- Demo replies so the interface can be tested without an AI account

## What is not connected yet
The starter does not include a live AI model connection. A browser interface alone is not an AI model. To get real AI replies, we will connect a secure server endpoint in a later step. Keep API keys on the server; never paste secret API keys into `public/app.js`.

## Open it on your iPhone
1. Download and extract this ZIP.
2. Open https://replit.com/ in Safari and create a new HTML/CSS/JS project.
3. Upload or copy the files from this ZIP into the Replit project:
   - `index.html`
   - `public/style.css`
   - `public/app.js`
4. Run the project and open its web preview.
5. Use Safari's Share menu → Add to Home Screen if you want an app-like shortcut.

You can also use another browser-based editor that supports static HTML/CSS/JS projects.

## Project files
- `index.html` — app layout
- `public/style.css` — responsive styling
- `public/app.js` — chat UI, browser-side history, and demo mode

## Next development milestone
Add a server-side `/api/chat` endpoint and connect it to a model provider. For genuinely local inference, the model must run on a separate computer/server (for example, your Mac later); the iPhone web page can connect to that service when securely configured.
