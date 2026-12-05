/** Knowledge checks at the end of a mission (Phase 13). */
import type { QuizQuestion } from "./curriculum";

export interface QuizResult {
  correct: number;
  total: number;
  /** Per question: whether the answer was right. */
  marks: Record<string, boolean>;
  /** Every question answered right. */
  perfect: boolean;
}

/** Score answers (question key → option key). Unanswered questions count as wrong. */
export function scoreQuiz(questions: QuizQuestion[], answers: Record<string, string>): QuizResult {
  const marks = Object.fromEntries(questions.map((q) => [q.key, answers[q.key] === q.answer]));
  const correct = Object.values(marks).filter(Boolean).length;
  return { correct, total: questions.length, marks, perfect: correct === questions.length };
}

/** Only answers to this quiz's questions, with options it offers. */
export function cleanAnswers(questions: QuizQuestion[], answers: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of questions) {
    const a = answers[q.key];
    if (typeof a === "string" && q.options.includes(a)) out[q.key] = a;
  }
  return out;
}
