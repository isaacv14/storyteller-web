# Build Instructions: Daily Reader (Versant Vocabulary Trainer)

You are building a web application. Read this entire document before writing code. Ask the user only for items listed under "Open Items" at the end; make reasonable decisions on everything else.

## 1. Purpose

The user is a non-native English speaker preparing for the Versant English test as part of a flight attendant job application. His main weakness is vocabulary range. The app trains vocabulary through daily reading of AI-generated stories and articles that deliberately contain target words, with tap-to-define on every word and a practice mode for saved words.

Primary user: one person (single-user app is acceptable; do not over-engineer multi-user auth, but keep a `user_id` column where noted so it can be added later).

## 2. Tech Stack

Match the user's existing project (Definy Dictionary) so components and keys can be shared:

- Next.js (App Router, TypeScript)
- Supabase (Postgres) for storage
- Anthropic API for text generation
- Vercel for hosting and cron jobs
- Tailwind CSS for styling
- Mobile-first design; the user will mostly read on a phone

Environment variables (document them in `.env.example`):

```
ANTHROPIC_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
DEFINY_BASE_URL=            # base URL of the user's dictionary, e.g. https://definydictionary.vercel.app
DEFINY_SUPABASE_URL=        # only if reading the Definy database directly (see section 5)
DEFINY_SUPABASE_KEY=        # read-only key for the Definy database
CRON_SECRET=                # only needed if the optional cron is enabled
MAX_GENERATIONS_PER_DAY=6
WORD_REPEAT_WINDOW_DAYS=14
```

## 3. Pages and Navigation

Bottom tab bar on mobile: Home, Practice, Progress.

### 3.1 Home (`/`)
- Greeting-free, minimal header.
- Three generate buttons: **New Story**, **New Article**, and **Generate Both**. Generation happens only on request (see section 7). The user may generate a story, an article, or both on the same day, and may generate more than one of either type.
- Below the buttons, a list of today's readings (newest first), each showing type badge, title, estimated reading time, and a "Done" check if already read. An "Earlier" link opens past readings.
- While generating, show a progress state (about 10 to 20 seconds) and open the reading automatically when it is ready.
- Reading streak counter (consecutive days with at least one completed reading).
- Small line showing how many words are due for review today, linking to Practice.

### 3.2 Reader (`/read/[id]`)
- Title, type badge (Story / Article), estimated reading time.
- Body text in a comfortable reading layout: large font, generous line height, max width around 65 characters.
- **Every word is tappable.** Split text into word tokens on render (preserve punctuation outside the tappable span). Target words (the ones the generator was told to include) get a subtle underline so the user can see them.
- Tapping a word opens a bottom sheet (see section 6).
- A font-size control (3 sizes).
- A "Mark as read" button at the bottom. It records the reading and updates the streak.
- Optional listening support: a "Listen" button using the browser SpeechSynthesis API to read the text aloud.

### 3.3 Practice (`/practice`)
- Shows words due for review from `study_words`.
- Mode A: **Flashcards**. Front: word. Back: definition and example. Buttons: "Knew it" / "Didn't know".
- Mode B: **Fill in the blank**. A sentence with the word removed and 4 choices (the correct word plus 3 distractors from other study words). Sentences are generated once per word and cached in the database.
- Spaced repetition: simple Leitner-style intervals (1, 3, 7, 14, 30 days). Correct answer moves the word up a level; wrong answer resets to level 0.
- Session ends with a summary: correct, incorrect, words promoted.

### 3.4 Progress (`/progress`)
- Total words saved, words mastered (level 4 or above), readings completed, current and longest streak.
- Simple list of the last 30 saved words with their level.

## 4. Database Schema (Supabase)

```sql
create table readings (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  type text not null check (type in ('story','article')),
  title text not null,
  body text not null,
  topic text,
  target_words text[] not null default '{}',
  word_count int,
  created_at timestamptz default now()
);

create index readings_date_type_idx on readings (date, type);

create table study_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,                       -- nullable for single-user mode
  word text not null,
  source text not null check (source in ('definy_recent','definy_old','versant_bank','tapped')),
  definition text,
  example text,
  times_seen int default 0,
  level int default 0,               -- spaced repetition level
  next_review date default current_date,
  cloze_sentence text,               -- cached fill-in-the-blank sentence
  created_at timestamptz default now(),
  unique (user_id, word)
);

create table reading_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  reading_id uuid references readings(id),
  completed_at timestamptz default now()
);

create table versant_word_bank (
  id serial primary key,
  word text unique not null,
  category text,                     -- 'general', 'aviation', 'travel', 'customer_service', 'safety', 'academic'
  difficulty text                    -- 'B1','B2','C1'
);
```

