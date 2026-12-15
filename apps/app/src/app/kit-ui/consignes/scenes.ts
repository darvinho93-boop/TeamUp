/** Les scènes du lot B (2026-12-15) que la page sait montrer. */
export const SCENES_CONSIGNES = [
  'quiz-croix',
  'quiz-telephone',
  'quiz-jetons',
  'formation',
  'equipes',
  'portrait-voix',
  'portrait-telephones',
  'photo',
  'photo-vide',
  'duel',
  'surenchere-chrono',
  'surenchere-mots',
] as const;
export type SceneConsignes = (typeof SCENES_CONSIGNES)[number];
