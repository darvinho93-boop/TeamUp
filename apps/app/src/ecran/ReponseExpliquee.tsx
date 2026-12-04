'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@teamup/ui/react';
import type { Langue } from '@/lib/partie';
import type { Visuel } from '@/lib/reponses-expliquees';
import { Multilingue } from './Multilingue';
import { Pictogramme } from './Pictogrammes';
import { useAjusterTexte } from './useAjusterTexte';

type Textes = { langue: Langue; texte: string }[];

/**
 * L'explication d'une réponse, à l'écran commun (2026-12-04) : après la révélation d'une question
 * du quiz (la bonne réponse en tête), ou une fois un thème de la Surenchère joué (les réponses
 * attendues dessous, cochées quand une équipe les a trouvées). Un pictogramme à gauche quand le
 * contenu en a un. Le texte se réduit jusqu'à tenir (`--tu-explication-echelle`).
 */
export function ReponseExpliquee({
  tete,
  reponse,
  explication,
  visuel,
  attendues,
  compter = false,
  cle,
}: {
  /** « Question 3 / 6 », le thème de la Surenchère. */
  tete: string;
  /** Quiz : la lettre et le texte de la bonne réponse. */
  reponse?: { lettre: string; textes: Textes } | null;
  explication: Textes;
  visuel: Visuel | null;
  /** Surenchère : les réponses attendues, trouvées ou non. */
  attendues?: { libelle: string; trouvee: boolean }[] | null;
  /** Au téléphone, l'app sait lesquelles les équipes ont trouvées : on les compte. */
  compter?: boolean;
  /** Ce qui change le contenu (passage, langues) : le texte se réajuste. */
  cle: string;
}) {
  const t = useTranslations('ecran');
  const bloc = useRef<HTMLDivElement>(null);
  useAjusterTexte(bloc, cle, '--tu-explication-echelle');
  const trouvees = attendues?.filter((a) => a.trouvee).length ?? 0;

  return (
    <div
      ref={bloc}
      className="tu-stage__body tu-reponse-expliquee tu-stage-reveal"
      data-testid="reponse-expliquee"
    >
      <p className="tu-stage__m tu-stage__muted tu-reponse-expliquee__tete">
        {tete} · {t('lExplication')}
      </p>
      <div
        className={cx(
          'tu-reponse-expliquee__corps',
          !visuel && 'tu-reponse-expliquee__corps--seul',
        )}
      >
        {visuel && (
          <div className="tu-reponse-expliquee__picto" data-testid="picto-explication">
            <Pictogramme nom={visuel} />
          </div>
        )}
        <div className="tu-reponse-expliquee__textes">
          {reponse && (
            <div className="tu-reponse-expliquee__bonne" data-testid="explication-bonne">
              <span className="tu-reponse-expliquee__lettre">{reponse.lettre}</span>
              <Multilingue textes={reponse.textes} className="tu-reponse-expliquee__reponse" />
            </div>
          )}
          <Multilingue
            testId="explication"
            textes={explication}
            className="tu-reponse-expliquee__explication"
          />
        </div>
      </div>
      {attendues && attendues.length > 0 && (
        <section className="tu-reponse-expliquee__attendues" data-testid="attendues">
          <h2 className="tu-reponse-expliquee__sous-titre">
            {compter
              ? t('attenduesTrouvees', { n: trouvees, total: attendues.length })
              : t('attendues')}
          </h2>
          <ul>
            {attendues.map((a) => (
              <li key={a.libelle} data-trouvee={a.trouvee || undefined}>
                <span aria-hidden="true" className="tu-reponse-expliquee__coche">
                  {a.trouvee ? '✓' : '·'}
                </span>
                {a.libelle}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