Seed `versant_word_bank` with at least 300 words: roughly 60 percent general B1 to C1 vocabulary useful for a standardized English test, and 40 percent aviation, travel, hospitality, customer-service, and safety vocabulary relevant to flight attendants (for example: turbulence, boarding, aisle, overhead compartment, evacuation, disembark, itinerary, layover, assist, comply, restrain, hospitality). Write the seed as a SQL file in `/supabase/seed.sql`.

## 5. Target Word Selection

Every time a reading is generated, build a list of about 12 target words for it:

1. **Recent Definy words (up to 5):** the most recently searched words in the user's Definy dictionary.
2. **Older Definy words (up to 3):** random words from the rest of the Definy database (everything older than the recent set), picked at random each time. They must never repeat any word from step 1, and must not have been used as target words in any reading generated in the last 14 days (configurable with `WORD_REPEAT_WINDOW_DAYS`). If the pool runs out, shorten the window to 7 days, then drop the restriction.
3. **Versant bank words (4 or more to fill up to 12):** words from `versant_word_bank` not yet marked mastered, rotating through categories, and not already in the list from steps 1 and 2 or used in the last 14 days.

How to read Definy's data: the user's Definy app is a Next.js + Supabase project that stores words it has generated. Preferred approach is a read-only connection to its Supabase database via `DEFINY_SUPABASE_URL` and `DEFINY_SUPABASE_KEY`. Inspect the table that holds words and its timestamp column (ask the user for the table name and column names, see Open Items). If direct access is not possible, fall back to an API route on the Definy app that returns recent words.

Deduplication rules: compare words case-insensitively and by base form (for example, "assist" and "assisted" count as the same word). The final list must contain no duplicates. Words used in a reading are recorded in `readings.target_words`, which is the source for the no-repeat window.

Selected words are upserted into `study_words` with the matching `source`.

## 6. Tap-to-Define Flow

When the user taps a word in the Reader:

1. Normalize the token: lowercase, strip punctuation, handle simple inflections (try the exact word first; if not found, try a basic stem such as removing -s, -ed, -ing).
2. Call the app's own route `GET /api/define?word=...`.
3. That route does, in order:
   a. Look up the word in the Definy database (if configured). If found, return it.
   b. Otherwise request the word from the Definy URL: `GET {DEFINY_BASE_URL}/<path-for-word>`. The way Definy works: visiting its URL for a word makes it generate and store that word. Ask the user for the exact URL pattern (see Open Items). Parse the response (JSON if an API route exists, otherwise extract from the page).
   c. If Definy fails or times out (8 seconds), return a clear error object so the UI can show "Couldn't load the definition. Retry".
4. The UI shows a bottom sheet containing: the word, part of speech, a short definition in simple English, one example sentence, and pronunciation if available. A speaker button plays the pronunciation via SpeechSynthesis.
5. The sheet has a **Save to practice** button, which inserts the word into `study_words` with `source = 'tapped'`. Saved state is shown on the button.
6. Show a skeleton loader while fetching. Cache definitions client-side for the session.

## 7. On-Demand Generation

Readings are generated only when the user asks for them from the Home page. There is no required daily schedule. The user can request a story, an article, or both on the same day, and can request several of the same type. Route: `POST /api/generate` with body `{ "type": "story" | "article" | "both" }`.

Optional: a Vercel cron job calling `GET /api/cron/generate` (protected by `Authorization: Bearer ${CRON_SECRET}`) may be added later as an opt-in. Ship it disabled by default.

The route:
1. Builds a target word list (section 5) for each requested reading.
2. When `type` is `both`, builds the story's list first, then builds the article's list excluding every word in the story's list, so the two readings share no target words. Runs the two Anthropic calls in parallel.
3. Validates the output, then inserts into `readings`. Each request creates a new row; there is no uniqueness constraint on date and type.
4. Returns the new reading ids so the UI can open them.
5. Enforces a configurable cap (`MAX_GENERATIONS_PER_DAY`, default 6 readings) to control API cost, and returns a clear message when the cap is reached.

