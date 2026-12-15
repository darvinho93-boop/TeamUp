import 'server-only';
import type { AvisDuJoueur } from '@/lib/avis';
import type { CarteSaisie } from '@/lib/cartes';
import type {
  EtatJoueur,
  EvenementPublic,
  Langue,
  RefusMise,
  RefusBuzz,
  RefusPortrait,
  RefusMot,
  RefusQuiz,
  SoireeDuJour,
} from '@/lib/partie';
import { capitainesEnDirect } from './direct';
import { hacher, jetonDe } from './session';
import { signalerSalle } from './signal';
import { supabaseService } from './supabase';

/** Un code ouvert à l'arrivée, ou `null`. */
export async function evenementPublic(code: string): Promise<EvenementPublic | null> {
  const { data, error } = await supabaseService().rpc('evenement_public', { p_code: code });
  if (error) throw new Error(error.message);
  return (data as EvenementPublic | null) ?? null;
}

/** Les soirées de la carte Team Up! aujourd'hui (heure de Paris), cochées et titrées. */
export async function soireesDuJour(): Promise<SoireeDuJour[]> {
  const { data, error } = await supabaseService().rpc('soirees_du_jour');
  if (error) throw new Error(error.message);
  return (data as SoireeDuJour[] | null) ?? [];
}

/**
 * État du joueur de cette salle, d'après son cookie ; `null` sans session valable.
 * Marque le joueur comme vu au passage.
 */
export async function etatDuJoueur(code: string): Promise<EtatJoueur | null> {
  const jeton = await jetonDe(code);
  return jeton ? etatPourJeton(code, jeton) : null;
}

export async function etatPourJeton(code: string, jeton: string): Promise<EtatJoueur | null> {
  const { data, error } = await supabaseService().rpc('pouls_joueur', {
    p_jeton_hash: hacher(jeton),
  });
  if (error) throw new Error(error.message);
  const etat = (data as EtatJoueur | null) ?? null;
  // Un cookie d'une autre salle ne vaut rien ici, même si le nom collait.
  if (etat?.evenement.code !== code) return null;
  return capitainesEnDirect(code)
    ? { ...etat, evenement: { ...etat.evenement, capitaines_en_direct: true } }
    : etat;
}

export type ResultatArrivee =
  | { ok: true }
  | { ok: false; erreur: 'code_inconnu' | 'complet' | 'langue' | 'groupe' | 'prenom_pris' };

/**
 * Le prénom est-il libre dans cette soirée ? Sans casse ni accents (`cle_prenom`). Indicatif :
 * l'arrivée revérifie sous verrou.
 */
export async function prenomDisponible(code: string, prenom: string): Promise<boolean> {
  const { data, error } = await supabaseService().rpc('prenom_disponible', {
    p_code: code,
    p_prenom: prenom,
  });
  if (error) throw new Error(error.message);
  return data !== false;
}

export async function rejoindre(
  code: string,
  prenom: string,
  langue: Langue,
  jeton: string,
  /** Groupe d'origine : sert à former les équipes, effacé au premier jeu commencé (lot 14). */
  groupe: string | null = null,
  /** S'est proposé comme capitaine : prioritaire au tirage de la régie. */
  volontaire = false,
  /** Nom d'équipe proposé par un volontaire : celui de son équipe s'il est tiré capitaine. */
  nomPropose: string | null = null,
): Promise<ResultatArrivee> {
  const { error } = await supabaseService().rpc('rejoindre_evenement', {
    p_code: code,
    p_prenom: prenom,
    p_langue: langue,
    p_jeton_hash: hacher(jeton),
    ...(groupe ? { p_groupe: groupe } : {}),
    p_volontaire: volontaire,
    ...(volontaire && nomPropose ? { p_nom_propose: nomPropose } : {}),
  });
  if (!error) return { ok: true };
  if (/déjà pris/.test(error.message)) return { ok: false, erreur: 'prenom_pris' };
  if (/complet/.test(error.message)) return { ok: false, erreur: 'complet' };
  if (/langue/.test(error.message)) return { ok: false, erreur: 'langue' };
  if (/groupe/.test(error.message)) return { ok: false, erreur: 'groupe' };
  if (/inconnu|expiré/.test(error.message)) return { ok: false, erreur: 'code_inconnu' };
  throw new Error(error.message);
}

