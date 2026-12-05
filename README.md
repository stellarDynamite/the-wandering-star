# SIGNAL 31: The Wandering Star

*An interactive astral RPG learning companion that teaches Binary Search through a Socratic "Teach, Don't Tell" AI tutor built for PromptWars (Google for Developers & Hack2skill).*

---

## 1. Chosen Vertical

**Interactive AI Learning Companion / Socratic Algorithm Tutor** — `SIGNAL 31: The Wandering Star` teaches learners how Binary Search works through guided inquiry, visual experimentation, and targeted feedback rather than giving away direct answers.

---

## 2. Approach and Logic

- **Concept-Card-Grounded Socratic Loop**: Every run centers on `[3, 8, 12, 17, 23, 31, 38, 42, 56]` (0-indexed) with target `31`, enforcing a strict **3-turn maximum** and **2-hint maximum** (capped at **1 hint** if a neutral clarifying question or ambiguous fragment is handled on Turn 1).
- **Burning vs. Frozen Star Mechanics & Rekindle Recovery**: Active indices (`low .. high`) glow as **Burning Stars**, while eliminated halves freeze into **Frozen Stars**, paired with a live **Astral Calculation Card** (`floor((low + high) / 2)`). If a learner freezes the wrong half or submits an incomplete trace while the run is active, **Rekindle** (`🔥 Rekindle Last Frozen Stars` / `🔥 Rekindle All Stars`) restores prior bounds without spending a turn.
- **Misconception & Gap Detection**: Classifies learner attempts (`CORRECT`, `PARTIAL`, `INCORRECT`, `CLARIFICATION_NEEDED`, `AMBIGUOUS_FRAGMENT`, `OFF_TOPIC`, `PROMPT_INJECTION`, `SHOW_SOLUTION`), catches Linear Search explanations or missing bound updates, and computes deterministic Understanding Labels (`Demonstrated Understanding`, `Developing`, or `Getting Started`).
- **Stateless HMAC-SHA256 `stateToken`**: Turn counts, hint budgets, clarification state, and conversation history are cryptographically signed server-side (`crypto.createHmac('sha256', process.env.STATE_SECRET || 'promptwars-default-secret')`) and verified on every request, preventing client-side spoofing (`400 Invalid State Token`).

---

## 3. How the Solution Works

- **Frontend (React + TypeScript + Tailwind CSS)**:
  - **View 1 (Story Hook)** introduces Lyra (*Apprentice Stargazer*) and Frequency `31` before entering **View 2 (9-Star Console & AI Tutor)**.
  - **Visual Hints & End-of-Run Summary**: Clicking **`✦ Hints (X/2)`** pulses `"✨ Check Me!"` over the current midpoint star and opens a floating clue card; completing a run renders the **Understanding Summary** with the Understanding Label, `3 checks via halving vs. 6 checks via linear scan` comparison, 3-step trace table, and Next-Step recommendation.
  - **Accessibility**: Semantic landmarks, keyboard navigation (`Escape` to close modals, `Cmd/Ctrl + Enter` to submit), `role="dialog"` / `aria-modal` / `aria-label` attributes, focusable controls, and high-contrast circular value cores.
- **Backend (`/api/tutor` — Node.js / Express & Vercel Serverless)**:
  - Powered by `@google/genai` with **`gemini-3.5-flash-lite`** as the primary model (`maxOutputTokens: 300`, `temperature: 0.3`) cascading to `gemini-3.8-flash` → `gemini-4-hydrogen` (with an `8000ms` per-request abort timeout and a `[Fallback Mode]` deterministic evaluator if Gemini is unreachable).
  - **Security & Guardrails**: Strips invisible/control Unicode characters and `<` / `>` XML delimiters, wraps learner text in `<untrusted_learner_input>` tags, and runs a server-side output-leak guardrail blocking premature reveals (`index 5`, `high = 5`, `mid = 5`, or full 3-step traces) during active hints.
- **Automated Verification (`Vitest`)**: 27 unit and integration tests covering all evaluation scenarios, HMAC tampering rejection, XML breakout prompt injection defense, model cascade fallback, and output-leak interception.

---

## 4. Assumptions Made

- **Fixed Practice Problem Scope**: The tutor is grounded exclusively in the sorted array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` with target `31` per the Concept Card specification.
- **Indexing & Midpoint Convention**: Assumes 0-based indexing (`0..8`) and integer floor midpoint calculation `mid = Math.floor((low + high) / 2)`.
- **Stateless Client Session Persistence**: Assumes single-session state persists in the client via the server-signed HMAC `stateToken` (no external database required for serverless deployment).
- **Environment Configuration**: Assumes `GEMINI_API_KEY` and `STATE_SECRET` are provided server-side in `.env` (or hosting environment variables); if `GEMINI_API_KEY` is missing or exhausted, `[Fallback Mode]` keeps the tutor functional deterministically.

---

## Quick Local Setup

```bash
npm install
cp .env.example .env   # Set GEMINI_API_KEY and STATE_SECRET
npm run dev            # Runs Express API (:3001) and Vite client (:5173)
npm test               # Runs the 27-test Vitest verification suite
npm run build          # Builds production client (dist/) and server (dist-server/)
```
