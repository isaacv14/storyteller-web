export type ReadingType = "story" | "article";

export type Reading = {
  id: string;
  date: string;
  type: ReadingType;
  title: string;
  body: string;
  topic: string | null;
  target_words: string[];
  word_count: number | null;
  created_at: string;
};

export type StudyWord = {
  id: string;
  user_id: string | null;
  word: string;
  source: "definy_recent" | "definy_old" | "versant_bank" | "tapped";
  definition: string | null;
  example: string | null;
  times_seen: number;
  level: number;
  next_review: string;
  cloze_sentence: string | null;
  created_at: string;
};

export type DefinitionResult = {
  word: string;
  definition: string;
  partOfSpeech?: string;
  example?: string;
  pronunciation?: string;
  source: "definy_db" | "definy_web" | "fallback";
};

export type ReadingLog = {
  id: string;
  reading_id: string;
  completed_at: string;
};
