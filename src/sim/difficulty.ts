/** Per-player difficulty. Easy helps a younger or casual player; Hard is the full-weight game. */
export type Difficulty = 'easy' | 'hard';

export const DIFF: Record<Difficulty, { gripMul: number; driftChargeMul: number; eggMul: number; assist: number }> = {
  easy: { gripMul: 1.3, driftChargeMul: 1.4, eggMul: 0.8, assist: 1 },
  hard: { gripMul: 1, driftChargeMul: 1, eggMul: 1.25, assist: 0 },
};