### 7.1 Story prompt (system + user)

System:
> You are a writer of graded reading material for adult English learners at B2 level preparing for a standardized English test. You write clear, natural, engaging prose.

User:
> Write a one-page story of 350 to 450 words. Requirements: simple plot with a beginning, middle, and end; everyday or travel-related settings are welcome; natural dialogue is allowed. Use ALL of these target words naturally, each at least once, in context that makes the meaning clear without explaining it: {target_words}. Do not bold or mark the target words. Avoid rare idioms and slang. Return only JSON: {"title": string, "body": string, "target_words_used": string[]}.

### 7.2 Article prompt

User:
> Write a short informative article of 400 to 500 words on this topic: {topic}. Topic must come from this rotating list: science, engineering, software engineering, computer science, mathematics, physics. Choose a specific, interesting subtopic (not a generic overview), and vary subtopics from recent days: {recent_titles}. Style: clear, accurate, engaging, written for an intelligent adult learning English at B2 to C1 level. Use ALL of these target words naturally, each at least once: {target_words}. Do not invent statistics or quotes. Return only JSON: {"title": string, "topic": string, "body": string, "target_words_used": string[]}.

### 7.3 Generation rules
- Request JSON only; strip code fences before parsing; retry once on parse failure.
- After generation, check that every target word (or a recognizable inflection) appears in the body. If more than 2 are missing, regenerate once. Store only the target words actually used in `target_words`.
- Use the most capable available Claude model for quality; model name must be configurable through an env var.
- Keep prompts in a single `lib/prompts.ts` file.

## 8. API Routes Summary

| Route | Method | Purpose |
|---|---|---|
| `/api/define` | GET | Tap-to-define lookup (section 6) |
| `/api/readings` | GET | Readings list (today by default, `?date=` for other days) |
| `/api/readings/[id]/complete` | POST | Log a completed reading, update streak |
| `/api/words` | GET / POST | List and save study words |
| `/api/practice/next` | GET | Words due for review, with cloze sentences |
| `/api/practice/answer` | POST | Record result, update level and next_review |
| `/api/generate` | POST | On-demand generation: story, article, or both |
| `/api/cron/generate` | GET | Optional scheduled generation (disabled by default, protected) |

For fill-in-the-blank, generate the cloze sentence lazily the first time a word enters Practice (one Anthropic call per word, cached in `study_words.cloze_sentence`). Use a small, fast model for this.

## 9. Design Guidelines

- Clean, calm, high-contrast reading experience. Light and dark mode following system setting.
- Minimum tap target 44px. The tappable word spans must not break text selection or scrolling.
- No clutter: no ads, no popups, no gamification beyond the streak.
- Accessible: semantic HTML, focus states, proper contrast, bottom sheet closable with swipe and a close button.
- Fast: server-render reading pages; the reading list should load in under a second.

## 10. Quality Requirements

- TypeScript strict mode; no `any` unless justified.
- Handle every external failure (Anthropic, Definy, Supabase) with a user-visible, non-technical message.
- Never expose service keys to the client. Supabase service role key is used only in server routes.
- Add basic tests for: word normalization, target-word coverage check, spaced-repetition level updates, streak calculation.
- Provide a README with setup steps: create Supabase project, run migrations and seed, set env vars, deploy to Vercel, configure cron.

## 11. Build Order

1. Project setup, Supabase schema, seed data.
2. Reader page with hardcoded sample text and tappable words.
3. `/api/define` and the bottom sheet with Definy integration; Save to practice.
4. On-demand generation route (story, article, or both) with Definy-based target word selection and the no-repeat rules.
5. Home page with generate buttons, today's readings list, and streak.
6. Practice mode (flashcards, then fill-in-the-blank) with spaced repetition.
7. Progress page, dark mode polish, README.

Deliver each step in a working state before moving to the next.

## 12. Open Items (ask the user before step 3)

1. The exact URL pattern the Definy dictionary uses to look up a word (for example `/word/<term>`) and whether it also exposes a JSON API.
2. The Definy Supabase table name and column names for words and their search timestamps, and whether a read-only key can be created.
3. Whether to enable the optional scheduled generation, and at what time.
4. Whether the app should be private (login required) or open.

## 13. Out of Scope for the First Version

- Recording and scoring the user's pronunciation (possible later feature for the read-aloud part of Versant).
- Multiple users, payments, or social features.
- Offline mode.