export type ResultatAjout =
  | { ok: true; prenom: string; equipe: string | null }
  | { ok: false; erreur: 'session' | 'interdit' | 'complet' | 'groupe' | 'close' | 'prenom_pris' };

/**
 * Le joueur de ce cookie ajoute un invité sans téléphone. La base vérifie seule qu'il y est
 * autorisé (`peut_ajouter`, donné à la régie) ; l'équipe se tire comme à l'arrivée.
 */
export async function ajouterInvite(
  code: string,
  prenom: string,
  groupe: string | null,
): Promise<ResultatAjout> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, erreur: 'session' };

  const { data, error } = await supabaseService().rpc('ajouter_invite', {
    p_jeton_parrain: hacher(jeton),
    p_prenom: prenom,
    ...(groupe ? { p_groupe: groupe } : {}),
  });
  if (error) {
    if (/non autorisé/.test(error.message)) return { ok: false, erreur: 'interdit' };
    if (/déjà pris/.test(error.message)) return { ok: false, erreur: 'prenom_pris' };
    if (/complet/.test(error.message)) return { ok: false, erreur: 'complet' };
    if (/groupe/.test(error.message)) return { ok: false, erreur: 'groupe' };
    if (/clos/.test(error.message)) return { ok: false, erreur: 'close' };
    if (/session/.test(error.message)) return { ok: false, erreur: 'session' };
    throw new Error(error.message);
  }
  const ajout = data as { prenom: string; equipe: { nom: string } | null };
  return { ok: true, prenom: ajout.prenom, equipe: ajout.equipe?.nom ?? null };
}

/**
 * Réponse au quiz du joueur de ce cookie. La base décide seule de ce qui est recevable
 * (question ouverte, joueur encore en jeu, première réponse) : on ne fait que traduire son refus.
 */
export async function repondreQuiz(
  code: string,
  choix: number,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusQuiz }> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, refus: 'session' };

  const { error } = await supabaseService().rpc('repondre_quiz', {
    p_jeton_hash: hacher(jeton),
    p_choix: choix,
  });
  if (error) {
    const refus: RefusQuiz | null = /fermée/.test(error.message)
      ? 'fermee'
      : /spectateur/.test(error.message)
        ? 'spectateur'
        : /éliminé/.test(error.message)
          ? 'elimine'
          : /déjà/.test(error.message)
            ? 'deja'
            : /session/.test(error.message)
              ? 'session'
              : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  return { ok: true, etat: (await etatPourJeton(code, jeton)) ?? etat };
}

/**
 * Mise du capitaine de ce cookie en mode jetons, enregistrée à chaque appel et validée quand
 * `valider`. La base décide seule (capitaine, question ouverte, chrono, déblocage, jetons) ;
 * l'écran et la régie sont prévenus aussitôt, les téléphones à leur relecture.
 */
export async function miserQuiz(
  code: string,
  repartition: number[],
  valider: boolean,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusMise }> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, refus: 'session' };

  const { error } = await supabaseService().rpc('miser_quiz', {
    p_jeton_hash: hacher(jeton),
    p_repartition: repartition,
    p_valider: valider,
  });
  if (error) {
    const refus: RefusMise | null = /fermée/.test(error.message)
      ? 'fermee'
      : /pas capitaine/.test(error.message)
        ? 'capitaine'
        : /déjà/.test(error.message)
          ? 'deja'
          : /temps écoulé/.test(error.message)
            ? 'temps'
            : /invalide/.test(error.message)
              ? 'invalide'
              : /session/.test(error.message)
                ? 'session'
                : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  await signalerSalle(etat.evenement.id, 'mises');
  return { ok: true, etat: (await etatPourJeton(code, jeton)) ?? etat };
}

/**
 * Ajouter un mot à la liste de l'équipe, ou en retirer un (une faute de frappe). `passage` : le
 * thème pour lequel le mot a été tapé.
 */
export type ActionMot =
  { type: 'ajouter'; mot: string; passage?: string | undefined } | { type: 'retirer'; id: string };

