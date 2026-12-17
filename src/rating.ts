import { differenceInDays } from "date-fns";
import type { Progress, Question, Topic } from "./types";

const HALF_LIFE_DAYS = 30;
const MAX_DIFFICULTY_WEIGHT = 5;

export function calculateTopicRating(topic: Topic,progress: Progress[]): number {
  if (topic.questions.length === 0) return 1;

  const questionMap = new Map(
    topic.questions.map((question) => [question.frontendId, question])
  );

  let freshness = 0;

  for (const item of progress) {
    const question = questionMap.get(item.questionId);
     if(!question) continue;

    const daysSinceSolved = differenceInDays(
      new Date(),
      new Date(item.lastAccepted)
    );

    const decay = Math.pow(2, -daysSinceSolved / HALF_LIFE_DAYS);
   
    freshness += decay * getWeightFromRating(question.rating,question.difficulty);
  }

  const normalizedFreshness = freshness / (topic.questions.length * MAX_DIFFICULTY_WEIGHT);

  return 1 - normalizedFreshness;
}

function diffBias(q : Question["difficulty"]) {
  if (q == "Easy") return 1000;
  if (q == "Medium") return 1500;
  if (q == "Hard") return 2000;
  
  return 1500;
}

const MIN_RATING = 800;
const MAX_RATING = 2500;

function getWeightFromRating(rating_raw: number, q : Question["difficulty"]) {
  if (rating_raw == -1) {
    rating_raw = diffBias(q);
  }

  const rating = Math.max(MIN_RATING, Math.min(rating_raw, MAX_RATING));
  const scaled = (rating - MIN_RATING) / (MAX_RATING - MIN_RATING);
  return 1 + 4 * Math.pow(scaled, 1.2)
}