# Team Up!

Animation de soirée en salle, vendue sur devis. Un animateur Team Up! fait jouer des invités
répartis en équipes mélangées (mariages, anniversaires, séminaires, team building).
Le produit numérique a deux parties : un **site vitrine** qui génère des demandes de devis,
et une **app de jeu** (écran joueur, écran commun projeté, régie animateur, back-office).

Projet repris **de zéro** : aucun code ni aucune base de la V1 n'est réutilisé.

## Documents de référence

Lis-les avant de concevoir quoi que ce soit. En cas de contradiction, l'ordre ci-dessous fait foi.

1. `docs/spec-jeux-v3.md` — règles des 5 jeux et des 2 duels, barèmes, chronos, budget de minutes.
   Ignore les lignes « Existant réutilisé » (numéros de migration, RPC) : elles concernent la V1.
2. `docs/cahier-des-charges.md` — acteurs, architecture, pages, écrans, exigences transverses.
3. `docs/charte-marque.md` + `design/brand/tokens.css` — charte et design tokens.
4. `design/maquettes/*.dc.html` — maquettes du site vitrine (desktop et `-mobile`).
5. `docs/lots.md` — découpage du travail.

## Stack

- Monorepo **pnpm + Turborepo**, TypeScript strict partout.
- `apps/site` : **Astro**, site vitrine statique, en français. Domaine `teamup-game.fr`.
- `apps/app` : **Next.js** (App Router), PWA. Domaine `app.teamup-game.fr`.
  Surfaces : `/[code]` (joueur), `/ecran/[code]` (écran commun), `/regie`, `/admin`.
- `packages/ui` : tokens (importés depuis `tokens.css`) et composants partagés.
- `packages/game` : logique de jeu **pure**, sans I/O (barèmes, paliers, chronos,
  calcul de durée d'un programme). Entièrement testée.
- **Supabase** (région UE) : Postgres, Auth (animateurs et admins uniquement), Realtime, Storage (photos).
- i18n de l'app : FR, EN, tamoul (`next-intl`). Vitrine : FR seulement.
- E-mails du formulaire de devis : Resend.
- Tests : Vitest (`packages/game`, logique serveur), Playwright (parcours critiques).
- Déploiement : Vercel, un projet par app.

## Règles non négociables

**Design**

- Toute couleur, taille, espacement, rayon passe par les tokens. Aucune valeur en dur.
- Corail (`--tu-accent`) réservé aux actions (« Demander un devis », « Envoyer », « c'est à toi »). Jamais en décor.
- Cibles tactiles ≥ 56 px (`--tu-tap-min`) sur l'écran joueur.
- Un seul fond dans toute l'app : le beige du logo (`--tu-bg`, `#F7F3E6`), décision du 2026-10-09.
  `data-theme="stage"` (sombre) ne sert plus qu'aux blocs marine de la vitrine.
- Polices : Poppins (titres, chiffres), Inter (texte), Noto Sans Tamil (obligatoire pour le tamoul).
- `prefers-reduced-motion` respecté.
- Vitrine : **aucune photo d'événement**, uniquement des visuels du jeu.
- Les maquettes sont une **référence visuelle** : reconstruis-les avec des composants et les tokens,
  ne recopie pas leurs styles inline. Les logos des maquettes pointent vers `/_blob/…` :
  utilise ceux de `design/brand/logo/`.
- Tout texte entre crochets dans les maquettes (`[DÉLAI]`, `[CITATION CLIENT]`, `[LOGO CLIENT]`…)
  est un contenu à fournir. Garde-le en placeholder, n'invente rien.

**Produit**

- Seuls les 5 jeux et les 2 duels de la spec v3 existent. N'en ajoute aucun.
- Le téléphone est un instrument de régie, pas un support de jeu (voir spec v3).
- Les joueurs sont anonymes : prénom seul, aucun compte, aucune donnée de contact.
- Les secrets (mot de mime, sujet de surenchère, réponse de points communs) ne quittent
  jamais le serveur vers un téléphone non désigné. À garantir côté base (RLS / fonctions),
  pas en masquant côté interface.
- Comportement en cas de coupure réseau : celui décrit jeu par jeu dans la spec v3.
- Capacité cible : 150 joueurs par événement, mise à jour des écrans en moins d'1 s.

## Façon de travailler

- Un lot de `docs/lots.md` à la fois. Commence chaque lot en mode plan et attends ma validation.
- Petits commits, un sujet chacun. Tests obligatoires pour `packages/game`.
- Si un point listé dans « Décisions ouvertes » bloque, **pose la question** au lieu de trancher.
- Si la spec et une maquette divergent, signale-le.

## Décisions ouvertes

Ne les tranche pas seul :

- Espace client (hors périmètre v1 par défaut).

## Commandes

Node 22.20 (`.nvmrc`) et pnpm 10.17. Toutes les commandes se lancent depuis la racine.

| Commande                            | Effet                                                        |
| ----------------------------------- | ------------------------------------------------------------ |
| `pnpm install`                      | Installe le monorepo                                         |
| `pnpm dev`                          | Démarre les deux apps : vitrine sur `:4321`, app sur `:3000` |
| `pnpm dev:site` / `pnpm dev:app`    | Une seule des deux                                           |
| `pnpm dev:host`                     | Idem, exposé sur le réseau local (test sur téléphone)        |
| `pnpm lint`                         | Garde-fou tokens, types de routes de l'app, puis ESLint      |
| `pnpm typecheck`                    | `tsc` sur les paquets, `astro check` sur la vitrine          |
| `pnpm test`                         | Vitest (`packages/game` et `apps/site`)                      |
| `pnpm build`                        | Build des deux apps                                          |
| `pnpm format` / `pnpm format:check` | Prettier                                                     |
| **`pnpm verify`**                   | lint + typecheck + test + build — ce que lance la CI         |
| `pnpm test:e2e`                     | Playwright sur un build de production de l'app (`:3100`)     |

Pages de contrôle des composants, dans les deux thèmes :
`http://localhost:4321/kit-ui` (Astro) et `http://localhost:3000/kit-ui` (React).

### Base de données (lot 3)

Supabase tourne en local dans Docker : **Docker Desktop doit être démarré**.

| Commande        | Effet                                                                |
| --------------- | -------------------------------------------------------------------- |
| `pnpm db:start` | Démarre la base locale (API et Realtime sur `:54321`)                |
| `pnpm db:stop`  | Arrête la base                                                       |
| `pnpm db:reset` | Rejoue toutes les migrations puis `supabase/seed.sql` (base jetable) |
| `pnpm db:types` | Régénère `apps/app/src/types/base.ts` depuis le schéma local         |

`db:start` écarte Studio, l'analytics, l'imgproxy et les autres services dont rien n'a besoin :
la pile complète demande environ 8 Go d'images et 4 Go de RAM. Le Realtime y est (lot 6).

Comptes de démo (mot de passe `motdepasse`) : `anna@teamup.test` anime la soirée `FETE24`,
`brahim@teamup.test` la soirée `BUREAU`, `admin@teamup.test` est administrateur.

Les migrations vivent dans `supabase/migrations/`, une par bloc fonctionnel, jamais modifiées
après coup : on en ajoute une. Sans base joignable, les tests qui en dépendent s'annoncent
ignorés ; la CI, elle, en démarre une, donc ils y tournent pour de bon.

## Variables d'environnement

`apps/site/.env` (modèle dans `.env.example`), déclarées dans `astro.config.mjs` (`astro:env`) :

| Variable             | Rôle                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `RESEND_API_KEY`     | Clé Resend. **Absente : mode à sec**, les e-mails de devis s'écrivent dans la console au lieu de partir. |
| `DEVIS_DESTINATAIRE` | Adresse qui reçoit les demandes de devis.                                                                |
| `DEVIS_EXPEDITEUR`   | Expéditeur sur un domaine vérifié chez Resend, ex. `Team Up! <devis@teamup-game.fr>`.                    |
| `PUBLIC_APP_URL`     | Adresse de l'app (lien « Espace animateur », page Rejoindre). À défaut : `https://app.teamup-game.fr`.   |

À reporter dans les variables du projet Vercel de la vitrine avant la mise en ligne.

`apps/app/.env.local` (modèle dans `apps/app/.env.example`), lues côté serveur uniquement :

| Variable                        | Rôle                                                                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`                  | API Supabase. En local : `http://127.0.0.1:54321`.                                                                           |
| `SUPABASE_SERVICE_ROLE_KEY`     | Clé du rôle de service (`SERVICE_ROLE_KEY` de `pnpm db:start`). Jamais en `NEXT_PUBLIC_`.                                    |
| `NEXT_PUBLIC_SUPABASE_URL`      | La même URL, pour la régie et l'écran (connexion, temps réel).                                                               |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé anon (`ANON_KEY`) : publique par nature, elle n'ouvre aucun droit (lot 3).                                               |
| `NEXT_PUBLIC_APP_URL`           | Facultative. Adresse du QR code de l'écran (`https://app.teamup-game.fr`) ; à défaut, l'hôte de la requête.                  |
| `CRON_SECRET`                   | Secret de la purge quotidienne des photos (Vercel Cron l'envoie en `Authorization: Bearer`). Absente : la route refuse tout. |

## Conventions posées au lot 0

- `design/brand` est le paquet `@teamup/brand` : `tokens.css` reste la source unique de vérité,
  `packages/ui` l'importe, personne ne le recopie.
- Les styles ne sont écrits qu'une fois, en CSS dans `packages/ui/src/styles`. Les composants
  Astro (`@teamup/ui/astro/*.astro`) et React (`@teamup/ui/react`) ne font que poser les classes.
  La vitrine n'embarque donc aucun React.
- Polices auto-hébergées (`@fontsource`) : aucune requête vers Google.
- Les paquets du workspace sont consommés en TypeScript source, sans étape de build.
- TypeScript reste en 5.9 tant que `typescript-eslint` n'accepte pas la 7.

## Conventions posées au lot 1

- Logotype (`.tu-wordmark`) : « Up » sauge et « ! » corail conservés sur fond clair, malgré un
  contraste de 1,98:1. Exemption WCAG 1.4.3 (logotypes), décision assumée : axe et Lighthouse
  le signalent, c'est la seule alerte attendue. Exclure `.tu-wordmark` des contrôles de contraste.
- Le plugin Astro de Prettier réindente les commentaires CSS multilignes à chaque passage :
  dans les `<style>` des `.astro`, commentaires sur une seule ligne.

## Conventions posées au lot 5

- Les joueurs passent uniquement par les routes `apps/app/src/app/api/partie/[code]/…`, qui
  appellent les fonctions joueur avec le rôle de service (`src/serveur/`, `server-only`).
  Session : cookie httpOnly `tu_j_<CODE>`, la base n'en voit que le SHA-256.
- Équipe attribuée à l'arrivée (la moins remplie), sous verrou par événement. La régie
  pourra déplacer un joueur au lot 6.
- L'écran d'attente relit l'état toutes les 4 s (`useEtatJoueur`). Le temps réel poussé,
  au lot 6, remplacera ce hook sans toucher aux écrans.
- Langue du joueur : cookie `tu_langue`, `next-intl` sans préfixe d'URL. Messages dans
  `apps/app/messages/`, le français fait référence (types et test des clés).
  **Le tamoul est un premier jet, à faire relire par un locuteur natif.**
- `apps/app/AGENTS.md` et `CLAUDE.md` sont écrits par `next dev` 16 : on les garde versionnés.

## Conventions posées au lot 6

- Régie et écran commun agissent sous la **session de l'animateur** (Supabase SSR, rafraîchie
  par `src/proxy.ts`) : la RLS s'applique, le rôle de service n'y sert jamais. L'écran commun
  est une seconde fenêtre de la régie ; sur un autre appareil, l'animateur s'y connecte.
- Une ligne `pilotage` par événement dit ce que la salle voit. On ne l'écrit que par
  `enregistrer_etape` (une transaction, version contrôlée, chrono posé par la base) ; on la
  lit, avec tout le reste, par `etat_ecran`, qui ne sort un secret qu'à l'étape qui le montre
  à la salle (la régie, `p_regie`, voit tout).
- Une touche de régie : `calculerEtape` (`src/lib/pilotage.ts`, règles de `packages/game`),
  écriture directe depuis le navigateur, puis un signal broadcast **sans données** sur
  `salle:<id>` : l'écran relit aussitôt. `postgres_changes` ne sert qu'aux arrivées et aux
  corrections de score ; ne pas y ajouter une table que le signal couvre déjà.
- Latence régie → écran mesurée par `e2e/partie.spec.ts` sur build de production : médiane
  sous 500 ms et 90e centile sous 1 s exigés.
- Contenus à l'écran dans toutes les langues de la soirée (la première en grand), libellés de
  l'écran dans la première. Régie en fr, en et ta (tamoul à relire).
- Sur le thème stage, l'équipe 1 passe au navy 500 avec un liseré : le navy 700 disparaît
  sur le fond navy 900.

## Conventions posées au lot 7

Tranché le 2026-09-24 : quiz **sans repêchage** (3 ou 4 questions, 4 par défaut) ; file de
mime **sans plafond** dans l'app (la composer revient à l'animateur). Revu le 2026-10-18 : **de 3
à 10 questions** à la préparation (4 par défaut), et la régie peut **terminer le quiz après
n'importe quelle réponse révélée** (« Terminer le quiz ici », confirmé) ; les questions non jouées
ne comptent pour rien (ni élimination, ni jetons), les points se calculent sur celles jouées.

- Mime : le mot se montre à J1 **sur l'écran de régie seulement** (spec v3). `secret_visible`
  ne le sort vers l'écran qu'au verdict ; aucun téléphone ne le reçoit, `joueur_designe_id`
  n'y sert pas. **Revu le 2026-10-18** : le mot paraît aussi sur l'écran commun à l'étape
  « secret » (voir « déroulé des jeux à l'écran » plus bas).
- Quiz : le mode (croix ou téléphone) se fixe **au lancement de la manche**, dans
  `manches.options.mode` (`enregistrer_etape` fusionne `p_manche.options`). Une question par
  passage : révélée = passage terminé ; annulée = terminé avec `resultat.annulee`, elle ne compte pas.
- Réponses du mode téléphone : table `reponses_quiz`, écrite **uniquement** par
  `repondre_quiz` (rôle de service), qui refuse tout sauf une première réponse d'un
  participant encore en jeu, question ouverte, chrono pas écoulé à l'heure de la base (+1 s).
  Pas de réponse = éliminé ; arrivé après la 1re question = spectateur.
- Les survivants se calculent **en base** (`quiz_joueurs`, `survivants_quiz`) ; les points,
  une seule fois, par `scoreQuiz` à la validation, quel que soit le mode. Les survivants validés
  sont gardés dans `manches.options.survivants` pour l'écran.
- Téléphones : ils écoutent le même signal `salle:<id>` que l'écran (clé anon, sans données) et
  relisent `/api/partie/[code]/etat`, étalés sur 250 ms ; la relecture de 4 s reste en secours.
  `etat_joueur` expose donc `evenement.id`.
- La régie écoute en plus les `INSERT` de `reponses_quiz` (compteur de réponses) ; l'écran non.

## Conventions posées au lot 8

Tranché le 2026-09-24 : clôture des envois photo **des deux façons**, bouton de la régie
(confirmé, réouverture possible tant que la diffusion n'a pas commencé) et clôture automatique
au lancement de la diffusion (déclencheur `manches_clore_photos`).

- Les thèmes sont les passages de la manche `photo2`, choisis à la préparation. L'écran Photos
  du joueur est ouvert toute la soirée ; seul le capitaine envoie, une photo par thème,
  remplaçable jusqu'à la clôture.
- Le téléphone compresse avant tout (`src/lib/compression.ts` : 1 600 px de côté, JPEG
  dégressif, sous `TAILLE_MAX_PHOTO`), puis met en file dans IndexedDB (`src/joueur/filePhotos.ts`,
  repli en mémoire) : une entrée par thème, la dernière photo prise remplace celle qui attendait.
  La file repart au retour du réseau et toutes les 15 s.
- `POST /api/partie/[code]/photo` dépose le fichier dans le bucket, puis appelle
  `envoyer_photo` (rôle de service), qui refuse session inconnue, non-capitaine, envois clos
  (heure de la base) ou thème étranger. Rejouer le même envoi ne change rien : la file peut
  réessayer sans risque. L'ancienne photo remplacée est retirée du bucket.
- `etat_ecran` donne des **chemins** : à la régie toujours, à l'écran une fois la diffusion
  lancée (il précharge tout). Les images passent par des URL signées, que seule la session
  de l'animateur obtient (`usePhotosSignees`).
- La gagnante d'un thème est reportée sur `photos.gagnante` par déclencheur, dans la
  transaction de `enregistrer_etape` : l'export du lot 10 n'aura qu'à la lire.
- Latences e2e : `partie.spec.ts` exige médiane < 500 ms et 90e centile < 1 s ;
  `quiz.spec.ts` (trente téléphones simulés sur la même machine) exige 90e centile < 1 s et
  aucune touche au-delà de 1,5 s.

## Conventions posées au lot 9

Tranché le 2026-10-03 : l'admin crée un compte avec un **mot de passe provisoire** (aucun
e-mail), que l'animateur change dans `/regie/compte` ; un contenu a le **français obligatoire**,
l'anglais et le tamoul facultatifs ; l'historique des événements est au back-office dès ce lot.

- `/admin` (contenus, animateurs, historique) : même coque et thème stage que la régie,
  gardé par `exigerAdmin()` (404 pour un animateur) ; la RLS du lot 3 reste la vraie garde.
- Un contenu s'écrit **uniquement** par `enregistrer_contenu` (une transaction : contenu,
  traductions, secrets), qui revérifie en base la forme de chaque langue, le français et la
  même bonne réponse du quiz partout. La saisie et le filtre vivent dans `src/lib/contenus.ts`.
- Rien ne se supprime : contenus et animateurs se **désactivent**. Un déclencheur garde
  toujours un admin actif ; un admin ne se désactive pas lui-même.
- Le rôle de service ne sert au back-office qu'à créer l'utilisateur Auth
  (`src/serveur/comptes.ts`) ; la fiche `animateurs` s'écrit sous la session de l'admin.
  Les e-mails viennent de `annuaire_animateurs()`, réservée à l'admin.
- Préparation : un contenu n'est proposé que s'il est **complet** (partie publique et secret)
  dans toutes les langues de la soirée, et de l'étiquette du public (particulier → B2C,
  entreprise → B2B) ou tout public ; `?tout=1` lève le filtre du public, jamais celui des
  langues. Le contenu déjà choisi pour un passage reste toujours dans son menu.
- `pnpm db:types` écrit le fichier même quand la base ne répond pas : il le vide. Vérifier
  `git diff --stat` après coup.

## Conventions posées au lot 10

Tranché le 2026-10-03 : duel gagné **+50** à l'équipe du vainqueur (la spec n'en disait rien) ;
photos conservées **30 jours** après la soirée ; mesure de la vitrine par **Vercel Web
Analytics** ; export en **CSV** et **ZIP**.

- Duels (`grab`, `cup`) : un passage par duel, une machine commune
  (`packages/game/src/pilotage/duel.ts`) : tirage, face-à-face, chrono, verdict. Les duellistes
  (id, prénom, équipe) sont gardés dans `passages.resultat` dès le tirage ; l'écran ne les
  montre qu'à « Présenter ». Tirage en rotation équitable (`tirerDuel`) sur tous les duels de la
  soirée, parmi les joueurs lus au moment du tirage.
- Tête, épaule, gobelet : la séquence se tire de l'identifiant du passage (`aleaDepuis`), donc
  identique après un rechargement, et ne s'affiche que sur la régie. Mots et pièges : premier
  jet à valider.
- Duels hors programme par défaut : section « Bêta » de la préparation seulement, avec un
  avertissement sous 60 min de créneau.
- Photos : `expire_le` = soirée + 31 jours à minuit UTC, posé par déclencheur et suivi si la
  date change. `/api/cron/purge-photos` (Vercel Cron, `apps/app/vercel.json`, 3 h UTC) retire
  le fichier puis la ligne (`src/lib/purge.ts`).
- Export : `/regie/[code]/export/scores.csv` (`;`, BOM, CRLF) et `photos.zip` (fflate, diffusé
  en flux, sans recompression), sous la session de l'animateur. **À vérifier sur Vercel avec
  une vraie soirée** : la limite de taille de réponse d'une fonction (4,5 Mo) ne devrait pas
  s'appliquer à une réponse diffusée en flux, mais rien ne l'a encore prouvé.
- Mesure : `src/lib/mesure.ts` (prévu = chronos + 15 %, revu le 2026-12-13 ; réel = `commence_le` → `termine_le`
  des manches), `/admin/mesure` et l'historique. Taux de connexion = joueurs ÷
  `evenements.invites_attendus` (facultatif, saisi à la création de la soirée).
- `pnpm add` dans un paquet peut casser les liens des autres (vu sur `@astrojs/vercel`) :
  relancer `pnpm install` à la racine.

## Conventions posées au lot 11

Tranché le 2026-10-03 : l'invité **choisit son groupe** à l'arrivée (ou « Je préfère ne pas
répondre ») ; le groupe ne sert qu'au tirage de l'équipe, **rien n'est gardé sur le joueur**.