/**
 * Surenchère en mode téléphones : le capitaine de ce cookie ajoute ou retire un mot. La base
 * décide seule (capitaine, chrono, doublon, longueur, nombre) ; l'écran et la régie sont prévenus
 * aussitôt (signal `mises`, qu'ils sont seuls à écouter), les coéquipiers à leur relecture.
 * Renvoie l'état à jour, à afficher sans attendre.
 */
export async function motSurenchere(
  code: string,
  action: ActionMot,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusMot }> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, refus: 'session' };
  // Un mot tapé pour un thème ne compte jamais pour un autre : la file d'un téléphone resté
  // coupé pendant le changement de thème l'envoyait au thème suivant, que la base acceptait
  // (2026-11-09). Le thème change par deux touches de régie (dévoiler, puis lancer le chrono) :
  // il ne peut pas s'ouvrir entre cette lecture et l'écriture.
  if (
    action.type === 'ajouter' &&
    action.passage !== undefined &&
    etat.surenchere?.passage_id !== action.passage
  ) {
    return { ok: false, refus: 'fermee' };
  }

  const { error } =
    action.type === 'ajouter'
      ? await supabaseService().rpc('ajouter_mot', {
          p_jeton_hash: hacher(jeton),
          p_mot: action.mot,
        })
      : await supabaseService().rpc('retirer_mot', {
          p_jeton_hash: hacher(jeton),
          p_mot: action.id,
        });
  if (error) {
    const refus: RefusMot | null = /fermé/.test(error.message)
      ? 'fermee'
      : /pas capitaine/.test(error.message)
        ? 'capitaine'
        : /déjà/.test(error.message)
          ? 'doublon'
          : /trop/.test(error.message)
            ? 'trop'
            : /invalide/.test(error.message)
              ? 'mot'
              : /session/.test(error.message)
                ? 'session'
                : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  // Le signal et l'état du capitaine en même temps : le mot confirmé n'attend pas l'écran.
  const [, suivant] = await Promise.all([
    signalerSalle(etat.evenement.id, 'mises'),
    etatPourJeton(code, jeton),
  ]);
  return { ok: true, etat: suivant ?? etat };
}

/**
 * Blind test (2026-11-15) : le joueur de ce cookie buzze (tout joueur qui a une équipe depuis le
 * 2026-12-15, le capitaine seul avant). Rien ne précède l'appel à la base
 * (2026-12-01) : elle vérifie elle-même la session, et relire l'état avant elle retardait chaque
 * buzz d'une durée variable, ce qui pouvait en faire perdre un parti le premier. Elle tranche
 * seule, sous le verrou
 * du pilotage (premier arrivé, extrait encore en cours, équipe pas bloquée) ; tout le monde relit
 * aussitôt (signal `relire`) : l'écran montre qui a buzzé, les téléphones ferment leur buzzer.
 */
