/**
 * FSRS via ts-fsrs v6 (SPEC §7.1, RESEARCH §2.1). Pure: every call takes the time.
 * Stored card states are plain JSON with epoch-ms times; ts-fsrs wants Date objects, so we convert at the edge.
 */
import { DefaultScheduler } from 'ts-fsrs';
import type { FsrsCardState, Rating } from '../events/types';

export const FSRS_VERSION = 'FSRS-7';
export const SRS_CONFIG = {
  version: FSRS_VERSION,
  desiredRetention: 0.9,
  maximumInterval: 365,
  enableFuzz: true,
  enableShortTerm: true,
  learningSteps: ['1m', '10m'],
  relearningSteps: ['10m'],
  // Keep the configured 1m/10m steps even when the model's interval would be longer (§7.1).
  allowModelOverride: false,
} as const;

type TsCard = Record<string, unknown> & { dueAt: Date; lastReviewAt: Date | null; stability: number };
type TsScheduler = Awaited<ReturnType<typeof DefaultScheduler>>;

export type Srs = {
  version: string;
  weightsHash: string;
  newCard(cardId: string, now: number): FsrsCardState;
  review(cardId: string, card: FsrsCardState, rating: Rating, now: number): FsrsCardState;
  retrievability(card: FsrsCardState, now: number): number;
};

function hash(ws: readonly number[]): string {
  let h = 0;
  for (const c of ws.join(',')) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (h >>> 0).toString(16);
}

function fromTs(c: TsCard): FsrsCardState {
  return {
    stability: c.stability,
    stabilityFast: c.stabilityFast as number,
    difficulty: c.difficulty as number,
    state: c.state as FsrsCardState['state'],
    scheduleStatus: c.scheduleStatus as string,
    due: c.dueAt.getTime(),
    lastReview: c.lastReviewAt ? c.lastReviewAt.getTime() : null,
    reps: c.reps as number,
    lapses: c.lapses as number,
    scheduledDays: c.scheduledDays as number,
    learningStep: c.learningStep as number,
  };
}

function toTs(cardId: string, c: FsrsCardState): TsCard {
  const { due, lastReview, ...rest } = c;
  return { ...rest, cardId, dueAt: new Date(due), lastReviewAt: lastReview == null ? null : new Date(lastReview) };
}

export async function createSrs(weights?: number[]): Promise<Srs> {
  const s: TsScheduler = await DefaultScheduler({
    ...SRS_CONFIG,
    learningSteps: [...SRS_CONFIG.learningSteps],
    relearningSteps: [...SRS_CONFIG.relearningSteps],
    ...(weights ? { weights } : {}),
  });
  const ws = (s as unknown as { config: { weights: number[] } }).config.weights;
  return {
    version: FSRS_VERSION,
    weightsHash: hash(ws),
    newCard: (cardId, now) => fromTs(s.newCard({ now: new Date(now), cardId }) as unknown as TsCard),
    review: (cardId, card, rating, now) =>
      fromTs(
        s.review({ card: toTs(cardId, card) as never, grade: rating, now: new Date(now) }).card as unknown as TsCard,
      ),
    retrievability: (card, now) => {
      if (card.lastReview == null) return 0;
      const elapsed = s.chrono.difference(new Date(card.lastReview), new Date(Math.max(now, card.lastReview)));
      return s.model.forgettingCurve(toTs('r', card) as never, elapsed);
    },
  };
}
