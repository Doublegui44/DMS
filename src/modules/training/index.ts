// Public API of the training module (Phase 13, D-089): missions that teach a new hire the dealership
// by doing each job's real actions in the DMS. It acts only through the other modules' public services.
export * from "./domain/curriculum";
export * from "./domain/glossary";
export * from "./domain/progress";
export * from "./domain/quiz";
export { TRACKS, MISSIONS, findMission, findTrack, recommendedTracks, nextMission } from "./domain/tracks";
export { TRAINEE_COOKIE } from "./services/shared";
export { createProfile, profileInputSchema, type ProfileInput } from "./services/profiles";
export { startMission, restartMission, focusMission, acknowledgeStep, answerQuiz, askColleague } from "./services/runs";
export { SETUP_SCRIPTS } from "./services/scenarios";
export { COLLEAGUE_SCRIPTS } from "./services/colleagues";
export { getTrainingHome, getTrainingPanel, getTrainingActivity, hasTrainingProfile, type TrainingHome, type TrainingPanel, type PanelStep, type PanelCurrent, type MissionSummary } from "./queries/state";
export { getStepEffects, getTransactionEffects, type StepEffects } from "./queries/effects";
