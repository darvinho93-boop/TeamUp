'use client';

import { createContext, useEffect, useMemo, useState } from 'react';
import { imagesDuTheme, sonsDuTheme, themeDe, type ThemeFairePart } from '@/lib/faire-part';
import { SON_ECRITURE, type InstantMusical } from '@/lib/sons';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';
import { NOUVEL_ESSAI_MS, useFichiersLocaux } from '../useFichiersLocaux';
import { illustrationDe } from './illustration';

/** Un thème prêt à habiller l'écran : ses fichiers sont tous là, en adresses locales. */
export interface ThemeCharge {
  theme: ThemeFairePart;
  /** L'adresse locale (`blob:`) d'un fichier du thème. */
  url: (chemin: string) => string;
  /** L'illustration nettoyée, prête à se dessiner (`illustrationDe`). */
  illustration: string;
  /** Les musiques du thème, une fois téléchargées ; `null` dans l'aperçu de la régie, muet. */
  sons: SonsDuTheme | null;
}

/** Les adresses locales des sons d'un thème : chacun dès qu'il est téléchargé. */
export interface SonsDuTheme {
  musique: string | null;
  ambiance: string | null;
  /** Les fonds de chaque instant (2026-11-28). */
  fonds: Partial<Record<InstantMusical, string>>;
  /** Les sons qui remplacent ceux de Team Up!, par nom (`reussite`, `jingle-list2`…). */
  remplacements: Record<string, string>;
}

/** Le thème de la soirée, pour les scènes qui s'en habillent ; `null` sans thème. */
export const ThemeContexte = createContext<ThemeCharge | null>(null);

/**
 * L'entrée à thème en cours (l'ouverture se change en accueil), avec l'instant de la passe finale
 * où elle a repris la boucle (`depuisMs`) et celui où elle a commencé (`debutMs`, horloge de
 * `performance.now()`, sur lequel se calent ses animations et ses sons) ; `null` le reste du
 * temps : l'accueil s'affiche alors déjà formé.
 */
export const EntreeContexte = createContext<{ depuisMs: number; debutMs: number } | null>(null);

/**
 * Le thème de la soirée (2026-11-27), lu sous la session de l'animateur, puis ses fichiers
 * téléchargés dès l'ouverture de l'écran : `charge` est `null` tant qu'il en manque un, et pour
 * toujours sans thème (ou sans la migration du 2026-11-27). L'écran reste alors l'écran Team Up!
 * habituel.
 *
 * `enChemin` (2026-11-30) : on ne sait pas encore si la soirée a un thème, ou il manque encore de
 * quoi jouer son entrée en entier (ses images, sa musique d'arrivée, sa plume).
 */
export function useThemeSoiree(
  evenementId: string,
  { sons }: { sons: boolean },
): { charge: ThemeCharge | null; enChemin: boolean } {
  const [theme, setTheme] = useState<ThemeFairePart | null>(null);
  const [lu, setLu] = useState(false);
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
          // La bibliothèque réessaie seule quelques secondes, puis renonce : après une panne plus
          // longue, l'écran restait sans thème jusqu'à son rechargement (2026-11-28). Une table
          // absente (404, base sans la migration) ne viendra pas : on n'insiste pas.
          if (error && status !== 404) relance = setTimeout(lire, NOUVEL_ESSAI_MS);
          else {
            setTheme(themeDe(data));
            setLu(true);
          }
        });
    };
    lire();
    return () => {
      actif = false;
      clearTimeout(relance);
    };
  }, [evenementId]);

  // L'arche, un ornement, se télécharge avec les images mais ne retient pas le thème.
  const chemins = theme
    ? [
        ...imagesDuTheme(theme),
        ...(theme.fichiers.arche ? [theme.fichiers.arche] : []),
        ...(sons ? sonsDuTheme(theme) : []),
      ]
    : [];
  const fichiers = useFichiersLocaux('themes', chemins);

  const adresseIllustration = theme ? fichiers.get(theme.fichiers.illustration) : undefined;
  const [illustration, setIllustration] = useState<string | null>(null);
  useEffect(() => {
    if (!adresseIllustration) return;
    let actif = true;
    void fetch(adresseIllustration)
      .then((reponse) => reponse.text())
      .then((texte) => {
        if (actif) setIllustration(illustrationDe(texte));
      })
      .catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [adresseIllustration]);

  const pret = !!theme && !!illustration && imagesDuTheme(theme).every((c) => fichiers.has(c));
  const plume = theme?.reglages.annonce && theme.fichiers.remplacements?.[SON_ECRITURE];
  const sonsDeLEntree = theme && sons ? [theme.fichiers.musique, ...(plume ? [plume] : [])] : [];
  const enChemin = !lu || (!!theme && !(pret && sonsDeLEntree.every((c) => fichiers.has(c))));
  const musique = theme && sons ? (fichiers.get(theme.fichiers.musique) ?? null) : null;
  const ambianceChemin = theme?.fichiers.ambiance;
  const ambiance = ambianceChemin && sons ? (fichiers.get(ambianceChemin) ?? null) : null;
  // Les musiques de chaque instant et les sons remplacés arrivent après les images : le thème
  // habille l'écran sans les attendre, chacune joue dès qu'elle est là.
  const sonsCharges = useMemo<SonsDuTheme | null>(() => {
    if (!theme || !sons) return null;
    const local = <K extends string>(roles: Partial<Record<K, string>> = {}) =>
      Object.fromEntries(
        Object.entries<string | undefined>(roles).flatMap(([role, chemin]) => {
          const adresse = chemin ? fichiers.get(chemin) : undefined;
          return adresse ? [[role, adresse]] : [];
        }),
      ) as Partial<Record<K, string>>;
    return {
      musique,
      ambiance,
      fonds: local(theme.fichiers.fonds),
      remplacements: local(theme.fichiers.remplacements),
    };
  }, [theme, sons, fichiers, musique, ambiance]);
  const charge = useMemo(
    () =>
      pret && theme && illustration
        ? {
            theme,
            url: (chemin: string) => fichiers.get(chemin) ?? '',
            illustration,
            sons: sonsCharges,
          }
        : null,
    [pret, theme, illustration, fichiers, sonsCharges],
  );
  return { charge, enChemin };
}
