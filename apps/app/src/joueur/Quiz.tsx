'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@teamup/ui/react';
import { placeSansExemple } from '@/lib/exemple';
import type { EtatJoueur, QuizJoueur, QuizTelephone, RefusQuiz } from '@/lib/partie';
import { ChronoQuestion, LETTRES, NumeroQuestion, QuestionSeule } from './quizCommun';
import { QuizJetons } from './QuizJetons';
import {
  useApresSuspense,
  useVibration,
  VIBRATION_JUSTE,
  VIBRATION_RATE,
} from './useApresSuspense';

interface Proprietes<Q> {
  code: string;
  quiz: Q;
  /** Les réglages de la manche : la première question peut être un exemple (2026-12-20). */
  options?: Record<string, unknown> | null | undefined;
  decalageMs: number;
  remplacer: (etat: EtatJoueur) => void;
  relire: () => void;
}

/** Le quiz sur le téléphone : un écran par mode (le mode croix n'en a pas). */
export function Quiz({ quiz, ...props }: Proprietes<QuizJoueur>) {
  return quiz.mode === 'jetons' ? (
    <QuizJetons quiz={quiz} {...props} />
  ) : (
    <QuizEnModeTelephone quiz={quiz} {...props} />
  );
}

/**
 * Quiz en mode téléphone : la question en grand, quatre boutons. Une mauvaise réponse (ou pas
 * de réponse à temps) élimine : le téléphone le dit, puis le joueur regarde la suite.
 * Toutes les règles vivent dans la base ; cet écran ne fait qu'afficher ce qu'elle renvoie.
 */
function QuizEnModeTelephone({
  code,
  quiz,
  options = null,
  decalageMs,
  remplacer,
  relire,
}: Proprietes<QuizTelephone>) {
  const t = useTranslations('quiz');
  const [envoi, setEnvoi] = useState<{ passage: string | null; choix: number } | null>(null);
  const [refus, setRefus] = useState<{ passage: string | null; refus: RefusQuiz } | null>(null);

  // Le verdict attend la fin du suspense de l'écran commun (2026-11-19).
  const revelee = useApresSuspense(quiz.etape === 'reponse' && quiz.bonne !== null);
  useVibration(revelee, quiz.elimine ? VIBRATION_RATE : VIBRATION_JUSTE);
  // On ne répond qu'une fois le chrono lancé, A, B, C, D à l'écran (2026-10-18).
  const ouverte = quiz.etape === 'question' && quiz.chrono_depart_ms !== null;
  const envoiEnCours = envoi?.passage === quiz.passage_id ? envoi.choix : null;
  const refusCourant = refus?.passage === quiz.passage_id ? refus.refus : null;
  const peutRepondre =
    ouverte && quiz.participant && !quiz.elimine && quiz.ma_reponse === null && !refusCourant;

  const repondre = async (choix: number) => {
    if (!peutRepondre || envoiEnCours !== null) return;
    setEnvoi({ passage: quiz.passage_id, choix });
    try {
      const reponse = await fetch(`/api/partie/${code}/quiz`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choix }),
      });
      const corps = (await reponse.json()) as EtatJoueur | { erreur: RefusQuiz };
      if ('erreur' in corps) {
        setRefus({ passage: quiz.passage_id, refus: corps.erreur });
        relire();
      } else {
        remplacer(corps);
      }
    } catch {
      // Réseau tombé : en mode téléphone, le jeu s'arrête (spec v3). Le bandeau le dit déjà.
      relire();
    } finally {
      setEnvoi(null);
    }
  };

  const place = placeSansExemple(options, quiz.numero ?? 1, quiz.total);

  if (!quiz.participant) {
    return <p className="tu-quiz__statut">{t('spectateur')}</p>;
  }

  if (quiz.etape === 'survivants' || quiz.etape === 'resultat') {
    return (
      <div className="tu-quiz__fin">
        <p className="tu-quiz__titre">{t('fin')}</p>
        <p
          className={cx(
            'tu-quiz__statut',
            quiz.elimine ? 'tu-quiz__statut--out' : 'tu-quiz__statut--in',
          )}
        >
          {quiz.elimine ? t('elimine') : t('survivant')}
        </p>
      </div>
    );
  }

  if (!quiz.question || (quiz.etape !== 'question' && quiz.etape !== 'reponse')) {
    return (
      <div className="tu-quiz__fin">
        <p
          className={cx(
            'tu-quiz__statut',
            quiz.elimine ? 'tu-quiz__statut--out' : 'tu-quiz__statut--in',
          )}
        >
          {quiz.elimine ? t('elimine') : t('enJeu')}
        </p>
        {/* Avant la première question, il n'y a pas encore de « suivante ». */}
        {!quiz.elimine && (
          <p className="tu-player__lead">
            {place.exemple
              ? t('exempleAide')
              : t(place.n <= 1 && quiz.etape === 'pret' ? 'premiere' : 'prochaine')}
          </p>
        )}
      </div>
    );
  }

  const choisie = quiz.ma_reponse ?? envoiEnCours;

  if (quiz.etape === 'question' && !ouverte) {
    return <QuestionSeule quiz={quiz} options={options} />;
  }

  return (
    <div className="tu-quiz">
      <div className="tu-quiz__tete">
        <NumeroQuestion quiz={quiz} options={options} />
        {ouverte && quiz.chrono_depart_ms !== null && quiz.chrono_duree_s !== null && (
          <ChronoQuestion
            departMs={quiz.chrono_depart_ms}
            dureeS={quiz.chrono_duree_s}
            decalageMs={decalageMs}
          />
        )}
      </div>

      <h1 className="tu-quiz__question tu-quiz__question--compacte">{quiz.question.question}</h1>

      <ol className="tu-quiz__choix">
        {quiz.question.propositions.map((texte, i) => {
          const etat = revelee
            ? i === quiz.bonne
              ? 'bonne'
              : i === choisie
                ? 'fausse'
                : null
            : i === choisie
              ? 'choisie'
              : null;
          return (
            <li key={LETTRES[i]}>
              <button
                type="button"
                className={cx('tu-quiz-choice', etat && `tu-quiz-choice--${etat}`)}
                onClick={() => void repondre(i)}
                disabled={!peutRepondre || envoiEnCours !== null}
                aria-pressed={i === choisie}
                aria-label={t('choix', { lettre: LETTRES[i]!, texte })}
              >
                <span className="tu-quiz-choice__lettre" aria-hidden="true">
                  {LETTRES[i]}
                </span>
                <span className="tu-quiz-choice__texte">{texte}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <p
        className={cx(
          'tu-quiz__statut',
          // Le verdict en grand bandeau plein, vert ou rouge (2026-11-19).
          revelee && 'tu-quiz__statut--verdict',
          revelee && (quiz.elimine ? 'tu-quiz__statut--out' : 'tu-quiz__statut--in'),
        )}
        role="status"
        data-testid="statut-quiz"
      >
        {revelee
          ? quiz.elimine
            ? t('elimine')
            : t('bonne')
          : quiz.elimine
            ? t('elimine')
            : refusCourant === 'fermee'
              ? t('tropTard')
              : choisie !== null
                ? t('envoyee')
                : null}
      </p>
    </div>
  );
}
