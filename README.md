# Daily Reader (Versant Vocabulary Trainer)

Daily Reader is a mobile-first web app for vocabulary training through reading. It generates short stories and articles that intentionally include target words, lets you tap any word for a definition, and turns saved words into spaced-repetition practice.

## What it does

- **On-demand readings**: generate a story, an article, or both from the Home page.
- **Targeted vocabulary**: each reading is built around ~12 target words selected from Definy history and a Versant word bank.
- **Tap-to-define**: every word in the reader is tappable and opens a definition sheet; words can be saved to practice.
- **Practice mode**: flashcards and fill-in-the-blank review using Leitner spaced repetition.
- **Progress tracking**: reading streak, words saved/mastered, and recent words.

## Tech stack

- **Next.js (App Router, TypeScript)** - UI and server routes
- **Supabase (Postgres)** - readings, saved words, review state, reading log, word bank
- **Gemini 3.5 Flash Lite** - story/article generation and cloze sentence generation
- **Tailwind CSS** - styling
- **Vercel** - hosting (optional cron endpoint included, disabled by default)

## How the software works

### 1. App structure

- `app/` - pages and API routes (App Router)
  - `app/page.tsx` - Home: generate buttons, today's readings, streak, due count
  - `app/read/[id]/page.tsx` - Reader page for a single reading
  - `app/practice/page.tsx` - Practice session
  - `app/progress/page.tsx` - Stats and recent words
  - `app/history/page.tsx` - Past readings
  - `app/api/*` - server endpoints for generation, definitions, readings, practice
- `components/` - client UI (reader, definition sheet, practice flow, tab bar)
- `lib/` - core logic
  - `lib/generate.ts` - target-word selection and reading generation pipeline
  - `lib/llm.ts` - Gemini API call + JSON parsing
  - `lib/definy.ts` - Definy DB/web lookup integration
  - `lib/words.ts` - tokenization, normalization, inflection matching, coverage checks
  - `lib/srs.ts` - spaced-repetition level/date logic
  - `lib/streak.ts` - reading streak calculation
  - `lib/prompts.ts` - prompt templates
- `supabase/` - SQL migration and word-bank seed

### 2. Reading generation flow (`POST /api/generate`)

1. Client sends `{ type: "story" | "article" | "both" }`.
2. Server checks Supabase/Gemini config and enforces a daily cap (`MAX_GENERATIONS_PER_DAY`, default 6).
3. Server builds a target-word list (12 words) for each reading:
   - up to 5 recent Definy words
   - up to 3 older Definy words (random, excluding recent)
   - remaining words from `versant_word_bank`
   - words are normalized/deduped (case + simple inflection matching) and avoid repeats used in recent readings (`WORD_REPEAT_WINDOW_DAYS`, default 14, with fallback window logic)
4. For `both`, the story list is built first and the article list excludes those words; both model calls run in parallel.
5. Gemini generates JSON (`title`, `body`, `target_words_used`, optional `topic`) using prompts from `lib/prompts.ts`.
6. Server validates coverage: if more than 2 target words are missing, it regenerates once; it stores the words actually used.
7. The reading row is saved to `readings` and returned to the client, which navigates to the new reading.

### 3. Reader + tap-to-define flow

1. `ReaderView` tokenizes the reading body into word/non-word tokens.
2. Target words are underlined (matched by normalized/base form).
3. Tapping a word opens `DefinitionSheet`, which calls `GET /api/define?word=...`.
4. The define route:
   - normalizes the word
   - tries Definy Supabase table lookup (if configured)
   - falls back to Definy web endpoint (`DEFINY_BASE_URL` + `DEFINY_WORD_URL_TEMPLATE`)
   - returns a clear error if not found
5. “Save to practice” posts to `POST /api/words`, upserting into `study_words` (`source = tapped`).

### 4. Practice + spaced repetition

- `GET /api/practice/next` returns words due today (`next_review <= today`).
- If a word has no cached cloze sentence, the server generates one with Gemini (or uses a local fallback) and stores it in `study_words.cloze_sentence`.
- The practice UI supports:
  - **Flashcards** (reveal definition/example, then “Knew it” / “Didn’t know”)
  - **Fill in the blank** (4-choice cloze)
- `POST /api/practice/answer` updates the word using Leitner-style intervals:
  - levels map to 1, 3, 7, 14, 30 days
  - correct => level up (maxed at top interval)
  - incorrect => reset to level 0
  - `next_review`, `level`, and `times_seen` are persisted

### 5. Progress and streaks

- When a reading is marked complete, `POST /api/readings/[id]/complete` inserts a `reading_log` row.
- Streaks are computed from unique completion dates (`lib/streak.ts`): current streak counts consecutive days ending today (or yesterday if today not completed yet).
- Progress page aggregates totals from `study_words` and `reading_log`.

### 6. Data model (Supabase)

- `readings` - generated story/article content + `target_words`
- `study_words` - saved vocabulary, SRS state, cached cloze sentence
- `reading_log` - completed reading events (streak source)
- `versant_word_bank` - seeded vocabulary pool for generation

Schema: `supabase/migrations/001_init.sql`  
Seed: `supabase/seed.sql` (300+ words)

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create a Supabase project** and run SQL (in Supabase SQL editor):
   - `supabase/migrations/001_init.sql`
   - `supabase/seed.sql`

3. **Configure environment**
   ```bash
   cp .env.example .env.local
   ```
   Fill in:
   - Supabase keys (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, public vars)
   - Gemini key (`GEMINI_API_KEY`)
   - Definy settings (`DEFINY_BASE_URL`, optional Definy Supabase read access and schema mapping)

4. **Run locally**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

Local behavior without full config:
- without Supabase: app shows a sample reading and disables persistence-backed features
- without Gemini: generation endpoints return a configuration error (practice can still use fallback cloze)

## Scripts

- `npm run dev` - start dev server
- `npm run build` - production build
- `npm run start` - run production build
- `npm run test` - run Vitest unit tests
- `npm run lint` - run Next.js lint

## Configuration notes

- `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` (used for story/article generation).
- `GEMINI_FAST_MODEL` defaults to `gemini-3.5-flash-lite` (used for cloze generation).
- `MAX_GENERATIONS_PER_DAY` limits generation cost (default `6`).
- `WORD_REPEAT_WINDOW_DAYS` controls target-word reuse window (default `14`).
- Definy integration is configurable because schemas differ:
  - DB mapping: `DEFINY_WORD_TABLE`, `DEFINY_WORD_COLUMN`, `DEFINY_CREATED_COLUMN`, `DEFINY_DEFINITION_COLUMN`, `DEFINY_EXAMPLE_COLUMN`, `DEFINY_POS_COLUMN`
  - Web fallback: `DEFINY_WORD_URL_TEMPLATE` (default `/api/define?word={word}`)

## Deploy (Vercel)

1. Push the repo and import it into Vercel.
2. Add environment variables from `.env.example`.
3. Deploy.

Optional cron (disabled by default): set `CRON_SECRET` and configure a Vercel Cron to call `GET /api/cron/generate` with `Authorization: Bearer <CRON_SECRET>`.

## Notes / open items

- Confirm the real Definy table/column names and the Definy word-definition URL pattern.
- The app is single-user by default, but `user_id` columns are included for future multi-user support.
