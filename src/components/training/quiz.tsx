"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TrainingPanel } from "@/modules/training";
import { answerQuizAction } from "@/app/(app)/training/actions";
import { useRich } from "./rich";

/** The knowledge check closing a mission; once answered, each question shows its explanation. */
export function Quiz({ missionKey, quiz, onDone }: { missionKey: string; quiz: NonNullable<TrainingPanel["quiz"]>; onDone: () => void }) {
  const t = useTranslations("trainingUi");
  const rich = useRich();
  const [answers, setAnswers] = useState<Record<string, string>>(quiz.result?.answers ?? {});
  const [retry, setRetry] = useState(false);
  const [pending, start] = useTransition();
  const result = retry ? null : quiz.result;
  const complete = quiz.questions.every((q) => answers[q.key]);

  const submit = () =>
    start(async () => {
      const res = await answerQuizAction(missionKey, answers);
      if (!res.ok) toast.error(res.error.message);
      else {
        setRetry(false);
        toast.success(t("quizScore", { correct: res.data.correct, total: res.data.total }));
      }
      onDone();
    });

  return (
    <section className="space-y-3 rounded-lg border border-[var(--training)]/50 p-3" data-testid="training-quiz">
      <div>
        <h3 className="font-semibold">{t("quizTitle")}</h3>
        {result ? (
          <p className="text-xs text-muted-foreground" data-testid="training-quiz-score">
            {t("quizScore", { correct: result.correct, total: result.total })}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">{t("quizHint")}</p>
        )}
      </div>
      {quiz.questions.map((q, i) => {
        const base = `quiz.${missionKey}.${q.key}`;
        const mark = result?.marks[q.key];
        return (
          <fieldset key={q.key} className="space-y-1" data-testid={`training-question-${q.key}`}>
            <legend className="mb-1 font-medium leading-snug">
              {i + 1}. {rich(`${base}.question`)}
            </legend>
            {q.options.map((o) => {
              const chosen = answers[q.key] === o;
              return (
                <label
                  key={o}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded px-1.5 py-1 text-[13px] hover:bg-muted",
                    result && chosen && (mark ? "bg-emerald-500/10" : "bg-red-500/10"),
                    result && "cursor-default",
                  )}
                >
                  <input type="radio" name={q.key} value={o} checked={chosen} disabled={!!result || pending} onChange={() => setAnswers((a) => ({ ...a, [q.key]: o }))} className="mt-1" />
                  <span>{rich(`${base}.${o}`)}</span>
                </label>
              );
            })}
            {result && (
              <p className="flex gap-1 text-xs leading-relaxed text-muted-foreground">
                {mark ? <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" /> : <X className="mt-0.5 size-3.5 shrink-0 text-red-600" />}
                <span>{rich(`${base}.explain`)}</span>
              </p>
            )}
          </fieldset>
        );
      })}
      {result ? (
        !result.correct || result.correct < result.total ? (
          <Button size="sm" variant="outline" className="h-7" onClick={() => (setRetry(true), setAnswers({}))}>
            {t("quizRetry")}
          </Button>
        ) : null
      ) : (
        <Button size="sm" className="h-7" disabled={!complete || pending} onClick={submit} data-testid="training-quiz-submit">
          {pending ? "…" : t("quizSubmit")}
        </Button>
      )}
    </section>
  );
}