export async function buzzerBlind(
  code: string,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusBuzz }> {
  const jeton = await jetonDe(code);
  if (!jeton) return { ok: false, refus: 'session' };

  const { data, error } = await supabaseService().rpc('buzzer_blind', {
    p_jeton_hash: hacher(jeton),
  });
  if (error) {
    const refus: RefusBuzz | null = /trop tard|extrait fini/.test(error.message)
      ? 'tard'
      : /trop tôt/.test(error.message)
        ? 'tot'
        : /bloquée/.test(error.message)
          ? 'bloquee'
          : // « pas capitaine » : une base sans la migration du 2026-12-15.
            /sans équipe|pas capitaine/.test(error.message)
            ? 'equipe'
            : /session/.test(error.message)
              ? 'session'
              : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  const { evenement } = data as { evenement: string };
  const [, etat] = await Promise.all([
    signalerSalle(evenement, 'relire'),
    etatPourJeton(code, jeton),
  ]);
  return etat ? { ok: true, etat } : { ok: false, refus: 'session' };
}

/**
 * Portrait mystère (2026-11-18) : le capitaine vote pour une carte (0 à 24), et peut changer d'avis
 * tant que le tour est ouvert. La base décide seule ; puis le signal `mises` (l'écran montre
 * « a voté », la régie le vote) : un vote ne fait pas relire les 150 téléphones.
 */
export async function voterPortrait(
  code: string,
  carte: number,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusPortrait }> {
  const jeton = await jetonDe(code);
  if (!jeton) return { ok: false, refus: 'session' };

  const { data, error } = await supabaseService().rpc('voter_portrait', {
    p_jeton_hash: hacher(jeton),
    p_carte: carte,
  });
  if (error) {
    const refus: RefusPortrait | null = /session/.test(error.message)
      ? 'session'
      : /pas capitaine|sans équipe/.test(error.message)
        ? 'capitaine'
        : /tour fermé/.test(error.message)
          ? 'ferme'
          : /éliminée/.test(error.message)
            ? 'eliminee'
            : /déjà trouvé/.test(error.message)
              ? 'trouve'
              : /carte invalide/.test(error.message)
                ? 'carte'
                : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  const { evenement_id } = data as { evenement_id: string };
  const [etat] = await Promise.all([
    etatPourJeton(code, jeton),
    signalerSalle(evenement_id, 'mises'),
  ]);
  return etat ? { ok: true, etat } : { ok: false, refus: 'session' };
}

export type RefusNom = 'session' | 'capitaine' | 'fige' | 'nom';

/**
 * Le capitaine de ce cookie renomme son équipe. La base décide seule (capitaine, nom figé par
 * la régie, 24 caractères au plus) ; renvoie l'état à jour pour l'afficher sans attendre.
 */
export async function renommerEquipe(
  code: string,
  nom: string,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusNom }> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, refus: 'session' };

  const { error } = await supabaseService().rpc('renommer_equipe', {
    p_jeton_hash: hacher(jeton),
    p_nom: nom,
  });
  if (error) {
    const refus: RefusNom | null = /pas capitaine/.test(error.message)
      ? 'capitaine'
      : /figé/.test(error.message)
        ? 'fige'
        : /nom invalide/.test(error.message)
          ? 'nom'
          : /session/.test(error.message)
            ? 'session'
            : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  // Aucun signal de régie ne couvre ce changement : l'écran commun le reçoit du serveur.
  await signalerSalle(etat.evenement.id);
  return { ok: true, etat: (await etatPourJeton(code, jeton)) ?? etat };
}

export type RefusNomPropose = 'session' | 'volontaire' | 'formees' | 'nom';

/**
 * Le volontaire de ce cookie change le nom d'équipe qu'il propose, tant que la régie n'a pas
 * formé les équipes (lot 14). Vide : il n'en propose plus. Renvoie l'état à jour.
 */
export async function proposerNom(
  code: string,
  nom: string,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusNomPropose }> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, refus: 'session' };

  const { error } = await supabaseService().rpc('proposer_nom', {
    p_jeton_hash: hacher(jeton),
    p_nom: nom,
  });
  if (error) {
    const refus: RefusNomPropose | null = /volontaires/.test(error.message)
      ? 'volontaire'
      : /formées/.test(error.message)
        ? 'formees'
        : /trop long/.test(error.message)
          ? 'nom'
          : /session/.test(error.message)
            ? 'session'
            : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  return { ok: true, etat: (await etatPourJeton(code, jeton)) ?? etat };
}

export type RefusLangue = 'session' | 'langue';

/**
 * Le joueur de ce cookie passe dans une autre langue de la soirée. Ses contenus suivent à la
 * relecture ; le cookie de langue, lui, est posé par le navigateur. Renvoie l'état à jour.
 */
