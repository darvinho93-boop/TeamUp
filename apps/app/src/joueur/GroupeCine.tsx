'use client';

import { useTranslations } from 'next-intl';
import { cx, teamModifier } from '@teamup/ui/react';
import { groupeDuJoueur, groupesDe, roleDuGroupe } from '@teamup/game';
import { CLE_GROUPES } from '@/lib/cinemime';
import type { EtatJoueur } from '@/lib/partie';

/**
 * Ciné-mime (2026-12-15) : le groupe du joueur, tiré par la régie au lancement du jeu, sa place et
 * son rôle, dès le début de la manche. Le téléphone le trouve par son identifiant dans les options
 * de la manche ; le film et la scène ne lui parviennent jamais.
 */
export function GroupeCine({ etat }: { etat: EtatJoueur }) {
  const t = useTranslations('cinemime');
  const { manche, equipe, joueur } = etat;
  if (manche?.jeu !== 'cinemime' || !equipe) return null;
  const groupe = groupeDuJoueur(groupesDe(manche.options?.[CLE_GROUPES]), equipe.id, joueur.id);
  if (!groupe) return null;
  const indice = groupe.numero - 1;
  const role = roleDuGroupe(indice, groupe.total);
  const autres = groupe.membres.filter((m) => m.id !== joueur.id).map((m) => m.prenom);

  return (
    <section
      className={cx('tu-groupe-cine', teamModifier(equipe.numero))}
      data-face={indice === 0 ? '' : undefined}
      data-testid="groupe-cine"
    >
      <p className="tu-groupe-cine__titre">
        {t('titre', { numero: groupe.numero, total: groupe.total })}
      </p>
      <p className="tu-groupe-cine__place">{t(indice === 0 ? 'place.face' : 'place.dos')}</p>
      <p>
        {role === 'regarde'
          ? t('role.regarde', { suivant: groupe.numero + 1 })
          : role === 'refait'
            ? t('role.refait', { precedent: groupe.numero - 1, suivant: groupe.numero + 1 })
            : role === 'devine'
              ? t('role.devine', { precedent: groupe.numero - 1 })
              : t('role.seul')}
      </p>
      {autres.length > 0 && (
        <p className="tu-groupe-cine__avec">{t('avec', { prenoms: autres.join(', ') })}</p>
      )}
      <p className="tu-groupe-cine__regle">{t('regle')}</p>
    </section>
  );
}