- `groupes` (au plus 6 par soirée, écrits à la préparation sous la session de l'animateur) et
  `equipes_groupes` (un compteur par équipe et par groupe, sans aucun lien vers un joueur),
  écrit **uniquement** par `rejoindre_evenement`.
- Avec un groupe : l'équipe qui en compte le moins, puis la moins remplie, au hasard entre
  ex aequo, sous le verrou d'arrivée du lot 5. Sans groupe : comportement du lot 5 inchangé.
- La répartition affichée à la Salle est celle **des arrivées** : déplacer un joueur à la régie
  ne la change pas (on ne sait pas de quel groupe il est, et c'est voulu). Pas de rééquilibrage
  après coup.
- `evenement_public` expose les libellés des groupes ; l'étape « groupe » du téléphone
  n'apparaît que si la soirée en a.

## Conventions posées au lot 12

Tranché le 2026-10-03 : explication **codée** (ni MP4 ni vidéo générée), **20 à 30 s** (allongée
à **30 à 50 s** le 2026-10-22, la salle n'avait pas le temps de lire), lancée
par une touche **« Expliquer »** de la régie, pour les **5 jeux et les 2 duels**.

- Scripts dans `packages/game/src/explications.ts` : des cartes `{ cle, dureeS, visuel }`,
  30 à 50 s par script, 6 s au moins par carte (testé), environ 9 s chacune ; les animations
  des décors battent au pas de `--tu-dur-expl` (1 s). Le Quiz en a deux, croix et
  téléphone, puisque son mode ne se choisit qu'au lancement.
- Une étape de la scène `intro` : `explication` ou `explication-telephone`, avec le chrono de
  la salle démarré pour la durée du script. Aucune migration. L'écran déduit la carte de
  `chrono_depart_ms` (`carteA`), donc un second écran ou un rechargement retombe au même
  endroit. « Rejouer » repart de zéro, « Arrêter » remet l'étape à `null`.
- Phrases dans `ecran.explications.<script>.<cle>`, dans toutes les langues de la soirée
  (`Multilingue`, lues dans `MESSAGES`). Un test vérifie qu'à chaque carte correspond une phrase.
- Décors dans `src/ecran/explications/Visuels.tsx`, styles dans `explication.css`, tailles
  dans `tokens-layout.css` (`--tu-expl-*`). Couleurs d'équipe 1, 3, 4 et 6 seulement :
  jamais le corail. Sous `prefers-reduced-motion`, les cartes changent mais rien ne bouge.
- Hors de la durée prévue du programme et de la mesure : l'explication est à la demande et
  précède `commence_le`.

## Conventions posées au lot 13

Tranché le 2026-10-03 : l'ordre de passage des jeux joués une équipe à la fois (Points communs,
Mime) se tire **en direct, à la régie**, et l'écran l'anime ; **un ordre** tiré, repris à
chaque tour.

- Le tirage : `tirerOrdre` (Fisher-Yates) et `ordreDesPassages` dans
  `packages/game/src/ordre.ts`, avec le hasard du navigateur de la régie (`crypto.getRandomValues`).
- L'écriture : `ordonner_passages` (security invoker, une transaction, contrainte d'ordre
  différable), d'abord, puis `enregistrer_etape` avec l'étape `tirage-ordre` de l'intro et le
  chrono de la salle pour 5 s. Refusé dès qu'un passage ou la manche a commencé. La manche
  garde `options.ordre_tire`, et l'intro fixe rappelle alors l'ordre.
- L'écran (`src/ecran/TirageOrdre.tsx`) : 3 s de mélange, puis une équipe rangée par quart de
  seconde. Le mélange se tire de l'identifiant de la manche et de l'instant, donc deux écrans
  montrent le même. Sous `prefers-reduced-motion`, l'ordre final s'affiche d'emblée.

## Conventions posées le 2026-10-08 (Points communs)

Tranché le 2026-10-08 : le chrono de Points communs **s'arrête seul** à la fin des paliers 1
et 2 ; l'animateur donne l'indice ; le chrono **repart seul 5 s après** ; on peut valider
pendant l'arrêt, au score du palier qui s'ouvre ; la durée prévue du programme ne change pas.

- Aucune migration : le chrono de la base reste un instant de départ. Le temps de jeu se
  déduit du temps écoulé et des instants des indices (`tempsDeJeu`,
  `packages/game/src/points-communs.ts`) ; barème, paliers et affichage lisent ce temps de jeu.
- Les instants des indices (ms depuis le lancement) vivent dans `passages.resultat.indices_ms`
  pendant le passage (`indicesMsDe`, `src/lib/salle.ts`), écrits par la touche « Indice » avec
  le passage `en_cours`. Un second écran ou un rechargement retombe donc au même endroit.
- `passages.resultat.ecoule_ms` est le **temps de jeu**, arrêts déduits.
- Sans indice donné, le chrono attend indéfiniment : c'est voulu.

## Conventions posées le 2026-10-09 (membres des équipes)

Tranché le 2026-10-08 : à l'écran, **toutes les équipes restent affichées et les prénoms
défilent par pages** ; à la régie, membres en **étiquettes**, **recherche**, commandes d'un
invité **au clic** sur son prénom, membres de l'équipe qui passe au pilotage ; ordre
**capitaine d'abord, puis alphabétique**. Scène « Équipes » seulement (ni podium, ni appel).

- Rangement, pages et recherche : `apps/app/src/lib/membres.ts` (pur, testé). La page
  affichée se déduit de l'heure de la base (`pageA`, 5 s par page) : deux écrans montrent la
  même, toutes les cartes tournent ensemble. Au premier rendu, la page 0 (le serveur et le
  navigateur n'ont pas la même heure : sinon, erreur d'hydratation).
- Grille de la scène et pages : revues le 2026-10-17 (voir « Salle et écran des équipes »).
  En carrousel, 26 prénoms par page sur une rangée de cartes, 10 sur deux, en 2 rem ; 7 sur une
  seule colonne quand il y a quatre cartes par rangée (7 ou 8 équipes).
- `etat_ecran` donne `capitaine` (son prénom ou `null`) par équipe. Le client tolère son
  absence : sans la migration `20261009090000`, tri alphabétique sans capitaine marqué.
- Page Salle : la page serveur lit et se rafraîchit, `src/regie/SalleEquipes.tsx` affiche.
  Une seule fiche d'invité ouverte à la fois.

## Conventions posées le 2026-10-09 (identité : logo, beige, chargement, transitions)

Tranché le 2026-10-09 : **fond beige partout** (téléphones, écran commun, régie, back-office) ;
**pictogramme seul** sur chaque page ; écran de chargement au logo ; fondu à chaque changement
de scène et d'écran ; logo en plein écran entre deux jeux ; « Loading… » dans toutes les langues.
Les mentions plus anciennes du « thème stage » pour l'écran et la régie (lots 6, 9, 12) sont
caduques : même coque, fond beige.

- Le pictogramme est fait des quatre calques du logo (`design/brand/logo/calques/`), empilés
  par `src/marque/Pictogramme.tsx` ; styles dans `packages/ui/src/styles/components/brand.css`.
  En-tête du téléphone, de la régie et du back-office ; coin haut droit de l'écran commun avec le nom « Team Up! », sauf
  à l'accueil qui le porte près du nom.
- Chargement : `src/marque/Chargement.tsx`, branché par un `loading.tsx` dans `[code]/` (le
  téléphone), `regie/[code]/` (les pages d'une soirée) et `admin/`. **Jamais plus haut qu'un
  gabarit qui vérifie un accès** : un `loading.tsx` fait partir la réponse (200) avant le verdict
  des gabarits et des pages qu'il enveloppe, et un `notFound()` n'y donne plus un vrai 404 (vu
  sur `/admin` avec un `loading.tsx` à la racine ; `back-office.spec.ts` le garde). L'écran
  commun n'en a donc pas : sa page répond 404 à un code inconnu. Il n'apparaît qu'après
  `--tu-dur-attente` (300 ms) : une page rapide ne clignote pas. La barre va et vient, elle ne
  mesure rien. Page de contrôle : `/kit-ui/chargement`.
- Fondu : `.tu-stage__body` et les enfants de `.tu-player` fondent à leur montage. À l'écran,
  `Salle.tsx` donne à la scène la clé `scène:manche` : elle est remontée au changement de scène
  ou de jeu, **jamais par une touche pendant un jeu**.
- Interlude : quand l'intro d'un nouveau jeu arrive, le logo passe par-dessus la scène déjà à
  jour (`--tu-dur-interlude`, 1,6 s depuis qu'il porte un roulement de tambour, à garder égal à
  `INTERLUDE_MS` dans `src/lib/sons.ts` et à `INTERLUDE_S` dans `scripts/sons-elevenlabs.mjs`). Ni au rechargement, ni dans
  l'aperçu de la régie, ni sous `prefers-reduced-motion`.
- Sur beige, la sauge 500 ne tient pas comme couleur de texte ni comme repère (1,9:1) :
  `--tu-success` (sauge 700) pour les verdicts et l'état « connecté ».
- Icônes (`design/brand/icons/`, onglet du navigateur et app installée) : les quatre calques
  sur le beige du logo, fabriquées par `pnpm --filter @teamup/site icones`
  (`apps/site/scripts/icones.mjs`, `sharp` étant une dépendance de la vitrine). À relancer si
  le logo change ; ne pas les retoucher à la main.
- Revue visuelle : `node e2e/captures.mjs <dossier> [CODE]` depuis `apps/app` capture chaque
  écran en taille réelle (serveur local démarré).

## Conventions posées le 2026-10-09 (son)

Tranché le 2026-10-09 : le son sort de **l'écran commun seulement** ; chronos, verdicts, temps
forts et ambiance ; sons **composés en code**, esprit « jeu télé » du teaser ; coupure et
volume **depuis la régie**.

- Les sons sont **générés par ElevenLabs** (effets sonores à partir d'une description), puis
  recalés par `apps/app/scripts/sons-elevenlabs.mjs` (`pnpm --filter @teamup/app sons`) :
  silence coupé au début, niveau aligné, roulement monté avec la cymbale à 5 s. Une première
  série synthétisée en code a été jugée trop artificielle par l'utilisateur le 2026-10-09 et
  remplacée ; elle reste dans l'historique git (`scripts/sons.mjs`).
- Une version par son dans `apps/app/public/sons/` (5,6 Mo). Deux prises avaient été générées ;
  l'utilisateur a gardé la « a » partout le 2026-10-09, les « b » sont retirées. `--prise b`
  régénère une autre prise à la place : à faire écouter avant de commiter.
- Générer coûte des crédits ElevenLabs : les sons bruts restent dans `scripts/sons-bruts/`
  (ignoré par git, lourd) et ne sont pas redemandés. La clé (`ELEVENLABS_API_KEY`, `.env` de la
  racine) doit avoir la permission « Sound Effects ». ElevenLabs renvoie du PCM **stéréo**.
- `src/lib/sons.ts` (pur, testé) dit quel son part à quel changement d'état (`sonsPour`), quand
  l'ambiance joue (`ambianceA`, à l'accueil) et ce que bat un chrono (`sonDuChrono`, les dix
  dernières secondes). Rien ne sonne au chargement ni à la relecture d'un état inchangé.
- `src/ecran/sons/` : `creerLecteur` (Web Audio, tout décodé d'avance) et `useSons`, branché
  dans `Salle.tsx`. `SonsContexte` n'est fourni que par l'écran commun : `Chrono` et l'arrêt d'un
  palier s'en servent, donc la régie et son aperçu, qui partagent ces composants, restent muets.
- Présenter un jeu se déroule en deux temps (`deroule`) : le roulement `presentation` pendant
  que le logo est à l'écran, puis le `jingle` quand le nom du jeu paraît. Le roulement est un
  extrait de celui du tirage, monté par le script (aucune génération).
- Deux musiques de fond en boucle (`fondA`) : `ambiance` à l'accueil, `explication` sous
  l'explication animée d'un jeu. Celle-ci s'arrête à la fin du script (chrono de la salle),
  même si l'étape reste « explication » tant que la régie n'a rien touché.
- **Un son à la fois** : un son coupe celui qui jouait encore (seuls les battements du chrono se
  posent dessus), et l'ambiance s'efface dessous puis revient. **Un onglet à la fois** : celui
  qui active le son le prend aux autres onglets du même navigateur (`BroadcastChannel`), qui
  reproposent « Activer le son ». Deux écrans ouverts ne jouent donc pas en double.
- Un navigateur ne joue rien sans geste : le bouton « Activer le son » est la seule commande
  visible sur l'écran commun, à cliquer une fois par ouverture.
- Réglage : `pilotage.son_actif` et `son_volume`, écrits par `regler_son` (qui ne touche pas à
  `maj_le` : pas de « pilotage périmé » à la touche suivante), lus dans `etat_ecran.son`. Le
  client tient sans la migration `20261010090000` (actif à 80).
- Contrôle en navigateur : `window.__tuLecteur` (journal des sons joués, réglage appliqué, et
  `mesure()` : état du contexte audio et niveau réellement en sortie). Le journal seul ne prouve
  rien : un son « joué » dans un contexte fermé ne s'entend pas, vérifier `mesure()`.
- Le lecteur ne se ferme jamais dans un nettoyage d'effet : il se met en veille (`veiller`).
  En développement, React démonte et remonte chaque composant une fois ; une fermeture à ce
  moment-là rendait tout muet (vu le 2026-10-09).
- Points communs : « Lancer » remet les indices à zéro (`resultat: {}`). Sans cela, un passage
  relancé gardait les instants du premier essai et le chrono repartait seul au palier.

## Conventions posées le 2026-10-10 (vitrine : wording, mouvement, prix, légal)

Tranché le 2026-10-10 : le wording dit ce que Team Up! **apporte** (l'émotion d'abord, puis la
sérénité de l'organisateur, le nombre en preuve : jusqu'à 150 invités) ; domaine
**`teamup-game.fr`** (`teamup.fr` appartient à une autre société) ; particuliers **à partir de
690 € TTC**, offre de lancement **à partir de 470 € TTC** pour les dix premières soirées et au
plus tard jusqu'au 31/12/2026, déplacement chiffré au devis ; entreprises **sur devis**.
**Revu le 2026-11-18 : la vitrine n'affiche plus aucun prix** (note du haut de Particuliers et
question « Combien ça coûte ? » retirées) ; les tarifs restent ceux du devis. Le projet de CGV
(`_cgv.astro`, masqué) les cite encore : à revoir avant de le publier.

- Coordonnées et délai de rappel (48 heures) : une seule source, `apps/site/src/data/contact.ts`.
- **Aucun crochet visible** : un contenu qui manque se cache, il ne s'affiche pas entre crochets
  (cela remplace, pour la vitrine en ligne, la règle « garde le placeholder »). Témoignages et
  logos : `PREUVES_FOURNIES` dans `src/data/preuves.ts`. Pages masquées par un tiret bas, donc
  hors du site : `_mentions-legales.astro` et `_cgv.astro` (la société n'est pas encore créée),
  `_qui-sommes-nous.astro` (textes à fournir). Pour en remettre une : la renommer, puis rétablir
  ses liens (pied de page, `LegalLayout`, carte de l'accueil).
- Les écrans de jeu illustrés (`components/visuels/Screen*.astro`) **restent en bleu marine** :
  essayés en beige comme l'app, l'utilisateur a préféré le marine.
- Logo de la vitrine : `@teamup/ui/astro/Pictogramme.astro`, les quatre calques, mêmes classes
  que l'app.
- Mouvement : `packages/ui/src/styles/site-motion.css`, importé par la vitrine seule (transitions
  entre pages natives, entrée des hauts de page, survols). Un bloc marqué `data-tu-apparait`
  apparaît en entrant dans la fenêtre ; le script en ligne de `Base.astro` pose `tu-anime` sur
  `<html>` avant le premier affichage, donc sans script rien n'est caché. Rien ne bouge sous
  `prefers-reduced-motion`.
- Vidéo du haut de l'accueil : `VideoEcran.astro` joue `public/videos/boucle-accueil.mp4`
  seulement quand elle est à l'écran, jamais sous `prefers-reduced-motion` (l'affiche `.jpg`
  reste). Elle se compose avec Remotion dans `video/src/site/` (hors dépôt pour l'instant, avec
  le reste du projet vidéo) : le podium montre des **équipes**, jamais un joueur seul.
- Consentement : `Consentement.astro`. Le site ne dépose aucun cookie ; la mesure d'audience
  Vercel n'est plus posée d'office (`webAnalytics.enabled: false`), elle se charge après un
  « Accepter ». Deux boutons égaux, choix gardé six mois en `localStorage`, modifiable depuis
  la page Cookies (`data-tu-consentement-rouvrir`).
- Le serveur de développement d'Astro garde parfois d'anciens styles quand un fichier est
  modifié par script : le redémarrer avant de juger un rendu.

## Conventions posées le 2026-10-11 (vitrine sur téléphone)

Tranché le 2026-10-11 : sur téléphone, la vitrine reprend **les blocs, les formes et l'ordre de
la version ordinateur**, qui devient la référence des deux. Les maquettes `*-mobile.dc.html`
ne font plus foi là où elles retiraient un visuel ou transformaient des cartes en liste.

- Haut de page (`PageIntro.astro`) : surtitre, titre, **visuel**, chapeau, boutons, note. Le
  balisage ne change pas : sous 60 rem le bloc de texte passe en `display: contents` et les
  éléments se rangent par `order`. Même procédé pour « Pourquoi ça marche » et les bénéfices.
  Les deux boutons sont côte à côte quand ils tiennent, pleine largeur chacun sinon.
- Plus aucun `desktop-only` : le téléphone devant l'écran (`Stage.astro`) et les visuels
  d'accompagnement s'affichent partout. L'écran du haut de page rétrécit comme le téléphone
  (`--tu-visual-screen-zoom`), son contenu gardant la mise en page d'une pleine largeur.
- Une rangée de cartes reste une rangée de cartes : classe `.tu-rail`
  (`packages/ui/src/styles/site-rail.css`, vitrine seule). Sur ordinateur elle ne fait rien ;
  sur téléphone les cartes glissent au doigt, la suivante dépasse (`--tu-rail-item`), accroche
  carte par carte. Sélecteur triplé exprès, pour l'emporter sur la grille de chaque page.
  Réglages par bloc : `--tu-rail-item`, `--tu-rail-gap`, `--tu-rail-bord` (dans un panneau).
- Restent adaptés au petit écran, par lisibilité : les écrans de jeu illustrés (équipes en
  carré, paliers abrégés, photos en carré), la frise d'une soirée, le tableau des durées.
- **Plus de barre d'action fixe en bas d'écran** : essayée discrète (cachée quand un bouton de
  devis était visible), l'utilisateur l'a fait retirer le 2026-10-11 (« elle amochit la
  page »). Ne pas la reproposer. Cela s'écarte du cahier des charges §4 : sur téléphone,
  « Rejoindre une partie » et « Demander un devis » sont dans le menu, et « Demander un
  devis » reste en haut et en bas de chaque page.
- Lien de la page courante : le site construit sert `/les-jeux/`, le serveur de développement
  `/les-jeux` ; `SiteHeader.astro` compare sans la barre finale.
- Contrôle : captures large et téléphone de chaque page, et comparaison point par point des
  captures larges avec le site en ligne (seule la vidéo de l'accueil doit différer).

Confort d'usage, mesuré le 2026-10-11 sur le site construit (téléphone 390 px, « 4G lente »,
processeur bridé ; axe-core pour l'accessibilité) :

- Vidéo de l'accueil : sous 60 rem, `VideoEcran.astro` sert `boucle-accueil-mobile.mp4`
  (720 px de large, 1,1 Mo au lieu de 2,9), par `<source media>`. Elle se fabrique depuis la
  grande, dans `video/`, avec `pnpm exec remotion ffmpeg` et les options
  `-vf scale=720:480:flags=lanczos -crf 30 -preset slow -an -movflags +faststart`.
  **À refaire si la grande change.** Aucune lecture, donc aucun téléchargement, pour un
  visiteur en économie de données (`saveData`).
- Police des titres préchargée (`@teamup/ui/astro/PoliceTitres.astro`, Poppins 700) : sans
  cela le grand titre changeait de largeur à l'arrivée de la police et le haut de page sautait.
- Sous le doigt : 44 px au moins (`--tu-tap-compact`) pour le logo de l'en-tête, les liens du
  pied de page, le mail et le téléphone. Plus aucun texte sous 12 px.
- Texte discret du pied de page : `--tu-text-muted-on-stone` ; `--tu-text-muted` y tombait à
  4,2:1 sur la pierre. Seule alerte de contraste attendue : le logotype (lot 1).
- Saut vers une ancre : `scroll-padding-top` sur `<html>`, le titre visé s'arrête sous
  l'en-tête collant.
- Une rangée sans lien ni bouton devient focalisable tant qu'elle défile (script de
  `Base.astro`).
- Aperçu des liens partagés (WhatsApp, iMessage, réseaux) : `public/apercu-partage.jpg`,
  1 200 × 630, sur le beige : le pictogramme, dessous le nom, dessous le slogan en petit sur
  une ligne (choix du 2026-10-11, préféré à une scène de la vidéo), annoncée par `og:image`
  dans `Base.astro`
  (avec ses dimensions, et `twitter:card` en grand format). Elle se refait par
  `pnpm --filter @teamup/site apercu` (Playwright de l'app, logo pris sur le site en ligne) ;
  à relancer si le logo ou le slogan changent. WhatsApp garde un aperçu en mémoire par
  adresse : pour en voir un nouveau tout de suite, partager l'adresse avec `?v=2` au bout.

## Conventions posées le 2026-10-11 (partage, contact, référencement, vidéos des jeux)

Tranché le 2026-10-11 : Team Up! intervient **partout en France** ; Instagram
`@teamup_officiel` et WhatsApp (même numéro) s'ajoutent au contact ; on garde la demande de
consentement pour la mesure d'audience ; sur « Les jeux », **une vidéo par jeu à la place des
écrans illustrés**.

- Coordonnées, Instagram, WhatsApp et zone : toujours `apps/site/src/data/contact.ts`. Nom,
  slogan et intitulé du service : `src/data/marque.ts`.
- Où ils s'affichent, après les retraits demandés le 2026-10-11 : Instagram dans le pied de
  page et sur la confirmation, **pas dans le menu** ; WhatsApp sur la page Devis et dans le
  bloc de partage, **pas dans le pied de page**. Ne pas les y remettre.
- Retirés le même jour, à ne pas reproposer : sur « Les jeux », les repères « Durée / Qui joue
  / Téléphone » de chaque jeu ; sur « Entreprises », les formules « L'Essentiel » et « Le Grand
  format » (jamais validées ; les vraies formules à l'année restent à définir).
- Partage : `components/layout/Partage.astro`, en bas de page (jamais fixe à l'écran), posé
  par `Base.astro` sauf `partage={false}` (devis, rejoindre, pages légales, 404, kit) ; la page
  de confirmation en porte un, avec son propre titre. WhatsApp avec un message déjà écrit,
  « Copier le lien », et le partage du téléphone là où le navigateur le propose.
- Provenance des devis, **sans cookie ni stockage** (`lib/devis/provenance.ts`) : un lien
  partagé porte `?via=whatsapp|instagram|lien|partage` ; le script de `Base.astro` recopie
  `via` sur les liens internes et ajoute `depuis=<page>` aux liens vers le devis ; le
  formulaire les renvoie en champs cachés, filtrés (minuscules, chiffres, tirets, 24 au plus).
  Seul l'e-mail de l'équipe porte la ligne « Provenance », jamais l'accusé du prospect. C'est
  ce qui compense une mesure d'audience partielle. Pour une nouvelle source (flyer, salon) :
  un lien `https://teamup-game.fr/?via=<mot>`, rien à coder.
- Référencement : données structurées dans `Base.astro` (organisation, site, service, zone
  France, Instagram) et dans `Faq.astro` (les questions qui ont une réponse). **Pas de prix**
  dans ces données tant que l'offre de lancement court. Les descriptions disent « partout en
  France ». Search Console : à relier par l'utilisateur (compte Google, ligne DNS chez OVH).
- Vidéos des jeux : `video/src/site/BoucleJeu.tsx`, sept compositions `Jeu-<fichier>` (Blind test et
  Portrait mystère ajoutés le 2026-11-18, mini-scènes `blind` et `portrait` de `teaser/scenes.tsx`)
  (4,8 s, même plateau que la boucle de l'accueil), rendues en 720 × 480
  (`--muted --crf=28 --scale=0.75`, environ 400 Ko), affiche à l'image 84, déposées dans
  `apps/site/public/videos/jeux/`. `les-jeux.astro` les joue avec `VideoEcran` ; les écrans
  illustrés restent sur les autres pages. L'affiche de la vidéo de l'accueil est chargée en
  priorité (`imagePrioritaire` de `Base.astro`).
- Vercel : `apps/site/vercel.json` pose les en-têtes de protection (pas d'intégration dans une
  autre page, types de fichiers stricts, référent limité, capteurs refusés). Pas de règle sur
  les scripts : le site en a en ligne. La fonction du formulaire tourne à Paris (`cdg1`,
  réglage du projet `teamup-site`).

## Conventions posées le 2026-10-17 (invités sans téléphone)

Tranché le 2026-10-17 : un invité sans téléphone s'ajoute **à la Salle de la régie**, par
l'animateur, ou **depuis le téléphone d'un joueur que l'animateur y autorise** ; son équipe se
**tire comme à l'arrivée** (groupe facultatif) ; au quiz en mode téléphone il est **spectateur**.

- Un invité ajouté est un joueur **sans session** : `joueurs.jeton_hash` est vide (colonne
  générée `sans_telephone`). Aucune fonction joueur ne le trouve, il n'a pas d'écran.
  Il joue tout ce qui se joue en salle, duels compris (il peut être tiré).
- Jamais capitaine (il ne peut pas envoyer de photo) ni autorisé à ajouter : deux contraintes
  de la base. `peut_ajouter` ne se pose que sur un joueur qui a un téléphone.
- Le tirage de l'équipe vit dans `placer_joueur` (interne), commun à `rejoindre_evenement`,
  `ajouter_invite` (rôle de service, jeton du parrain, sa langue) et `ajouter_invite_regie`
  (session de l'animateur, `anime()`, première langue de la soirée). La limite de 150 compte
  les invités ajoutés. Pas de lien gardé entre l'invité et qui l'a ajouté.
- Quiz : `quiz_joueurs` écarte les joueurs sans session ; ils ne comptent ni pour ni contre
  leur équipe. En mode croix, l'animateur les compte debout comme les autres.
- Régie : formulaire « Ajouter un invité » en haut de la Salle ; sur l'étiquette, un anneau
  pour « sans téléphone » (jamais compté connecté) et un « + » pour qui peut ajouter ;
  l'autorisation se donne et se retire dans la fiche de l'invité.
- Téléphone : `etat_joueur.joueur.peut_ajouter` fait paraître « Ajouter quelqu'un sans
  téléphone » à la relecture suivante ; `POST /api/partie/[code]/invite` renvoie le prénom et l'équipe tirée,
  à annoncer à l'invité.
- Le test des 150 arrivées simultanées (`tests/arrivee.test.ts`) est instable sur le poste
  (dépassement de 30 s une fois sur trois, avant comme après ce changement, A/B fait le
  2026-10-17) : la CI fait foi.

## Conventions posées le 2026-10-17 (Salle et écran des équipes)

Tranché le 2026-10-17 : à la Salle, on **destitue un capitaine** (« Nommer capitaine » sur un
autre le remplace toujours) et on **retire un joueur** (suppression ; un vrai invité peut
rejoindre de nouveau par le QR code) ; à l'écran, les **8 équipes tiennent dans le cadre** et
la Salle choisit entre « **tous les noms** » (défaut) et « **carrousel** ».

- Retirer : un `delete` sous la session de l'animateur, derrière `BoutonConfirme`. Ses réponses
  au quiz partent en cascade, `passages.joueur_designe_id` et `photos.envoyee_par` passent à
  `null`. Le compteur des groupes à l'arrivée ne bouge pas (comme un déplacement, lot 11).
- Le mode vit dans `pilotage.membres_mode`, écrit par `regler_membres` (comme `regler_son` :
  ne touche pas à `maj_le`), lu dans `etat_ecran.membres_mode`. Le client tient sans la
  migration `20261017100000` (« tous »).
- La Salle prévient l'écran après chaque changement (`src/regie/SignalSalle.tsx` : le signal
  sans données de la régie sur `salle:<id>`) ; sans lui, l'écran n'écoute que les arrivées et
  attendrait sa relecture de sûreté (20 s). Le signal part dès que le canal existe, au pilotage
  (`useEtatSalle`) comme à la Salle : avant, une touche frappée aussitôt la page chargée, avant
  la création du canal, se perdait (vu le 2026-10-17 et le 2026-10-18). L'écran suit une action
  de la Salle en 0,3 à 1,7 s sur le poste (l'action serveur recharge la page avant le signal) :
  les e2e lui laissent 5 s.
- Grille (`grilleDesEquipes`, `src/lib/membres.ts`) : une rangée jusqu'à 3 équipes, puis 2 × 2,
  3 × 2 et 4 × 2. Les rangées se partagent la hauteur de la scène (`.tu-stage-teams--scene`).
  Le nom de l'équipe et son effectif sont sur une ligne.
- « Tous les noms » (`dispositionDesMembres`) : jusqu'à 20 prénoms par carte d'un coup sur deux
  rangées de cartes, 40 sur une ; au-delà, des pages équilibrées. Colonnes de prénoms selon la
  largeur des cartes (4, 3, puis 2), une seule pour une petite équipe ; rangs d'après la plus
  grande équipe (5 au moins), donc la même taille de texte sur toutes les cartes. La scène
  passe rangs et colonnes en variables CSS (des nombres) ; la police remplit le rang, bornée
  par la largeur d'une colonne et par `--tu-stage-membre-max` (requêtes de conteneur `cqh`,
  `cqi` : elle suit aussi un projecteur plus petit que 1 920 × 1 080).
- **Écart assumé au cahier des charges § 5.2** (plancher de 2 rem) en mode « tous » : environ
  1,4 rem à 8 équipes de 19, 2 rem à 4 de 19, 2,75 rem à 8 de 5 (mesuré à 1 920 × 1 080).
  Le carrousel garde 2 rem ; à quatre cartes par rangée, une colonne de 7 (deux colonnes de
  2 rem coupaient « Alexandrine », vu en CI le 2026-10-17 selon la page qui tournait).
- `e2e/ecran-equipes.spec.ts` : 8 équipes et 150 joueurs en 1 920 × 1 080, chaque prénom dans
  le cadre et entier, destitution et retrait suivis à l'écran, bascule en carrousel.
- `e2e/partie.spec.ts` dépasse parfois son plafond de 1,5 s sur ce poste, avant comme après ces
  changements (A/B fait le 2026-10-17) : la CI fait foi.

## Conventions posées le 2026-10-17 (capitaines et noms d'équipe)

Tranché le 2026-10-17 : à l'arrivée, l'invité **se propose comme capitaine** ou non ; la régie
**tire les capitaines** d'un bouton à la Salle (volontaires d'abord, sinon tout joueur qui a un
téléphone ; une équipe qui a déjà son capitaine le garde) ; le capitaine **renomme son équipe**
depuis son téléphone, tout de suite à l'écran, et la régie peut renommer et **bloquer** le nom.

- **Écart assumé à la spec v3** (« deux principes ») : le téléphone y sert à trois choses ;
  renommer l'équipe en est une quatrième, hors jeu, un téléphone par équipe. Le cahier des
  charges (§ 2, « rôle attribué par la régie ») reste tenu : c'est la régie qui lance le tirage.
- `joueurs.volontaire` (jamais vrai pour un invité sans téléphone), posé par
  `rejoindre_evenement(…, p_volontaire)` via `placer_joueur`. L'étape « Envie d'être capitaine ? » vient après
  le prénom et le groupe ; le choix part avec l'arrivée (`volontaire` dans la route `rejoindre`).
- `tirer_capitaines(p_evenement)` : security invoker (RLS de l'animateur), une requête
  (`distinct on` par équipe, volontaires d'abord, puis au hasard), renvoie le nombre de
  capitaines nommés ; se relance sans risque après de nouvelles arrivées.
- `renommer_equipe(p_jeton_hash, p_nom)` : rôle de service ; refuse session inconnue, non-capitaine,
  nom figé, nom vide ou de plus de 24 caractères (la carte de l'écran le loge en entier). La régie
  écrit `equipes.nom` (60 au plus) et `equipes.nom_fige` sous sa session.
- Un nom changé par un téléphone n'est couvert par aucun signal de la régie : après un
  renommage réussi, **le serveur envoie lui-même le signal** `relire` sur `salle:<id>`
  (`src/serveur/signal.ts`, API de diffusion de Supabase, au mieux). Écouter les `UPDATE` de
  `equipes` (`postgres_changes`) avait été essayé : en CI, l'écran ne les recevait pas à temps.
  `equipes` reste dans la publication temps réel (migration `20261017110000`), sans abonné.
  `etat_joueur.equipe.nom_fige` masque « Renommer l'équipe » au téléphone.
- `e2e/capitaines.spec.ts` : une volontaire et un non-volontaire, tirage, renommage vu à l'écran
  sans touche de régie, nom bloqué puis renommé par la régie. Les parcours d'arrivée existants
  passent l'étape « Envie d'être capitaine ? » par « Non merci ».

## Conventions posées le 2026-10-17 (ouverture de l'écran commun)

Tranché le 2026-10-17, revu le 2026-10-18 : avant la page du QR code, une **ouverture** en boucle
(les quatre ronds du teaser) ; une **nouvelle soirée démarre dessus**. Au passage à « Accueil »,
la **boucle en cours va à son terme** (on ne coupe jamais la cinématique), puis une **passe
finale** forme le logo Team Up! et son nom, et la page du QR se découvre ; depuis le 2026-10-18,
sur **la piste du reel Team Up!** (son coup sur le logo), à la place du roulement et du jingle.

- **Le logo de la soirée est retiré le 2026-10-18** (monogramme « V | M » déployé en « Vinoyan &
  Mélanie », bandeau marine et or, encart de la Salle, polices Cinzel et Great Vibes) : plus
  aucun écart à la charte. Les colonnes `evenements.logo_initiales` et `logo_titre` (migration
  `20261017121000`) **restent en base, vides et inutilisées**, à la demande de l'utilisateur ;
  `etat_ecran.evenement.logo` vaut `null` et l'écran l'ignore. Le code retiré est dans
  l'historique git (`7ca138c`, `b9056f2`).
- Base : scène `ouverture` (migration `20261017120000`, seule : une valeur d'énumération ne sert
  pas dans la transaction qui l'ajoute), scène par défaut des nouvelles soirées
  (`20261017121000`). Les soirées de test (`creerEvenementJetable`, `partie.spec`) repartent de
  l'accueil.
- Logique pure, testée (`src/lib/ouverture.ts`) : `CYCLE_OUVERTURE_MS` (9 s, égal à
  `--tu-dur-ronds-cycle`, testé), `attenteFinDeBoucle` (ce qui reste du cycle en cours), `FINALE`
  (instants de la passe finale : logo à 5 s, sur la cymbale du roulement ; nom à 5,6 s ; fondu
  vers le QR de 7,4 à 8 s).
- `Ronds` (`src/marque/Ronds.tsx`, tout en CSS dans `ouverture.css`) : `boucle` pour l'ouverture,
  `finale` pour la passe finale (mêmes images clés jusqu'au pictogramme, puis il reste, et
  « Team Up! » paraît). `src/ecran/Finale.tsx` la pose par-dessus la page du QR.
- Déroulé (`Salle.tsx`) : un effet note le départ de la boucle quand la scène d'ouverture est
  montée. Au passage d'`ouverture` à `accueil` vu par cet écran (ni au chargement, ni dans
  l'aperçu, ni sous `prefers-reduced-motion`), l'écran **garde la scène d'ouverture affichée sans
  la remonter** (`data-fin-de-boucle` sur la scène), attend `attenteFinDeBoucle`, puis montre
  l'accueil sous la passe finale, retirée à `FINALE.fin`. Si la régie quitte l'accueil entre-temps,
  la nouvelle scène s'affiche.
- Sons : `sonsDeLaFinale`, joués par `Salle.tsx` au début de la passe finale avec le lecteur du
  moment (`jouer` de `useSons` accepte un délai) ; rien au clic. L'ambiance joue à l'ouverture
  comme à l'accueil. Depuis le 2026-10-18, un seul son, `finale` : la piste du reel
  (`teamup_reel.mp4`, 6,5 s), recalée par `scripts/son-finale.mjs` (silence du début coupé, crête
  à 0,85 ; la vidéo se décode d'abord avec le ffmpeg du projet vidéo, commande dans le script ; le
  brut reste dans `scripts/sons-bruts/`, ignoré). Il part à `FINALE.logo - COUP_FINALE_MS` pour que
  son coup tombe sur le logo, à 5 s ; `COUP_FINALE_MS` (2 668 ms) est testé sur le fichier.
- Régie : « Ouverture » en tête des scènes libres du pilotage. Une soirée existante ne bascule
  pas seule sur l'ouverture.
- `e2e/ouverture.spec.ts` : ouverture à l'écran, « Accueil », l'écran reste sur la boucle
  (`data-fin-de-boucle`), puis la passe finale avec « Team Up! », puis la page du QR et son code.

## Conventions posées le 2026-10-18 (Quiz en mode jetons)

Tranché le 2026-10-18 : un troisième mode du Quiz, **jetons**. Le capitaine de chaque équipe,
réunie autour de lui, répartit **tous** les jetons de l'équipe sur les quatre réponses depuis son
téléphone (− et +, puis « Valider ») ; les jetons posés sur une mauvaise réponse sont perdus.
**Toutes les équipes partent avec l'effectif de la plus grande**, fixé au lancement. En fin de
manche, **jetons restants × 100** (le barème des survivants). 3 ou 4 questions, 30 s chacune.
Chrono écoulé sans validation : l'équipe est **figée** jusqu'à ce que la régie la **débloque**.
« Révéler » **attend** toutes les mises ; « Révéler quand même » (confirmé) coûte ses jetons non
posés à l'équipe en retard. À l'écran, **tout en direct, dans les cases des réponses**.

- **Écart assumé à la spec v3**, qui ne prévoit que les modes croix et téléphone : un troisième
  mode, pas un nouveau jeu (mêmes questions, même barème), un seul téléphone actif par équipe.
- Logique pure : `packages/game/src/jetons.ts` (`jetonsDeDepart`, `miseValide`, `jetonsApres`) ;
  côté régie, `src/lib/jetons.ts` (`capitainesManquants`, `misesDesEquipes`, `revelationPrete`).
- Base (migration `20261018090000`) : `mises_quiz`, une ligne par passage et par équipe
  (`repartition smallint[4]`, `valide`, `debloquee`), lue par l'animateur, écrite **uniquement**
  par `miser_quiz` (rôle de service ; refuse session inconnue, question fermée, non-capitaine,
  mise déjà validée, temps écoulé à l'heure de la base + 1 s sauf déblocage, mise invalide) et
  `debloquer_mise` (session de l'animateur). `jetons_quiz(manche)` chaîne les jetons : le départ
  (`manches.options.jetons`, posé par « Commencer »), puis, question révélée après question
  révélée (les annulées ne comptent pas), la mise sur la bonne réponse ; sans mise, zéro.
- `quiz_du_joueur` passe la main à `quiz_jetons_du_joueur` en mode jetons ; le mode téléphone
  gagne la clé `mode`. `etat_ecran` expose `manche.jetons`, `passage.mises` (publiques : l'écran
  les montre) et `equipe.capitaine_connecte` (téléphone vu depuis moins de 30 s).
- Temps réel : chaque mise passe par `POST /api/partie/[code]/mise`, puis le serveur envoie le
  signal **`mises`** sur `salle:<id>` (`signalerSalle(id, 'mises')`), que seuls l'écran et la
  régie écoutent : un appui de capitaine ne fait pas relire 150 téléphones. Les coéquipiers
  voient la mise à leur relecture de 4 s.
- Téléphone (`src/joueur/QuizJetons.tsx`) : la mise part 400 ms après le dernier appui, tout de
  suite à la validation, les envois en file ; un bouton tenu appuyé répète. La lettre est dans le
  texte de la ligne : une pastille ne laissait plus de place au libellé sur 360 px.
- Régie : « Mode jetons » grisé tant qu'une équipe qui a des joueurs n'a pas de capitaine ; liste
  des capitaines et de leur téléphone, lien vers la Salle. Pendant la question, la mise et le
  statut de chaque équipe (validée, en cours, figée, sans jetons), « Débloquer ». La Salle compte
  les arrivées par QR code, les connectés et les inscrits à la main.
- Écran : dans chaque case, la réponse part du milieu et monte en haut (un `::before` dont le
  `flex-grow` passe de 1 à 0 : `--tu-dur-mises-attente`, puis `--tu-dur-mises-monte`), puis les
  pastilles des équipes (`--tu-stage-mise-min`, trois par rangée) s'y ajoutent en direct, coche
  à la validation. La liste a une clé par question : l'animation repart à chaque question. Rien ne
  bouge sous `prefers-reduced-motion`.
- Explication : script `qcm2-jetons` (29 s), étape `explication-jetons`, touche « Expliquer
  (jetons) » ; `scriptExplication(jeu, mode)` prend le mode du Quiz.
- Cases du quiz à l'écran, tous modes (revu le 2026-10-18 avec le quiz d'un mariage, réponses
  longues en trois langues, qui sortaient de l'écran) : les deux rangées se partagent la hauteur,
  et `useAjusterQuiz` (`src/ecran/`) réduit le texte par pas de 5 % (`--tu-quiz-echelle`, 0,5 au
  plus bas) jusqu'à ce qu'aucune case ne déborde. En mode jetons, la place des pastilles de toutes
  les équipes en jeu est réservée d'abord (`--tu-mises-rangs`, pastilles de hauteur fixe, réduites
  avec le texte mais jamais sous 70 %). Recalculé par question et étape, au chargement des polices
  et au redimensionnement, jamais à l'arrivée d'une mise. L'e2e à 8 équipes joue une question
  longue en fr, en et ta et vérifie qu'aucune case ne déborde.
- Même mécanique pour la Surenchère (même jour, mêmes contenus de mariage) : `useAjusterTexte`
  (`src/ecran/`, générique, `useAjusterQuiz` s'appuie dessus) réduit le texte des cartes de la
  grille des thèmes (`--tu-themes-echelle` ; trois colonnes au plus, deux pour quatre thèmes,
  rangées qui se partagent la hauteur) et celui de l'écran du sujet (`--tu-surenchere-echelle` :
  thème, sujet, chrono, verdict). La mesure compare les **boîtes** des éléments au bas du bloc,
  pas `scrollHeight` : les glyphes d'un chrono géant (hauteur de ligne 1) dépassent de leur ligne
  sans rien couper, et `scrollHeight` les comptait (tout tombait à 50 % pour rien). En largeur,
  les mots longs se coupent en CSS (`overflow-wrap`, césure sauf en tamoul).
  `e2e/surenchere-ecran.spec.ts` : six thèmes longs en trois langues, chrono, verdict et grille.
- `e2e/quiz-jetons.spec.ts` : parcours à deux équipes (lancement refusé sans capitaine, mises en
  direct, gel et déblocage, révéler quand même, × 100) et contrôle des cases à 8 équipes en
  1 920 × 1 080.

## Conventions posées le 2026-10-18 (déroulé des jeux à l'écran)

Tranché le 2026-10-18 après un aperçu de soirée : au quiz, **une touche par réponse** puis
« Lancer le chrono », **dans tous les modes** ; au Mime, le mot à l'écran **le temps que le
premier de la file le lise**.

- Accueil de l'écran commun : sous le code, le **lien complet** à taper tel quel
  (`app.teamup-game.fr/CODE`, `data-testid="lien"`), à la place de « tapez le code sur … ».
- Capitaine : ses responsabilités sont dites à l'arrivée (`capitaine.aide` : le nom de l'équipe,
  puis, selon les jeux, photos et jetons). Revu le 2026-11-04 : l'écran d'attente ne dit plus que
  « Capitaine, c'est vous ! » (`attente.capitaine`), vrai quel que soit le programme.
- Points communs : à l'étape `masque`, l'écran ne montre plus que « Équipe X, ouvrez les yeux ! » :
  la consigne affichée jusque-là donnait le point commun à l'équipe qui rouvre les yeux.
- Quiz : `question` en trois temps. « Afficher la question » (la question seule, sans chrono),
  puis « Afficher la réponse A » … « D » (`proposition`, une touche chacune), puis « Lancer le
  chrono » (`lancer`, 30 s). Les propositions affichées vivent dans `pilotage.indices` (contrainte
  élargie à 0–4, migration `20261018120000`) ; « Révéler » n'est possible qu'une fois le chrono
  lancé. L'écran garde les quatre cases, celles à venir en retrait avec leur lettre seule
  (`data-affichee`). Les téléphones montrent la question seule et « Les réponses arrivent une à une
  sur le grand écran ! » (`QuestionSeule`, `src/joueur/quizCommun.tsx`) ; on ne répond ni ne mise
  avant le lancement, ce que la base garantissait déjà (`chrono_depart` nul : question fermée).
- Mime : à l'étape `secret`, l'écran commun montre le mot en grand sous « Seule la tête de file
  regarde l'écran ! » ; `secret_visible` le donne à l'écran à cette étape seulement (migration
  `20261018120000`), il disparaît au lancement de la chaîne et revient au verdict. Aucun téléphone
  ne le reçoit (testé). **Écart à la spec v3**, qui le réservait à l'écran de régie.

## Conventions posées le 2026-10-22 (retours de la démo TEAMUP)

Tranché le 2026-10-22 après la démo du 21 : paliers de Points communs **inchangés** (60 / 35 /
35 s, le code fait foi) ; explications **plus longues et plus lentes** ; langues après la première
à **80 %** de sa taille ; **plus de classement d'office** après un jeu ; une page **Instagram** et
une **clôture** ; `@teamup_officiel` sur toutes les scènes ; « Je préfère ne pas répondre » au
choix de l'animateur.

- **Écart assumé à la spec v3** : « Terminer la manche » mène au **programme** (jeu coché), plus
  au classement ; la régie montre le classement (« Scores ») quand elle le décide.
- Langues : `.tu-stage-multi` porte `--tu-multi-taille`, les langues suivantes en prennent
  `--tu-multi-ratio` (0,8). Un bloc ne règle que la variable, jamais deux tailles.
- Présentation d'un jeu : la règle dans un encadré en haut (`.tu-stage-regle`), dans toutes les
  langues de la soirée ; l'explication reprend l'encadré pour son titre.
- Points communs : une couleur par palier (`--tu-palier-1/2/3`, sauge 700, ambre, framboise ;
  jamais le corail), son temps restant sous chaque palier (`etatPaliers(...).restesS` : il descend
  pendant le palier, puis reste à 0:00) ; l'indice n porte la couleur du palier n + 1.
- Fête (`src/ecran/Celebration.tsx`, `celebration.css`, CSS seul) : confettis et fusées, `force`
  1 à 3. Mot trouvé (plus forte au palier 1), photo gagnante, podium. `useArrivee` : seulement
  quand l'état change sous les yeux de l'écran, pas au rechargement (sauf le podium, qui la rejoue).
  Rien sous `prefers-reduced-motion`.
- Chrono de l'écran : `phaseDuChrono` (`packages/game`), orange (`--tu-alerte`) de 10 à 6 s,
  rouge de 5 à 0. Le battement monte (`monteeDuChrono` : niveau 70 → 150 %, vitesse de lecture
  1 → 1,35), sans nouveau son ; `lecteur.jouer(son, apresMs, montee)`.
- Podium : coupe et médailles (`src/ecran/Recompense.tsx`, `--tu-or/argent/bronze`), le 3e, puis
  le 2e, puis le 1er (`--tu-dur-podium-ecart`). Photos : cadre à la couleur de l'équipe, la
  gagnante en doré avec la coupe.
- Coins de l'écran : `@teamup_officiel` en haut à gauche (`src/marque/instagram.ts`, sauf sur les
  pages Instagram et clôture) ; en haut à droite, `Ronds mode="coin"` (cycle de 16 s, le
  pictogramme reste l'essentiel du temps).
- Scènes `instagram` et `cloture` (migration `20261022090000`, seule). QR du compte en fichier fixe
  (`public/qr-instagram.svg`, `scripts/qr-instagram.mjs`, à relancer si le compte change).
  Clôture : `Ronds mode="finale"`, la piste du reel (`deroule('finale')` = `sonsDeLaFinale`), puis
  « Merci ! » (`--tu-cloture-merci`) et l'invitation (`--tu-cloture-insta`). L'ambiance joue
  dessous, comme à l'accueil.
- Groupes : `evenements.groupe_facultatif` (vrai par défaut, migration `20261022100000`), case à
  la préparation ; faux, `rejoindre_evenement` refuse un invité sans groupe quand la soirée en a.
  Les invités ajoutés par la régie ou un parrain n'y sont pas soumis.

## Conventions posées le 2026-10-23 (audit sécurité et performance)

- **Jamais `serialization_failure` (40001) ni `deadlock_detected` pour un refus métier** :
  PostgREST 14 réessaie seul ces erreurs, sans fin si la cause demeure. Un refus que le client doit
  voir prend un code `PTxxx` (PostgREST en fait le statut HTTP, ex. `PT409`) ou une classe 22/23/P0.
- Dépendances : `pnpm audit --prod` sans critique ni haute exploitable. Overrides dans
  `pnpm-workspace.yaml` (source-map-js, vite ; depuis le 2026-11-18 zod, undici, smol-toml et
  `@vercel/nft`, tirés par astro et `@astrojs/vercel`), à retirer quand next et astro suivent.
  Restent (2026-11-18) : picomatch, haute **sans correctif publié** (motifs de fichiers internes,
  jamais une saisie), et deux alertes d'Astro 7.4 inapplicables (`@astrojs/node`, balises
  dynamiques). La vitrine ne monte pas d'Astro au-delà de 7.3 tant que le projet est en Node
  22.20 (les suivantes exigent 22.23). Next à jour dans sa branche 16.4 : `next build` refuse
  sinon une fois sur deux (« SecurityFatalError »).
- App : en-têtes de protection dans `apps/app/vercel.json` (comme la vitrine). L'appareil photo
  reste permis (`camera=(self)`).
- Le canal `salle:<id>` est public (les téléphones n'ont que la clé anon) : il ne transporte
  rien, et un téléphone espace ses relectures sur signal (750 ms au moins, une en attente à la
  fois). Ne jamais y faire passer de données.
- Photo : le serveur vérifie les octets d'en-tête JPEG, pas seulement le type annoncé.
- Risques connus, non traités : aucune limite de débit sur l'arrivée (un script pourrait remplir
  une soirée jusqu'à 150 ; la Salle permet de retirer) ni sur le formulaire de devis (champ piège
  et délai seulement ; une règle de limite de débit Vercel est possible).

## Conventions posées le 2026-10-23 (prénoms, indices, ouverture)

- **Prénoms uniques par soirée** : `placer_joueur` refuse, sous le verrou d'arrivée, un prénom
  déjà pris (`cle_prenom` : sans casse, sans accents latins, espaces réduits ; erreur
  `unique_violation`, « prénom déjà pris »). Couvre le QR code, l'invité ajouté par un joueur et
  celui de la régie (migration `20261023110000`). Le téléphone le demande dès l'écran du prénom
  (`POST /api/partie/[code]/prenom` → `prenom_disponible`, rôle de service), avant le groupe et
  « Envie d'être capitaine ? » ; un doublon arrivé entre-temps ramène au prénom. Message : ajouter l'initiale
  du nom. Les doublons d'avant ne sont pas touchés.
- Points communs à l'écran : les indices **côte à côte**, et chrono, paliers, indices et verdict
  se réduisent ensemble (`--tu-pc-echelle`, `useAjusterTexte`) jusqu'à tenir. La fête est hors
  du bloc mesuré (position fixe). `e2e/points-communs-ecran.spec.ts` : trois indices en trois
  langues.
- Ouverture → accueil, **raccourcie** : la passe finale **prend la boucle au vol** tant qu'elle
  la suit à l'identique (avant 62 % du cycle, `raccordFinale`), sinon la boucle finit son cycle
  (3,4 s au plus). Ses animations et le fondu sont avancés de `--tu-finale-depuis` ; la piste du
  reel part plus tôt ou **en route** (`dansLeSonMs`), son coup toujours sur le logo. Le QR paraît
  0,8 s après le nom (`FINALE.qr` 6,4 s, `fin` 7 s). On ne coupe toujours pas la cinématique.

## Conventions posées le 2026-10-27 (passe sur les écrans)

Reprise de l'inventaire du 2026-10-24 (`apps/app/e2e/inventaire.spec.ts`, hors CI :
`INVENTAIRE=<dossier>`, 45 états de l'écran en 1 920 et 1 280, téléphones fr/ta/en).

- **L'écran commun est composé à 1 920 × 1 080 et mis à l'échelle du projecteur**
  (`EcranCommun` → `.tu-stage-cadre` + `.tu-stage--projete`, `useEchelleScene('contenir')`),
  comme l'aperçu de la régie (`useEchelleScene('largeur')`). Bandes beiges si le format n'est pas
  16:9. Ne plus écrire de règle « petit projecteur » (`@container tu-stage (width < …)`) : la scène
  fait toujours 120 rem. Ce qui est en position fixe dans la scène (fête, interlude, passe finale)
  s'y rapporte ; les confettis tombent de `--tu-stage-height`, plus de `vw`/`vh`.
- Un nom d'équipe ou un prénom trop long se réduit **lui seul** (`useTenirEnLargeur`, jusqu'à
  60 %, puis points de suspension) : scène Équipes, fin du quiz, classement, podium, photos.
  Le nom et l'effectif d'une carte d'équipe restent sur une ligne.
- Agrandis pour la salle : QR de l'accueil (`--tu-stage-qr`, 44 rem), chronos de jeu
  (`--tu-stage-chrono`, 10 rem, réduits avec leur bloc), prénoms des duels, programme (les lignes
  se partagent la hauteur), cartes de fin du quiz (la grille de la scène Équipes), thèmes de la
  Surenchère (centrés), décor des explications (`--tu-expl-echelle`, 1,4 à 0,8, mesuré par
  l'écran ; la phrase ne se réduit qu'en dessous de 1). Photos en 2 × 2, 3 × 2 ou 4 × 2. Chrono et verdict de la Surenchère sous
  le sujet, au milieu.
- Quiz : tant qu'aucune réponse n'est affichée, la question seule en grand
  (`--tu-question-echelle`), sans les cases vides ; les cases arrivent avec la réponse A.
- « Activer le son » : dans la marge du bas, au milieu, il ne couvre plus rien (il masquait le
  chrono de la Surenchère et le « Merci » du podium). Sur un verdict plein écran, le nom du coin
  passe en blanc.
- Téléphone : espaces insécables avant `! ? : ;` et dans les guillemets de `messages/fr.json` ;
  survols des boutons sous `@media (hover: hover)` (au doigt, le bouton suivant paraissait
  enfoncé) ; « la première question arrive » avant la première ; fond beige sur `<html>` ;
  la langue d'un joueur déjà arrivé vient de sa fiche (`etat.joueur.langue`), plus seulement du
  cookie.
- `e2e/ecran-equipes.spec.ts` vérifie aussi la scène entière dans la fenêtre à 1 280 × 720 et
  1 024 × 768.
- Inventaire refait **en ligne** le 2026-10-27 (compte d'animateur et soirée jetables, créés par
  le rôle de service puis supprimés), puis sept retouches : chrono du quiz en grand
  (`.tu-stage-quiz__chrono`, 5xl) ; ordre de passage en lignes équilibrées ; nom d'équipe du verdict
  d'un thème joué d'un bloc, sans césure ; sur la page Instagram, l'invitation garde le beige sous
  elle (les ronds passent derrière) ; une **clôture trouvée au chargement** s'affiche formée, sans
  rejouer sa cinématique (`data-d-emblee` sur la scène, posé par `Salle.tsx` tant que la scène n'a
  pas changé) ; au téléphone, le nom d'équipe garde ses mots et les points passent dessous s'il le
  faut ; en mode jetons, les réponses passent à la ligne par mots entiers (plus de césure).
- Pour l'inventaire en local, arrêter tout serveur resté sur `:3100` : Playwright le réutilise
  (`reuseExistingServer`), et les captures montrent alors l'ancien build.

## Conventions posées le 2026-10-30 (régie sur tablette)

L'inventaire (`e2e/inventaire.spec.ts`) capture aussi la régie : le pilotage à chaque état en
portable (1 440 × 900), tablette (1 024 × 768) et tablette en portrait (768 × 1 024), ses autres
pages (Salle avec fiche et recherche, préparation, scores, photos, compte, connexion) et le
back-office.

- En-tête de la régie et du back-office sur **une rangée** : compte, langue, back-office et
  déconnexion sont dans « Menu » (`src/regie/MenuCompte.tsx`, un `<details>` refermé au changement
  de page et au toucher dehors), toujours au bout de la rangée.
- Pilotage : le panneau du jeu vient **d'abord dans la page** (`.tu-regie-pilot__jeu`) ; la grille
  le range à droite, et sur une colonne (portrait) ses touches passent avant l'aperçu et le
  programme. Les prénoms de l'équipe qui joue viennent sous les touches. Touches à
  `--tu-regie-touche` (1,25 × la cible tactile). Mesuré : la dernière touche tient dans l'écran
  aux trois tailles (Points communs, quiz, Mime).
- Une touche **inactive** du pilotage est un contour pointillé sans fond, texte estompé : un pavé
  plein atténué passait pour plus important qu'une touche active en contour.
- `tests/rls.test.ts` (« accepte un code ouvert ») ajoute « Nouvelle » à `FETE24` sans la retirer :
  il échoue au second passage sur la même base locale (prénoms uniques). `pnpm db:reset` avant ;
  la CI part d'une base neuve.
- Suite du relevé (même jour). Back-office : les textes d'un contenu sont des `TextField multiline`
  (un `<textarea>` qui suit son texte, `field-sizing: content` ; Entrée n'y ajoute aucun saut),
  chacun en pleine largeur, les quatre réponses du quiz deux par deux. Pilotage : programme
  numéroté comme à la préparation, avec le mode d'un quiz une fois lancé ; mises des jetons sur
  une grille par équipe, selon la place du panneau (requête de conteneur à 28 rem), un nom long
  coupé ; à la Surenchère, « Touche d'abord l'équipe du champion » tant que « Tenu » et « Raté »
  sont grisés.
- Et ensuite : à la Salle, une carte garde sa hauteur (fiche ouverte sans allonger ses voisines),
  « Renommer » et « Bloquer le nom » côte à côte. À la préparation, ↑ ↓ « Retirer » en face du
  titre du jeu et chaque passage sur une ligne avec son menu (`--tu-regie-passage-nom`). Capitaines
  du mode jetons alignés à gauche. Pilotage hors jeu : « À l'écran : <scène> ». Mes événements :
  une soirée passée jamais clôturée dit « non clôturée ».
- **Clôture de la soirée** (tranché le 2026-10-30 : un bouton à la régie). Jusque-là, rien ne
  passait une soirée à `termine`. Page Scores, section « Clôture de la soirée » après l'export
  (`src/regie/ClotureSoiree.tsx`, confirmé en deux appuis) : `cloturerSoiree` pose `statut`
  `termine` et `termine_le`, `rouvrirSoiree` remet `en_cours` (clôture faite par erreur) ; les
  deux envoient le signal `relire` (`signalerSalle`). La base refusait déjà arrivées et invités
  ajoutés d'une soirée `termine` ; le téléphone affiche « La partie est terminée ». Le pilotage
  reste ouvert. `e2e/cloture.spec.ts`.
- Fuseau : `timeZone: 'Europe/Paris'` dans la configuration de next-intl (`src/i18n/request.ts`),
  donc pour toute heure formatée, serveur et navigateur (journal des points, photos reçues,
  clôture). Avant, l'heure du journal sortait en UTC en ligne.
- Écran commun, retouches du même jour (inventaire relu) :
  - **Présentation d'un jeu** : règle et nom du jeu en un bloc centré (`.tu-stage-intro`,
    `justify-content: safe center`), nom en `--tu-stage-titre-jeu` ; l'ordre de passage en
    pastilles numérotées à la couleur des équipes (`OrdreTire`, `data-testid="ordre-intro"` sur
    la liste).
  - **Programme** : au-delà de quatre jeux, deux colonnes lues de haut en bas
    (`--tu-programme-n` = nombre de rangées) ; chaque jeu sur une carte, coche verte sur un jeu joué.
  - **Podium** : titre masqué (lu par les lecteurs d'écran), marches et médailles agrandies ; les
    équipes après la 3e sur une ligne dessous (`data-testid="podium-suite"`). Elle et le « Merci »
    sont devant la fête (`z-index: 3`).
  - **Jetons** : texte des mises en 2xl, pastilles de 15 rem au moins.
  - **Carrousel** (`.tu-stage-membres--carrousel`) : la page remplit la carte, le prénom grandit
    avec son rang (2 rem au moins), colonnes à la largeur de leurs prénoms.
  - **Avant un duel** : le nom du duel en grand, puis deux places où défilent **les prénoms de
    toute la salle** (`Mystere`, 250 ms par pas, décalées d'une demi-salle). Jamais les seuls
    tirés : rien ne fuite avant « Présenter ». « ? » fixe au premier rendu et sous
    `prefers-reduced-motion`. Un e2e qui vérifie qu'un prénom n'est pas à l'écran avant
    « Présenter » doit exclure `.tu-stage-duel__mystere`.

## Conventions posées le 2026-10-31 (charge du quiz)

Essai en ligne à 100 téléphones (soirée, compte et questions jetables, supprimés après) : les deux
quiz tiennent sans erreur, mais l'écran suivait la régie à ~1 s et les relectures montaient à 6 s
au lancement d'un quiz. Goulot : le processeur de la base, chaque touche de régie déclenchant
100 relectures simultanées.

- **Une relecture de téléphone ne calcule que ce qui concerne ce joueur.** `quiz_du_joueur` passe
  par `quiz_elimination(manche, joueur)` (mêmes règles que `quiz_joueurs`, qui reste la référence
  de l'écran, de la régie et de la validation) ; `etat_joueur` somme les points de la seule équipe
  du joueur au lieu de joindre la vue `classement` (agrégée sur toute la base). Migration
  `20261031090000`. Mesuré dans Postgres à 150 joueurs : l'élimination de tous passe de 542 à 22 ms.
- Ne jamais appeler, dans une fonction relue par chaque téléphone, une fonction qui parcourt tous
  les joueurs de la soirée : le coût d'une rafale devient quadratique.
- Sur le poste, une rafale de 150 relectures reste lente (la machine sature avant la base) : pour
  juger la charge, mesurer dans Postgres (`docker exec supabase_db_teamup psql …`) ou en ligne.

## Conventions posées au lot 14 (inscription en amont, formation des équipes)

Tranché le 2026-11-01, après la panne d'ABXNJK (deux équipes supprimées en soirée : leurs passages
de Points communs et de Mime restaient sans équipe, le tirage échouait sans rien dire, puis régie
et écran restaient blancs). Les invités **s'inscrivent sans équipe** ; la **régie forme les
équipes** à la Salle ; un **capitaine volontaire** par équipe donne **son nom** à l'équipe ; les
contenus de Points communs et du Mime sont **tirés au hasard dans une réserve**.

- **Écarts assumés** : au lot 5 et au cahier des charges (plus d'équipe donnée à l'arrivée dans
  une soirée sans équipe) ; au lot 11 (le groupe est gardé sur l'inscrit, `joueurs.groupe_id`,
  **jusqu'au premier jeu commencé**, puis effacé par le déclencheur `manches_oublier_inscription`,
  avec `nom_propose`). Une soirée qui a déjà ses équipes garde le comportement du lot 5.
- La création d'une soirée ne crée plus d'équipes : `evenements.equipes_prevues` (2 à 8) sert à la
  durée prévue et à la valeur proposée à la formation. La préparation ne gère plus les équipes.
- Points communs et Mime : `manches.options.reserve` (identifiants de contenus, taille au choix de
  l'animateur, 24 au plus). Pas de passages avant la formation (la régie dit « Formez d'abord les
  équipes »). Une manche préparée avant le lot 14 prend ses contenus pour réserve.
- Calcul pur dans `packages/game/src/formation.ts` (`formerEquipes`, `tirerContenus`), hasard du
  navigateur de la régie (`src/regie/FormationEquipes.tsx`), écriture d'un bloc par
  `former_equipes` (security definer + `anime()`, sous le verrou d'arrivée) : équipes, capitaines,
  noms, `equipes_groupes` recalculé, passages ; un inscrit arrivé entre-temps va dans la moins
  remplie. **Refaire** remplace tout, refusé (`PT409`) dès qu'un jeu a commencé ou qu'une photo
  ou un point existe (ils partiraient en cascade).
- Téléphone : « Je me propose » ouvre le nom d'équipe proposé (24 caractères, facultatif), puis,
  sans équipe, la page d'explication (`src/joueur/Explication.tsx` : règles des jeux du programme,
  `etat_joueur.programme`), puis l'attente ; `proposer_nom` (rôle de service) jusqu'à la formation.
- Garde-fous de la panne : supprimer une équipe supprime ses passages à venir de Points communs et
  du Mime (déclencheur `equipes_retirer_passages`) ; `ordreDesPassages` range en dernier un passage
  sans équipe ; le tirage affiche son échec ; un passage sans équipe se **passe** (« Passer ce
  passage », 0 point, retour à l'intro), l'écran affiche « Un instant… ».
- Écran : la scène « Équipes » avant la formation compte les inscrits (`EquipesAVenir`).
- Machine sur place et réconciliation : lots 15 et 16 (`docs/lots.md`), à planifier.

## Conventions posées le 2026-11-01 (langue du téléphone)

- Le joueur **change de langue à tout moment** : un sélecteur en face du logo
  (`src/joueur/ChoixLangueJoueur.tsx`, `outil` de `Cadre`), parmi les langues de la soirée,
  absent quand elle n'en a qu'une. Pendant l'arrivée, il paraît une fois la langue choisie.
- Drapeaux (2026-11-02, pour trouver d'un coup d'œil où changer la langue) : 🇫🇷 et 🇬🇧 devant
  « Français » et « English », dans ce sélecteur et sur les boutons de l'étape Langue ; **rien
  pour le tamoul** (parlé dans plusieurs pays, son écriture suffit). `DRAPEAUX` et
  `libelleLangue` dans `src/lib/langue-navigateur.ts`. Ce sont des émojis : un téléphone les
  dessine, Windows affiche « FR » et « GB » à la place.
- Joueur arrivé : `POST /api/partie/[code]/langue` → `changer_langue` (rôle de service, migration
  `20261101120000`) écrit `joueurs.langue`, puis le cookie et `router.refresh()`. La fiche fait
  foi (page `[code]`), donc ses contenus suivent et un autre navigateur garde la langue.

## Conventions posées le 2026-11-01 (carte Team Up!)

Tranché le 2026-11-01 : des **cartes Team Up! imprimées** portent **un seul QR code**
(`https://app.teamup-game.fr/soirees`, `apps/app/public/qr-carte.svg`, refait par
`node scripts/qr-carte.mjs`) qui liste **les soirées du jour** ; chacune sous un **titre public**
rédigé par l'animateur (jamais le nom du client) ; seulement les soirées **cochées**, **le jour
même** (heure de Paris), jusqu'à la clôture ; un appui mène **directement** à l'arrivée.

- **Écart assumé** : le code d'une soirée cochée est visible de qui a la carte, ce jour-là. La
  Salle permet de retirer un intrus. Non cochée (défaut), rien ne change.
- Base (migration `20261102090000`) : `evenements.carte_visible`, `evenements.titre_public`
  (1 à 60 caractères) ; `soirees_du_jour()` (rôle de service seul) ne sort que code, titre,
  langues, statut et programme. Cochée sans titre, la préparation enregistre « non visible ».
  Une soirée pas encore close reste listée **jusqu'à 6 h le lendemain** (migration
  `20261102100000`) : avant, elle disparaissait à minuit, en pleine fête.
- Préparation : section « Carte Team Up! » (`enregistrerCarte`), avec l'état en clair.
- Pages de la carte, **revues le 2026-11-02** sur le modèle de la carte imprimée, **concises :
  seulement l'utile** (demande de l'utilisateur : ni programme, ni statut, ni langues de la
  soirée, ni « 30 secondes », ni relance, ni décor en bas de page). Gabarit commun
  `src/carte/CadreCarte.tsx` : la langue en tête, puis **quatre onglets sur une ligne** (demandé :
  la barre « prenait trop de place »), comme la barre d'une app : un pictogramme et dessous un
  **libellé court** (« Ce soir », « Les jeux », « Comment jouer », « À propos » ; le titre entier
  est en tête de chaque page), largeur selon le libellé, `aria-current` ; tient dès 320 px en fr
  et en, 360 px en ta (sinon la barre défile) ; puis la page.
  - « Ce soir », `/soirees` (`Soirees.tsx`, lue à chaque visite) : l'accroche « Ce soir, on Team
    Up! » (`carte.accroche`, le logotype par `t.rich`, `<nom>`), le slogan en capitales, des
    confettis fixes (couleurs de la fête, jamais le corail) ; une carte par soirée, son titre et
    « Rejoindre » (« Je m'inscris » jusqu'au 2026-11-04 ; tient dans un écran de 360 × 640) ;
    puis « Ce qui vous attend » en trois cartes (équipes mélangées, grand écran, podium).
    **« Rejoindre » n'est que sur cet onglet.** Liste vide : une phrase, « J'ai un code » et « Actualiser ». Un téléphone déjà
    inscrit à une soirée (sa session `tu_j_<CODE>`) y lit « Retrouver ma partie » à la place.
  - « Les jeux », `/soirees/jeux` (`Jeux.tsx`) : les cinq jeux, chacun avec le pictogramme et la
    teinte de la page Les jeux de la vitrine et sa règle en une phrase (`ecran.regles.*`). Même
    forme que « Ce qui vous attend » : `ListeIllustree.tsx`, par `ListeJeux.tsx` (qui donne aussi
    un pictogramme aux deux duels). **« Voir la vidéo »** (toute la carte se
    touche) ouvre `VideoJeu.tsx` : l'**explication animée de l'écran commun** (lot 12), rejouée sur
    le téléphone dans un `<dialog>` modal (Échap ou ✕ referme). Le décor de chaque carte
    (`VisuelCarte`), à sa taille d'écran, est réduit dans un cadre 16:9 (`useEchelleScene`, comme
    l'aperçu de la régie) et agrandi jusqu'à toucher un bord (au plus × 2) ; la phrase passe
    **dessous, en sous-titre lisible**, dans la langue du téléphone ; barre d'avancement par carte ;
    Lecture, Pause (les animations du décor s'arrêtent aussi), Revoir. Horloge locale, rien en
    base. Le Quiz montre son script de base (croix).
  - « Comment jouer », `/soirees/comment-jouer` (`CommentJouer.tsx`) : « Comment jouer », la
    soirée en quatre pastilles aux couleurs d'équipe 1, 3, 4 et 6, de l'inscription au podium.
  - « À propos », `/soirees/qui-sommes-nous` (`QuiSommesNous.tsx`) : « Qui sommes-nous », l'idée
    née en famille et ce qu'on y fait (textes de la **vidéo de présentation**), **une équipe de
    cinq sur le projet depuis début 2026** (aucun nom : l'utilisateur a fait retirer « Mino, à
    l'origine du projet »), Instagram, puis « Demander un devis » vers
    `teamup-game.fr/devis?via=carte` (provenance « carte » dans l'e-mail de l'équipe).
  - Page de contrôle sans base : `/kit-ui/soirees?etat=une|deux|vide`, `&page=jeux|comment|nous`.
- « Rejoindre » → `/<CODE>?carte=1` : l'arrivée saute l'étape Langue si celle choisie sur la
  carte est une langue de la soirée (`langueDejaChoisie`).
- **Mêmes repères par toutes les entrées** (revue du 2026-11-02 : QR de l'écran, carte et flyer,
  lien ou code tapé, page Rejoindre de la vitrine ; toutes mènent à la même arrivée) :
  - la page d'explication de l'inscription présente les jeux de la soirée avec `ListeJeux`
    (pictogramme, règle, vidéo), comme l'onglet Les jeux : un invité venu par le QR de l'écran
    voit la même chose qu'un invité venu par la carte ;
  - l'écran du code (`/`, et un code inconnu) a le sélecteur de langue de la carte (les trois) ;
  - l'adresse du flyer mal tapée (« Soirées », « soirée » : `estAdresseCarte`, `src/carte/liens.ts`)
    mène à la carte, au lieu de « Ce code n'ouvre aucune partie » ;
  - la vitrine nomme `via=carte` dans l'e-mail de devis (« carte Team Up! »).
- Textes : espace `carte` et `regie.preparation.carte` ; le tamoul est à faire relire.

## Conventions posées le 2026-11-02 (audit du jeu)

- **Un jeu quitté par une scène libre** (les scores en plein jeu, avant « Terminer la manche »)
  se reprend par « Présenter ». `commencer` garde le mode du quiz fixé au lancement (jetons de
  départ compris, sans recontrôler les capitaines) ; toutes ses questions jouées, il revient aux
  survivants. Un jeu dont tout est joué (`mancheATerminer`, quiz validé compris) ne propose plus
  que « Terminer la manche ». Avant, « Commencer » était refusé (jeu jamais coché au programme,
  points d'un quiz perdus) ou un quiz changeait de mode. `e2e/scenarios-regie.spec.ts`, scénario 4.
- Régie : les survivants d'un quiz validé se lisent dans `manches.options.survivants` (la saisie
  à la croix ne survit pas à un rechargement).
- Préparation : une alerte compte les questions et thèmes sans contenu (Quiz, Surenchère, Photo
  challenge) ; sans elle, on ne le découvrait qu'en soirée, sur l'écran vide.

## Conventions posées le 2026-11-04 (wording de la partie)

Tranché le 2026-11-04 après la revue de tout ce que lit l'invité (téléphone, carte `/soirees`,
écran commun, explications animées, qui sous-titrent aussi les vidéos des jeux) : **« vous »
partout**, **tournures neutres** quand c'est naturel, **plus de peps façon jeu télé**, **texte
seulement** (aucun comportement changé). Régie et back-office hors de cette revue.

- **« Vous »** partout, explications comprises (le téléphone mélangeait « tu » et « vous », l'écran
  tutoyait). Le tamoul passe au registre poli (உங்கள், impératifs en -ுங்கள்) ; les boutons gardent
  la forme courte de l'interface (« சேர் », « சேமி »).
- **Neutre, jamais de point médian** : « Hors jeu ! », « la tête de file », « la personne
  suivante », « toutes et tous ». Sinon le masculin ; les rôles restent au masculin (capitaine,
  animateur, champion, joueurs).
- **Une phrase reste vraie quels que soient le programme et le mode du quiz** : la règle du quiz
  ne promet plus l'élimination (fausse en mode jetons, choisi après la présentation) ; le
  capitaine envoie les photos et mise les jetons « selon les jeux » ; le groupe « s'efface dès le
  premier jeu » (lot 14).
- **Un mot par chose** : « partie » (ce qu'on rejoint, complète ou terminée) et « soirée » (le
  moment) ; « Rejoindre » pour entrer, par le QR, le code ou la carte ; « grand écran » sur le
  téléphone ; « jeux », plus « défis » ; « Comment jouer », seul titre ; verdicts « Hors jeu ! »,
  « Raté ! », « Pari tenu ! » et « Pari raté ! » ; « Les yeux sur le grand écran ! » pour renvoyer à
  l'écran ; « miser » réservé aux jetons du quiz (à la Surenchère, on « promet ») ; une seule
  erreur, « Ça n'a pas marché : réessayez. ».
- Arrivée : « Continuer » (prénom), « Valider » (nom proposé), « C'est parti » gardé pour le
  dernier bouton (explication) ; « Envie d'être capitaine ? », « Un nom pour votre équipe ? » ;
  attente : « Bienvenue, {prenom} ! ».
- Inchangés exprès : noms des jeux (« Attrape l'objet » compris), « Loading… », accroche et slogan
  de la carte, textes « Qui sommes-nous » (sauf `nousSuite`).
- L'anglais suit le même sens et le même ton. Le tamoul reste un premier jet, à faire relire.

## Conventions posées le 2026-11-04 (prénoms à l'accueil, dévoilement des équipes)

Tranché le 2026-11-04 : la page du QR code fait **défiler les prénoms** des joueurs déjà arrivés
(deux bandeaux en sens opposés) et **salue chaque arrivée** (« Bienvenue, Camille ! ») ; les
équipes formées se **dévoilent** par une touche du pilotage, sur le roulement de tambour, **en
machine à sous** (revu le même jour : un premier tourbillon de prénoms a été jugé pas assez
« stylé »), avec les couleurs d'équipe et des cartes vivantes.

- `etat_ecran.prenoms` (migration `20261104090000`) : tous les joueurs de la soirée, équipe ou
  non, par ordre d'arrivée. Sans la migration, ni bandeau ni message : le client tient.
- Bandeau (`src/ecran/BandeauPrenoms.tsx`, logique pure `src/lib/bandeau.ts`) : deux rangées, un
  prénom sur deux, 4 rem/s, mouvement image par image (`requestAnimationFrame`, aucun rendu
  React). Une rangée qui tient reste centrée ; une rangée qui déborde est doublée et boucle. Un
  nouvel arrivé s'ouvre au bout de sa rangée, en sauge. Sous `prefers-reduced-motion`, rien ne
  bouge, les plus récents d'abord.
- Message d'accueil : sous le compte des joueurs, place réservée (deux lignes), largeur
  indépendante de son texte (`contain: inline-size`) : des prénoms longs poussaient sinon le QR
  hors de la scène. Seulement les arrivées vues par l'écran (`useArrivees`), avec le son d'arrivée
  existant ; au-delà de trois prénoms, « et N autres ».
- Dévoilement : **former (ou refaire) les équipes à la Salle le lance aussitôt à l'écran**
  (`src/regie/devoilerEquipes.ts` : relit l'état, puis la même écriture que la touche ; revu le
  2026-11-04, il avait formé les équipes sans rien voir, la touche seule ne suffisait pas). La touche
  « Dévoiler les équipes » du pilotage le rejoue ; visible dès que les équipes existent, **hors du
  groupe des scènes** (le bouton « Équipes » doit y rester seul de son nom). Étape `formation` de
  la scène Équipes, chrono de la salle sur 5 s : la cymbale du roulement tombe quand tout est posé.
  Aucune migration.
- Écran (`EquipesDevoilees` et `Equipes` dans `Scenes.tsx`, minutage pur `src/lib/devoilement.ts`,
  styles `stage.css`) : la grille, remontée au départ (clé : l'instant), première page tenue.
  Chaque carte fait tourner une bande floue de prénoms de la salle par colonne (`Rouleaux`, tirée
  par `aleaDepuis`) ; les cartes s'arrêtent l'une après l'autre de 2,2 à 4,2 s (un `tic` à chaque
  arrêt), flashent à leur couleur, leurs membres tombent un à un (`tu-clac`, à la couleur de
  l'équipe puis en marine, 600 ms au plus par carte) et leur compteur monte (`CompteurAnime`, vide
  tant que la carte tourne) ; confettis à 5 s. Tout est en CSS, délais comptés **depuis le
  départ** ; après la première image peinte, ces animations sont **recalées sur l'heure de la
  base** (Web Animations, `startTime`) : une scène lourde (8 cartes de rouleaux) partait avec
  presque une seconde de retard sur le roulement. La grille quitte le mode « machine » à 6 s.
- Son : `sonsPour` lance le `roulement` à un **nouveau départ** de l'étape `formation`
  (`Instant.chronoDepartMs`) ; revenir sur la scène ensuite ne le relance pas.
- e2e : `accueil-prenoms.spec.ts`, `devoilement.spec.ts`. Une capture en pleine définition
  (5 040 px de large) bloque la page 1,6 à 3 s : pour juger une animation, mesurer dans la page.

## Conventions posées le 2026-11-08 (Surenchère en mode téléphones)

Tranché le 2026-11-08 : un second mode de la Surenchère, **téléphones**. Pendant le chrono, le
**capitaine** de chaque équipe tape **le plus de mots possible** sur le sujet, **toutes les équipes
en même temps** ; **pas de pari** ; l'écran ne montre que le **nombre** de mots pendant le chrono,
puis **tous les mots d'un coup** à la fin ; l'animateur raye les hors-sujet ; **podium du thème
+100 / +60 / +30**. Le mode se choisit **au lancement** : « à la voix » (spec v3) reste.

- **Écart assumé à la spec v3** (« deux principes ») : comme le mode jetons, le téléphone du
  capitaine sert à jouer, un par équipe. Pas de déblocage par la régie (contrairement aux jetons).
- Logique pure (`packages/game/src/surenchere.ts`) : `podiumDesMots` (ex aequo : mêmes points, rang
  suivant sauté ; 0 mot validé : ni rang ni point), `cleMot` (la même forme que `cle_prenom`),
  40 caractères et 60 mots au plus. Machine : étape `podium`, action `classer` ; le résultat du
  passage garde `{ mode: 'telephones', comptes, rangs, points }`.
- Base (migrations `20261108090000`, puis `20261109090000` qui ferme `chrono_mots_ouvert` à anon) :
  `mots_surenchere` (unique par passage, équipe et clé), lue
  par l'animateur, écrite **uniquement** par `ajouter_mot` et `retirer_mot` (rôle de service ;
  refus : session inconnue, chrono fermé à l'heure de la base + 1 s, pas capitaine, mot invalide,
  60 mots, doublon) et `refuser_mot` (session de l'animateur ; refusé une fois le thème classé).
  Un mot rayé **pendant le chrono** est `masque` : il ne sort jamais vers l'écran ; rayé après, il
  s'affiche barré.
- `etat_joueur.surenchere` (`surenchere_du_joueur`) : le sujet dans la langue du joueur aux étapes
  `sujet`, `chrono` et `podium` (l'écran le montre alors à toute la salle), les mots de **son
  équipe seulement**, son rang et ses points au podium. `etat_ecran.passage.mots` : `valides`
  toujours ; `liste` à l'écran une fois le chrono écoulé (+ 1 s) ou le thème classé, sans les mots
  masqués ; à la régie toujours. `secret_visible` montre aussi le sujet au podium.
- Le mode vit dans `manches.options.mode` (`voix` | `telephones`), posé par « Commencer » ; une
  manche lancée sans mode est à la voix. Chrono : `options.chrono_telephones_s` (préparation,
  60 s par défaut) ; celui de la voix reste `chrono_s`.
- Temps réel : chaque mot passe par `POST /api/partie/[code]/mot` (ajouter ou retirer), puis le
  serveur envoie `mises` (écran et régie seulement). Aucune touche ne marque la fin du chrono :
  `useEtatSalle` relit 1,3 s après (`relectureDesMots`, `src/lib/mots.ts`).
- Téléphone (`src/joueur/SurenchereMots.tsx`) : champ et « Ajouter » (Entrée envoie, le clavier
  reste ouvert), file d'envoi qui réessaie toutes les 1,5 s tant que le chrono court ; doublon et
  limite vérifiés aussi sur place ; les mots partis trop tard sont annoncés.
- Écran (`src/ecran/SurenchereTelephones.tsx`) : le sujet et « Capitaines, à vos téléphones ! » ;
  puis chrono et compteurs ; à la fin, une carte de mots par équipe sur la grille de la scène
  Équipes (`--tu-mots-echelle`, `useAjusterTexte`) ; au podium, médailles et fête, les cartes à
  leur place. Un thème joué dit « En tête : … » dans la grille des thèmes.
- Régie : « Commencer la Surenchère à la voix » (accent) et « Mode téléphones » (grisé sans un
  capitaine par équipe), avec la liste des capitaines (`CapitainesAuTelephone`, commune avec les
  jetons) ; `PanneauMots` : les mots en étiquettes à toucher pour rayer, « Valider le classement »
  (confirmé), « Retour aux thèmes ».
- Explication : script `enchere2-telephones` (45 s, cinq cartes), étape `explication-telephones`,
  touches « Expliquer (voix) » et « Expliquer (téléphones) ». Son : `reussite` au podium.
- La règle de la présentation (et de la carte) vaut pour les deux modes, le mode ne se choisissant
  qu'ensuite : « Un sujet, un chrono : quelle équipe en citera le plus ? » (2026-11-09, à la place
  de « Un champion par équipe… Tenez votre pari ! »).
- Cartes de mots : la taille de départ suit la plus longue liste (`4xl` jusqu'à 8 mots, `3xl`
  jusqu'à 20, `2xl` au-delà), puis se réduit jusqu'à tenir.
- Tests : `packages/game` (podium, clé, machine), `tests/pilotage-etapes.test.ts`,
  `tests/mots.test.ts`, `tests/surenchere-mots.test.ts` (base : refus, fuites, masquage),
  `e2e/surenchere-telephones.spec.ts` (parcours complet, 8 équipes de 25 mots en 1 920 × 1 080).

## Conventions posées le 2026-11-09 (Surenchère à l'épreuve)

`e2e/surenchere-casse.spec.ts`, trois tests : la charge et le temps de réponse à l'image, les
scénarios de casse, l'heure du téléphone.

- **Mesure « à l'image »** : `noterLesImages` pose dans la page un `MutationObserver` qui note
  l'instant de l'image d'animation suivante à chaque changement (comptes par équipe, scène, listes,
  mots confirmés). Le délai d'un mot se compte de son départ à cette image, sur l'écran, la régie,
  le téléphone du capitaine et celui d'un coéquipier ; plus les touches de régie et la fin du
  chrono jusqu'aux mots. Rapport en console, en annotations et en `latences.json`. Visé : 90e
  centile sous 1 s (écran, régie, capitaine), coéquipier sous 5,5 s (relecture de 4 s, voulu),
  mots à l'écran moins de 2,3 s après la fin du chrono (1 s de grâce, relecture à 1,3 s).
  **Tranché le 2026-12-14 : un dépassement n'échoue plus, il s'annonce en avertissement dans la
  CI** ; seul un vrai plantage fait échouer ce test (mot jamais paru, envoi refusé, points faux,
  scène absente). Les seuils de `partie.spec.ts` et `quiz.spec.ts` restent exigés.
  `RELECTEURS=0` retire les 40 relectures de fond (40 en CI).
- **Sur ce poste, la mesure de charge ne fait pas foi** : i5-6300U (2 cœurs), Docker à 2 CPU et
  3 Go. Avec les navigateurs du test, un mot répond en 0,9 s (médiane) et paraît à l'écran en
  1,0 s (médiane, 1,8 s au 90e centile, 2026-11-09) ; sans navigateur, à la même charge (8
  capitaines, écran et régie relisant sans arrêt, 40 relectures), il répond en 0,39 s (médiane,
  0,88 s au 90e centile). L'accès à Docker s'y arrête aussi parfois **10 s** (rien n'arrive à Kong,
  pour aucun client) : ce qui ne mesure rien attend jusqu'à 20 s dans ce fichier.
- Coût mesuré dans Postgres (8 équipes, 49 joueurs, 96 mots, sans charge) : `etat_ecran` 55 à 97 ms
  à froid, ~18 ms à chaud, dont deux tiers dans `anime()` (la RLS, appelée 326 fois par lecture,
  une par ligne) ; `etat_joueur` et `pouls_joueur` 5 à 11 ms ; `ajouter_mot` ~12 ms. Piste non
  traitée, à trancher : une politique qui ne rappelle pas `anime()` à chaque ligne.
- Corrigé en chemin : le décalage d'horloge du téléphone se mesure aussi sur l'état de la
  Surenchère (`useEtatJoueur`) ; un mot porte son thème (`passage`) et le serveur le refuse si ce
  n'est plus le thème en cours (`motSurenchere`) ; « Valider le classement » relit l'état avant de
  calculer le podium, en gardant la version vue par l'animateur ; `signalerSalle` abandonne après
  2 s et part en même temps que la relecture du capitaine.
- Playwright : `getByRole('button', { name: 'Dévoiler' })` trouve aussi « Dévoiler les équipes »
  (nom comparé par sous-chaîne) : `exact: true`.

## Conventions posées le 2026-11-11 (logo du partenaire)

Tranché le 2026-11-11 : une soirée peut porter le **logo d'un partenaire**, déposé **à la
préparation** (un par soirée), montré **en haut à gauche de l'écran commun** sur toutes les
scènes ; le `@teamup_officiel` descend alors **en bas à gauche**. Sans partenaire, rien ne change.

- **Écart assumé à la charte** : un logo tiers à l'écran, avec ses couleurs. Écran commun et son
  aperçu dans la régie seulement : ni téléphones, ni carte, ni vitrine. Sans rapport avec
  `logo_initiales` et `logo_titre` (2026-10-18), toujours vides.
- « Calibré » sur la marque Team Up! : même boîte (`.tu-logo-partenaire` : hauteur
  `--tu-picto-coin`, largeur au plus `--tu-stage-marque`), même retrait du haut et du bord. Un
  logo carré a la hauteur du pictogramme, un logo large est borné en largeur.
- Le navigateur de l'animateur prépare le fichier (`src/regie/preparerLogo.ts`, règles pures et
  testées dans `src/lib/logo.ts`) : PNG, WebP ou SVG en entrée, **jamais de JPEG** ; marges
  transparentes rognées, réduit à 1 344 × 352 au plus (quatre fois la boîte), converti en PNG.
  Un fichier avec fond ou trop petit est signalé, pas refusé. Rien ne part avant « Enregistrer ».
- Base (migration `20261111090000`) : `evenements.logo_partenaire` (chemin
  `<soirée>/<uuid>.png`, contrainte de forme) et bucket **public** `logos` (512 Ko, PNG seul).
  Public parce qu'une URL signée d'une heure ne tient pas une soirée ; un uuid neuf à chaque
  dépôt, donc aucun cache ne ressert l'ancien. Lister, déposer, retirer : l'animateur de la
  soirée (`anime()`). `etat_ecran.evenement.logo_partenaire` ; le client tient sans la migration.
- Dépôt et retrait : `POST` et `DELETE /regie/[code]/logo`, **sous la session de l'animateur**.
  Le serveur revérifie les octets PNG, les dimensions et le poids, retire l'ancien fichier, puis
  `signalerSalle` : l'écran suit sans recharger. `evenementDeLaRegie` ne lit pas la colonne (les
  pages de la régie ne doivent pas dépendre de la migration) : lecture à part.
- Écran (`Salle.tsx`, `brand.css`) : `tu-stage--partenaire` sur la scène. Le haut devient un
  bandeau des deux logos, et **une scène commence dessous par défaut** (`--tu-stage-bandeau`) :
  les titres alignés à gauche passaient sous le logo. Exceptions listées dans `brand.css`, pour
  les scènes dont le haut est centré entre les marques (présentation, explication, Points
  communs, Mime, podium, pages centrées). Une scène ajoutée plus tard est donc à l'abri ; ne
  l'ajouter aux exceptions que si son haut est centré. QR de l'accueil :
  `--tu-stage-qr-partenaire`.
- Sur un verdict plein écran, le logo garde une plaque beige (ses couleurs ne sont pas les
  nôtres : on ne peut pas le passer en blanc comme la marque).
- Inventaire : `INVENTAIRE_LOGO=<fichier.png>` dépose un logo sur la soirée, `INVENTAIRE_ECRAN=1`
  ne capture que l'écran en 1 920 (cinq minutes au lieu de vingt).
- Tests : `tests/logo.test.ts`, `tests/logo-partenaire.test.ts` (policies, bucket, contrainte ;
  `tests/png.ts` fabrique un vrai PNG), `e2e/logo-partenaire.spec.ts`.
- `pnpm db:types` : la sortie du CLI n'a plus la mise en forme du dépôt, et Prettier ignore ce
  fichier. Le remettre en forme avec `pnpm exec prettier --ignore-path ./aucun --write` sur
  `apps/app/src/types/base.ts`, puis vérifier `git diff --stat` (trois lignes pour une colonne).

## Conventions posées le 2026-11-15 (messages sur le grand écran)

Tranché le 2026-11-14 : tout joueur qui a un téléphone écrit un **message court** qui paraît
**aussitôt** sur l'écran commun, dans une **bulle temporaire** (prénom + message), **sur toutes
les scènes** ; **pas de validation préalable**, la régie **retire** après coup et peut **fermer les
envois** ; la régie écrit aussi, sous **« Team Up! »**.

- **Écart assumé à la spec v3** (« deux principes ») : un usage du téléphone hors jeu, comme le
  renommage d'équipe. Un invité sans téléphone n'a pas d'écran, donc pas d'envoi.
- Base (migration `20261115090000`) : `messages_salle` (prénom et équipe figés à l'envoi, `regie`,
  `retire`), lue par l'animateur seulement, **aucune écriture directe**. `envoyer_message` (rôle de
  service ; refus : session inconnue, partie terminée `PT409`, envois fermés `PT403`, texte invalide,
  **un message toutes les 20 s par joueur** `PT429` « trop tôt:<s> »), `envoyer_message_regie` et
  `retirer_message` (security definer + `anime()`), `regler_messages` (comme `regler_son` : ne
  touche pas à `maj_le`). Texte : une ligne, 1 à 100 caractères (un émoji en vaut un),
  `nettoyer_message` en base et `nettoyerMessage` (`src/lib/messages.ts`) côté client.
- `etat_ecran.messages` (`messages_ecran`) : à l'écran, les 20 derniers des deux dernières minutes
  non retirés ; à la régie, les 30 derniers, retirés compris. `etat_ecran.messages_ouverts`,
  `etat_joueur.evenement.messages_ouverts` (le bouton du téléphone). Le client tient sans la
  migration : ni bulle, ni bouton, ni panneau.
- Temps réel : `POST /api/partie/[code]/message`, puis le signal **`mises`** (écran et régie
  seulement) ; la régie écrit sous sa session, puis le signal `relire`.
- Écran (`src/ecran/Bulles.tsx`, `bulles.css`) : **3 bulles au plus**, en bas à droite, **8 s**
  chacune, file d'attente, abandon au-delà de **60 s** d'attente (`planDesBulles`, pur et testé).
  Planning à l'heure de la base : deux écrans montrent les mêmes bulles, un rechargement retombe au
  même endroit. Rien au premier rendu (hydratation). Au-dessus de la fête (`--tu-z-bulles`), dans
  l'aperçu de la régie aussi. Pas de son. `SORTIE_BULLE_MS` = `--tu-dur-bulle-sortie`.
- Téléphone (`src/joueur/MessageEcran.tsx`) : un bouton bulle en face du logo, à côté de la langue
  (`.tu-player__outils`), qui ouvre un `<dialog>` ; « C'est à l'écran ! », puis le compte à rebours
  de la cadence. Entrée n'envoie pas (le champ multiligne la bloque) : « Envoyer ».
- Régie (`src/regie/PanneauMessages.tsx`, au pilotage sous le son) : envois ouverts ou fermés,
  message de Team Up!, derniers messages avec « Retirer » / « Remettre », **un appui, sans
  confirmation**.
- **Pendant le quiz** (scène `jeu` d'une manche `qcm2`), les bulles deviennent un **bandeau d'une
  ligne** dans la marge du bas, **une à la fois** (`BANDEAU_MAX`, même planning à l'heure de la
  base, une seule place), le texte trop long finissant par des points de suspension
  (`.tu-bulles--bandeau`). Tranché le 2026-11-15 : à 8 équipes, trois bulles cachaient la case D et
  les pastilles de la case B. Le bouton « Activer le son » passe dessus tant que le son n'est pas
  activé.
- Tests : `tests/messages-salle.test.ts` (base), `tests/messages-ecran.test.ts` (planning),
  `e2e/messages-ecran.spec.ts` ; `e2e/quiz-jetons.spec.ts` (8 équipes) vérifie qu'aucune case n'est
  couverte par un message.

## Conventions posées le 2026-11-15 (fin du quiz, relance d'un jeu)

Tranché le 2026-11-15, après le Bar à jeux du 14 : le quiz aux jetons s'y est fini sans que ses
points soient écrits (« Scores » touché avant « Valider les jetons restants », classement à zéro ;
aucune erreur dans les journaux, la validation n'est jamais partie). En modes **téléphone et
jetons**, « Fin des questions » **donne les points du même geste** ; un quiz qui n'a pas donné ses
points **ne se quitte pas** ; un jeu lancé se **reprend** (« Reprendre : … ») ; un jeu se
**relance depuis le début** d'une touche confirmée.

- Machine (`packages/game/src/pilotage/quiz.ts`) : `fin` accepte `survivants`, le compte de l'app,
  et va alors droit à `resultat` avec les points. Sans compte (mode croix), `fin` mène à
  `survivants`, saisie puis « Valider les survivants », comme avant.
- `survivantsComptes` (`src/lib/pilotage.ts`) : les survivants de la base au téléphone, les jetons
  restants aux jetons ; `null` à la croix **et quand l'état ne porte pas ce compte** (jamais de
  zéros validés par défaut : on retombe alors sur l'étape `survivants` et son bouton). La régie
  relit l'état avant d'écrire, comme pour le classement de la Surenchère.
- `quizEnSuspens` : `fin` (dernière réponse révélée, plus de question) ou `valider` (étape
  `survivants`). Dans ces deux états, scène libre, « Présenter » et « Dévoiler les équipes » sont
  refusés (`calculerEtape` rend `null`) et la régie dit quelle touche le quiz attend
  (`erreur.finirDAbord`, `erreur.validerDAbord`). Entre deux questions, les scores se montrent
  toujours. L'étape `survivants` reste atteinte par une dernière question annulée ou la reprise
  d'une manche d'avant ce changement.
- Reprise : une manche `en_cours` présentée à nouveau dit « Reprendre : <jeu> » (`reprendre`), plus
  « Commencer ». Les e2e qui passent un passage puis reprennent attendent ce libellé.
- Relance (migration `20261115100000`) : `recommencer_manche(p_manche, p_motif)`, security definer
  - `anime()`, une transaction. Les points du jeu sont **annulés par une ligne contraire par
    équipe** (le journal `scores` reste append-only ; une seconde relance n'annule rien deux fois),
    mises, réponses et mots de ses passages retirés, gagnantes des photos remises à faux (les photos
    restent), passages et manche de nouveau `a_venir`, `options` sans `mode`, `jetons`, `fin` ni
    `survivants` (le mode se rechoisit ; réglages de la préparation et `ordre_tire` gardés), pilotage
    ramené à la présentation du jeu. Refusé pour une manche annulée (`PT409`). Les envois de photos
    ne sont pas rouverts.
- Régie : « Recommencer ce jeu depuis le début » sous les touches d'un jeu lancé (présentation et
  jeu), « Recommencer » sur un jeu terminé dans le programme ; `BoutonConfirme`, deux appuis.
  Le motif de l'annulation vient de la régie, dans sa langue (`motifRelance`).
- Tests : `packages/game` (fin avec compte), `tests/pilotage-etapes.test.ts`,
  `tests/recommencer.test.ts` (base), `e2e/recommencer.spec.ts` ; `quiz-jetons`, `quiz` et le
  scénario 4 de `scenarios-regie` n'attendent plus de validation à part au téléphone ni aux jetons.
- Journaux en ligne : la régie écrit dans Supabase sans passer par Vercel. Ceux de Supabase se
  lisent par l'API de gestion (`…/analytics/endpoints/logs`, table `logs`, colonne `source`),
  environ un jour de conservation ; le contenu d'une touche n'y est pas.

## Conventions posées le 2026-11-15 (musique sous les chronos)

Tranché le 2026-11-15 : des **MP3 déposés au back-office** (une bibliothèque commune à toutes
les soirées) ; la préparation **coche plusieurs musiques** par Quiz et par Surenchère, qui
**tournent** d'une question ou d'un thème à l'autre ; elles jouent **pendant le chrono d'une
question du quiz et d'un thème de la Surenchère** (voix et téléphones) et **s'effacent pour le
tic-tac** des dix dernières secondes.

- Base (migration `20261116090000`) : table `musiques` (titre, chemin `<uuid>.mp3`, taille,
  `actif`), lue par tout animateur actif, écrite par un admin ; rien ne se supprime, on
  désactive. Bucket **privé** `musiques` (MP3 seul, 15 Mo) : un admin dépose, un animateur lit
  (URL signée). Retirer un fichier n'existe que pour défaire un dépôt dont la ligne a échoué.
- Back-office `/admin/musiques` (`src/admin/FormulaireMusique.tsx`, `BasculeMusique.tsx`) : le
  fichier part **du navigateur droit vers le stockage** (une fonction Vercel plafonne une requête
  à 4,5 Mo). `refusMusique` (`src/lib/musiques.ts`) contrôle titre, taille et en-tête MP3 avant
  l'envoi ; le bucket refuse de lui-même un autre type.
- Préparation : `options.musiques` (identifiants, `musiquesDe`) par `enregistrerMusiques`,
  seulement avant le lancement du jeu (une fois lancé, `enregistrer_etape` réécrit les options).
- Écran : `musiqueA` (`src/lib/sons.ts`, pure, testée) donne la musique du moment et l'heure où
  elle s'efface ; rotation `musiques[(passage.ordre - 1) % n]` parmi les cochées encore actives.
  Le premier battement (« 10 ») tombe quand il reste **moins de onze** secondes (`tempsRestant`
  arrondit par défaut) : la musique commence son fondu (`FONDU_MUSIQUE_MS`, 800 ms, celui du
  lecteur) d'autant avant. `useSons` lit les musiques du jeu présenté, les télécharge d'avance
  (`lecteur.charger`, gardées en MP3 dans un blob : un MP3 décodé pèserait dix fois plus, et le
  réseau peut tomber ensuite), puis suit `musiqueA` ; son minuteur se réarme s'il part trop tôt.
- Lecteur : `lecteur.musique(cle)` joue par un `<audio>` relié au contexte Web Audio (volume et
  coupure de la régie, effacée sous un bruitage comme l'ambiance) ; le journal note
  `musique:<id>` et `musique:-`.
- Tests : `tests/musiques.test.ts`, `tests/sons.test.ts`, `tests/musiques-base.test.ts` (droits,
  bucket), `e2e/musiques.spec.ts` (dépôt, choix, musique au chrono puis silence avant le premier
  battement). Fichier de test : `e2e/fichiers/la-440.mp3` (4 s, fait avec le ffmpeg du projet
  vidéo).
- À prévoir au lot 15 (réseau local) : la bibliothèque doit être recopiée sur la machine.

## Conventions posées le 2026-11-15 (Blind test)

Tranché le 2026-11-15 : un **sixième jeu**, le **Blind test** (l'objectif est d'enrichir la
bibliothèque de jeux : écart assumé à « 5 jeux et 2 duels ») ; le **capitaine** de chaque équipe a
un **buzzer** sur son téléphone ; l'équipe qui buzze a **7 s** pour répondre à voix haute, la régie
juge ; une mauvaise réponse **bloque l'équipe sur ce titre** et la musique ne reprend que **quand la
régie la relance** ; **+100** par titre trouvé, aucune pénalité (choix laissé à Claude).
**Revu le 2026-12-15 : tout joueur qui a une équipe buzze**, plus seulement le capitaine (voir
« buzzer pour tous »).

- Moteur : `blind` dans `SOCLE_GAMES` (60 s par titre pour la durée prévue), machine
  `packages/game/src/pilotage/blind.ts` (`pret` → `ecoute` → `buzz` → `revele`, ou `pause` après
  une mauvaise réponse, puis `relancer`), `positionExtraitMs`, script d'explication `blind`.
- Base (migrations `20261116100000`, seule pour l'énumération, et `20261116110000`) : ligne
  `blind` de `public.jeux`, `musiques.artiste` (facultatif ; la réponse est « titre — artiste »),
  `buzzer_blind(p_jeton_hash)` (rôle de service, sous le verrou du pilotage : le premier arrivé
  gagne, les autres reçoivent `PT409` « trop tard » ; refuse non-capitaine, équipe bloquée,
  extrait écoulé ; écrit l'écoute cumulée et l'équipe dans le passage, passe le pilotage à `buzz`
  avec le chrono de 7 s posé par la base), `blind_du_joueur` et `etat_joueur.blind` (étape, titre,
  qui a la main, `peut_buzzer`, **jamais** la musique ni la réponse).
- Les titres vivent dans `manches.options.titres` (`[{ musique, debut_s }]`, un par passage, dans
  l'ordre) et la durée d'écoute dans `options.extrait_s` (30 s par défaut) : aucune colonne sur les
  passages, aucun changement d'`etat_ecran`. Le résultat d'un passage : `ecoute_ms`, `bloquees`,
  `buzz`, `trouve_par` (`resultatBlindDe` / `resultatBlindVers`).
- Téléphone : `POST /api/partie/[code]/buzz` (`buzzerBlind`), puis le signal `relire` (tout le
  monde relit : l'écran montre l'équipe, les autres buzzers se ferment). `src/joueur/BlindTest.tsx` :
  le disque BUZZ (`.tu-buzzer`, corail) pour le capitaine pendant l'écoute, vibration au buzz.
- Régie : « Commencer : Blind test » grisé tant qu'une équipe qui a des joueurs n'a pas de
  capitaine (`CapitainesAuTelephone mode="blind"`) ; `PanneauBlind` montre la réponse à
  l'animateur, les touches, et « Buzz <équipe> » en secours. `quizEnSuspens` rend `juger` pendant
  un buzz : la régie ne quitte pas un titre sans avoir jugé. `PILOTABLES` contient `blind`.
- Écran : `src/ecran/BlindTest.tsx` (égaliseur, chrono, équipes bloquées barrées ; buzz et
  mauvaise réponse en plein écran à la couleur de l'équipe, comme un verdict ; titre et artiste à
  `revele` seulement). L'extrait part par `lecteur.extrait(cle, depuisS)` (`extraitA`, pure,
  testée) : à la seconde où il en est, donc un second écran ou un rechargement retombe juste ; il
  s'arrête net au buzz. La régie et l'écran lisent la bibliothèque sous la session de l'animateur
  (`useMusiquesDuJeu`).
- Préparation : « Ajouter Blind test » (3 à 20 titres, 10 à 90 s d'écoute), puis par titre une
  musique active et le début de l'extrait (`choisirTitreBlind`) ; l'alerte « sans contenu » compte
  les titres sans musique. La relance d'un jeu (`recommencer_manche`) vaut aussi pour lui.
- Latence buzz → écran mesurée sur le poste : 610 et 819 ms (`e2e/blind.spec.ts`, annotation).
  `CAPTURES=<dossier>` y produit les captures de l'écran, de la régie et des téléphones.
- Tests : `packages/game` (machine, position), `tests/pilotage-etapes.test.ts`, `tests/sons.test.ts`,
  `tests/blind.test.ts` (trois buzz simultanés : un seul gagne ; rien de la réponse dans
  `etat_joueur`), `e2e/blind.spec.ts`. Sur la vitrine depuis le 2026-11-18 (fiche 06, « Nouveau »).

## Conventions posées le 2026-11-15 (photos de fond des jeux)

Tranché le 2026-11-15 : une **photo de fond par jeu**, **déposée par soirée** à la préparation,
**sur l'écran commun seulement**, **pendant le jeu seulement** (scène `jeu` : ni présentation, ni
explication, ni scores), sous un **voile beige** (la photo pâle partout, les scènes inchangées ;
préféré à une photo nette autour d'un panneau).

- **Écart assumé à la charte** (« un seul fond : le beige ») : le beige reste, en voile, sur une
  photo. Aucun téléphone, ni la carte, ni la vitrine.
- Base (migration `20261117090000`) : `manches.fond` (chemin `<soirée>/<uuid>.jpg`, contrainte de
  forme), une **colonne et non `options`** (la régie réécrit les options au lancement d'un jeu :
  une photo changée en pleine soirée s'y perdrait). Bucket **privé** `fonds` (JPEG seul, 1 Mo) :
  lister, déposer, retirer = l'animateur de la soirée (`anime()`), comme `logos`. `etat_ecran`
  donne `fond` par manche du programme ; le client tient sans la migration.
- Préparation (`src/regie/FondDuJeu.tsx`, sur la carte de chaque jeu) : le navigateur recadre au
  milieu en 16:9 et réduit à 1 920 × 1 080 en JPEG dégressif (`src/regie/preparerFond.ts`, règles
  pures `src/lib/fonds.ts`) ; aperçu sous le voile et avertissements (photo en hauteur, photo
  petite) **avant** « Enregistrer la photo ». Possible à tout moment, même en pleine soirée.
- `POST` / `DELETE /regie/[code]/fond/[manche]`, sous la session de l'animateur : le serveur
  revérifie le JPEG (`dimensionsJpeg` : en-tête et dimensions), uuid neuf à chaque dépôt, ancien
  fichier retiré, puis `signalerSalle` : l'écran suit sans recharger.
- Écran : `useFondsDeLaSoiree` télécharge toutes les photos du programme dès l'ouverture (URL
  signée, puis `blob:` gardé : rien à attendre au lancement, le réseau peut tomber ensuite ; un
  échec se retente toutes les 10 s). `fondDeLaScene` dit laquelle montrer ; `FondDeScene` la pose
  derrière la scène (`.tu-stage--fond` isole les calques, la photo en `z-index: -1`), voile
  `--tu-stage-fond-voile` (75 %), fondu `--tu-dur-fond`. Verdicts plein écran, fête, marques et
  bulles passent dessus. L'aperçu de la régie la montre aussi.
- Purge : `purgerFondsExpires` (`src/lib/purge.ts`), appelée par la route cron des photos :
  31 jours après la soirée, fichier retiré puis colonne à `null`.
- Tests : `tests/fonds.test.ts` (recadrage, JPEG, scène), `tests/fonds-base.test.ts` (droits,
  bucket, contrainte, `etat_ecran`, purge), `e2e/fonds.spec.ts` (aperçu et avertissements, photo
  au jeu et pas à la présentation, remplacement en pleine soirée, scores, retrait ;
  `CAPTURES=<dossier>` capture l'écran). Photos de test fabriquées avec `sharp` (le ffmpeg du
  projet vidéo n'a pas les générateurs d'image).
- e2e : un fichier choisi **avant l'hydratation** est perdu, et React ne voit un second choix que
  si la valeur du champ change : vider le champ (`setInputFiles([])`) avant de réessayer.
- À prévoir au lot 15 : recopier les photos de fond sur la machine de salle.

## Conventions posées le 2026-11-18 (avis des joueurs)

Tranché le 2026-11-17 : un **retour en deux temps, en texte libre**, d'abord ce que le joueur a
aimé (**une à trois choses**), puis **ce qui lui a moins plu** (ou « Rien à redire ») ; le
questionnaire s'ouvre et se ferme **par une touche de la régie** ; une **case témoignage**
(décochée) autorise Team Up! à citer les choses aimées **avec le prénom**. L'anonymat était laissé
à mon choix : **anonyme**, sauf case cochée.

- **Écarts assumés** : à la spec v3 (« deux principes »), un usage du téléphone hors jeu, comme
  les messages ; à « joueurs anonymes », le prénom est recopié sur l'avis seulement si la case est
  cochée. Un invité sans téléphone n'a pas de session, donc pas d'avis.
- Base (migration `20261118090000`) : `pilotage.avis_ouverts` (faux par défaut), écrit par
  `regler_avis` (comme `regler_messages` : ne touche pas à `maj_le`) ; table `avis_joueurs`, un
  avis par joueur (`joueur_id` unique, `set null` au retrait : l'avis reste), lue par l'animateur
  (`anime()`, donc l'admin), écrite **uniquement** par `donner_avis` (rôle de service ; refus :
  session inconnue, avis fermés `PT403`, textes invalides). Le dernier envoi remplace le
  précédent. Partie terminée : accepté (on répond souvent après la clôture).
- Textes : `nettoyer_avis` en base, `nettoyerLigne` / `nettoyerTexte` dans `src/lib/avis.ts`
  (mêmes règles, testées des deux côtés) ; 200 caractères par chose aimée, 500 pour le reste ;
  trop long : refusé, jamais tronqué. Les sauts de ligne sont permis en base dans ce qui a moins
  plu, mais le champ du téléphone (`TextField multiline`) n'en saisit pas.
- `etat_joueur` donne `evenement.avis_ouverts` et l'avis **de ce seul joueur** (index unique, rien
  de la soirée : règle du 2026-10-31) ; `etat_ecran.avis` : `{ ouverts, recus }`. Le client tient
  sans la migration : ni bouton, ni panneau, ni invitation.
- Temps réel : `POST /api/partie/[code]/avis`, puis le signal `mises` (l'écran et la régie
  comptent) ; la bascule de la régie envoie `relire` (les téléphones font paraître le bouton).
- Téléphone (`src/joueur/AvisJoueur.tsx`) : « Donner mon avis » (puis « Mon avis ») sur l'écran
  d'attente, aussi sous « La partie est terminée » ; étape 1/2 (trois champs, la case), étape 2/2
  (« Envoyer », « Rien à redire »), puis « Merci ! » et « Modifier mon avis ».
- Régie : panneau « Avis des joueurs » au pilotage, sous les messages (un appui, sans
  confirmation) ; page **Avis** de la soirée (résumé, cartes, prénom seulement si citable, export
  `avis.csv`, relue toutes les 10 s). Back-office `/admin/avis` : tableau par soirée et
  **témoignages citables**, à reprendre sur la vitrine (`PREUVES_FOURNIES`).
- Écran : dans la scène Clôture, « Donnez votre avis sur votre téléphone ! » quand c'est ouvert ;
  avec l'invitation Instagram si c'était ouvert dès l'arrivée de la scène, aussitôt sinon.
- Lien d'avis Google : à ajouter quand il existera, **proposé à tout le monde** (Google interdit de
  ne solliciter que les avis positifs).
- Réseau local : les avis remontent de la machine avec le reste (lot 16, `docs/lots.md`).
- Tests : `tests/avis.test.ts`, `tests/avis-base.test.ts` (refus, remplacement, prénom seulement
  si citable, RLS, retrait d'un joueur), `e2e/avis.spec.ts`.

## Conventions posées le 2026-11-18 (Portrait mystère)

Tranché le 2026-11-18 : un **septième jeu**, le **Portrait mystère** (code `portrait` ; ni
« Codenames » ni « Qui est-ce ? », noms déposés). Une grille de **25 noms** à l'écran ; par cible,
l'animateur donne **3 indices préparés**, un par tour ; **à chaque tour, toutes les équipes encore
en lice votent** pour une carte ; trouver au tour 1, 2 ou 3 vaut **100, 60 ou 30**. Une **carte
noire** est cachée : l'équipe qui la vote est **éliminée jusqu'à la fin du jeu**, et la carte **reste
cachée** (montrée à la fin). Noms tirés de la **banque** (back-office) **et des proches** de la
soirée. Deux modes au lancement : **téléphones** (le capitaine vote) ou **à voix** (la régie saisit).

- **Écarts assumés** : un septième jeu (spec v3 : cinq) ; le téléphone du capitaine sert à jouer
  (comme les jetons et le Blind test) ; des contenus propres à une soirée (les proches).
- Machine pure (`packages/game/src/pilotage/portrait.ts`) : `pret` → `vote` (indice n, chrono)
  → `tour` (verdict) → `vote`… → `revele`, puis `noire` après la dernière cible. Le tour en cours
  vit dans `pilotage.indices` ; le résultat d'un passage : `{ trouvees: { numéro: tour },
eliminees, tours, verdict: { trouvees, eliminees } }` (le verdict du dernier tour, pour
  l'écran). Une équipe qui a trouvé a fini pour la cible ; un leurre ne coûte rien. Après le
  3e tour ou quand plus personne n'est en lice, seulement « Révéler ».
- **Jamais une clé primaire qui contient deux clés étrangères** (vers `passages` et `equipes`,
  par exemple) : PostgREST en fait une table de jonction, et l'imbrication `equipes(...)` depuis
  `passages` devient ambiguë (PGRST201). Un `id` pour clé et le reste en contrainte d'unicité,
  comme `mots_surenchere` et `votes_portrait` (corrigée par `20261119110000`, vu en CI).
- Base (migrations `20261119090000`, l'énumération seule, et `20261119100000`) : la cible =
  `passages.contenu_id` ; `grilles_portrait` (une par manche : `cartes uuid[25]` tous différents,
  `noire` position), écrite sous la session de l'animateur ; `votes_portrait` (passage, équipe,
  tour, carte), écrite **uniquement** par `voter_portrait` (rôle de service ; refus : pas
  capitaine, tour fermé à l'heure de la base + 1 s, mode à voix, équipe éliminée, déjà trouvé,
  carte retournée) et `voter_portrait_regie` (`anime()`, pendant le tour, `null` retire).
  `recommencer_manche` retire aussi les votes.
- **Secrets gardés en base** : `etat_joueur.portrait` ne donne que la grille (noms dans la langue
  du joueur, cartes retournées), l'étape, le tour et le vote de **son** équipe — jamais la cible, la
  carte noire ni un indice. `etat_ecran` hors régie : `contenu_id` nul et `public` vide pour une
  cible non révélée, indices seulement ceux donnés (`secret_visible`), votes réduits à « a voté »,
  `grille.noire` seulement à l'étape `noire` ou jeu terminé, `grille.retournees` (passage → position).
- Contenu « Portrait mystère » : public `{nom}` (60 au plus), secret `{indices: [3]}` (200 au plus),
  vérifié par `contenu_bien_forme`. **Proches** : `contenus.evenement_id` (null = la banque), écrits
  par `enregistrer_proche` (toutes les langues de la soirée), lus par son seul animateur (et
  l'admin) ; le back-office ne liste que la banque ; la préparation filtre
  `evenement_id is null or = la soirée`.
- Préparation : « Ajouter Portrait mystère » (3 à 8 cibles, 5 ; chrono d'un tour 10 à 60 s, 20) tire
  les cibles au hasard parmi les portraits libres et **complète la grille d'office** (hasard du
  serveur) ; changer une cible ou la carte noire refait la grille autour ; « Refaire la grille au
  hasard », « Mélanger ». Il faut **25 portraits** complets dans les langues de la soirée.
- Régie (`PanneauPortrait`) : la cible, ses indices et la carte noire pour l'animateur seul ;
  « Indice n », « Fin du tour » (points et éliminations), « Révéler la cible », « Cible suivante »,
  « Montrer la carte noire ». **« Fin du tour » relit l'état de la base avant de calculer** (un vote
  arrivé juste avant l'appui manquait, vu en e2e). Un tour ouvert ne se quitte pas
  (`quizEnSuspens` → `tour`). En mode à voix, un menu par équipe saisit son vote.
- Téléphone (`src/joueur/Portrait.tsx`) : les 25 cartes sur deux colonnes ; le capitaine touche une
  carte, **le vote part aussitôt** et se change tant que le tour est ouvert (plus simple qu'un
  « Valider ») ; signal `mises` (écran et régie seulement).
- Écran (`src/ecran/Portrait.tsx`, `portrait.css`) : cible et indices (langues de la soirée), grille
  5 × 5 repérée A1 à E5 (au moins la moitié de la scène), état des équipes ; fin de tour en plein
  écran (trouvé en vert ; carte noire sur fond marine 900, sans fête ni nom de carte ; personne
  sur le beige), chrono au centre de l'en-tête (le coin droit porte la marque). Un texte identique
  dans deux langues (un nom propre) ne s'affiche qu'une fois (`Multilingue`). Deux échelles : `--tu-portrait-echelle` (indices), `--tu-portrait-noms` (grille). Sons :
  `indice` à chaque tour, `reussite` / `echec` au verdict (depuis la scène), `revelation`.
- Explication `portrait` (45 s, cinq cartes), pictogramme et règle sur la carte Team Up!. Sur la
  vitrine depuis le 2026-11-18 (fiche 07, « Nouveau »).
- Tests : `packages/game` (machine), `tests/portrait.test.ts`, `tests/portrait-base.test.ts`
  (proches, grille, votes, aucune fuite), `tests/pilotage-etapes.test.ts`, `e2e/portrait.spec.ts`.

## Conventions posées le 2026-11-18 (refonte éditoriale de la vitrine)

Tranché le 2026-11-18 : la vitrine suit le document « Des mots pour créer des liens »
(`correction Site vitrine/TeamUp_Wording_Site_Premium.pdf`, hors dépôt), page par page. Il remplace
la ligne du 2026-10-10 (« l'émotion d'abord… ») : **une expérience événementielle collective**,
l'univers du jeu télévisé pour concept, la rencontre pour finalité ; **ton premium**, chaleureux et
sobre ; **particuliers et entreprises à parts égales** sur l'accueil.

- Accroche : « Le jeu télévisé s'invite à votre événement. » ; bénéfice : « Vous les réunissez. Le
  jeu les rapproche. » ; signature (déjà le slogan de `MARQUE`) : « On joue. On se rencontre. On
  crée du lien. », portée par le bandeau final de l'accueil (`CtaBanner signature`).
- **À éviter**, et à ne pas réintroduire : « On fait le show », « soirée de folie », « tout le
  monde debout », « ambiance garantie », « on casse les silos », « des inconnus deviennent amis »,
  « met le feu à la salle », « vous n'avez rien à faire ». Aucune promesse d'obligation à se lever
  ni de participation uniforme : la participation s'adapte.
- Le nouveau texte **introduit** le détail sans le supprimer : règles en étapes sur Les jeux
  (accroche du document en gras, puis sa phrase de conclusion, puis les étapes), FAQ, tableau
  des durées, matériel (les prix ont été retirés ensuite, le même jour). Les mentions légales restent ; seules leurs introductions changent.
- Composants : `PageIntro` prend `lead` en un ou plusieurs paragraphes, `chapo` (question en gras
  avant) et `fort` (phrase en gras après) ; `Recit` (`components/layout/`) pour les passages
  racontés, un paragraphe pouvant être `{ texte, fort: true }` ; `CtaBanner` prend `signature`.
- Le formulaire de devis garde ses champs : seuls les libellés sont ceux du document. Les e-mails
  gardent leurs libellés courts.
- Comment ça marche : une rangée qui défile sur téléphone doit contenir ses éléments en position
  absolue (`.surface { position: relative }`), sinon une légende cachée élargit la page (vu sous
  `prefers-reduced-motion`, déjà en ligne avant la refonte).

## Conventions posées le 2026-11-19 (audit UX du 18/11 et cartes « Faisons connaissance »)

Audit UX, UI et éditorial du 18/11 (`correction Site vitrine/Audit_Team_Up_2026-11-18.pdf`, hors
dépôt). Tranché le 2026-11-19 : ses textes du parcours joueur sont appliqués ; « représentant »
remplace « champion » pour les joueurs (la régie garde « champion ») ; « Rejoindre votre partie »
sur la page Rejoindre du site ; **« Loading… » gardé** (choix d'identité du 09/10).

- Téléphone : « Souhaitez-vous être capitaine ? » / « Je préfère être participant » ; écran de
  l'équipe avec le **numéro** (sous un nom choisi), la consigne inclusive (montrer son écran est
  facultatif, l'animateur aide qui reste assis) et la **liste des coéquipiers**
  (`etat_joueur.equipe.membres`, son équipe seulement) ; « Retour à la partie ». Attente : sans jeu
  en cours, « En attente du lancement par l'animateur. » et « Vous n'avez rien à faire pour le
  moment. » ; « À venir : {jeu} » ; « Comment jouer » ; action texte « Message au grand écran »
  (`ouvrirMessageEcran`, même fenêtre que l'icône). Message : « Publier sur le grand écran »,
  « Annuler », états d'envoi. « Connexion à la partie… » pendant l'inscription.
- Le bouton du prénom garde « Continuer » (d'autres étapes suivent) ; « Comment jouer » dit
  « Rejoindre la partie » à l'inscription, « Retour à la partie » ensuite.
- Vidéo des règles (`VideoJeu`) : **« Les règles en bref »**, toutes les phrases du script sous le
  lecteur ; commandes « Mettre en pause », « Reprendre », « Revoir les règles », « Fermer les
  règles » ; lien « Voir les règles en vidéo · 36 s », 44 px au moins.
- Règle courte de la Surenchère : « Un thème, un chrono : quelle équipe citera le plus de réponses ? »
  (vraie dans les deux modes) ; son explication animée reprend les quatre phrases de l'audit.
- Page Rejoindre du site : `novalidate`, erreur en français, « Caractère n sur 6 ».

Cartes « Faisons connaissance » (tranché le 2026-11-18) : à la victoire d'une équipe, montrer l'un
de ses membres avec **âge, métier et anecdote**, s'il veut les partager ; **questions guidées, texte
seul** ; affichées **sur une touche de la régie**.

- **Écart assumé** à « joueurs anonymes, prénom seul » : carte facultative, publique seulement avec
  l'accord (case décochée par défaut), modifiable et supprimable, **effacée le lendemain** de la
  soirée (`purgerCartesExpirees`, tâche quotidienne `/api/cron/purge-photos`).
- Base (migrations `20261120090000`, la scène `connaissance` seule, et `20261120100000`) :
  `cartes_joueurs` (une par joueur, âge 10 à 110, métier 60, anecdote 120, `accord`, `ecartee`),
  écrite **uniquement** par `enregistrer_carte` (rôle de service ; tout vide la supprime) ;
  `tirages_cartes` (clé `id` seule), écrite par `tirer_carte` (`anime()` : cartes autorisées et non
  écartées de l'équipe, jamais tirées d'abord, la dernière tirée en dernier ; joueur nul s'il n'y en
  a aucune) ; `ecarter_carte`. Le tirage est gardé : un rechargement ne retire pas au sort.
- `etat_joueur.carte` (la sienne, `tiree`) ; `etat_ecran.connaissance` (dernier tirage : équipe,
  points sur ce jeu, carte revérifiée au rendu, autres membres), hors régie seulement à la scène
  `connaissance` ; `cartes_pretes` pour la régie. Le client tient sans la migration.
- Téléphone : `src/joueur/CarteJoueur.tsx`, « Créer ma carte » / « Ma carte » sur l'attente, aperçu,
  `POST /api/partie/[code]/carte` puis le signal `mises`. Pure : `src/lib/cartes.ts`.
- Régie : `src/regie/PanneauConnaissance.tsx` au pilotage hors jeu (jeu terminé, équipe qui y a le
  plus marqué, ex aequo signalé ; « Tirer une carte », aperçu pour l'animateur seul, « Afficher à
  l'écran », « Autre carte », « Écarter cette carte ») ; commande `connaissance` (chrono de 4 s).
- Écran : `src/ecran/Connaissance.tsx`, `connaissance.css` : l'équipe célébrée (son `reussite`,
  fête), puis la carte se retourne à 2,5 s (`CONNAISSANCE_CARTE_MS`, son `revelation`), puis les
  autres membres. Délais comptés depuis le départ ; sous `prefers-reduced-motion`, tout d'emblée.
- Tests : `tests/cartes.test.ts`, `tests/cartes-base.test.ts`, `e2e/cartes.spec.ts`.
- `playwright.config.ts` n'exclut aucun fichier : ne jamais lancer toute la suite e2e en local avec
  les scripts non suivis (`recette-en-ligne`, `recette-soiree`, `soiree-100`, `_captures-*`) dans
  `e2e/` ; lancer les fichiers voulus un par un.

## Conventions posées le 2026-11-19 (plateau : verdicts, suspense, classement)

Audit « jeu télé » du 19/11 (artifact privé de l'utilisateur) : l'écran faisait jeu télé sur les
grands moments, pas pendant le jeu. Tranché le 2026-11-19 : la priorité 1 (un même grand
verdict, du suspense avant les révélations, des points qui montent) et trois sons nouveaux.
Aucune migration.

- **Verdict commun** (`src/ecran/Verdict.tsx`, `verdict.css`) : la scène entière en vert
  (trouvé, pari tenu), en rouge (raté) ou à la couleur de l'équipe (duel gagné), l'équipe, le
  verdict en 5xl, un détail, puis les points qui défilent (`useCompteur`, `src/lib/compteur.ts`).
  Points communs, Surenchère à la voix, Mime, duels. Blind test et Photo gardent leur mise en
  page, leurs points défilent ; Portrait mystère inchangé. Fête, entrée du titre et défilement
  seulement si l'écran a vu l'état arriver (`useArrivee`) : rechargé, tout est posé d'emblée.
  Les `data-testid` (`verdict`, `mot`, `sujet`, `verdict-duel`, `verdict-photo`) sont gardés.
- **Suspense du quiz** (`src/lib/suspense.ts`) : chrono à zéro, « Réponses verrouillées ! » ; à
  « Révéler », vu en direct, « Et la bonne réponse est… », les mauvaises cases s'éteignent une à
  une (ordre tiré de l'identifiant de la question, `rangsDExtinction`), puis à `SUSPENSE_MS`
  (= `INTERLUDE_MS`, 1,6 s, le roulement `presentation`) la bonne passe en vert (`--tu-success`,
  plus le marine) avec « Bonne réponse ! », son `revelation`. La scène joue ces sons
  (`qcm2.reponse` a quitté `VERDICTS`). Le `data-testid` « bonne-reponse » est posé dès l'arrivée
  de l'état (les mesures de latence n'attendent pas le suspense) ; la couleur se lit sur
  `data-revelee`. Les téléphones attendent autant (`useApresSuspense`) : ils ne devancent jamais
  l'écran. Ni au rechargement, ni dans l'aperçu, ni sans mouvement.
- `SalleContexte` (`src/ecran/SalleContexte.ts`), fourni par `Salle.tsx` : `apercu` et `premiere`
  (la scène trouvée au chargement).
- **Classement qui monte** (`src/lib/classement.ts`) : vue en direct, la scène lit le journal des
  scores (session de l'animateur) ; les barres poussent depuis les totaux d'avant le dernier jeu
  (celui de la ligne la plus récente ; une correction hors jeu reste dans « avant » ; sans jeu,
  tout part de 0), les chiffres défilent, puis les lignes glissent à leur place
  (`CHANGEMENT_DE_PLACE_MS` = 1,6 s, son `revelation` si l'ordre change) et le nouveau leader
  brille. Le chrono de la salle n'est pas touché (un jeu quitté pour les scores garde le sien).
- **Sons** : `top` au départ de chaque chrono de jeu (sauf Blind test et Portrait), `glisse` à la
  question du quiz puis à chaque réponse affichée (`Instant.indices`), `buzzer` au buzz du Blind
  test ; duels : `roulement` au tirage, `revelation` au face-à-face ; `presentation` à l'arrivée du
  classement ; `reussite` à la fin du quiz (points qui défilent). Générés par
  `scripts/sons-elevenlabs.mjs --seulement top,glisse,buzzer`.
- Tests : `tests/plateau.test.ts`, `tests/sons.test.ts`, `e2e/plateau.spec.ts`.

## Conventions posées le 2026-11-19 (plateau, suite : boîte à sons, tailles, habillage)

Suite de l'audit « jeu télé ». Tranché le 2026-11-19 : boîte à sons (applaudissements, roulements,
bonne réponse / raté, buzzer) ; habillage « halo projecteur » et « ronds du logo en fond » ;
téléphone en couleur seulement (l'écran d'attente ne bouge pas).

- **Boîte à sons** : migration `20261121090000`, `pilotage.bruitage` (`{ son, a_ms }`, heure de
  la base) écrit par `jouer_bruitage` (security invoker, liste fermée de six sons : `BRUITAGES`,
  `src/lib/sons.ts`), sans toucher à `maj_le`. Le canal `salle:<id>` reste sans données : un
  invité ne peut pas faire jouer de son. L'écran le joue quand l'heure change sous ses yeux
  (`Instant.bruitageMs`, jamais au chargement). Régie : `src/regie/BoiteASons.tsx`, sous le
  réglage du son, puis le signal `mises` (`signaler(SIGNAL_MISES)` : les téléphones ne relisent
  pas). Son `applaudissements` généré chez ElevenLabs.
- **Tailles plateau** : `--tu-stage-plateau` (9 rem) et `--tu-stage-plateau-xl` (12 rem),
  au-delà du 6 rem de la charte : mot du Mime et point commun (`.tu-stage-lecture`,
  `--tu-lecture-echelle`), sujet de la Surenchère, chrono du quiz, titre et points du verdict
  (`--tu-verdict-echelle`, réduit par `useAjusterTexte`). Les chronos de jeu restaient à 10 rem
  (`--tu-stage-chrono`). Mode croix : la consigne de placement en marine et en gras.
- **Habillage** (`src/ecran/Habillage.tsx`, `habillage.css`) : halo de projecteur
  (`--tu-stage-halo-*`) derrière toute scène, sauf sous une photo de fond ; ronds du logo pâles
  (jamais le corail) pendant les attentes seulement (`fondDeRonds`, `src/lib/habillage.ts`).
  `pilotage.habillage` (actif par défaut), `regler_habillage`, interrupteur dans la boîte à sons.
  Écart assumé à « un seul fond » : le beige reste, éclairé.
- **Téléphone** : verdict du quiz en bandeau plein vert ou rouge (`tu-quiz__statut--verdict`)
  avec vibration (`useVibration`), après le suspense ; au Blind test, « À vous ! » à la couleur
  de l'équipe, le titre trouvé en vert.
- **Petits défauts** : `typographie` (`src/lib/typographie.ts`) rend insécable l'espace avant
  `? ! : ;` d'un contenu en français (dans `Multilingue`) ; au podium, les messages en bandeau ;
  `dispositionDesMembres` ne laisse jamais une colonne d'un seul prénom ; le nom d'un jeu entre
  en rebond après l'interlude (présentation vue en direct seulement).
- Tests : `tests/bruitages-base.test.ts`, `tests/typographie.test.ts` (et `fondDeRonds`),
  `tests/membres.test.ts`, `tests/sons.test.ts`, `e2e/plateau.spec.ts`.

## Conventions posées le 2026-11-20 (Ciné-mime)

Tranché le 2026-11-20 : un **huitième jeu**, le **Ciné-mime** (code `cinemime`), **à côté du Mime**
du mot, qui ne change pas. Une équipe à la fois, partagée **en groupes, en salle** (l'app ne les
compte pas) : le groupe 1 regarde une **scène de film sur l'écran commun, sans le son** (les autres
groupes dos tourné), la mime au groupe 2, et ainsi de suite ; le dernier groupe donne le film.
**Un seul chrono** pour toute la chaîne ; **+100** si le film est trouvé (comme le Mime, choix laissé
à Claude) ; au verdict, une touche **rejoue la scène avec le son** pour toute la salle.

- **Écart assumé** à « 5 jeux et 2 duels » (comme le Blind test et le Portrait mystère). **Droits** :
  diffuser des extraits de films en public lors d'une soirée payante demande en principe l'accord
  des ayants droit ; l'app joue ce que l'admin dépose, à vérifier avant une soirée client. Aucun
  extrait sur la vitrine.
- Machine pure (`packages/game/src/pilotage/cinemime.ts`) : `pret` → `extrait` (chrono de la salle
  sur la durée de la vidéo, `revoir` la relance) → `lance` (chrono de la chaîne, `options.chrono_s`,
  60 à 300 s, 150 par défaut) → `trouve` | `rate` (passage terminé, points) → `revue` (`rejouer`,
  autant de fois). `positionCinemime` cale la vidéo sur l'heure de la base : un second écran ou un
  rechargement retombe à la même image, une scène finie reste sur sa dernière image.
- Base (migrations `20261122090000`, l'énumération seule, et `20261122100000`) : un contenu
  « Ciné-mime » a un public `{}` et un secret `{film}` (80 caractères), plus sa vidéo,
  `contenus.extrait` (`<uuid>.mp4`) et `contenus.extrait_duree_ms` (3 à 90 s, lue par le
  navigateur au dépôt), présents **si et seulement si** le jeu est `cinemime` (contrainte).
  `enregistrer_contenu` prend `p_extrait` (sans lui à la modification, la vidéo reste). Bucket
  **privé** `extraits` (MP4, 40 Mo) : tout animateur lit, l'admin dépose et retire.
  `secret_visible` ne donne le titre à l'écran qu'au passage terminé. `etat_ecran` donne
  `passage.extrait` (`{chemin, duree_ms}`) dès le départ : un chemin est un uuid, il ne dit rien du
  film, et l'écran précharge tout. `jeu_par_equipe(jeu)` remplace la liste `list2`/`mime2` dans
  `former_equipes` et `equipes_retirer_passages`. Aucun téléphone ne reçoit le film ni la vidéo
  (testé).
- Back-office (`src/admin/FormulaireContenu.tsx`, `ChampExtrait.tsx`) : le titre du film par langue
  et la vidéo. `refusExtrait` (`src/lib/extraits.ts`, pur, testé : boîte `ftyp`, 40 Mo, durée lue
  par un `<video>`, `illisible` si le navigateur ne sait pas la lire) ; aperçu avant l'envoi ; le
  fichier part **du navigateur droit vers le stockage** (plafond Vercel de 4,5 Mo), puis le contenu
  s'enregistre ; le serveur retire le fichier déposé pour rien et celui qu'une vidéo remplace.
  Conseillé : 720p, 30 à 45 s.
- Préparation : « Ajouter Ciné-mime » (tours, réserve, chrono de la chaîne), par
  `ajouterParEquipe` ; réserve, formation, tirage de l'ordre et « Passer ce passage » comme le
  Mime (`jeuParEquipe`, `src/lib/pilotage.ts`).
- Régie (`PanneauCinemime`, `Pilotage.tsx`) : le titre du film pour l'animateur seul, à toutes les
  étapes ; « Montrer la scène (sans le son) », « Revoir la scène », « Lancer le mime »,
  « Trouvé » / « Raté » confirmés, « Revoir la scène avec le son ». Sans vidéo (contenu retiré), la
  scène ne se montre pas, le verdict reste possible.
- Écran : `CineMime` (`Scenes.tsx`), `VideoDeScene.tsx`, `cinemime.css` (`--tu-stage-cine-*`).
  `useFichiersLocaux` (générique, `useFondsDeLaSoiree` s'appuie dessus) télécharge les scènes à
  jouer à l'ouverture de l'écran (`extraitsDuProgramme`) et les garde en `blob:` ; l'aperçu de la
  régie les lit en flux (URL signée), comme une scène pas encore téléchargée. Verdict commun, titre
  du film en grand ; revue : la vidéo dans un cadre vert ou rouge, le titre dessous.
- Son de la scène : **muet pendant le jeu**. À la revue, le `<video>` sonne **lui-même** (pas par le
  lecteur Web Audio) : `muted` tant que `SonsContexte` est nul (aperçu, onglet qui a cédé le son,
  « Activer le son » pas touché) ou que la régie a coupé le son, `volume` celui de la régie ; si le
  navigateur refuse le son, la scène passe muette. `top` au départ de la chaîne seulement,
  `reussite` / `echec` au verdict. La vidéo joue aussi sous `prefers-reduced-motion` : c'est le jeu,
  pas un décor.
- Explication `cinemime` (45 s, cinq cartes), pictogramme (un clap) et règle sur la carte Team Up!.
  Textes fr, en, ta (tamoul à relire).
- Tests : `packages/game` (machine, durée), `tests/extraits.test.ts`, `tests/pilotage-etapes.test.ts`,
  `tests/sons.test.ts`, `tests/cinemime-base.test.ts` (contenu, contrainte, bucket, aucune fuite,
  formation), `e2e/cinemime.spec.ts` (dépôt, scène muette qui avance puis finit, rechargement,
  chaîne, verdict, revue avec le son, aperçu muet). Vidéo de test : `e2e/fichiers/extrait-test.mp4`
  (4 s, images `sharp` et `la-440.mp3`, encodée avec le ffmpeg du projet vidéo, commande en tête du
  spec).
- À prévoir au lot 15 (réseau local) : recopier les scènes sur la machine, comme musiques et
  photos de fond.

## Conventions posées le 2026-11-21 (tournoi de Tête, épaule, gobelet)

Tranché le 2026-11-21, pour la soirée du 5 décembre (80 à 100 personnes) : Tête, épaule, gobelet se
joue par défaut en **tournoi à élimination directe**, **tous les joueurs d'office** ; jusqu'aux
quarts, **autant de matchs en même temps que de gobelets** (réglable avant chaque séquence, selon
les gobelets et la place) ; demi-finales et finale sur scène, une à la fois ; **les perdants
viennent le signaler à la régie** ; **+100 / +60 / +30** (vainqueur, finaliste, demi-finalistes).

- **Écarts assumés à la spec v3** : un duel en tournoi au lieu de duels isolés (+50) ; des
  coéquipiers peuvent se croiser en fin de tableau. Le format « Duels simples » reste à la
  préparation, inchangé, comme Attrape l'objet (`manches.options.format`, absent = duels).
- Logique pure (`packages/game/src/tournoi.ts`) : `tirerTableau` (puissance de 2 de places, chaque
  moitié partage chaque équipe à une unité près, donc jamais de coéquipiers au premier tour tant
  qu'aucune équipe ne dépasse la moitié des places ; exemptés équilibrés entre équipes),
  `prochaineSequence` (un tour finit avant le suivant), `pointsTournoi`, `sequencesDuTournoi`.
  Machine : `pilotage/tournoi.ts`, `tirage` → `appel` → `jeu` → `resultats` → `appel`… → `vainqueur`.
  Un seul passage pour tout le tableau. Budget : 105 s par séquence, soit 2 min avec les 15 % de
  transitions (à confirmer par une répétition).
- Base (migration `20261123090000`) : `matchs_tournoi` (clé `id`, tout l'arbre posé au tirage,
  prénom et équipe recopiés : un joueur retiré reste lisible), lue par l'animateur, écrite
  **uniquement** par `poser_tableau` (reçoit le premier tour, construit le reste), `ouvrir_sequence`
  (postes + `enregistrer_etape`, d'un bloc) et `resultat_match` (le gagnant monte dans la même
  transaction ; `null` annule ; ne touche pas à `maj_le`). **Aucun téléphone n'écrit.**
- `etat_joueur.tournoi` (`tournoi_du_joueur`) : **son seul match**, par index ; mesuré à 100
  joueurs, aucun surcoût (environ 5 ms par relecture, avec ou sans tournoi).
  `etat_ecran.tournoi` : la séquence en cours et **tout le tableau** (migration `20261123100000`) ;
  la régie relit `matchs_tournoi` quand elle appelle une séquence ou conclut.
- Régie (`src/regie/PanneauTournoi.tsx`) : le perdant se retrouve par son prénom, **une touche sans
  confirmation**, « Annuler » jusqu'à la séquence suivante ; un absent se traite pareil (forfait).
  Un résultat envoie le signal `mises` (écran et régie) ; appeler une séquence, `relire`.
- Écran (`src/ecran/Tournoi.tsx`, `tournoi.css`), revu le 2026-11-21 à la demande de l'utilisateur
  (« un format comme dans Budokai Tenkaichi ») : un **vrai arbre de tournoi** aux couleurs de Team
  Up!, le principe seulement, aucun visuel du jeu. Les deux moitiés convergent vers la coupe, au
  centre, et les traits prennent la couleur de l'équipe qui avance (`ArbreTournoi.tsx`, géométrie
  pure dans `src/lib/arbre.ts`).
- **Un seul arbre, même à 100 joueurs** (redemandé le 2026-11-21, un tableau de matchs a été refusé),
  et **seuls les prénoms du tour en cours sont écrits** : ils sont répartis à intervalles réguliers,
  sur deux colonnes **en quinconce** au-delà de 16 par moitié (le trait d'une colonne passe entre
  deux prénoms de l'autre). Environ 23 px au premier tour à 100 joueurs, 18 px à 150, en dessous du
  plancher de 2 rem : **écart assumé** au cahier des charges § 5.2 ; 26 px ou plus dès le tour des 32.
- **Les tours passés ne sont plus que le chemin** : un point par joueur au départ, resserré dans la
  rangée du prénom qu'il a nourri ; le trait d'un joueur en lice à la couleur de son équipe, celui
  d'un joueur sorti estompé. Les prénoms d'un tour restent jusqu'à ce que la régie lance le suivant
  (`tournoi.tour`, troisième argument de `dispositionArbre`), puis l'arbre se recompose en fondu.
  Les postes sont sur les croisements, le titre et la consigne au centre, autour de la coupe.
- **« Jouer les X prochains matchs »** : avant chaque séquence, la régie choisit X, de 1 à 64 (ou
  « Tous »), dans l'ordre du tableau (`GOBELETS_MIN/MAX`, migration `20261123110000`). Demi-finales
  et finale restent une à une.
  Demi-finales et finale : l'arbre à l'appel, puis face-à-face et `Verdict`, enfin le podium.
  La séquence à annoncer reste sur la régie. Contrôle sans base : `/kit-ui/tournoi?joueurs=100&tour=3&etape=appel`.
- Noms des tours (`nomDuTour`, revu le 2026-11-21) d'après le **nombre de places** : « tour des 128 »,
  « tour des 64 », « tour des 32 », « tour des 16 », puis quarts, demi-finales et finale. À 80-100
  joueurs (tableau de 128 places) on part du **tour des 128** ; les exemptés entrent au tour des 64.
- Téléphone (`src/joueur/Tournoi.tsx`, `vueDuTournoi`) : en lecture seule, poste, adversaire,
  exempté, qualifié, « Hors jeu ! », avec une vibration à l'appel. La vidéo du gobelet sur la carte
  montre le tournoi (`scriptExplication(jeu, 'tournoi')`).
- `useTenirEnLargeur` mesure au sous-pixel : `scrollWidth` arrondit, et un prénom qui dépassait
  d'une fraction de pixel restait coupé par les points de suspension.
- Tests : `packages/game` (2 à 150 joueurs, 2 à 8 équipes), `tests/tournoi.test.ts`,
  `tests/arbre.test.ts`, `tests/tournoi-base.test.ts`, `e2e/tournoi.spec.ts` (du tirage au podium ;
  100 prénoms et 32 postes en 1 920 × 1 080, sans chevauchement ; `CAPTURES=<dossier>`).

## Conventions posées le 2026-11-23 (karaoké du Blind test)

Tranché le 2026-11-23, pour le mariage du 5 décembre : après une **bonne réponse**, la chanson
**repart là où le buzz l'a coupée**, en **plein écran marine**, paroles à l'écran, la ligne chantée
se remplissant à la couleur de l'équipe, **jusqu'à ce que la régie coupe en fondu** (3 s). Personne
n'a trouvé : pas de karaoké.

- **Écart assumé** au fond beige, comme la carte noire du Portrait mystère. L'équipe 2 garde sa
  couleur d'équipe (le corail) : c'est son identité, pas un décor.
- **Les paroles viennent de l'utilisateur** : elles sont protégées, Claude ne les recopie pas, et il
  ne peut pas les caler à l'oreille. Sans paroles, la chanson joue sous « Tout le monde chante ! ».
- Machine (`packages/game/src/pilotage/blind.ts`) : `buzz` → `bonne` → `karaoke` → `couper` →
  `revele`. Les points tombent à « bonne » et le passage est terminé dès `karaoke` ; « Couper » ne
  réécrit pas les points. Le chrono (`KARAOKE_MAX_S`, jamais affiché) ne sert qu'à dater le départ :
  `positionKaraokeMs` donne la seconde de la chanson, donc un rechargement retombe au même endroit.
- Base (migration `20261124090000`) : `musiques.paroles` (`[{ t_ms, texte }]`, instants croissants,
  400 lignes et 120 caractères au plus, `paroles_bien_formees`). Lue par les animateurs, écrite par
  l'admin, **aucune fonction joueur ne la lit**. `useParoles` la lit à part : sans la migration, le
  jeu tient, seul le karaoké perd ses paroles.
- Logique pure : `src/lib/paroles.ts` (texte ou `.lrc`, `vueKaraoke`, `rangees` : une ligne longue
  passe sur deux rangées qui se remplissent l'une après l'autre).
- Son : `extraitA` couvre `karaoke` ; `lecteur.extrait(cle, depuisS, fonduS)` s'arrête net pour un
  buzz, en fondu pour un karaoké, quelle que soit la touche qui le quitte. Les paroles suivent ce que
  joue vraiment le lecteur (`PositionExtraitContexte`), à défaut l'heure de la base (aperçu).
- Écran : `src/ecran/Karaoke.tsx`, `karaoke.css`. Le remplissage s'écrit image par image dans
  `--tu-karaoke-avance`, sans rendu React. Sous `prefers-reduced-motion`, la ligne change, déjà
  pleine. Contrôle sans base : `/kit-ui/karaoke?equipe=1&texte=courte|longue|tamoul|aucune`.
- Back-office : `/admin/musiques/[id]/paroles` (`src/admin/EditeurParoles.tsx`) : coller le texte ou
  un `.lrc`, lancer la chanson, **Espace** au début de chaque ligne, ± 0,1 s, « Recaler d'ici ».
- **Ligne en lettres latines** (2026-11-26, pour les chansons tamoules) : une clé facultative `latin`
  par ligne (`{ t_ms, texte, latin? }`, mêmes limites que le texte, vérifiée par
  `paroles_bien_formees`, migration `20261126090000`). Collée dans un second champ de l'éditeur,
  **ligne pour ligne** (un nombre de lignes différent est refusé, les deux comptes affichés) ; les
  instants viennent des paroles, à défaut d'un `.lrc` collé en latin. Relire les mêmes paroles
  garde le calage (`garderInstants`). À l'écran, sous chaque ligne, plus petite
  (`--tu-karaoke-latin-ratio`), sur une rangée réduite à la largeur ; sous la ligne chantée, elle
  se remplit sur toute la durée de la ligne. Contrôle : `/kit-ui/karaoke?texte=latin`.
- Les paroles **ne sont jamais récupérées par Claude** (redemandé le 2026-11-26, même pour une soirée
  en famille) : l'utilisateur les télécharge (LRCGET pour les `.lrc`, tamil2lyrics pour le tamoul
  et sa version latine) ; Claude importe et cale ce qu'il fournit.
- Tests : `packages/game`, `tests/paroles.test.ts`, `tests/sons.test.ts`,
  `tests/pilotage-etapes.test.ts`, `tests/blind.test.ts` (aucune parole au téléphone),
  `e2e/blind.spec.ts` (calage, défilement, rechargement, fondu mesuré ; `la-440-60s.mp3`).

## Conventions posées le 2026-11-23 (parcours joueur sur téléphone)

Suit `docs/parcours-joueur-mobile.md` et sa maquette (`livrables/maquettes-joueur/`). Inscription
en deux étapes (« Votre inscription », « Votre rôle »), puis une barre du bas : Ma partie, Les jeux,
Message, Équipe, Classement. Écarts à la maquette : **pas de barre sur un formulaire** (revenue à la
fermeture du clavier, elle avalait l'appui sur « Enregistrer ») ; le message part **directement**
sur le grand écran (règle du 2026-11-14), il n'est pas sélectionné par l'animateur.

- Arbitrage du direct : `prioriteDuDirect` (`src/lib/priorite.ts`, pur, testé), à l'heure de la
  base. `urgent` : la vue du jeu passe devant l'onglet, le formulaire ou la boîte ouverts, la barre
  s'efface. Il retombe à la réponse ou à la fin du chrono (+ 1 s, comme la base).
- `EcranJoueur` garde la vue du jeu montée (une mise ou un mot en cours d'envoi survit à un
  changement d'onglet) et les formulaires ouverts aussi (`brouillons`, masqués par `hidden`). Un
  `<dialog>` modal ne reste jamais ouvert dans un bloc masqué : il rendrait la page inerte.
- `useEtatJoueur.aJour` : faux au retour d'une veille ou du réseau, le temps de la relecture (la vue
  du jeu est `inert`). **Jamais pendant la coupure** : la Surenchère y garde ses mots en file. L'état
  se relit aussi à l'ouverture (une page préchargée par un lien peut dater d'avant la manche).
- Inscription : `demande` (48 hexa, tirée par le téléphone, gardée dans l'onglet jusqu'à la réussite)
  dérive le jeton de session (`jetonDeDemande`). Une réponse perdue se rattrape sans « prénom déjà
  pris ». Prise en compte seulement en `application/json` : un formulaire d'un autre site ne choisit
  pas le jeton d'une session.
- Classement (migration `20261125090000`) : `pilotage.podium_depart` et `podium_publie`, écrits
  **uniquement** par le déclencheur `pilotage_suivre_podium`. Publié **5 s** après l'arrivée du
  podium (3,5 s d'animation, plus la marge de l'écran) ; une scène quittée avant ne publie rien ;
  une fois quittée, les téléphones gardent le dernier podium montré. Rang = place à l'écran (points,
  puis numéro) ; une égalité garde cet ordre et s'affiche « ex æquo ». Une clôture ne publie rien.
- Tests : `tests/priorite.test.ts`, `tests/classement-public.test.ts`, `e2e/parcours-joueur.spec.ts`
  (la recette du document). `surenchere-casse` échoue sur sa latence sur ce poste, comme en CI avant
  ce changement. Les appels directs à Kong s'y figent 10 à 20 s pendant les e2e (mesuré).

## Conventions posées le 2026-11-27 (conduite des jeux, lot A)

Tiré de l'audit de l'écran commun et de la régie (26-27/11, `docs/audit-ecran-commun-et-regie.md`
et `docs/brief-claude-ecran-commun-et-regie.md`, hors dépôt) : **une touche de régie dit ce que la
salle verra ou qui marque**, et l'écran dit qui joue et quoi faire. Lot A, avant le mariage du 5 :
aucune migration, règles et barèmes inchangés. Le lot B (Quiz, Portrait mystère, Photo, Attrape
l'objet, Surenchère au téléphone, classement, régie rangée) reste à planifier.

- Ouverture : « Afficher le QR d'inscription » en tête du panneau du jeu (la commande de la touche
  Accueil) ; à l'accueil, le nombre d'inscrits, puis « Dévoiler les équipes » ou le lien vers la
  Salle. Faire connaissance n'y paraît qu'après un premier jeu terminé. L'écran d'accueil dit
  « Scannez pour jouer », puis « Puis indiquez votre prénom. ». `ouverture.spec` vérifie la touche
  dans la fenêtre à 1 366 × 768.
- Points communs : clés propres au jeu (`pcMontrer`, `pcCacher`, `pcDemarrer`, `pcIndice` : le
  prochain indice) ; à l'étape masquée, « Qu'ont en commun les personnes debout ? ».
- Surenchère à la voix : l'équipe du champion se touche **avant** « Adjugé » ; la commande
  `adjuger` la porte et l'écrit dans `passages.resultat.equipe_champion` dès le chrono (l'écran la
  nomme, un rechargement de la régie la garde) ; `champion` la corrige pendant le chrono sans
  toucher au chrono. Rien au mode téléphones.
- Blind test : au buzz, le nom seul en grand, puis « À vous de répondre ! » ; après une erreur,
  « Les autres capitaines, préparez vos buzzers ! » (ou « Plus de buzz sur ce titre ») ; régie :
  « Titre trouvé · +100 pour {équipe} », « Réponse incorrecte », « Relancer la musique pour les
  autres équipes ».
- Mime : « Fermer le mot en régie » ne referme que ce poste ; « Masquer le mot en salle et lancer
  le mime » ; « Mot visible sur le grand écran » pendant l'étape `secret`, déduit de l'étape.
- Ciné-mime : « Rejouer la scène muette au groupe 1 », « Rejouer avec le son pour toute la
  salle » ; à la revue, « Toute la salle peut regarder ! ».
- Gobelet : au tournoi, « Poste n · Qui a perdu ? » puis « Au tour suivant : … » sur chaque poste ;
  au duel (et à Attrape l'objet), « Qui a gagné le duel ? » et « {prénom} gagne · +50 pour
  {équipe} », « Refaire le tirage du duo ». Les deux sens d'arbitrage sont écrits là où l'on touche.

## Conventions posées le 2026-11-27 (thème « faire-part » d'une soirée)

Tranché le 2026-11-27 pour le mariage du 5 décembre : l'écran commun d'une soirée peut prendre
l'univers du **faire-part de ses hôtes**. L'ouverture classique reste, reel compris. Revu le même
soir (maquette D v6, « laisse la musique se jouer pleinement ») :

- quand le reel s'est éteint, **leur musique joue telle quelle**, sans coupe ni filtre ;
- **l'écran la suit** : un élément de plus à chacun des passages du motif qui précèdent l'orchestre
  (le logo se range à droite et leur mairie se dessine en traits d'or ; elle prend ses couleurs
  avec leur monogramme ; leurs prénoms et la date) ;
- quand l'orchestre entre, la **bascule** : le papier se répand, les feuilles jaillissent, le logo
  prend leurs couleurs, Team Up! × leur carte ;
- puis **un élément par temps** jusqu'au QR code (24 s environ après « Accueil »).
  Le thème vaut **pour cette soirée et ses copies seulement**.

- **Écarts assumés à la charte**, pour une soirée à thème seulement :
  - le fond papier au lieu du beige ;
  - les polices Cormorant et Jost (OFL, `@fontsource`, `@teamup/ui/faire-part.css`) ;
  - le pictogramme recoloré (`Pictogramme teinte` : une silhouette masquée par calque) ;
  - pas de corail en décor.
  - Le tamoul reste en Noto Sans Tamil.
- **Rien des hôtes dans le dépôt** (il est public). Leurs fichiers (monogramme, prénoms en
  image, illustration SVG, rinceaux, grain, musiques) sont dans le bucket **privé** `themes` :
  - tout animateur lit, pour qu'une copie de soirée lise les fichiers de l'originale ;
  - personne n'écrit depuis l'app.
    Leurs textes (date, merci) et les réglages de la musique (`orchestre_ms`, `temps_ms`, `notes_ms`) sont
    dans `themes_soiree` (migration `20261127090000`) : lue par l'animateur de la soirée, écrite
    par la **clé de service seule**.
- **Aucune touche ne pose un thème.** On le fait avec `node apps/app/scripts/theme-soiree.mjs` :
  - `--code CODE --dossier <dossier hors dépôt avec theme.json>` ;
  - `--copier-de CODE --vers COPIE` ;
  - `--retirer CODE`.
  - La base visée est celle de `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`, à défaut celle de
    `apps/app/.env.local`.
- **Côté écran**, `useThemeSoiree` (`src/ecran/faire-part/`) lit la ligne, puis
  `useFichiersLocaux('themes', …)` télécharge tout dès l'ouverture.
  - Le thème n'habille qu'une fois toutes les images là ; l'aperçu de la régie le montre, sans
    les musiques.
  - Une ligne mal formée (`themeDe`, `src/lib/faire-part.ts`), un fichier manquant ou une base
    sans la migration laissent l'écran Team Up! habituel.
  - Si « Accueil » est touché avant la fin des téléchargements, la passe finale classique joue.
- **L'illustration** est insérée dans la page pour se dessiner trait par trait. Elle est d'abord
  nettoyée (`illustrationDe`) :
  - ne restent que formes et dégradés, sans script, `on*`, lien sortant ni `url()` externe ;
  - les traits reçoivent `pathLength=1` et leur part du dessin (`--tu-fp-part`, de 0 à 1) : le
    dessin prend une mesure, quel que soit le nombre de traits ; les pointillés paraissent après.
- **L'entrée** (`AccueilFairePart` sous `EntreeContexte`, `faire-part.css`) remplace la surcouche
  `Finale` quand le thème est prêt au passage :
  - même `raccordFinale` et mêmes ronds (`Ronds mode="finale"`) ;
  - **tout le minutage vient de `entreeFairePart`** (`src/lib/faire-part.ts`, testé), en ms depuis
    le début de la passe finale, posé en variables sur la scène (moins `depuisMs`) :
    - `--tu-fp-n` : la musique part à `DEPART_MUSIQUE_MS` (6 950 ms), dans les 250 dernières ms
      du reel (testé sur le fichier) ;
    - `--tu-fp-b` : la bascule, `DEPART_MUSIQUE_MS + orchestre_ms` ;
    - `--tu-fp-p1` à `-p3` : les trois mesures avant elle (4 × `temps_ms`, 937 ms par défaut),
      jamais avant les premières notes ;
    - `--tu-fp-a-coin`, `-encadre`, `-qr`, `-textes`, `-compte` : les temps 2 à 6 après elle
      (`APRES_BASCULE_TEMPS`) ; `--tu-fp-temps`, un temps.
  - Le pictogramme qui vole mesure ses places au montage, en rem de scène : départ (celui de la
    passe finale), rangé (le même déplacement que le logo, `COTE`), coin. La lueur part du logo ;
    l'éclat, l'onde, la gerbe et le ×, du milieu entre la carte et le logo rangé.
  - Une animation qui en prolonge une autre sur la même propriété (la lueur) s'enchaîne en
    `forwards` à partir de l'état où l'autre s'arrête : en `both`, elle s'imposerait dès le début.
  - Au rechargement, dans l'aperçu et sans mouvement, l'accueil s'affiche déjà formé.
- **Le son** :
  - la musique d'arrivée est un **WAV** préparé hors de l'app : le morceau entier, 50 ms avant sa
    première note, seul le souffle de ses deux premières secondes retiré. Un MP3 décalerait le
    temps de la bascule ;
  - elle part par `lecteur.jouerFairePart` à `DEPART_MUSIQUE_MS`, **sans couper le reel**, qui
    finit de s'éteindre ; la musique de fond s'arrête et ne reprend qu'à sa fin ;
  - les autres sons, comme une arrivée, se posent dessus sans la couper ;
  - quitter l'accueil l'arrête en fondu ;
  - l'ambiance des hôtes (`fichiers.ambiance`, facultative) remplace celle de Team Up! hors de
    l'ouverture (`fondDuTheme`), jamais pendant l'entrée.
- Tests : `tests/faire-part.test.ts`, `tests/themes-base.test.ts` (droits, bucket, cascade) et
  `e2e/theme-faire-part.spec.ts`. Ce dernier travaille avec des fichiers fabriqués et un SVG
  piégé, vérifie l'heure des sons au journal du lecteur, et accepte `CAPTURES=<dossier>`.

## Conventions posées le 2026-11-28 (soirée sur le PC, sans internet)

Tranché le 2026-11-27 pour le mariage du 5 décembre (PS4EPT, 29 joueurs) : la salle n'a pas de bon
réseau, la soirée se joue **depuis le PC de l'animateur**, qui sert l'app sur le wifi du routeur
(Cudy, réseau `TeamUp`, PC en `192.168.10.244`). C'est le secours prévu au lot 15 (http sur
l'adresse du PC, `TU_RESEAU_LOCAL=1`), pas le lot 15 complet (https, Caddy, base à part), remis à
plus tard. Mode d'emploi : `docs/soiree-sur-pc.md`.

- `pnpm soiree:descendre --code CODE` (`apps/app/scripts/descendre-soiree.mjs`) recopie une soirée
  de l'en-ligne vers la base du PC.
  - **L'en-ligne n'est que lu.** La clé de service est demandée à la CLI Supabase (projet lié),
    gardée en mémoire. Une cible en ligne est refusée.
  - Mêmes identifiants des deux côtés (mêmes migrations) : le compte de l'animateur (créé sur le
    PC, mot de passe tiré au hasard et donné une fois), la soirée, son pilotage, ses groupes et
    équipes, ses contenus et ceux de la banque que son programme cite (tout identifiant de
    `manches.options`, les passages, la grille du Portrait), ses musiques, son programme, son thème,
    et les fichiers des buckets `musiques`, `extraits`, `fonds`, `logos`, `themes`.
  - **Jamais les joueurs** : les invités s'inscrivent le soir même sur le wifi du PC.
  - Relancée, elle refait la copie (l'ancienne part en cascade) sans retélécharger un fichier de
    même taille. Une copie jouée sur le PC (joueurs ou points) ne se remplace qu'avec
    `--remise-a-zero`. Elle finit par comparer lignes et tailles de fichiers des deux côtés.
- `pnpm soiree:pc --code CODE` (`apps/app/scripts/soiree-pc.mjs`) vérifie la base locale et la
  soirée, construit l'app **pour l'adresse du PC** dans `.next-machine` (l'adresse est écrite dans
  le code envoyé aux navigateurs ; reconstruite quand elle change, ou le code : dernier commit et
  empreinte des modifications en cours, notés dans `.next-machine/tu-adresse.txt`), puis la sert sur
  `0.0.0.0:3000` avec `TU_RESEAU_LOCAL=1`. `--ip 127.0.0.1` : une répétition sur le PC seul.
- **Une page en http ouverte par une adresse IP n'est pas un contexte sécurisé** : pas de
  `crypto.randomUUID` (le lecteur de l'écran restait muet). `identifiantAleatoire`
  (`src/lib/identifiant.ts`) le remplace partout dans le navigateur ; ne plus appeler
  `crypto.randomUUID` côté client. L'écran s'ouvre de préférence sur le PC par `localhost`.
- Après une descente, ne plus lancer `pnpm db:reset` : il efface la base du PC.

## Conventions posées le 2026-11-28 (thème : fluidité de l'entrée, bonus)

- **Fluidité de l'entrée à thème**, mesurée image par image (`requestAnimationFrame`) :
  - l'entrée ne repeint plus de grandes surfaces ;
  - la mairie se dessine en or, puis l'illustration en couleurs (le même SVG, en `<img>`, qui
    n'exécute rien) la relaie en fondu, au lieu de 300 traits recolorés un à un ;
  - le papier de la bascule est un cercle qui grandit par `transform` (`.tu-fp-vague`), relayé par
    le fond en fondu ;
  - les rinceaux sont découverts par un cache qui se retire (`.tu-fp-rinceau-cache`) ;
  - les grands calques (éclat, onde, cercle) sont dessinés deux à quatre fois plus petits, puis
    agrandis : sinon leur peinture au montage figeait le départ (200 ms) ;
  - **ne pas réintroduire** de `clip-path`, ni de couleur ou d'opacité animées sur des centaines
    d'éléments.
- **Accueil à thème** : le « Bienvenue, … » s'étire sur l'encadré (`align-self: stretch` ; avec
  `contain: inline-size` il tombait à un caractère de large) et devient une ligne de la carte.
- **Bonus d'une soirée à thème** : `themes_soiree.reglages.bonus = { musique }` (une musique de la
  bibliothèque), lu par `themeDe` ; un bonus mal formé est ignoré, le thème tient.
  - Scène `bonus` (migration `20261128090000`, seule). Commande `{ type: 'bonus', etape:
'karaoke' | 'couper' }` : chrono posé par la base (`KARAOKE_MAX_S`), il quitte un jeu comme
    une scène libre.
  - Régie : `BonusSoiree` (deux appuis pour lancer, un pour couper), absent sans bonus.
  - Écran : `BonusFairePart`, le karaoké du Blind test sans équipe ni points, sur le sapin, la
    ligne chantée en or.
  - Son : `extraitA(…, bonus)`, de son début, fondu de 3 s à la coupe. La chanson est téléchargée
    dès l'ouverture de l'écran.
  - La descente vers le PC ramasse aussi les identifiants cités par le thème.
- **Sons de la passe finale calés sur l'horloge audio** (même jour). Avant, le reel et la musique
  d'arrivée partaient de deux minuteurs, que le premier rendu de l'entrée retardait : en ligne, la
  musique est arrivée 0,3 s trop tôt par rapport au reel.
  - `Salle.tsx` fixe l'instant où la passe doit commencer (`departMs`, horloge de
    `performance.now()`) ; les deux sons le visent (`lecteur.jouerA`, `jouerFairePart(aMs)`).
  - Le lecteur les programme sur l'horloge audio (`start(quand)`), au plus tôt 500 ms avant leur
    heure, latence de sortie comprise (`getOutputTimestamp`). Un son en retard est pris en route,
    pour rester calé.
  - Un son programmé plus tard ne se fait pas couper par un son qui part avant lui.
  - Les animations de la passe, à thème (`AccueilFairePart`) ou classique (`Finale`), se calent sur
    le même instant au montage (`useAnimationsCalees`, `startTime`), avant la première image.
  - Le journal du lecteur note `audio` pour un son calé : l'instant, sur l'horloge audio, du début
    du fichier. `theme-faire-part.spec` exige 4 618 ms entre le reel et la musique, à 10 ms près
    (mesuré : 4 618), et le même départ pour toutes les animations de l'entrée.

## Conventions posées le 2026-11-28 (thème « faire-part » sur toute la soirée, musiques)

- **Toutes les scènes d'une soirée à thème** prennent son univers (`data-theme-scenes`, styles « T2 »
  de `faire-part.css`), **sauf l'ouverture et l'accueil** : rien ne trahit la surprise avant la
  bascule. `data-theme-soiree` dit seulement que le thème est prêt.
- Un fichier du thème par instant : `fond-<instant>` (musique de fond, `instantMusical`),
  `son-<son>` et `jingle-<jeu>`. Un rôle inconnu ou mal formé est ignoré, le thème tient.
- Les fonds restent très bas sous les voix et s'effacent avant les dix dernières secondes. La régie
  les coupe (« Musique pendant les jeux », `pilotage.musique_jeux`, migration `20261128100000`),
  jamais les musiques cochées ni le Blind test.
- Une lecture ratée se retente à 1,5 s, puis de plus en plus tard (10 s au plus), dans
  `useEtatSalle` : sans cela, l'écran gardait l'ancienne scène jusqu'à 20 s (vu en répétition).
- Musiques générées par `scripts/musiques-elevenlabs.mjs` : deux prises, choisies à l'oreille par
  l'utilisateur avant d'être installées. Demandes et fichiers des hôtes restent hors du dépôt.

## Conventions posées le 2026-11-29 (retours de l'essai)

Tranché le 2026-11-29 : le **titre bonus** du Blind test se joue comme un vrai titre ; le **karaoké**
peut se lancer même si **personne n'a trouvé** (remplace la règle du 2026-11-23) ; Points communs
montre le **point commun au raté** ; une soirée à thème a **un son par moment**, une **annonce à la
plume** dans son ouverture et **son morceau de clôture**. Les autres soirées gardent leurs sons.

- **Titre bonus** : `manches.options.bonus` désigne le **dernier** titre ; les autres se comptent
  sans lui (`placeDuTitre` côté client, `blind_du_joueur` en base). +100, puis karaoké ; « Terminer
  sans le bonus » tant qu'il n'est pas lancé. Case à la préparation. L'ancien bonus hors du jeu
  (`reglages.bonus`, scène `bonus`) reste dans le code, pour un thème qui le garde.
- **Karaoké sans gagnant** : action `chanter`, permise après une mauvaise réponse, une fois l'extrait
  fini, ou sur un titre révélé que personne n'a trouvé. La chanson repart où l'écoute s'est arrêtée,
  **aucun point**. Sans équipe, pas de couleur d'équipe : `.tu-karaoke--sans-gagnant` en donne une.
- **Points communs** : `secret_visible` ajoute la réponse à l'étape `echec` seulement ; jamais quand
  l'équipe trouve, ni sur un téléphone (testé). Migration `20261129090000`.
- **Un son par moment** : `DECLINAISONS` (`src/lib/sons.ts`) relie chaque moment (`devoilement`,
  `ordre`, `tableau`, `interlude`, `classement`, `depart-list2`, `cloture`) à un son de Team Up!.
  `son-<moment>` dans le thème le remplace ; sinon, le son de base joue, sans rien charger de plus.
  Le journal du lecteur note le son **vraiment joué**. Un accord calé sur l'image l'est dans le
  fichier (5 s pour `devoilement`, `ordre` et `cloture`).
- **Annonce** : `reglages.annonce = { cote, dessous }`, facultative (30 caractères par ligne).
  `entreeFairePart` la place entre la fin du reel et la musique des hôtes ; toute la suite se décale
  d'un bloc, et rien ne change sans elle. Le fond se tait dès la fin du reel.
- **Son et image sur le même minutage** : `src/lib/annonce.ts` (`ecritureDe`) donne l'instant de
  chaque geste (un mot, un point, un « ! »). L'écran les trace, et le son `son-ecriture` est monté
  dessus, hors du dépôt, par un script qui lit ce fichier : **il n'importe donc rien** (testé).
  Texte ou minutage changé : remonter le son. Mesuré : chaque geste à moins de 1 ms de l'image.
- Une copie invisible du nom sert à ranger l'annonce : mesurer par `offsetLeft` / `offsetTop`, jamais
  `getBoundingClientRect`, faussé par les animations ; et une fois **la police chargée**
  (`document.fonts.load`, pas `fonts.ready`, qui peut être tenue trop tôt : 39 px d'écart). Le nom
  bouge par `translate`, car son `transform` est déjà animé.
- La longue fin presque muette d'un son garde la musique du jeu baissée (`effacerLeFond` suit la
  durée du fichier) : la couper à la préparation.
- Quitter l'accueil annule aussi les sons de l'entrée **encore programmés** (`arreterFairePart`).
- **Après chaque descente vers le PC**, relancer le script de la soirée : la copie ramène l'ancien
  thème (`docs/soiree-sur-pc.md`).
- **Wi-Fi de la salle** : `soiree:pc` pose `NEXT_PUBLIC_WIFI_SALLE` sur le réseau du routeur
  seulement ; l'accueil demande alors de le rejoindre avant de scanner, à la place du prénom.
- **Gobelet sans chrono** (écart assumé à la spec v3, 45 s par duel) : l'animateur mène, au tournoi
  comme en duel. « Lancer le jeu » démarre la musique (`fond-cup`), qui dure toute l'étape ;
  « Arrêter le jeu » la coupe ; il se relance tant qu'il manque un résultat. Le `top` suit l'étape.
  `chronoDuelS('cup')` vaut `null` ; les 45 s du catalogue ne servent qu'à la durée prévue.
- **Jamais une valeur discrète (`visibility`) posée seulement dans le `to` d'une animation** :
  Chrome peut finir à 0,9999999999994458 selon le délai, et elle ne bascule qu'à 1. Le logo de la
  passe finale restait ainsi figé à côté de celui qui vole. Écrire `from, to`. Pour le reproduire,
  `animation.finish()` : un `currentTime` placé après la fin ne montre rien.
- **Relecture avant les points** : si l'état ne se relit pas (Surenchère, Portrait mystère, fin du
  quiz), la régie n'écrit aucun point et le dit.
- **E2e sur le PC des soirées** (2 cœurs) : `E2E_CHROME=1 pnpm exec playwright test <fichier>
--trace off`, un fichier à la fois. Le navigateur de Playwright y fige par moments, 10 s juste, les
  programmes qui utilisent le réseau (sonde HTTP comprise ; une horloge sans réseau ne s'arrête
  pas ; jamais vu avec le vrai Chrome ; AVG soupçonné, pas prouvé). L'enregistrement des traces
  sature le processeur : tournoi en 28,7 s sans lui, 1,8 min avec. Ce n'est **pas** un défaut de
  l'app : relancer ainsi avant de chercher.
- Une capture d'écran Playwright hérite de l'échelle du téléphone (5 040 px) et bloque la page
  plusieurs secondes : `deviceScaleFactor: 1` pour l'écran, et **animations figées**
  (`pause()`, puis `currentTime`) pour photographier ou mesurer un instant précis.
- Sans droits d'administrateur, `Get-NetFirewallRule` répond « Accès refusé » : avec
  `-ErrorAction SilentlyContinue`, on croit à tort qu'il n'y a aucune règle.

## Conventions posées le 2026-11-30 (fiabilité d'une soirée sur le PC)

Tranché le 2026-11-30 : l'entrée à thème est **validée telle quelle** (minutage, sons, styles, halo) ;
ne plus y toucher. Pannes provoquées pour de vrai, en pleine partie, sur une copie jetable.

- **Deux emplacements construits** (`.next-machine/a` et `b`, fiche `tu-version.json` écrite à la
  fin) : on construit dans l'autre, jamais par-dessus la version du routeur. Une construction ratée
  démarre la dernière bonne. L'empreinte porte sur ce qui part dans l'app, plus sur le commit : un
  commit de documentation ne reconstruit rien. Construire ne demande pas internet (vérifié, toute
  connexion de Node hors du PC bloquée).
- `soiree:pc` lance Next par `node`, sans pnpm, **relance l'app si elle s'arrête**, et sauvegarde
  toutes les 3 min (`pg_dump` en basse priorité, et un point lisible), aussi dans un dossier
  « TeamUp secours » d'une clé USB. `soiree-commun.mjs` est partagé avec `soiree:verifier`.
- `soiree:verifier` ne modifie rien (il se connecte seulement, puis se déconnecte, pour voir si les
  comptes de démo sont ouverts). **BLOQUANT** : à régler avant de commencer ; **À VOIR** : non.
- `scripts/soiree/*.ps1` : **UTF-8 avec BOM**, sinon Windows PowerShell 5.1 lit mal les accents.
  `demarrer.ps1` démarre ou reprend, sans toucher aux données.
- Le pare-feu : les règles habituelles ne valent que pour un réseau « Public », et Windows a déjà
  classé celui du routeur en « Privé ». `pare-feu.ps1` ouvre 3000 et 54321 au seul réseau du routeur.
- **« Accueil » touché trop tôt** : l'ouverture choisissait l'entrée à ce moment-là, et un thème
  encore en chemin donnait l'ouverture habituelle. `useThemeSoiree` rend `{ charge, enChemin }` ;
  tant que `enChemin` est vrai (30 s au plus), la boucle continue. Déjà prêt : rien ne change.
- **Blind test sans capitaine** : `{ type: 'commencer', sansBuzzers: true }`, une touche confirmée,
  visible seulement s'il en manque un. Une soirée se joue donc sans aucun téléphone. **Retiré le
  2026-12-15** : le Blind test ne demande plus de capitaine (« buzzer pour tous »).
- Comptes de démo : leur mot de passe est public. `soiree-comptes.mjs` les ferme pour la soirée et
  donne un nouveau mot de passe à l'animateur ; `--ouvrir-demo` les rouvre pour les tests.
  **Changer un mot de passe par l'administration supprime les sessions du compte** : une page
  ouverte marche jusqu'à la fin de son jeton (1 h au plus), puis se déconnecte (mesuré). Donc jamais
  pendant une soirée sans se reconnecter aussitôt.
- **Une copie de soirée reprend aussi la scène d'en ligne.** Sur « Accueil », l'écran s'ouvrirait sur
  la page déjà formée, sans l'entrée. Le script d'après-copie remet « Ouverture » tant que personne
  n'est inscrit, et `soiree:verifier` le signale.
- `powershell -Command` finit en erreur quand sa dernière recherche ne trouve rien (un port libre) :
  terminer par `; exit 0`. Remplacer l'app, c'est arrêter d'abord **son lanceur**, qui la relancerait.

## Conventions posées le 2026-12-01 (seuls les capitaines en direct)

Tranché le 2026-12-01, après un essai à 100 téléphones sur le PC des soirées (« ça lag trop ») :
pour le mariage du 5 décembre (environ 100 invités), **seuls les téléphones des capitaines sont en
direct**, les autres se mettent à jour **toutes les 15 à 20 s**. **Pour cette soirée seulement** : ni
en ligne, ni les autres soirées.

- La liste est `CAPITAINES_EN_DIRECT` (`scripts/soiree-commun.mjs`) : rien à cocher le soir même.
  `soiree:pc` la passe à l'app par `TU_CAPITAINES_EN_DIRECT`, lue **à chaque demande**
  (`src/serveur/direct.ts`), jamais figée dans la version construite. La même variable ajoute des
  codes, pour répéter sur une copie. En ligne, elle n'existe pas. À retirer après la soirée.
- Le serveur pose `evenement.capitaines_en_direct` dans l'état du téléphone (`etatPourJeton`), sans
  migration. Les règles sont dans `src/lib/direct.ts` (pur, testé). Hors direct, le téléphone
  **n'ouvre pas le temps réel** ; son délai est tiré à chaque fois et reste sous les 30 s au-delà
  desquelles la Salle et l'écran le croiraient déconnecté.
- Un téléphone qui devient capitaine passe en direct **à sa mise à jour suivante** (20 s au plus) ;
  l'éteindre et le rallumer le met à jour tout de suite. Il en sort de la même façon.
- **Sauf pendant un Blind test** (2026-12-15) : tout le monde y buzze, donc tous les téléphones y
  sont en direct (`seulsLesCapitaines`). Sur le PC, à une centaine de téléphones, le ralentissement
  du 2026-12-01 revient le temps de ce jeu : à remesurer avant de l'y jouer.
- À ne pas jouer dans ce mode : un quiz au téléphone (une question dure 30 s). PS4EPT n'en a pas. Au
  tournoi, un joueur peut voir son poste avec 20 s de retard : l'écran, lui, reste en direct.
- `soiree:verifier` lit `capitaines_en_direct` dans `GET /api/partie/<CODE>` ; son absence est
  **BLOQUANTE** pour une soirée de la liste.
- Mesuré au palier de 100 (96 téléphones après, médianes, une fois) : touche de régie → écran **2,7 s →
  0,39 s**, buzz → écran **2,4 s → 0,57 s**, PC 79 % → 50 %, aucune lecture en erreur (57 avant). La
  soirée entière : 110 contrôles sur 110, touche → écran 0,54 s en médiane (90e centile 1,2 s).
  100 inscriptions à la même seconde : 4 refusées après 10 s d'attente (un nouvel essai ne crée pas de
  doublon) ; étalées sur 40 s, toutes passent en 0,1 s.
- **Limites de la base locale**, loin de ce mode, mais à connaître à 100 téléphones en direct :
  - le temps réel coupe **tout** au-delà de 100 messages par seconde (un signal en compte un par
    téléphone abonné), et les téléphones **ne se réabonnent pas** ;
  - Kong ne tient que 512 connexions.
  - Les deux valeurs reviennent à chaque démarrage des conteneurs.
- Un essai de charge ne vaut que si les téléphones reçoivent les touches (« 6/6 téléphones en
  direct »). Une première soirée entière à 110 sur 110 ne prouvait rien : ils avaient perdu le signal.
- e2e : `capitaines-en-direct.spec.ts` ; sa soirée a un code fixe, donné au serveur par
  `playwright.config.ts`. Contre un serveur déjà ouvert sur `:3100`, ce réglage manque.

## Conventions posées le 2026-12-02 (Blind test à 100 joueurs)

Demandé le 2026-12-01 (« optimise tout ça, c'est le jeu à optimiser »). Aucune migration, aucune règle
de sécurité changée. Mesuré sur le PC des soirées, 100 inscrits et six capitaines en direct, dont un
vrai téléphone dans un navigateur ; chaque version jouée une fois, la version finale deux fois.

- **Karaoké** : `--tu-karaoke-avance` s'écrit image par image sur les seuls `.tu-karaoke__rempli`,
  **jamais sur la scène** : toutes les lignes voyaient sinon leur style recalculé (64 % d'un cœur sur
  l'écran, 60 % dans l'aperçu, en tamoul et en latin ; 6 % et 5 % après, par une correction simulée).
- **Pas de fête dans l'aperçu de la régie** (`Celebration`, `SalleContexte.apercu`). Seul, ce
  changement n'a pas donné de gain net ; il enlève un dessin inutile.
- **Le buzz se départage d'abord** : `buzzerBlind` appelle `buzzer_blind` avant toute lecture. La
  base vérifie la session ; le cookie d'une autre salle ne fait buzzer que son propre joueur.
- **Il part quand le doigt se pose** (`onPointerDown`), une seule fois. Le clic seul (clavier,
  lecteur d'écran) marche toujours.
- **Aucun étalement** quand seuls les capitaines sont en direct (`etalementMs`, `lib/direct.ts`).
- **Lecture rapide** (`lib/buzz.ts`, pur, testé) : pendant l'écoute d'un titre, au signal, l'écran
  lit aussi les deux lignes écrites par un buzz (`pilotage` et `passages`, même RLS), coupe la
  musique et montre l'équipe. La relecture complète suit. Ni la régie, ni les autres jeux.
  - Un buzz qui n'est pas plus récent que l'état affiché est ignoré.
  - Une relecture partie avant un buzz déjà montré est ignorée **si une autre est demandée**, jamais
    sinon : l'écran ne peut pas rester bloqué. D'où l'ordre du signal : `relire`, puis `lireLeBuzz`.
- **Mesuré** (médiane, pire cas) :
  - buzz → écran : 0,59 s (1,4) → **0,25 s (0,57)** ; la musique se coupe au même moment ;
  - touche de régie → buzzer prêt : 0,37 s → **0,15 s** ;
  - « Couper en fondu » 3 s après le début : 5,6 s (9,7) → **1,9 s (2,4)** ; 15 s après : 2,1 s (4,9)
    → **1,0 s (3,0)** ;
  - 22 bagarres (cinq capitaines à 40 ms d'écart) : un seul gagnant chaque fois, toujours le premier
    parti. C'était déjà le cas avant, sur 11.
  - Soirée entière à 100 : 110 contrôles sur 110 ; buzz → écran 0,46 s (1,3) → **0,17 s (0,35)**. Une
    coupe faite 2,5 s après le début du karaoké y a encore pris jusqu'à 4,2 s.
- **Reste à gagner** : à 100 joueurs, une lecture `etat_ecran` appelle `anime()` 571 fois. Sans charge,
  elle prend environ 60 ms, contre 17 ms sans la RLS, et 0,46 s au moment d'un buzz. Ne lire les
  joueurs qu'une fois, à résultat identique, ne fait gagner que 16 % (essayé, annulé). Tranché le
  2026-12-13 : `etat_ecran` vérifie les droits une fois (voir « retours du mariage »).
- e2e : `blind.spec.ts` (doigt posé, lecture complète lente, lecture en retard ignorée, fête absente
  de l'aperçu). Essais hors dépôt : `blindBuzz` de `Majorie & Harri/Répétition/repetition.mjs`.

## Conventions posées le 2026-12-04 (réponses expliquées, univers, chapitres)

Tranché le 2026-12-04 pour la soirée pédagogique du 6 décembre (immobilier, en ligne, 5 équipes) :
une **étape d'explication** après chaque réponse, sur une touche de la régie ; une **aide à la
reconnaissance** des mots de la Surenchère au téléphone (jamais un juge) ; un **univers** graphique
et sonore pour la soirée, sans toucher à l'ouverture ni à la charte.

- Moteur (`packages/game`) : action `expliquer`. Quiz : à l'étape `reponse`, `pilotage.indices`
  passe à `EXPLICATION_QUIZ` (5), sans changer d'étape, donc les téléphones gardent leur verdict ;
  proposée seulement si le contenu a une explication. Surenchère : après `tenu`, `rate` ou `podium`,
  `indices` à 1, une fois (commande `expliquerTheme`). Migration `20261204090000` : contrainte de
  `indices` à 0–5, et `secret_visible` ne donne à l'écran que le sujet pendant le défi
  (l'explication et les réponses attendues n'y arrivent qu'une fois le thème joué ; la régie voit
  tout, les téléphones n'ont jamais que le sujet et la bonne réponse).
- Contenu : dans le **secret**, facultatifs, par langue : `explication` (500), `visuel` (un
  pictogramme de `VISUELS`, le même pour toutes les langues), `attendues` (Surenchère,
  `[{ libelle, variantes }]`, saisies au back-office en « Libellé = var, var ; … », `*` pour un début
  de mot), `note` (Points communs : lue par l'animateur seul, jamais à l'écran). Vides, rien n'est
  gardé. `src/lib/reponses-expliquees.ts`, `FACULTATIFS` de `src/lib/contenus.ts`.
- Écran : `ReponseExpliquee.tsx` (la bonne réponse en vert, le pictogramme, le texte, réduits
  ensemble par `--tu-explication-echelle`) ; au mode téléphones, les réponses attendues que les mots
  non rayés rappellent sont cochées (« 3 sur 6 trouvées ») ; à la voix, la liste seule.
  Pictogrammes au trait dans `Pictogrammes.tsx` (encre du texte, accent sauge 200, trait barré
  framboise ; jamais le corail). Son : déclinaison `reponse-expliquee` (base `indice`). Contrôle :
  `/kit-ui/explication?jeu=quiz|surenchere|sans-visuel&visuel=…&tous=1`.
- Reconnaissance (`packages/game/src/reconnaissance.ts`) : accents, ponctuation, petits mots,
  pluriel, fautes de frappe (0 jusqu'à 3 lettres, 1 jusqu'à 7, 2 au-delà), la variante la plus
  précise l'emporte. À la régie, un mot reconnu en vert, un second mot de l'équipe sur la même
  réponse en orange pointillé (doublon probable), le reste sans couleur. **Rien n'est rayé tout
  seul.**
- Univers (`themes_soiree.theme = 'univers'`, `src/lib/univers.ts`, `useUniversSoiree`) : un décor
  (`reglages.decor`, seul « plan » : papier quadrillé d'architecte et plan coté d'un deux-pièces,
  dans l'habillage du plateau, donc retiré avec lui) et des sons rangés comme ceux du faire-part
  (`fond-<instant>`, `son-<son>`, `jingle-<jeu>`, `ambiance`, lecture commune `rolesSonores`).
  L'ouverture, l'accueil et les scènes restent ceux de Team Up!. Fichiers dans le bucket `themes`,
  posés par la clé de service ; ceux d'une soirée de client restent hors du dépôt.
- Chapitres : `manches.options.titre` (60 caractères, une langue), au-dessus du nom du jeu à sa
  présentation et au programme (`chapitreDe`). Posé par script, pas encore à la préparation.

## Conventions posées le 2026-12-05 (jetons, 10 par question)

Tranché le 2026-12-05 pour la soirée Prop28 du 06/12 : une variante du Quiz aux jetons **sans
élimination**. À chaque question, le capitaine reçoit **10 jetons neufs** et les répartit sur les
quatre réponses ; ceux posés sur la bonne réponse sont gagnés, les autres perdus. À la fin, la
**moyenne** de jetons bien placés par question, et **10 points par jeton bien placé** (500 au plus
sur 5 questions). Choisie **au lancement**, par une seconde touche de la régie.

- Commande : `{ type: 'commencer', mode: 'jetons-question' }` écrit `options` `{ mode: 'jetons',
jetons: 10, par_question: true }` ; « Mode jetons » écrit `par_question: false` (une relance
  garde les options). Mêmes capitaines exigés. `jetons-question` est un `ModeExplication` : script
  `qcm2-jetons-question` (mêmes décors), touche « Expliquer (jetons, 10 par question) ».
- Base (migration `20261205090000`, trois fonctions reprises, `etat_ecran` intact) :
  `jetons_quiz` garde sa forme ; dans la variante, `depart` = les jetons de chaque question et
  `restants` = les jetons **gagnés** depuis le début. `miser_quiz` y contrôle la mise sur `depart`.
  `quiz_jetons_du_joueur` y donne `jetons` (ceux de la question, puis ceux bien placés une fois
  révélée), `par_question`, `gagnes` et `questions` (révélées, pas annulées).
- Côté app : `jetonsParQuestion`, `jetonsAPoser`, `questionsJouees`, `moyenneDe`
  (`src/lib/jetons.ts`) ; `moyenneParQuestion`, `JETONS_PAR_QUESTION`, `POINTS_PAR_JETON_PLACE`
  (`packages/game`) ; `fin` du quiz prend `parUnite` (10 ici, 100 sinon). Une équipe à zéro gagné
  n'est jamais « sans jetons ».
- Tests : `packages/game`, `tests/jetons.test.ts`, `tests/pilotage-etapes.test.ts`,
  `tests/quiz-jetons.test.ts` (base).

## Conventions posées le 2026-12-13 (retours du mariage)

Bilan du mariage du 5/12 (sondage de 31 invités, sauvegardes du PC) : 3 jeux sur 5 joués, l'estimation
prévoyait environ 45 min pour Blind test, Ciné-mime et Surenchère, qui en ont pris 94. On buzzait avant
d'avoir écouté. Un capitaine a touché « Créer ma carte » au lieu du buzzer. Et « on ne savait pas où on
en était ». Tranché le 2026-12-13 : le créneau compte **les jeux seulement** (l'accueil est estimé à
part) ; **5 s d'écoute** avant le buzz ; le classement **à l'écran et au téléphone**.

- **Durée** (`packages/game/src/programme.ts`) : une unité coûte son **chrono tel que réglé** (passé par
  `elementDuProgramme`, `chronoDeLaManche` : `chrono_s`, `chrono_telephones_s` selon le mode,
  `extrait_s`, trois tours du Portrait) plus un temps **hors chrono mesuré** (`TEMPS_DES_JEUX`, calé
  sur le 5/12 et les soirées en ligne) ; chaque jeu ajoute son **ouverture** (`OUVERTURE_JEU_S`,
  150 s : présentation, explication, tirage). Plus de + 15 % (sauf le tournoi, dont la séquence n'a
  pas de temps mesuré). L'accueil : `dureeAccueilS` (15 min + 20 s par invité attendu), affiché à la
  préparation, hors créneau. `dureePrevueS` (la mesure) n'inclut pas l'ouverture, qui précède
  `commence_le`. Le test de `programme` exige le 5/12 à 5 % près.
- **Fin prévue** (`src/regie/FinPrevue.tsx`, au pilotage au-dessus du programme) : `resteDuProgramme`
  (`src/lib/mesure.ts`, pur, testé : passages non terminés, ouverture des jeux pas commencés, un jeu
  par équipe compté sur `equipes_prevues` avant la formation) ; l'heure de fin, celle du créneau
  depuis `commence_le`, et une alerte au dépassement. Rien au premier rendu (heure du navigateur).
- **Blind test, écoute minimale** (migration `20261213090000`) : `manches.options.ecoute_min_s`
  (0 à 15, 5 par défaut, absent = 5 : les soirées déjà préparées en profitent), lu par
  `ecoute_min_blind` en base et `ecouteMinDe` dans `packages/game`. `buzzer_blind` refuse
  « trop tôt » (`PT409`, `RefusBuzz` `tot`) tant que l'écoute cumulée du titre n'a pas atteint le
  minimum : après une relance, ouvert tout de suite. `blind_du_joueur` donne `buzz_ouvre_ms` (heure
  de la base) et ne met `peut_buzzer` à vrai qu'à l'ouverture. Le téléphone compte à rebours sur le
  bouton (+ 150 ms de marge), l'écran dit « les buzzers s'ouvrent dans N » (`ouvertureBuzzMs`, le
  même calcul). Le « Buzz » de secours de la régie n'y est pas soumis. Sans la migration, le client
  tient (pas de compte à rebours).
- **Buzzer stable** : le capitaine est en direct (`prioriteDuDirect`, `blindUrgent`) de `pret` à
  `pause`, bloqué compris : ni barre du bas ni « Ma partie » pendant un titre. Son bouton est
  **toujours rendu** à la même place, grisé quand il ne peut pas buzzer. Les coéquipiers : inchangé.
- **Classement entre deux jeux** : la scène Programme met le classement à côté des jeux dès qu'une
  équipe a des points (une seule colonne de jeux alors ; `.tu-stage-programme`,
  `--tu-stage-programme-rangs`, nom long réduit par `useTenirEnLargeur`). Au téléphone (migration
  `20261213100000`) : `pilotage_suivre_podium` publie aussi, **provisoire** (`final` faux), à
  l'arrivée du Programme et quand la scène Classement est quittée après 5 s ; `classement_du_joueur`
  le donne en direct pendant cette scène. Rien tant qu'aucune équipe n'a de point ; un Programme qui
  montre les mêmes points que le podium final le garde final. Une ligne sans `final` (publiée avant)
  se lit finale. « Voir le podium » (Ma partie) reste réservé au podium final.
- Tests : `packages/game` (durée, écoute), `tests/mesure.test.ts`, `tests/priorite.test.ts`,
  `tests/blind.test.ts` et `tests/classement-public.test.ts` (base), `e2e/blind.spec.ts` (compte à
  rebours, refus, bouton à `pret`), `e2e/parcours-joueur.spec.ts`, `e2e/programme-classement.spec.ts`
  (8 équipes et 7 jeux en 1 920 × 1 080).
- **`etat_ecran` vérifie les droits une fois par lecture** (migration `20261214090000`) :
  `security definer`, avec la garde `public.anime(e.id)` dans son `where` (sinon `null`, comme
  quand la RLS cachait l'événement). La RLS appelait `anime()` à chaque ligne lue : 150 à 177 ms par lecture sur
  PS4EPT (73 joueurs), 35 ms après, réponse identique sur les 7 soirées locales, écran et régie.
  **Toute reprise future d'`etat_ecran` garde `security definer` et cette garde**, et ses lectures
  restent bornées à la soirée (événement, manche ou passage), fonctions appelées comprises.
  `tests/pilotage.test.ts` : autre animateur, animateur désactivé, code inconnu → `null` ; admin
  lit ; anon refusé.
- **Lecture rapide des mots** de la Surenchère au téléphone (`lib/mots.ts`, `attendDesMots`,
  `avecLesMots`, `garderLesMots`) : pendant le chrono, un signal `mises` fait lire les seules lignes
  de `mots_surenchere` du thème (les comptes à l'écran, les listes à la régie), et la relecture
  complète suit 400 ms après, une pour la rafale. Même principe que le buzz du Blind test.
- Préparation sur téléphone : l'aperçu des marques (logo du partenaire) passe le nom sous le
  pictogramme. Côte à côte, ils élargissaient la page, et le navigateur décalait les appuis
  (`duels-export` rouge du 04/12 au 13/12). Une page de la régie ne doit jamais dépasser la largeur.
- Sur la base du PC, il y a un second admin : `back-office.test.ts` (« dernier admin actif ») y
  désactive alors `admin@teamup.test`, et les tests qui ont besoin de lui échouent ensuite. Le
  réactiver en SQL après une suite complète ; en CI, il est le seul admin.
- Sur le PC des soirées : le worktree n'a pas `supabase/.temp` (ignoré). Sans ses fichiers de version,
  `supabase start` prend un stockage plus ancien que celui qui a migré la base, et tout dépôt échoue
  (`42P10`). Recopier `*-version` et `storage-migration` depuis le dossier principal avant de démarrer.

## Conventions posées le 2026-12-15 (logo perdu)

- Du 2026-12-04 au 2026-12-14, le pictogramme du logo était invisible sur l'app et la vitrine :
  les dessins des réponses expliquées avaient repris le nom `.tu-picto`, qui lui retirait sa
  taille. Ils s'appellent `.tu-dessin`. **Avant de créer une classe `tu-*`, chercher si elle
  existe déjà** dans `packages/ui/src/styles` ; `tests/styles-marque.test.ts` garde `.tu-picto`.
- Portrait mystère : on vote pour « la bonne carte » (plus « la bonne personne » : les noms ne
  sont pas toujours des personnes), en fr, en et ta.

## Conventions posées le 2026-12-15 (groupes du Ciné-mime, démarrage)

Tranché le 2026-12-15, après le mariage du 5 (Ciné-mime de 41 min, dont 11 à former les groupes ;
cinq invités n'avaient pas compris la règle) : **l'app tire les groupes**, au hasard, **2 à 4 selon
la taille de l'équipe** ; chacun voit **son groupe, sa place et son rôle** ; pour se retrouver après
le dévoilement, des **bracelets lumineux** sont envisagés (matériel, hors app) et le téléphone fait
office de bracelet en attendant. « On est au complet » et le compte à rebours : non retenus.

- Logique pure (`packages/game/src/cinemime-groupes.ts`) : `nombreDeGroupes` (5 au plus par
  groupe, 2 à 4, jamais plus que de joueurs), `formerGroupes` (tailles à une personne près, prénoms
  rangés), `roleDuGroupe` (`regarde` le groupe 1, face à l'écran ; `refait` ceux du milieu ;
  `devine` le dernier ; `seul` pour une équipe d'une personne), `groupesDe` (relecture sans
  confiance), `groupeDuJoueur`.
- Les groupes vivent dans `manches.options.groupes_mime` (`{ équipe : [[{ id, prenom }], …] }`),
  **aucune migration** : `enregistrer_etape` fusionne les options, et `etat_joueur` donnait déjà
  `manche.options` au téléphone, qui s'y trouve par son identifiant. Le film et la vidéo ne vont
  toujours vers aucun téléphone. `recommencer_manche` garde les groupes.
- Régie : « Commencer : Ciné-mime » relit les joueurs (comme le tirage d'un duel) et tire les
  groupes de toutes les équipes du jeu, au hasard du navigateur (`src/regie/tirageGroupes.ts`) ;
  une manche reprise qui a déjà ses groupes les garde. `PanneauCinemime` montre les groupes de
  l'équipe qui joue, et **« Refaire les groupes »** à l'étape `pret` seulement (commande
  `groupesCinemime`, refusée ailleurs) : un nouveau tirage pour les équipes qui n'ont pas encore
  joué le tour en cours (`equipesARegrouper`, `src/lib/cinemime.ts`), les autres gardées.
- Écran (`CineMime`, `cinemime.css`) : à `pret`, « Équipe X, à vos places ! », une carte par
  groupe (numéro, place, rôle, prénoms ; le groupe 1 à la couleur de l'équipe) et « On mime la
  scène, pas le titre. Sans un mot ! » ; à `extrait`, les prénoms du groupe 1 ; à `lance`, la
  chaîne des groupes sous le chrono ; au verdict et à la revue, « Ensuite : équipe Y, groupe 1
  face à l'écran ! ». Une manche sans groupes garde l'affichage d'avant.
- Téléphone : `GroupeCine` sur « Ma partie » pendant tout le Ciné-mime (groupe n sur k, place,
  rôle, coéquipiers du groupe). **« Montrer ma couleur »** (`MontrerCouleur`, onglet Équipe et
  « Ma partie », hors des jeux) : tout l'écran à la couleur de l'équipe, son numéro et son nom en
  très grand ; rien ne part au serveur.
- Règle courte et explication animée réécrites (fr, en, ta ; le tamoul reste à relire) ; le décor
  `groupes-cine` montre trois groupes numérotés.
- Contrôle sans base : `/kit-ui/cinemime?equipes=6&joueurs=13&etape=pret|extrait|lance|trouve|revue|telephone&langue=fr|en|ta`.
- Tests : `packages/game/src/cinemime-groupes.test.ts`, `tests/cinemime-groupes.test.ts`,
  `tests/pilotage-etapes.test.ts`, `e2e/cinemime.spec.ts` (6 équipes de 13 en 1 920 × 1 080, aucun
  prénom coupé, carte du téléphone, retardataire placé par « Refaire les groupes »).

## Conventions posées le 2026-12-15 (buzzer pour tous)

Tranché le 2026-12-15 : au Blind test, **tout joueur qui a une équipe buzze**, sans mode capitaine à
côté ; **celui qui buzze répond seul** (son prénom à l'écran) ; une mauvaise réponse **bloque toute
son équipe** sur ce titre. Points, chronos (7 s pour répondre, 5 s d'écoute), titre bonus, karaoké et
relance par la régie : inchangés.

- Base (migration `20261215090000`) : `buzzer_blind` refuse un joueur **sans équipe** (« sans
  équipe »), plus un non-capitaine ; il écrit `buzz_par` (`{ id, prenom }`, prénom recopié au buzz)
  à côté de `buzz` (le numéro de l'équipe) et le renvoie. `blind_du_joueur` : `peut_buzzer` pour tout
  joueur qui a une équipe, plus `buzz_prenom`, `moi` et `trouve_prenom`. Le client tient sans la
  migration (équipe sans prénom ; « pas capitaine » se lit comme « sans équipe »).
- Moteur : `ResultatBlind.buzzPar` et `trouvePrenom`, lus et réécrits par `resultatBlindDe` /
  `resultatBlindVers` (sinon la régie effacerait le prénom à sa touche suivante). « Bonne » recopie
  le prénom dans `trouvePrenom` ; un buzz de la régie n'a pas de prénom.
- Téléphone : le buzzer pour tous, toujours rendu de `pret` à `pause` (`blindUrgent` sans
  capitaine) ; « À vous ! », « {prénom} a buzzé pour votre équipe », « {prénom}, de l'équipe n, a
  buzzé… », « Votre équipe a la main » (buzz de la régie).
- Écran : au buzz, le prénom en grand (`blind-prenom`), l'équipe dessous, « À vous de répondre ! » ;
  « Trouvé par {prénom} · {équipe} » ; « La main sur le buzzer ! », « Les autres équipes, préparez
  vos buzzers ! ». La lecture rapide du buzz porte le prénom (il est dans `passages.resultat`).
- Régie : plus de contrôle des capitaines avant le Blind test, plus de « Commencer sans tous les
  buzzers » (`sansBuzzers` retiré) ; « Buzz <équipe> » reste pour un invité sans téléphone ou un
  téléphone en panne ; « {prénom} ({équipe}) a la main ».
- Capitaine : son explication ne dit plus qu'il buzze pour l'équipe.
- Tests : `packages/game` (`blind.test.ts`), `tests/blind.test.ts` (non-capitaine, sans équipe,
  deux joueurs d'une équipe et quatre de trois équipes en même temps, coéquipier bloqué),
  `tests/priorite.test.ts`, `tests/direct.test.ts`, `tests/pilotage-etapes.test.ts`,
  `e2e/blind.spec.ts` (trois joueurs sans capitaine), `e2e/parcours-joueur.spec.ts`.

## Conventions posées le 2026-12-15 (conduite des jeux, lot B)

Suite du lot A (2026-11-27), même principe : **l'écran dit qui joue et quoi faire maintenant**,
**une touche de régie dit ce que la salle verra ou qui marque**. Aucune migration, règles et
barèmes inchangés. « Réponses verrouillées ! » et « Hors jeu ! » sont gardés.

- Quiz : une fois les réponses ouvertes, l'en-tête de l'écran donne la consigne du mode
  (« Rejoignez la zone A, B, C ou D ! », `consigneTelephone`, `consigneJetons`) à la place du
  compteur de réponses ou de mises, qui reste à la régie. Régie : « Ouvrir les réponses · 30 s »,
  « Révéler la bonne réponse », « Terminer le quiz et donner les points » (téléphone, jetons) ou
  « … et compter les survivants » (croix), « En attente : {équipes} » quand « Révéler » attend.
- Portrait mystère : la consigne du mode sous le numéro de la cible (`portrait-consigne`) ;
  « Clore les votes de cet indice », précédé de « Votes attendus : … » (`equipesAttendues`,
  `src/lib/portrait.ts`).
- Photo : « Aux héros de la fête de choisir leur photo préférée ! » pendant le choix ; un thème
  vide annonce le suivant ; à la régie, la miniature de chaque photo au-dessus de son bouton
  (`usePhotosSignees`), « Passer ce thème sans gagnante ».
- Duels : « Venez à la table de jeu ! » au face-à-face.
- Surenchère au téléphone : « Les autres, soufflez vos idées à votre capitaine ! » sous le
  chrono, « Temps écoulé · l'animateur vérifie les mots » avant le classement ; « mots retenus »
  et « Valider le classement des mots » à la régie.
- Équipes : « Gardez votre téléphone à portée de main. » pendant la formation ; « Retrouvez votre
  équipe ! » et « Elle est aussi sur votre téléphone. » sur une ligne (`.tu-stage-titre-ligne`).
- Classement : le journal des scores est lu **à chaque affichage**, rechargement et aperçu
  compris ; une colonne donne les points du dernier jeu (`gainsDuDernierJeu`, dont `totauxAvant`
  dérive), sous « Dernier jeu : {jeu} ». Lecture ratée ou aucun jeu : pas de colonne. Deux
  équipes ou plus à égalité en tête, avec des points : « En tête à égalité : … »
  (`egaliteEnTete`). L'animation reste réservée à la vue en direct.
- Régie, liaison (`src/regie/EtatConnexion.tsx`) : « Connexion à la salle… », « Régie
  connectée », puis, si le canal tombe, « Connexion perdue · l'aperçu montre le dernier état
  reçu. » et « Relire l'état de la salle ».
- Régie, outils repliés (`src/regie/Repli.tsx`) : bruitages, messages, avis et scènes libres,
  fermés par défaut ; le navigateur retient l'ouverture de chacun (`localStorage`,
  `tu-regie-repli:<nom>`). Restent visibles l'aperçu, le volume, « Dévoiler les équipes », la fin
  prévue et le programme. Le titre des messages compte ceux que l'écran peut encore montrer
  (`messagesRecents`). **Un e2e qui touche un de ces outils l'ouvre d'abord** par
  `ouvrirRepli(page, 'sons' | 'messages' | 'avis' | 'scenes')` (`e2e/regie.ts`), qui attend
  `data-pret` (l'ouverture retenue est posée). Les scripts de recette locaux (`recette-*`,
  `soiree-100`) n'ont pas été adaptés.
- Correction des scores : « {équipe} · 220 → 200 points » avant d'enregistrer, « Retirer 20
  points » ou « Ajouter 30 points » sur la touche (`apercuCorrection`, `src/lib/correction.ts`).
- **Mouvement réduit** : la règle globale de `reset.css` met les transitions à **0 s**, plus à
  0,01 ms. Une durée non nulle faisait passer en transition toute propriété qui change (taille du
  texte comprise) : `useAjusterTexte` mesurait l'ancienne taille et les textes trop longs de
  l'écran commun débordaient sur un PC réglé sans animations. `tests/styles-marque.test.ts` le
  garde. Aucun code n'attend la fin d'une transition.
- Contrôle sans base : `/kit-ui/consignes?scene=…&equipes=8&joueurs=19&langue=fr|en|ta` (quiz
  dans ses trois modes, formation, équipes, Portrait, Photo, duel, Surenchère au téléphone). Le
  classement et la régie demandent une base : leurs contrôles sont dans les e2e
  (`plateau.spec`, `cloture.spec`).
- Textes fr, en, ta ; le tamoul reste à faire relire.

## Conventions posées le 2026-12-20 (exemple d'un jeu)

Demandé le 2026-12-20 pour une soirée : au Blind test et au Quiz, le **premier passage peut être un
exemple**, joué comme les autres, qui **ne compte pas**. Aucune migration.

- `manches.options.exemple` (case à la préparation, avant le lancement, à partir de deux passages).
  `src/lib/exemple.ts` (pur, testé) dit si c'est l'exemple et numérote les autres sans lui
  (« Titre 1 sur 10 ») : `placeDuTitre` et `placeDeLaQuestion` à la régie et à l'écran,
  `placeSansExemple` au téléphone, qui reçoit déjà les options de la manche.
- Blind test : « bonne » n'écrit ni score ni points sur l'exemple ; karaoké et fête restent.
- Quiz : l'exemple se révèle et s'explique normalement ; « Fin de l'exemple : jouer la question 1 »
  pose `resultat.annulee` (comme une question annulée, lot 7), donc la base rend les jetons et ne
  compte ni élimination ni points. Quitté par une scène libre une fois révélé, il sort du compte à
  la reprise. « Terminer le quiz ici » n'y est pas proposé.
- Le téléphone lit les options de la **première manche en cours** (`etat_joueur.manche`) : un jeu
  d'avant quitté sans « Terminer la manche » lui fait afficher « Question 1 sur 6 » au lieu
  d'« Exemple ». L'écran, la régie et le compte restent justes.
- Karaoké : les paroles d'une soirée se préparent hors du dépôt (`.lrc` fournis par l'utilisateur,
  jamais recopiés) ; leur calage se mesure sur le son (énergie de la voix au début des lignes) :
  jusqu'à 0,9 s d'avance, c'est l'ordinaire de ce qui a été validé.

## Conventions posées le 2026-12-24 (chrono du Mime, jeu bonus caché)

Pour la soirée du 24/12 (trame de l'utilisateur) : 3 min 30 par passage de Mime, et un jeu bonus
« à cacher », joué si le temps le permet. Aucune migration.

- `manches.options.chrono_s` règle aussi le Mime (`chronoMimeS`, 60 à 300 s, 150 par défaut). L'écran
  lit la durée posée au pilotage. La préparation l'affiche ; elle ne se saisit pas encore.
- `manches.options.bonus_cache` : tant que le jeu est `a_venir`, il manque au programme de l'écran, à
  la numérotation des jeux et à la fin prévue ; la régie le marque « bonus caché ». Présenté puis
  lancé, il redevient un jeu comme les autres (`bonusCache`, `programmeVisible`,
  `src/lib/programme.ts`). Posé par script.
- Au-delà de 20 réponses attendues, la régie les replie dans un `<details>`.
- Musiques du Blind test : l'écran les télécharge toutes quand le jeu est présenté (94 Mo pour 12
  titres). Pendant ce temps, ses lectures prennent jusqu'à 11 s (mesuré) ; ensuite, 0,4 s. Présenter
  le jeu une fois avant l'arrivée des invités, puis garder l'écran ouvert.
- Karaoké : la couleur ne s'étire plus jusqu'à la ligne suivante (`dureeChantee`, `src/lib/paroles.ts`).
  Elle suit les syllabes de la ligne au rythme médian de la chanson, 85 % de l'écart au plus, puis
  attend. Réglé sur les fins de voix de sept chansons (écart médian 0,70 → 0,36 s). Un `.lrc` ne cale
  que les lignes : ce n'est pas un suivi mot à mot.
- Blind test, titre bonus (demandé le même jour, sans migration) : « Jouer le titre bonus maintenant »,
  avant de lancer un titre ou après l'avoir révélé (`{ type: 'suivant', bonus: true }`,
  `bonusAvantSonTour`), puis les titres restants reprennent. « Garder le bonus pour la fin » le
  remet à sa place tant qu'il n'est pas lancé. Sans la touche, il reste le dernier ; « Terminer
  sans le bonus » n'est proposé que s'il ne reste que lui.
- Paroles du karaoké : une ligne peut porter `fin_ms`, l'instant où la voix la finit (sans migration,
  `paroles_bien_formees` ignore les autres clés). `dureeChantee` le préfère au rythme estimé. Posé
  par script, mesuré sur la voix ; réenregistrer les paroles au back-office le retire.
