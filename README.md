# Zenvo AI Chatbot

Mobile-first, Hindi + English friendly AI chat with voice mode, by Harsh OP.

**Tech:** TanStack Start, React 19, Tailwind, Netlify (server routes + AI Gateway), PWA.

## Run locally
```bash
npm install
netlify dev --port 8889
```

## Environment variables
- AI chat and image generation use Netlify AI Gateway automatically on a linked project (or set `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`).
- `ELEVENLABS_API_KEY` (optional) — natural TTS voices; without it the app falls back to browser speech voices.

## Roadmap
See [PLAN.md](PLAN.md).
