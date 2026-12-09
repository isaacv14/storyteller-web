create extension if not exists pgcrypto;

create table if not exists readings (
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

create index if not exists readings_date_type_idx on readings (date, type);
create index if not exists readings_created_at_idx on readings (created_at desc);

create table if not exists study_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  word text not null,
  source text not null check (source in ('definy_recent','definy_old','versant_bank','tapped')),
  definition text,
  example text,
  times_seen int default 0,
  level int default 0,
  next_review date default current_date,
  cloze_sentence text,
  created_at timestamptz default now(),
  unique (user_id, word)
);

create index if not exists study_words_next_review_idx on study_words (next_review);
create index if not exists study_words_word_idx on study_words (word);

create table if not exists reading_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  reading_id uuid references readings(id) on delete cascade,
  completed_at timestamptz default now()
);

create index if not exists reading_log_completed_idx on reading_log (completed_at desc);

create table if not exists versant_word_bank (
  id serial primary key,
  word text unique not null,
  category text,
  difficulty text
);
