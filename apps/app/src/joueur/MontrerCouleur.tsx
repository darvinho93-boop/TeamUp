'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, cx, teamModifier } from '@teamup/ui/react';

/**
 * « Montrer ma couleur » (2026-12-15) : en attendant des bracelets lumineux, le téléphone passe en
 * plein écran à la couleur de l'équipe, son numéro et son nom en très grand, pour qu'on le lève et
 * que l'équipe se retrouve. Rien ne part au serveur ; un appui, ou Échap, referme.
 * Le contenu n'existe que fenêtre ouverte : sinon le nom de l'équipe serait deux fois dans la page.
 */
export function MontrerCouleur({ numero, nom }: { numero: number; nom: string }) {
  const t = useTranslations('equipe');
  const dialogue = useRef<HTMLDialogElement>(null);
  const [ouvert, setOuvert] = useState(false);
  const fermer = () => dialogue.current?.close();

  useEffect(() => {
    const d = dialogue.current;
    if (ouvert && d && !d.open) d.showModal();
  }, [ouvert]);

  return (
    <>
      <Button variant="ghost" block onClick={() => setOuvert(true)}>
        {t('montrerCouleur')}
      </Button>
      <dialog
        ref={dialogue}
        className={cx('tu-couleur', teamModifier(numero))}
        aria-label={t('montrerCouleur')}
        data-testid="couleur-equipe"
        onClose={() => setOuvert(false)}
      >
        {/* Tout l'écran est le bouton qui referme : un appui n'importe où suffit. */}
        {ouvert && (
          <button type="button" className="tu-couleur__zone" onClick={fermer}>
            <span className="tu-couleur__numero">{numero}</span>
            <span className="tu-couleur__nom">{nom}</span>
            <span className="tu-couleur__aide">{t('leverTelephone')}</span>
            <span className="tu-couleur__fermer">{t('fermerCouleur')}</span>
          </button>
        )}
      </dialog>
    </>
  );
}
