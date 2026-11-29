'use client';

import { useContext, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@teamup/ui/react';
import { MESSAGES } from '@/i18n/messages';
import { FINALE } from '@/lib/ouverture';
import type { EtatSalle } from '@/lib/salle';
import { INSTAGRAM } from '@/marque/instagram';
import { Pictogramme } from '@/marque/Pictogramme';
import { Multilingue } from '../Multilingue';
import { ThemeContexte } from './useThemeSoiree';

/**
 * La clôture d'une soirée à thème (T2, 2026-11-28) : leur carte revient, avec le merci du thème,
 * puis la signature de Team Up!. Elle se forme au pas de la piste du reel, que la clôture joue
 * toujours : la carte d'abord, le monogramme sur son coup (`FINALE.logo`), leurs prénoms sur le
 * nom (`FINALE.nom`), le merci ensuite. Trouvée au chargement, elle s'affiche formée.
 */
export function ClotureFairePart({ etat }: { etat: EtatSalle }) {
  const charge = useContext(ThemeContexte);
  const t = useTranslations('ecran');
  const langues = etat.evenement.langues;
  // Avis ouverts dès l'arrivée de la scène : l'invitation suit la cinématique ; ouverts ensuite,
  // elle paraît aussitôt (comme la clôture de Team Up!).
  const [avisDesLeDebut] = useState(() => etat.avis?.ouverts === true);
  if (!charge) return null;
  const { theme, url } = charge;
  const style = {
    '--tu-fp-c-logo': `${FINALE.logo}ms`,
    '--tu-fp-c-nom': `${FINALE.nom}ms`,
    '--tu-fp-c-merci': `${FINALE.qr}ms`,
    '--tu-fp-c-fin': `${FINALE.fin}ms`,
  } as CSSProperties;
  return (
    <div
      className="tu-stage__body tu-fp-cloture"
      data-scene="cloture"
      data-testid="cloture-theme"
      style={style}
    >
      {/* Fichiers du thème, déjà téléchargés (`blob:`) : rien à optimiser côté Next. */}
      <img className="tu-fp-cloture__illustration" src={url(theme.fichiers.illustration)} alt="" />
      <img className="tu-fp-cloture__mh" src={url(theme.fichiers.monogramme)} alt="" />
      <img className="tu-fp-cloture__prenoms" src={url(theme.fichiers.prenoms)} alt="" />
      {theme.reglages.date && <p className="tu-fp-cloture__date">{theme.reglages.date}</p>}
      <i className="tu-fp-filet tu-fp-cloture__filet" aria-hidden="true" />
      {theme.reglages.merci ? (
        <p className="tu-fp-cloture__merci" data-testid="merci">
          {theme.reglages.merci}
        </p>
      ) : (
        <Multilingue
          className="tu-fp-cloture__merci"
          testId="merci"
          textes={langues.map((langue) => ({ langue, texte: MESSAGES[langue].ecran.cloture }))}
        />
      )}
      {etat.avis?.ouverts && (
        <Multilingue
          className={cx('tu-fp-cloture__avis', avisDesLeDebut && 'tu-fp-cloture__avis--suite')}
          testId="invitation-avis"
          textes={langues.map((langue) => ({ langue, texte: MESSAGES[langue].ecran.avis }))}
        />
      )}
      <p className="tu-fp-cloture__signature">
        <Pictogramme taille="coin" teinte />
        {t('uneSoiree')} · {INSTAGRAM.pseudo}
      </p>
    </div>
  );
}
