import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  appeler,
  baseDisponible,
  clientAnon,
  clientService,
  creerEvenementJetable,
  hacher,
  supprimerEvenements,
} from './base';

/**
 * Blind test (2026-11-15) : le buzzer, tranché par la base. Tout joueur qui a une équipe buzze
 * depuis le 2026-12-15 (le capitaine seul avant) ; de plusieurs joueurs qui buzzent ensemble, un
 * seul gagne ; ce que voit un téléphone ne contient jamais la réponse.
 */
const avecBase = describe.skipIf(!baseDisponible);

let evenement: { id: string; code: string };
let manche: string;
let titre: string;
const equipes: Record<number, string> = {};
const jeton = (nom: string) => `blind-${evenement.id}-${nom}`;
const CAPITAINES = ['Alice', 'Bruno', 'Chloé'] as const;

async function ajouterJoueur(nom: string, equipe: number | null, capitaine: boolean) {
  const { error } = await clientService()
    .from('joueurs')
    .insert({
      evenement_id: evenement.id,
      equipe_id: equipe === null ? null : equipes[equipe],
      prenom: nom,
      langue: 'fr',
      capitaine,
      jeton_hash: hacher(jeton(nom)),
    });
  if (error) throw new Error(error.message);
}

/**
 * L'écoute d'un titre en cours, posée directement : la régie l'écrirait par `enregistrer_etape`.
 * Par défaut, depuis 6 s : les buzzers sont ouverts (5 s d'écoute minimale, 2026-12-13).
 */
async function ecoute(resultat: Record<string, unknown> = {}, departIlYAS = 6) {
  const service = clientService();
  await service.from('passages').update({ statut: 'en_cours', resultat }).eq('id', titre);
  const { error } = await service
    .from('pilotage')
    .update({
      scene: 'jeu',
      manche_id: manche,
      passage_id: titre,
      etape: 'ecoute',
      chrono_depart: new Date(Date.now() - departIlYAS * 1000).toISOString(),
      chrono_duree_s: 30,
    })
    .eq('evenement_id', evenement.id);
  if (error) throw new Error(error.message);
}

const buzzer = (nom: string) =>
  appeler<{ equipe: number; prenom?: string }>(clientService(), 'buzzer_blind', {
    p_jeton_hash: hacher(jeton(nom)),
  });

/** Ce que la base a gardé du titre en cours. */
async function resultatDuTitre() {
  const { data } = await clientService()
    .from('passages')
    .select('resultat')
    .eq('id', titre)
    .single();
  return data!['resultat'] as {
    buzz?: number;
    ecoute_ms?: number;
    buzz_par?: { id: string; prenom: string } | null;
  };
}

