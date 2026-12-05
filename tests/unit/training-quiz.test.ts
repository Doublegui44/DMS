import { describe, expect, it } from "vitest";
import { cleanAnswers, scoreQuiz } from "@/modules/training/domain/quiz";
import { findTrack, nextMission, recommendedTracks } from "@/modules/training/domain/tracks";
import type { QuizQuestion } from "@/modules/training/domain/curriculum";

const QUIZ: QuizQuestion[] = [
  { key: "q1", options: ["a", "b", "c"], answer: "b" },
  { key: "q2", options: ["a", "b", "c"], answer: "c" },
];

describe("knowledge checks", () => {
  it("scores answers, unanswered questions counting as wrong", () => {
    expect(scoreQuiz(QUIZ, { q1: "b", q2: "c" })).toEqual({ correct: 2, total: 2, marks: { q1: true, q2: true }, perfect: true });
    expect(scoreQuiz(QUIZ, { q1: "a" })).toEqual({ correct: 0, total: 2, marks: { q1: false, q2: false }, perfect: false });
  });

  it("keeps only this quiz's questions and options", () => {
    expect(cleanAnswers(QUIZ, { q1: "b", q2: "z", q3: "a", q4: 1 })).toEqual({ q1: "b" });
  });
});

describe("recommended tracks", () => {
  it("recommends the intro to everyone, then the job's track", () => {
    expect(recommendedTracks("SALESPERSON")).toEqual(["intro", "salesperson"]);
    expect(recommendedTracks("SERVICE_ADVISOR")).toEqual(["intro", "serviceAdvisor"]);
    expect(recommendedTracks("ACCOUNTANT")).toEqual(["intro", "accountant"]);
    expect(recommendedTracks("TECHNICIAN")).toEqual(["intro", "technician"]);
    expect(recommendedTracks("PARTS_MANAGER")).toEqual(["intro", "partsAdvisor", "partsManager"]);
    expect(recommendedTracks("SALES_MANAGER")).toEqual(["intro", "salesperson", "salesManager"]);
    expect(recommendedTracks("SERVICE_MANAGER")).toEqual(["intro", "serviceAdvisor", "technician", "serviceManager"]);
    expect(recommendedTracks("DEALER_PRINCIPAL")).toEqual(["intro", "dealerPrincipal"]);
    expect(recommendedTracks("ADMIN")).toEqual(["intro"]);
  });

  it("offers the first unfinished mission whose prerequisite is finished", () => {
    const service = findTrack("serviceAdvisor")!;
    expect(nextMission(service, new Set())?.key).toBe("service1");
    // service2 continues service1: until service1 is finished, service3 comes next.
    expect(nextMission(service, new Set(["service3"]))?.key).toBe("service1");
    expect(nextMission(service, new Set(["service1"]))?.key).toBe("service2");
    expect(nextMission(service, new Set(["service1", "service2", "service3"]))).toBeNull();
  });
});
