'use client';

import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { resteDuProgramme } from '@/lib/mesure';
import type { EtatSalle } from '@/lib/salle';

/** La fin prévue se recalcule toutes les 30 s : elle avance avec l'heure, même sans touche. */
const RAFRAICHIR_MS = 30_000;

/**
 * Ce qui reste du programme et l'heure où il finira (retours du mariage du 5/12 : deux jeux ont
 * sauté faute de temps, sans que la régie le voie venir). Face au créneau, compté à partir du
 * premier jeu lancé (`evenements.commence_le`) : le créneau ne compte que les jeux.
 */
export function FinPrevue({
  etat,
  decalageMs,
  commenceLe,
  equipesPrevues,
}: {
  etat: EtatSalle;
  decalageMs: number;
  commenceLe: string | null;
  equipesPrevues: number;
}) {
  const t = useTranslations('regie.pilotage.finPrevue');
  const format = useFormatter();
  // L'heure n'existe qu'au navigateur : rien au premier rendu (hydratation).
  const [maintenant, setMaintenant] = useState<number | null>(null);
  useEffect(() => {
    const tic = () => setMaintenant(Date.now() + decalageMs);
    tic();
    const id = setInterval(tic, RAFRAICHIR_MS);
    return () => clearInterval(id);
  }, [decalageMs]);

  const resteS = resteDuProgramme(etat.programme, equipesPrevues);
  if (maintenant === null || resteS === 0) return null;

  const finMs = maintenant + resteS * 1000;
  const heure = (ms: number) => format.dateTime(new Date(ms), { timeStyle: 'short' });
  const finCreneauMs =
    commenceLe === null ? null : Date.parse(commenceLe) + etat.evenement.creneau_minutes * 60_000;
  const depasseMin = finCreneauMs === null ? 0 : Math.ceil((finMs - finCreneauMs) / 60_000);

  return (
    <div data-testid="fin-prevue">
      <p className="tu-regie__muted" role="status">
        {t('reste', { minutes: Math.max(1, Math.round(resteS / 60)), heure: heure(finMs) })}
        {finCreneauMs !== null && ` · ${t('creneau', { heure: heure(finCreneauMs) })}`}
      </p>
      {depasseMin > 0 && (
        <p className="tu-regie__alert" role="status" data-testid="fin-prevue-depasse">
          {t('depasse', { minutes: depasseMin })}
        </p>
      )}
    </div>
  );
}