beforeAll(async () => {
  if (!baseDisponible) return;
  evenement = await creerEvenementJetable({ equipes: 3, langues: ['fr'] });
  const service = clientService();
  const { data: eqs } = await service
    .from('equipes')
    .select('id, numero')
    .eq('evenement_id', evenement.id);
  for (const eq of eqs!) equipes[eq['numero'] as number] = eq['id'] as string;

  const { data: m, error } = await service
    .from('manches')
    .insert({
      evenement_id: evenement.id,
      jeu: 'blind',
      ordre: 1,
      statut: 'en_cours',
      options: { extrait_s: 30, titres: [{ musique: null, debut_s: 0 }] },
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  manche = m['id'] as string;
  const { data: p } = await service
    .from('passages')
    .insert({ manche_id: manche, evenement_id: evenement.id, ordre: 1 })
    .select('id')
    .single();
  titre = p!['id'] as string;

  for (const [i, nom] of CAPITAINES.entries()) await ajouterJoueur(nom, i + 1, true);
  await ajouterJoueur('David', 1, false);
  // Inscrite, pas encore placée dans une équipe (lot 14).
  await ajouterJoueur('Eva', null, false);
});

afterAll(() => (baseDisponible ? supprimerEvenements([evenement.id]) : undefined));

avecBase('le buzzer du blind test', () => {
  it('n’est pas ouvert sans compte, ni à un joueur sans équipe', async () => {
    await ecoute();
    const { erreur: anon } = await appeler(clientAnon(), 'buzzer_blind', {
      p_jeton_hash: hacher(jeton('Alice')),
    });
    expect(anon).not.toBeNull();
    expect((await buzzer('Eva')).erreur).toMatch(/sans équipe/);
    expect((await buzzer('Inconnu')).erreur).toMatch(/session inconnue/);
    // Rien n'a été écrit : le titre attend toujours un buzz.
    expect((await resultatDuTitre()).buzz).toBeUndefined();
  });

  it('s’ouvre à un joueur qui n’est pas capitaine, et garde son prénom (2026-12-15)', async () => {
    await ecoute();
    const { data, erreur } = await buzzer('David');
    expect(erreur).toBeNull();
    expect(data).toMatchObject({ equipe: 1, prenom: 'David' });
    const { data: david } = await clientService()
      .from('joueurs')
      .select('id')
      .eq('evenement_id', evenement.id)
      .eq('prenom', 'David')
      .single();
    expect((await resultatDuTitre()).buzz_par).toEqual({ id: david!['id'], prenom: 'David' });

    // Son téléphone sait que c'est lui ; sa capitaine et les autres équipes, qui a buzzé.
    const blindDe = async (nom: string) =>
      (
        await appeler<{ blind: Record<string, unknown> }>(clientService(), 'etat_joueur', {
          p_jeton_hash: hacher(jeton(nom)),
        })
      ).data!.blind;
    expect(await blindDe('David')).toMatchObject({
      etape: 'buzz',
      buzz: 1,
      buzz_prenom: 'David',
      moi: true,
    });
    expect(await blindDe('Alice')).toMatchObject({ buzz: 1, buzz_prenom: 'David', moi: false });
    expect(await blindDe('Bruno')).toMatchObject({ buzz: 1, buzz_prenom: 'David', moi: false });
  });

  it('de deux joueurs de la même équipe qui buzzent ensemble, un seul gagne', async () => {
    await ecoute({}, 7);
    const resultats = await Promise.all(['Alice', 'David'].map((nom) => buzzer(nom)));
    expect(resultats.filter((r) => r.erreur === null)).toHaveLength(1);
    expect(resultats.filter((r) => /trop tard/.test(r.erreur ?? ''))).toHaveLength(1);
    const gagnant = resultats.find((r) => r.erreur === null)!.data!.prenom;
    expect((await resultatDuTitre()).buzz_par?.prenom).toBe(gagnant);
  });

  it('de quatre joueurs de trois équipes qui buzzent ensemble, un seul gagne ; les autres ont « trop tard »', async () => {
    await ecoute({}, 7);
    const resultats = await Promise.all([...CAPITAINES, 'David'].map((nom) => buzzer(nom)));
    const gagnants = resultats.filter((r) => r.erreur === null);
    expect(gagnants).toHaveLength(1);
    expect(resultats.filter((r) => /trop tard/.test(r.erreur ?? ''))).toHaveLength(3);
    const numero = gagnants[0]!.data!.equipe;

    const service = clientService();
    const { data: pilotage } = await service
      .from('pilotage')
      .select('etape, chrono_duree_s, chrono_depart')
      .eq('evenement_id', evenement.id)
      .single();
    expect(pilotage).toMatchObject({ etape: 'buzz', chrono_duree_s: 7 });
    const { data: passage } = await service
      .from('passages')
      .select('resultat')
      .eq('id', titre)
      .single();
    const resultat = passage!['resultat'] as {
      buzz: number;
      ecoute_ms: number;
      buzz_par: { prenom: string };
    };
    expect(resultat.buzz).toBe(numero);
    expect(resultat.buzz_par.prenom).toBe(gagnants[0]!.data!.prenom);
    // L'écoute faite jusqu'au buzz (environ 7 s) est gardée : la musique reprendra de là.
    expect(resultat.ecoute_ms).toBeGreaterThanOrEqual(6500);
    expect(resultat.ecoute_ms).toBeLessThan(10_000);
  });

  it('refuse toute une équipe bloquée sur ce titre, et tout buzz une fois l’extrait écoulé', async () => {
    await ecoute({ bloquees: [1] });
    expect((await buzzer('Alice')).erreur).toMatch(/bloquée/);
    // Le coéquipier aussi : c'est l'équipe qui est bloquée, pas celui qui s'est trompé.
    expect((await buzzer('David')).erreur).toMatch(/bloquée/);
    expect((await buzzer('Bruno')).erreur).toBeNull();

    await ecoute({}, 31);
    expect((await buzzer('Chloé')).erreur).toMatch(/extrait fini/);
  });

  it('refuse « trop tôt » avant le temps d’écoute, et l’annonce au téléphone (2026-12-13)', async () => {
    const service = clientService();
    const blind = async (nom: string) =>
      (
        await appeler<{ blind: { peut_buzzer: boolean; buzz_ouvre_ms: number } }>(
          service,
          'etat_joueur',
          { p_jeton_hash: hacher(jeton(nom)) },
        )
      ).data!.blind;

    await ecoute({}, 2);
    expect((await buzzer('Alice')).erreur).toMatch(/trop tôt/);
    const avant = await blind('Alice');
    expect(avant.peut_buzzer).toBe(false);
    // Le départ était il y a 2 s : ouverture dans environ 3 s.
    expect(avant.buzz_ouvre_ms - Date.now()).toBeGreaterThan(1500);
    expect(avant.buzz_ouvre_ms - Date.now()).toBeLessThan(4500);

    // Après une relance, l'écoute déjà faite compte : ouvert tout de suite.
    await ecoute({ ecoute_ms: 6000, bloquees: [2] }, 0);
    expect((await blind('Alice')).peut_buzzer).toBe(true);
    expect((await buzzer('Alice')).erreur).toBeNull();

    // Réglé à 0 à la préparation : ouvert dès le départ.
    const options = { extrait_s: 30, titres: [{ musique: null, debut_s: 0 }] };
    await service
      .from('manches')
      .update({ options: { ...options, ecoute_min_s: 0 } })
      .eq('id', manche);
    await ecoute({}, 0);
    expect((await buzzer('Bruno')).erreur).toBeNull();
    await service.from('manches').update({ options }).eq('id', manche);
  });

  it('annonce le titre bonus au téléphone, et compte les autres sans lui (2026-11-29)', async () => {
    const service = clientService();
    const options = { extrait_s: 30, titres: [{ musique: null, debut_s: 0 }] };
    const regler = (extra: Record<string, unknown>) =>
      service
        .from('manches')
        .update({ options: { ...options, ...extra } })
        .eq('id', manche);
    const blindDe = async () =>
      (
        await appeler<{ blind: Record<string, unknown> }>(service, 'etat_joueur', {
          p_jeton_hash: hacher(jeton('Alice')),
        })
      ).data!.blind;
    await ecoute();
    // Seul de son jeu, un titre n'est jamais un bonus.
    await regler({ bonus: true });
    expect(await blindDe()).toMatchObject({ titre: 1, titres: 1, bonus: false });

    const { data: second } = await service
      .from('passages')
      .insert({ manche_id: manche, evenement_id: evenement.id, ordre: 2 })
      .select('id')
      .single();
    try {
      expect(await blindDe()).toMatchObject({ titre: 1, titres: 1, bonus: false });
      await service
        .from('pilotage')
        .update({ passage_id: second!['id'] as string })
        .eq('evenement_id', evenement.id);
      expect(await blindDe()).toMatchObject({ titre: 2, titres: 1, bonus: true });
      // Sans le réglage (une soirée d'avant, ou la case décochée), c'est un titre comme les autres.
      for (const extra of [{}, { bonus: false }]) {
        await regler(extra);
        expect(await blindDe()).toMatchObject({ titre: 2, titres: 2, bonus: false });
      }
    } finally {
      await ecoute();
      await service
        .from('passages')
        .delete()
        .eq('id', second!['id'] as string);
      await regler({});
    }
  });

  it('montre au téléphone l’étape et qui a la main, jamais la musique ni la réponse', async () => {
    const service = clientService();
    const { data: musique } = await service
      .from('musiques')
      .insert({
        titre: 'Réponse secrète',
        artiste: 'Artiste secret',
        chemin: `${crypto.randomUUID()}.mp3`,
        taille: 10,
        paroles: [{ t_ms: 0, texte: 'Parole secrète' }],
      })
      .select('id')
      .single();
    await service
      .from('manches')
      .update({
        options: { extrait_s: 30, titres: [{ musique: musique!['id'] as string, debut_s: 0 }] },
      })
      .eq('id', manche);
    await ecoute();
    expect((await buzzer('Bruno')).erreur).toBeNull();

    const etat = async (nom: string) =>
      (
        await appeler<{ blind: Record<string, unknown> }>(service, 'etat_joueur', {
          p_jeton_hash: hacher(jeton(nom)),
        })
      ).data!;
    const bruno = await etat('Bruno');
    expect(bruno.blind).toMatchObject({ etape: 'buzz', buzz: 2, equipe: 2, peut_buzzer: false });
    const alice = await etat('Alice');
    expect(alice.blind).toMatchObject({ etape: 'buzz', buzz: 2, equipe: 1, bloquee: false });
    const texte = JSON.stringify([bruno, alice]);
    expect(texte).not.toContain('Réponse secrète');
    expect(texte).not.toContain('Artiste secret');
    expect(texte).not.toContain('.mp3');

    // Au karaoké (2026-11-23), le téléphone sait qui a trouvé, jamais les paroles.
    await service
      .from('passages')
      .update({ statut: 'termine', resultat: { ecoute_ms: 1000, trouve_par: 2 } })
      .eq('id', titre);
    await service
      .from('pilotage')
      .update({ etape: 'karaoke', chrono_depart: new Date().toISOString(), chrono_duree_s: 600 })
      .eq('evenement_id', evenement.id);
    const auKaraoke = await etat('Bruno');
    expect(auKaraoke.blind).toMatchObject({ etape: 'karaoke', trouve_par: 2, peut_buzzer: false });
    expect(JSON.stringify(auKaraoke)).not.toContain('Parole secrète');
    expect((await buzzer('Alice')).erreur).toMatch(/trop tard/);

    await service
      .from('musiques')
      .delete()
      .eq('id', musique!['id'] as string);
  });

  it('garde les paroles fermées sans compte, et refuse des paroles mal formées', async () => {
    const service = clientService();
    const { data: musique } = await service
      .from('musiques')
      .insert({
        titre: 'Paroles contrôlées',
        chemin: `${crypto.randomUUID()}.mp3`,
        taille: 10,
        paroles: [{ t_ms: 0, texte: 'Une ligne' }],
      })
      .select('id')
      .single();
    const id = musique!['id'] as string;

    const { data: anon } = await clientAnon().from('musiques').select('paroles').eq('id', id);
    expect(anon ?? []).toHaveLength(0);

    for (const paroles of [
      [],
      [
        { t_ms: 10, texte: 'même' },
        { t_ms: 10, texte: 'instant' },
      ],
      [{ t_ms: -1, texte: 'négatif' }],
      [{ t_ms: 0, texte: '   ' }],
      [{ t_ms: 0, texte: 'x'.repeat(121) }],
      // La version en lettres latines (2026-11-26) : une chaîne, non vide, de 120 au plus.
      [{ t_ms: 0, texte: 'Une ligne', latin: 3 }],
      [{ t_ms: 0, texte: 'Une ligne', latin: '  ' }],
      [{ t_ms: 0, texte: 'Une ligne', latin: 'x'.repeat(121) }],
    ]) {
      const { error } = await service.from('musiques').update({ paroles }).eq('id', id);
      expect(error, JSON.stringify(paroles)).not.toBeNull();
    }
    const { error: avecLatin } = await service
      .from('musiques')
      .update({ paroles: [{ t_ms: 0, texte: 'ஒரு வரி', latin: 'Oru vari' }] })
      .eq('id', id);
    expect(avecLatin).toBeNull();
    await service.from('musiques').delete().eq('id', id);
  });
});
