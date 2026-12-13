'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { REALTIME_SUBSCRIBE_STATES, type RealtimeChannel } from '@supabase/supabase-js';
import { attendUnBuzz, avecLeBuzz } from '@/lib/buzz';
import { attendDesMots, avecLesMots, garderLesMots, relectureDesMots } from '@/lib/mots';
import { supabaseNavigateur } from '@/lib/supabase-navigateur';
import type { EtatSalle, Valeurs } from '@/lib/salle';

/** Relecture de secours quand le canal temps réel est coupé. */
const SECOURS_MS = 5000;
/** Relecture de sûreté même canal ouvert : rattrape un changement manqué. */
const SURETE_MS = 20_000;

/**
 * Ce que le signal de la régie ne couvre pas : les corrections de score (page Scores) et les
 * arrivées. Le pilotage, les passages et les manches ne changent que par une touche de régie,
 * qui signale déjà ; les écouter aussi doublerait les relectures au moment de la touche suivante.
 */
const TABLES = [
  { table: 'scores', event: 'INSERT' },
  // Les arrivées seulement : chaque téléphone met à jour son "vu le" toutes les 4 s, ce qui
  // ferait relire l'état en continu à 150 joueurs. Le compte des connectés suit la relecture
  // de sûreté.
  { table: 'joueurs', event: 'INSERT' },
] as const;
/**
 * La régie compte en plus les réponses au quiz en mode téléphone (« 12 réponses reçues ») et
 * suit les envois photo.
 * L'écran commun s'en passe : 150 réponses en rafale le feraient relire pour un simple compteur,
 * que la touche « Révéler » met de toute façon à jour.
 */
const TABLES_REGIE = [
  ...TABLES,
  { table: 'reponses_quiz', event: 'INSERT' },
  // Les envois des capitaines (nouveau ou remplacement), étalés sur la soirée.
  { table: 'photos', event: '*' },
] as const;
/** Les changements de la base arrivent en rafale (150 arrivées, une étape = plusieurs lignes) :
 * on les regroupe, le signal de la régie assurant déjà la réactivité. */
const REGROUPEMENT_MS = 250;
/**
 * Une lecture ratée (la base a dépassé ses 8 s, une coupure) se retente au bout de 1,5 s, puis de
 * plus en plus tard, 10 s au plus. Sans cela, l'écran restait sur l'ancienne scène jusqu'à sa
 * relecture de sûreté : 20 s d'un film que les autres groupes ne doivent pas voir (répétition du
 * 2026-11-28).
 */
const RELANCE_MS = 1500;
const RELANCE_MAX_MS = 10_000;
export const SIGNAL = 'relire';
/**
 * Le serveur, à chaque mise d'un capitaine (quiz en mode jetons) : l'écran les montre en direct,
 * la régie les suit. Les téléphones ne l'écoutent pas.
 */
export const SIGNAL_MISES = 'mises';
/** Ce qu'un signal attend au plus la création du canal. */
const ATTENTE_CANAL_MS = 3000;
/** Au-delà, la lecture rapide d'un buzz ne sert plus : la relecture complète est passée. */
const BUZZ_MAX_MS = 2000;
/** Idem pour la lecture rapide des mots de la Surenchère. */
const MOTS_MAX_MS = 2000;
/**
 * Pendant le chrono d'un thème au téléphone, la relecture complète attend un peu après un mot : la
 * lecture rapide passe d'abord, sans qu'une lecture lourde lui dispute la base, et toute la rafale
 * des capitaines tient dans une seule relecture.
 */
const APRES_LES_MOTS_MS = 400;

/**
 * L'état de la salle, tenu à jour en temps réel pour l'écran commun et la régie.
 *
 * Deux signaux déclenchent une relecture complète par `etat_ecran` (sous la RLS) :
 * - le signal de la régie (`signaler`), envoyé dès qu'une touche a été enregistrée : un simple
 *   « ça a bougé », sans aucune donnée, qui passe de navigateur à navigateur en quelques
 *   dizaines de millisecondes. C'est lui qui tient l'écran à jour en moins d'une seconde ;
 * - les changements de la base (`postgres_changes`, filtrés par la RLS), qui rattrapent tout le
 *   reste : un joueur qui arrive, une correction de score, une seconde régie.
 * Les relectures se
 * regroupent : un changement pendant une lecture en déclenche une seule autre à la suite.
 * Chaque lecture mesure aussi le décalage entre l'horloge de la base et celle du navigateur,
 * pour que les chronos de toutes les fenêtres affichent la même seconde.
 *
 * Pendant l'écoute d'un titre du Blind test, l'écran commun lit d'abord le buzz seul
 * (`lib/buzz.ts`, 2026-12-01) : la musique se coupe sans attendre la relecture complète.
 */
