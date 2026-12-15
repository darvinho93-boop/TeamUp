'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@teamup/ui/react';
import { BRUITAGES, type Bruitage } from '@/lib/sons';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';
import { Repli } from './Repli';

/**
 * Boîte à sons et habillage du plateau (2026-11-19, audit « jeu télé »), au pilotage, sous le
 * réglage du son. Une touche, un son à l'écran commun, quand l'animateur veut relancer
 * l'ambiance : le son demandé s'écrit en base (`jouer_bruitage`), puis le signal que seuls
 * l'écran et la régie écoutent. L'habillage (halo, ronds en fond) se retire pour une soirée ; la
 * musique pendant les jeux (les fonds d'une soirée à thème) se coupe aussi (2026-11-28).
 */
export function BoiteASons({
  evenementId,
  habillage,
  musiqueJeux,
  sonActif,
  apresBruitage,
  apresReglage,
}: {
  evenementId: string;
  habillage: boolean;
  /** Les fonds musicaux pendant les jeux (2026-11-28) : actifs sans la migration. */
  musiqueJeux: boolean;
  sonActif: boolean;
  apresBruitage: () => void;
  apresReglage: () => Promise<void>;
}) {
  const t = useTranslations('regie.pilotage.bruitages');
  const [enCours, setEnCours] = useState<Bruitage | null>(null);
  const [erreur, setErreur] = useState(false);

  const jouer = async (son: Bruitage) => {
    setEnCours(son);
    setErreur(false);
    const { error } = await supabaseNavigateur().rpc('jouer_bruitage', {
      p_evenement: evenementId,
      p_son: son,
    });
    setEnCours(null);
    if (error) setErreur(true);
    else apresBruitage();
  };

  const basculer = async (reglage: 'regler_habillage' | 'regler_musique_jeux', actif: boolean) => {
    const { error } = await supabaseNavigateur().rpc(reglage, {
      p_evenement: evenementId,
      p_actif: !actif,
    });
    if (error) setErreur(true);
    else await apresReglage();
  };

  return (
    <Repli nom="sons" titre={t('titre')}>
      <div className="tu-stack" data-testid="boite-a-sons">
        {!sonActif && <p className="tu-regie__muted">{t('sonCoupe')}</p>}
        <div className="tu-cluster">
          {BRUITAGES.map((son) => (
            <Button
              key={son}
              variant="outline"
              disabled={enCours !== null}
              onClick={() => void jouer(son)}
              data-testid={`bruitage-${son}`}
            >
              {t(son)}
            </Button>
          ))}
        </div>
        <div className="tu-cluster">
          <Button
            variant={habillage ? 'primary' : 'ghost'}
            aria-pressed={habillage}
            onClick={() => void basculer('regler_habillage', habillage)}
            data-testid="habillage"
          >
            {habillage ? t('habillageActif') : t('habillageRetire')}
          </Button>
          <Button
            variant={musiqueJeux ? 'primary' : 'ghost'}
            aria-pressed={musiqueJeux}
            onClick={() => void basculer('regler_musique_jeux', musiqueJeux)}
            data-testid="musique-jeux"
          >
            {musiqueJeux ? t('musiqueJeuxActive') : t('musiqueJeuxCoupee')}
          </Button>
        </div>
        {erreur && (
          <p className="tu-player__error" role="alert">
            {t('erreur')}
          </p>
        )}
      </div>
    </Repli>
  );
}
