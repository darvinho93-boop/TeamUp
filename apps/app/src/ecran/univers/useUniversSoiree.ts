'use client';

import { useEffect, useMemo, useState } from 'react';
import { sonsDeLUnivers, universDe, type Decor, type UniversSoiree } from '@/lib/univers';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';
import type { SonsDuTheme } from '../faire-part/useThemeSoiree';
import { NOUVEL_ESSAI_MS, useFichiersLocaux } from '../useFichiersLocaux';

/**
 * L'univers de la soirée (2026-12-04), lu sous la session de l'animateur comme le faire-part :
 * son décor tout de suite, ses sons chacun dès qu'il est téléchargé (jamais dans l'aperçu de la
 * régie, muet). Sans univers, `{ decor: null, sons: null }` : rien ne change.
 */
export function useUniversSoiree(
  evenementId: string,
  { sons }: { sons: boolean },
): { decor: Decor | null; sons: SonsDuTheme | null } {
  const [univers, setUnivers] = useState<UniversSoiree | null>(null);
  useEffect(() => {
    let actif = true;
    let relance: ReturnType<typeof setTimeout> | undefined;
    const lire = () => {
      void supabaseNavigateur()
        .from('themes_soiree')
        .select('theme, fichiers, reglages')
        .eq('evenement_id', evenementId)
        .maybeSingle()
        .then(({ data, error, status }) => {
          if (!actif) return;
          // Une table absente (404, base sans la migration) ne viendra pas : on n'insiste pas.
          if (error && status !== 404) relance = setTimeout(lire, NOUVEL_ESSAI_MS);
          else setUnivers(universDe(data));
        });
    };
    lire();
    return () => {
      actif = false;
      clearTimeout(relance);
    };
  }, [evenementId]);

  const fichiers = useFichiersLocaux('themes', univers && sons ? sonsDeLUnivers(univers) : []);
  const sonsCharges = useMemo<SonsDuTheme | null>(() => {
    if (!univers || !sons) return null;
    const local = <K extends string>(roles: Partial<Record<K, string>>) =>
      Object.fromEntries(
        Object.entries<string | undefined>(roles).flatMap(([role, chemin]) => {
          const adresse = chemin ? fichiers.get(chemin) : undefined;
          return adresse ? [[role, adresse]] : [];
        }),
      ) as Partial<Record<K, string>>;
    const ambiance = univers.fichiers.ambiance;
    return {
      musique: null,
      ambiance: ambiance ? (fichiers.get(ambiance) ?? null) : null,
      fonds: local(univers.fichiers.fonds),
      remplacements: local(univers.fichiers.remplacements),
    };
  }, [univers, sons, fichiers]);
  return { decor: univers?.decor ?? null, sons: sonsCharges };
}
