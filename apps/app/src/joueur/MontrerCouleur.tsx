'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Button, cx, teamModifier } from '@teamup/ui/react';

/**
 * « Montrer ma couleur » (2026-12-15) : en attendant des bracelets lumineux, le téléphone passe en
 * plein écran à la couleur de l'équipe, son numéro et son nom en très grand, pour qu'on le lève et
 * que l'équipe se retrouve. Rien ne part au serveur ; un appui, ou Échap, referme.
 */
export function MontrerCouleur({ numero, nom }: { numero: number; nom: string }) {
  const t = useTranslations('equipe');
  const dialogue = useRef<HTMLDialogElement>(null);
  const fermer = () => dialogue.current?.close();

  return (
    <>
      <Button variant="ghost" block onClick={() => dialogue.current?.showModal()}>
        {t('montrerCouleur')}
      </Button>
      <dialog
        ref={dialogue}
        className={cx('tu-couleur', teamModifier(numero))}
        aria-label={t('montrerCouleur')}
        data-testid="couleur-equipe"
      >
        {/* Tout l'écran est le bouton qui referme : un appui n'importe où suffit. */}
        <button type="button" className="tu-couleur__zone" onClick={fermer}>
          <span className="tu-couleur__numero">{numero}</span>
          <span className="tu-couleur__nom">{nom}</span>
          <span className="tu-couleur__aide">{t('leverTelephone')}</span>
          <span className="tu-couleur__fermer">{t('fermerCouleur')}</span>
        </button>
      </dialog>
    </>
  );
}
