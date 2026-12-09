export const STORY_SYSTEM =
  "You are a writer of graded reading material for adult English learners at B2 level preparing for a standardized English test. You write clear, natural, engaging prose.";

export function storyPrompt(targetWords: string[]): string {
  return `Write a one-page story of 350 to 450 words. Requirements: simple plot with a beginning, middle, and end; everyday or travel-related settings are welcome; natural dialogue is allowed. Use ALL of these target words naturally, each at least once, in context that makes the meaning clear without explaining it: ${targetWords.join(", ")}. Do not bold or mark the target words. Avoid rare idioms and slang. Return only JSON: {"title": string, "body": string, "target_words_used": string[]}.`;
}

export const ARTICLE_TOPICS = [
  "science",
  "engineering",
  "software engineering",
  "computer science",
  "mathematics",
  "physics",
] as const;

export function articlePrompt(targetWords: string[], recentTitles: string[]): string {
  return `Write a short informative article of 400 to 500 words on this topic: ${ARTICLE_TOPICS.join(", ")}. Choose a specific, interesting subtopic (not a generic overview), and vary subtopics from recent days: ${recentTitles.join(" | ") || "none"}. Style: clear, accurate, engaging, written for an intelligent adult learning English at B2 to C1 level. Use ALL of these target words naturally, each at least once: ${targetWords.join(", ")}. Do not invent statistics or quotes. Return only JSON: {"title": string, "topic": string, "body": string, "target_words_used": string[]}.`;
}

export function clozePrompt(word: string, definition: string): string {
  return `Write one clear B2-level sentence that uses the word "${word}" in a natural way. The meaning should be inferable from context. Also return three plausible but incorrect distractor words (same part of speech when possible) for a multiple-choice blank. Return only JSON: {"sentence": string, "answer": "${word}", "choices": string[]} where choices contains the answer and the 3 distractors in random order.`;
}
