'use client';

import { useTranslations } from 'next-intl';
import { cx } from '@teamup/ui/react';
import { formatChrono, phaseDuChrono, tempsRestant } from '@teamup/game';
import { placeSansExemple } from '@/lib/exemple';
import type { QuizJoueur } from '@/lib/partie';
import { useMaintenant } from '@/ecran/Chrono';

export const LETTRES = ['A', 'B', 'C', 'D'] as const;

/**
 * Le chrono d'une question du quiz, à l'heure de la base (décalage mesuré à chaque lecture).
 * Orange puis rouge dans les dernières secondes, comme celui de l'écran commun.
 */
export function ChronoQuestion({
  departMs,
  dureeS,
  decalageMs,
}: {
  departMs: number;
  dureeS: number;
  decalageMs: number;
}) {
  const maintenant = useMaintenant(true);
  const reste = tempsRestant(dureeS, Math.max(0, maintenant + decalageMs - departMs));
  const phase = phaseDuChrono(reste);
  return (
    <span
      className={cx('tu-quiz__chrono', phase !== 'normal' && `tu-quiz__chrono--${phase}`)}
      role="timer"
    >
      {formatChrono(reste)}
    </span>
  );
}

type Options = Record<string, unknown> | null | undefined;

/** « Question 2 sur 5 », ou « Exemple » quand la première question ne compte pas (2026-12-20). */
export function NumeroQuestion({ quiz, options }: { quiz: QuizJoueur; options: Options }) {
  const t = useTranslations('quiz');
  const place = placeSansExemple(options, quiz.numero ?? 1, quiz.total);
  return (
    <span className="tu-quiz__numero">
      {place.exemple ? t('exemple') : t('numero', { n: place.n, total: place.total })}
    </span>
  );
}

/** Avant le chrono : la question seule, les réponses arrivent une à une sur l'écran. */
export function QuestionSeule({ quiz, options }: { quiz: QuizJoueur; options: Options }) {
  const t = useTranslations('quiz');
  return (
    <div className="tu-quiz">
      <div className="tu-quiz__tete">
        <NumeroQuestion quiz={quiz} options={options} />
      </div>
      {quiz.question && <h1 className="tu-quiz__question">{quiz.question.question}</h1>}
      <p className="tu-quiz__statut" role="status" data-testid="statut-quiz">
        {t('reponsesAVenir')}
      </p>
    </div>
  );
}