export async function changerLangue(
  code: string,
  langue: Langue,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusLangue }> {
  const jeton = await jetonDe(code);
  const etat = jeton ? await etatPourJeton(code, jeton) : null;
  if (!jeton || !etat) return { ok: false, refus: 'session' };

  const { error } = await supabaseService().rpc('changer_langue', {
    p_jeton_hash: hacher(jeton),
    p_langue: langue,
  });
  if (error) {
    const refus: RefusLangue | null = /non proposée/.test(error.message)
      ? 'langue'
      : /session/.test(error.message)
        ? 'session'
        : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  return { ok: true, etat: (await etatPourJeton(code, jeton)) ?? etat };
}

export type RefusAvis = 'session' | 'fermes' | 'avis';

/**
 * Le joueur de ce cookie donne (ou remplace) son avis sur la soirée (2026-11-18). La base décide
 * seule (avis ouverts, textes) ; puis le signal `mises`, que seuls l'écran et la régie écoutent
 * (ils comptent les avis). Renvoie l'état à jour, qui porte l'avis enregistré.
 */
export async function donnerAvis(
  code: string,
  avis: AvisDuJoueur,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusAvis }> {
  const jeton = await jetonDe(code);
  if (!jeton) return { ok: false, refus: 'session' };

  const { data, error } = await supabaseService().rpc('donner_avis', {
    p_jeton_hash: hacher(jeton),
    p_positifs: avis.positifs,
    // Avec « rien à redire », la base ignore ce texte ; sans, un texte vide est refusé.
    p_negatif: avis.negatif ?? '',
    p_rien_a_redire: avis.rien_a_redire,
    p_citable: avis.citable,
  });
  if (error) {
    const refus: RefusAvis | null = /session/.test(error.message)
      ? 'session'
      : /fermés/.test(error.message)
        ? 'fermes'
        : /avis invalide/.test(error.message)
          ? 'avis'
          : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  const { evenement_id } = data as { evenement_id: string };
  const [etat] = await Promise.all([
    etatPourJeton(code, jeton),
    signalerSalle(evenement_id, 'mises'),
  ]);
  return etat ? { ok: true, etat } : { ok: false, refus: 'session' };
}

export type RefusCarte = 'session' | 'termine' | 'carte';

/**
 * Le joueur de ce cookie écrit sa carte « Faisons connaissance » (2026-11-18). La base tranche
 * (session, partie en cours, longueurs) ; tous les champs vides, la carte est supprimée. Puis le
 * signal `mises` : la régie compte les cartes prêtes, les téléphones n'ont rien à relire.
 */
export async function enregistrerCarte(
  code: string,
  carte: CarteSaisie,
): Promise<{ ok: true; etat: EtatJoueur } | { ok: false; refus: RefusCarte }> {
  const jeton = await jetonDe(code);
  if (!jeton) return { ok: false, refus: 'session' };

  const { data, error } = await supabaseService().rpc('enregistrer_carte', {
    p_jeton_hash: hacher(jeton),
    p_age: carte.age as number,
    p_metier: carte.metier as string,
    p_anecdote: carte.anecdote as string,
    p_accord: carte.accord,
  });
  if (error) {
    const refus: RefusCarte | null = /session/.test(error.message)
      ? 'session'
      : /terminée/.test(error.message)
        ? 'termine'
        : /carte invalide/.test(error.message)
          ? 'carte'
          : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  const { evenement_id } = data as { evenement_id: string };
  const [etat] = await Promise.all([
    etatPourJeton(code, jeton),
    signalerSalle(evenement_id, 'mises'),
  ]);
  return etat ? { ok: true, etat } : { ok: false, refus: 'session' };
}

export type RefusMessage = 'session' | 'fermes' | 'termine' | 'message' | 'cadence';

/**
 * Le joueur de ce cookie écrit sur le grand écran. La base décide seule (envois ouverts, partie
 * en cours, 100 caractères, un message toutes les 20 s) ; puis le signal `mises`, que seuls
 * l'écran et la régie écoutent : un message ne fait pas relire les 150 téléphones.
 */
export async function envoyerMessage(
  code: string,
  texte: string,
): Promise<{ ok: true } | { ok: false; refus: RefusMessage; attenteS?: number }> {
  const jeton = await jetonDe(code);
  if (!jeton) return { ok: false, refus: 'session' };

  const { data, error } = await supabaseService().rpc('envoyer_message', {
    p_jeton_hash: hacher(jeton),
    p_texte: texte,
  });
  if (error) {
    const attente = /trop tôt:(\d+)/.exec(error.message)?.[1];
    if (attente) return { ok: false, refus: 'cadence', attenteS: Number(attente) };
    const refus: RefusMessage | null = /session/.test(error.message)
      ? 'session'
      : /fermés/.test(error.message)
        ? 'fermes'
        : /terminée/.test(error.message)
          ? 'termine'
          : /message invalide/.test(error.message)
            ? 'message'
            : null;
    if (!refus) throw new Error(error.message);
    return { ok: false, refus };
  }
  const { evenement_id } = data as { evenement_id: string };
  await signalerSalle(evenement_id, 'mises');
  return { ok: true };
}