export function useEtatSalle(code: string, initial: EtatSalle, regie: boolean) {
  const [etat, setEtat] = useState(initial);
  const [decalageMs, setDecalageMs] = useState(0);
  const [enDirect, setEnDirect] = useState(false);
  // Les lectures ratées d'affilée ; chacune programme la suivante (plus bas).
  const [echecs, setEchecs] = useState(0);
  const enCours = useRef(false);
  const aRelire = useRef(false);
  // Le canal, une fois créé (après le jeton de l'animateur) : un signal demandé avant attend qu'il
  // le soit, au lieu d'être perdu (une touche frappée aussitôt la page chargée n'atteignait
  // l'écran qu'à sa relecture de sûreté).
  const pretRef = useRef<Promise<RealtimeChannel | null> | null>(null);
  const regroupement = useRef<ReturnType<typeof setTimeout> | null>(null);
  // L'état affiché, lu par la lecture rapide d'un buzz ; et l'heure où elle en a montré un.
  const etatRef = useRef(initial);
  const buzzMontreA = useRef(0);
  // Les débuts de la dernière lecture complète et de la dernière lecture rapide des mots montrées :
  // la plus ancienne des deux ne remplace pas les mots de la plus récente.
  const etatLuA = useRef(0);
  const motsLusA = useRef(0);
  const motsEnCours = useRef(false);
  const motsARelire = useRef(false);
  const apresLesMots = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poser = useCallback((suivant: EtatSalle) => {
    etatRef.current = suivant;
    setEtat(suivant);
  }, []);

  const relire = useCallback(async () => {
    if (enCours.current) {
      aRelire.current = true;
      return;
    }
    enCours.current = true;
    try {
      do {
        aRelire.current = false;
        const avant = Date.now();
        const { data } = await supabaseNavigateur().rpc('etat_ecran', {
          p_code: code,
          p_regie: regie,
        });
        const apres = Date.now();
        // Partie avant un buzz déjà montré, une lecture peut encore porter l'écoute : elle ferait
        // repartir la musique. Le signal du buzz en a demandé une autre, qui suit aussitôt.
        const perimee = avant < buzzMontreA.current && aRelire.current;
        if (data && !perimee) {
          const lu = data as unknown as EtatSalle;
          setDecalageMs(lu.serveur_ms - (avant + apres) / 2);
          etatLuA.current = avant;
          poser(avant < motsLusA.current ? garderLesMots(lu, etatRef.current, regie) : lu);
        }
        setEchecs((n) => (data ? 0 : n + 1));
      } while (aRelire.current);
    } finally {
      enCours.current = false;
    }
  }, [code, regie, poser]);

  /** Les deux lignes écrites par un buzz, sous la même RLS ; toute autre réponse ne change rien. */
  const lireLeBuzz = useCallback(async () => {
    const { evenement, pilotage } = etatRef.current;
    if (!pilotage.passage_id) return;
    const supabase = supabaseNavigateur();
    const signal = AbortSignal.timeout(BUZZ_MAX_MS);
    const [lu, passage] = await Promise.all([
      supabase
        .from('pilotage')
        .select('scene, etape, passage_id, chrono_depart, chrono_duree_s, maj_le')
        .eq('evenement_id', evenement.id)
        .abortSignal(signal)
        .maybeSingle(),
      supabase
        .from('passages')
        .select('resultat')
        .eq('id', pilotage.passage_id)
        .abortSignal(signal)
        .maybeSingle(),
    ]);
    if (!lu.data || !passage.data) return;
    const suivant = avecLeBuzz(etatRef.current, {
      pilotage: lu.data,
      resultat: (passage.data.resultat ?? {}) as Valeurs,
    });
    if (suivant === etatRef.current) return;
    buzzMontreA.current = Date.now();
    poser(suivant);
  }, [poser]);

  /**
   * Les mots du thème en cours seuls, sous la même RLS (`lib/mots.ts`) ; les lectures se suivent,
   * une de plus si un mot arrive pendant l'une d'elles.
   */
  const lireLesMots = useCallback(async () => {
    if (motsEnCours.current) {
      motsARelire.current = true;
      return;
    }
    motsEnCours.current = true;
    try {
      do {
        motsARelire.current = false;
        const passageId = attendDesMots(etatRef.current, regie);
        if (passageId === null) return;
        const avant = Date.now();
        const { data } = await supabaseNavigateur()
          .from('mots_surenchere')
          .select('id, equipe_id, mot, refuse, masque')
          .eq('passage_id', passageId)
          .order('ajoute_le')
          .order('id')
          .abortSignal(AbortSignal.timeout(MOTS_MAX_MS));
        // Une relecture complète partie après celle-ci a déjà montré plus récent.
        if (!data || avant < etatLuA.current) continue;
        const suivant = avecLesMots(etatRef.current, passageId, data, regie);
        motsLusA.current = avant;
        if (suivant !== etatRef.current) poser(suivant);
      } while (motsARelire.current);
    } catch {
      // Lecture abandonnée : la relecture complète qui suit apporte les mots.
    } finally {
      motsEnCours.current = false;
    }
  }, [regie, poser]);

  useEffect(() => {
    const supabase = supabaseNavigateur();
    const id = initial.evenement.id;
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let actif = true;
    let resoudre: (pret: RealtimeChannel | null) => void = () => {};
    pretRef.current = new Promise((r) => {
      resoudre = r;
    });
    // Au-delà, le signal part sans attendre l'abonnement (supabase-js passe alors par son API).
    const repli = setTimeout(() => resoudre(canal), ATTENTE_CANAL_MS);

    void (async () => {
      // Le jeton de l'animateur, pour que le temps réel applique sa RLS.
      await supabase.realtime.setAuth();
      if (!actif) return;
      // Même sujet pour l'écran et la régie : le signal de l'une atteint l'autre.
      canal = supabase.channel(`salle:${id}`, { config: { broadcast: { self: false } } });
      // Le signal peut partir dès que le canal existe : tant qu'il n'est pas ouvert, supabase-js
      // l'envoie par son API.
      resoudre(canal);
      canal.on('broadcast', { event: SIGNAL }, () => {
        // La relecture complète d'abord : si une autre est en cours, elle en demande une suivante,
        // ce que la garde de `relire` suppose.
        void relire();
        if (!regie && attendUnBuzz(etatRef.current)) void lireLeBuzz();
      });
      // Des mises en rafale ne font qu'une lecture de plus : `relire` regroupe. Un mot de la
      // Surenchère se lit d'abord seul, la relecture complète suit la rafale.
      canal.on('broadcast', { event: SIGNAL_MISES }, () => {
        if (attendDesMots(etatRef.current, regie) === null) {
          void relire();
          return;
        }
        void lireLesMots();
        apresLesMots.current ??= setTimeout(() => {
          apresLesMots.current = null;
          void relire();
        }, APRES_LES_MOTS_MS);
      });
      for (const { table, event } of regie ? TABLES_REGIE : TABLES) {
        canal.on(
          'postgres_changes',
          { event, schema: 'public', table, filter: `evenement_id=eq.${id}` },
          () => {
            regroupement.current ??= setTimeout(() => {
              regroupement.current = null;
              void relire();
            }, REGROUPEMENT_MS);
          },
        );
      }
      canal.subscribe((statut) => {
        const ouvert = statut === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED;
        setEnDirect(ouvert);
        // À l'ouverture (ou la réouverture) du canal, on rattrape ce qui a pu passer.
        if (ouvert) void relire();
      });
    })();

    void relire();
    return () => {
      actif = false;
      clearTimeout(repli);
      resoudre(null);
      pretRef.current = null;
      if (regroupement.current) clearTimeout(regroupement.current);
      if (apresLesMots.current) clearTimeout(apresLesMots.current);
      apresLesMots.current = null;
      if (canal) void supabase.removeChannel(canal);
    };
  }, [initial.evenement.id, regie, relire, lireLeBuzz, lireLesMots]);

  useEffect(() => {
    if (echecs === 0) return;
    const attente = Math.min(RELANCE_MS * 2 ** (echecs - 1), RELANCE_MAX_MS);
    const minuterie = setTimeout(() => void relire(), attente);
    return () => clearTimeout(minuterie);
  }, [echecs, relire]);

  useEffect(() => {
    const minuterie = setInterval(() => void relire(), enDirect ? SURETE_MS : SECOURS_MS);
    return () => clearInterval(minuterie);
  }, [enDirect, relire]);

  // Surenchère en mode téléphones (2026-11-08) : aucune touche ne marque la fin du chrono ; la base
  // donne les mots une fois le temps écoulé, l'écran et la régie relisent juste après.
  const relectureMots = relectureDesMots(etat);
  const decalageRef = useRef(decalageMs);
  useEffect(() => {
    decalageRef.current = decalageMs;
  }, [decalageMs]);
  useEffect(() => {
    if (relectureMots === null) return;
    const attente = relectureMots - (Date.now() + decalageRef.current);
    // Déjà bien passé (écran ouvert après coup) : la lecture du chargement avait les mots.
    if (attente < -SECOURS_MS) return;
    const minuterie = setTimeout(() => void relire(), Math.max(0, attente));
    return () => clearTimeout(minuterie);
  }, [relectureMots, relire]);

  /**
   * Prévient les autres fenêtres de la salle qu'il faut relire (après une touche de la régie).
   * `SIGNAL_MISES` ne réveille que l'écran et la régie : la boîte à sons ne fait pas relire les
   * téléphones.
   */
  const signaler = useCallback((evenement: typeof SIGNAL | typeof SIGNAL_MISES = SIGNAL) => {
    void pretRef.current?.then((canal) =>
      canal?.send({ type: 'broadcast', event: evenement, payload: {} }),
    );
  }, []);

  return { etat, decalageMs, enDirect, relire, signaler };
}
