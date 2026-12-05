# SIGNAL 31: The Wandering Star

*An interactive astral RPG learning companion that teaches Binary Search through a Socratic "Teach, Don't Tell" AI tutor built for PromptWars (Google for Developers & Hack2skill).*

---

## Core Gameplay & Pedagogy

- **Interactive 9-Star Sky Console**: Players explore `[3, 8, 12, 17, 23, 31, 38, 42, 56]` (indices `0..8`) to isolate **Target Star `31`**. Active bounds glow as **Burning Stars**, while eliminated halves crystallize into **Frozen Stars**—paired with a live **Astral Calculation Card**, visual midpoint hint highlights (`"✨ Check Me!"` + floating clue card), and Lyra's **Rekindle** mistake-recovery loop (`🔥 Rekindle Last Frozen Stars` / `🔥 Rekindle All Stars`).
- **Socratic 3-Turn / 2-Hint Dialogue**: Powered by **Google Gemini** (`gemini-3.8-flash` primary with `gemini-4-hydrogen` and `gemini-3.5-flash-lite` cascade, an `8000ms` per-request abort timeout, and a clearly badged `[Fallback Mode]` deterministic evaluator if Gemini is unreachable).
- **Deterministic Understanding Summary**: Ends every run with an application-enforced Understanding Label (`Demonstrated Understanding`, `Developing`, or `Getting Started`), evidence-based rationale, a 3-step trace table (`low`, `high`, `mid`, `Array[mid]`), a halving vs. linear scan efficiency comparison, and 1 personalized Next-Step recommendation.

---

## Security & Guardrails

- **Stateless HMAC-SHA256 `stateToken`**: All turn counts (`3` max), hint limits (`2` max, or `1` after a Turn-1 clarification), and run status are signed server-side via `crypto.createHmac('sha256', process.env.STATE_SECRET || 'promptwars-default-secret')` and verified on every `/api/tutor` request—preventing client-side tampering (`400 Invalid State Token`).
- **Prompt Injection & Output-Leak Guardrails**: Learner input is stripped of invisible/control Unicode characters and `<` / `>` XML delimiters, wrapped in `<untrusted_learner_input>` tags, and checked against injection/breakout patterns before LLM classification. Responses are inspected server-side to block premature answer leaks (`index 5`, `high = 5`, `mid = 5`, or full 3-iteration traces) during active hints.
- **Server-Only Key Isolation**: `GEMINI_API_KEY` and `STATE_SECRET` are loaded strictly via `process.env` on the backend and never exposed in client code or `dist/`.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, SVG + Web Audio low-pass synthesizer (`750Hz` with `🔊 / 🔇` toggle)
- **Backend & Serverless**: Node.js + Express (`server/app.ts`) with native Vercel serverless entrypoints (`api/tutor.ts`, `api/[...path].ts`)
- **AI Integration**: `@google/genai` (`gemini-3.8-flash` → `gemini-4-hydrogen` → `gemini-3.5-flash-lite`)
- **Testing**: Vitest

---

## Quick Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   # Add your GEMINI_API_KEY and STATE_SECRET in .env
   ```
3. Run the local app (Express API on `:3001` + Vite client on `:5173`):
   ```bash
   npm run dev
   ```
4. Run the automated verification suite (27 unit & integration tests) and production build:
   ```bash
   npm test
   npm run build
   ```
