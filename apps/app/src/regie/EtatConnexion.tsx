'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@teamup/ui/react';

/**
 * Ce que l'animateur sait de sa liaison avec la salle, sous l'aperçu (lot B, 2026-12-15) :
 * « Connexion à la salle… » au chargement, « Régie connectée » tant que le canal temps réel est
 * ouvert, puis, s'il tombe, « Connexion perdue » et une touche pour relire l'état tout de suite.
 * Sans canal, l'aperçu ne montre que le dernier état reçu : l'animateur doit le savoir avant de
 * toucher. La garde contre une touche périmée, elle, reste dans la base.
 */
export function EtatConnexion({
  enDirect,
  connectes,
  code,
  relire,
}: {
  enDirect: boolean;
  connectes: number;
  code: string;
  relire: () => Promise<void>;
}) {
  const t = useTranslations('regie.pilotage');
  // Une fois le canal ouvert, sa fermeture est une perte, pas un chargement.
  const [dejaOuvert, setDejaOuvert] = useState(enDirect);
  if (enDirect && !dejaOuvert) setDejaOuvert(true);
  const [lecture, setLecture] = useState(false);
  const perdue = !enDirect && dejaOuvert;

  const ecran = (
    <a href={`/ecran/${code}`} target="_blank" rel="noopener" className="tu-regie__lien">
      {t('ouvrirEcran')}
    </a>
  );
  if (perdue) {
    return (
      <div className="tu-stack" data-testid="regie-connexion" data-etat="perdue">
        <p className="tu-regie__alert" role="alert">
          {t('connexionPerdue')}
        </p>
        <div className="tu-cluster">
          <Button
            variant="ghost"
            disabled={lecture}
            onClick={() => {
              setLecture(true);
              void relire().finally(() => setLecture(false));
            }}
            data-testid="relire-salle"
          >
            {t('relireSalle')}
          </Button>
          {ecran}
        </div>
      </div>
    );
  }
  return (
    <p
      className="tu-regie__muted"
      role="status"
      data-testid="regie-connexion"
      data-etat={enDirect ? 'connectee' : 'connexion'}
    >
      {enDirect ? t('enDirect') : t('connexion')} · {t('connectes', { n: connectes })}
      {' · '}
      {ecran}
    </p>
  );
}
