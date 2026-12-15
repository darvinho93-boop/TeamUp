'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, TextField } from '@teamup/ui/react';
import { corriger } from '@/app/regie/[code]/scores/actions';
import { apercuCorrection, CORRECTION_MAX } from '@/lib/correction';

/**
 * Correction manuelle d'un score : des points en plus ou en moins, avec un motif. L'effet se lit
 * avant d'enregistrer (« Équipe 2 · 220 → 200 points ») et la touche dit ce qu'elle fait
 * (« Retirer 20 points ») : lot B, 2026-12-15.
 */
export function FormulaireCorrection({
  code,
  equipes,
}: {
  code: string;
  equipes: { id: string; nom: string; points: number }[];
}) {
  const t = useTranslations('regie.scores');
  const [equipeId, setEquipeId] = useState(equipes[0]?.id ?? '');
  const [points, setPoints] = useState('');
  const [etat, action, envoi] = useActionState(
    async (precedent: Awaited<ReturnType<typeof corriger>>, donnees: FormData) => {
      const resultat = await corriger(code, precedent, donnees);
      // Enregistrée : la saisie repart de zéro, sinon un second appui la doublerait.
      if (resultat?.ok) setPoints('');
      return resultat;
    },
    undefined,
  );
  const equipe = equipes.find((e) => e.id === equipeId) ?? equipes[0];
  const apercu = equipe ? apercuCorrection(equipe.points, points) : null;

  return (
    <form action={action} className="tu-regie__section">
      <div className="tu-regie__form">
        <label className="tu-field">
          <span className="tu-field__label">{t('equipe')}</span>
          <select
            name="equipe"
            required
            value={equipe?.id ?? ''}
            onChange={(e) => setEquipeId(e.target.value)}
          >
            {equipes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom}
              </option>
            ))}
          </select>
        </label>
        <TextField
          label={t('points')}
          name="points"
          type="number"
          min={-CORRECTION_MAX}
          max={CORRECTION_MAX}
          step={1}
          hint={t('pointsAide')}
          value={points}
          onChange={(e) => setPoints(e.target.value)}
          required
        />
        <TextField label={t('motif')} name="motif" maxLength={200} required />
      </div>
      {apercu && equipe && (
        <p className="tu-regie__muted" role="status" data-testid="apercu-correction">
          {t('apercu', { equipe: equipe.nom, avant: apercu.avant, apres: apercu.apres })}
        </p>
      )}
      {etat?.erreur && (
        <p className="tu-regie__alert" role="alert">
          {etat.erreur}
        </p>
      )}
      <div>
        <Button type="submit" disabled={envoi} data-testid="enregistrer-correction">
          {!apercu
            ? t('ajouter')
            : apercu.ecart > 0
              ? t('ajouterPoints', { n: apercu.ecart })
              : t('retirerPoints', { n: -apercu.ecart })}
        </Button>
      </div>
    </form>
  );
}
