# Jouer une soirée depuis le PC, sans internet

Le PC sert l'app sur le wifi du routeur de la salle (Cudy, réseau `TeamUp`). Les invités s'y
branchent et scannent le QR de l'écran. Rien ne passe par internet pendant la soirée. Voir aussi
`CLAUDE.md`, section « Conventions posées le 2026-11-28 (soirée sur le PC) ».

## La veille, avec internet

1. Démarrer Docker Desktop, puis lancer `pnpm db:start`.
2. Lancer `pnpm soiree:descendre --code PS4EPT`.
   - La soirée, ses contenus, ses musiques, ses scènes et son thème descendent de l'en-ligne vers
     le PC. Le script vérifie ensuite la copie (lignes et fichiers).
   - Si la copie a déjà servi à une répétition, ajouter `--remise-a-zero`.
   - La première fois, le script donne le mot de passe du compte d'animateur **sur le PC**. Ce
     compte garde ton e-mail habituel.
3. **Si la soirée a son script d'après-copie**, le lancer. Il est rangé hors du dépôt, à côté du
   `theme.json` de ses hôtes : `node "<dossier du thème>/apres-la-copie.mjs" --code PS4EPT`.
   - La copie ramène le thème en ligne, qui peut être plus ancien. Le script installe la version de
     ce PC, termine les réglages de la soirée, puis vérifie le tout. Il doit finir par « est prête ».
   - **À relancer après chaque descente.** Avec `--verifier`, il contrôle sans rien modifier.
   - Ensuite, faire les changements sur le PC : ceux faits en ligne n'y arriveront pas.
4. PC branché au routeur, lancer une fois le démarrage (voir « Sur place »).
   - Il construit l'app pour l'adresse du PC sur le routeur, puis la démarre. Il la reconstruit
     aussi quand elle a changé (une à deux minutes, sans internet).
   - Pour ne rien construire sur place, préparer sa version après chaque mise à jour, même sans le
     routeur : `pnpm soiree:pc --code PS4EPT --ip 192.168.10.244 --construire`.
   - La vérification qui suit doit finir par « PRÊT ».
5. Un nouveau mot de passe pour la régie **sur le PC** :
   `node apps/app/scripts/soiree-comptes.mjs --code PS4EPT`. Le script le donne une seule fois. Il
   ferme aussi les comptes de démo : leur mot de passe est public, et la régie s'ouvre depuis le
   wifi des invités. Après la soirée, `--ouvrir-demo` les rouvre pour les tests.
   - **Avant d'ouvrir la régie et l'écran** : une connexion déjà ouverte se coupe dans l'heure. En
     cours de soirée, se reconnecter aussitôt sur la régie, puis recharger l'écran.
6. L'affiche du Wi-Fi : `node scripts/soiree/affiche-wifi.mjs --sortie "Affiche Wi-Fi.pdf"`. Le
   mot de passe du routeur, demandé par le script, n'est gardé que dans l'affiche.
7. Une clé USB avec, à sa racine, un dossier « TeamUp secours » : pendant la soirée, l'app y copie
   le point sur la partie et la dernière sauvegarde.

**Après la descente, ne plus lancer `pnpm db:reset`** : il efface la base du PC.

## Sur place

**Avant tout**, parce que la mémoire est le point faible de ce PC (vu en répétition) : le
redémarrer, le brancher sur secteur, n'ouvrir dans Chrome que l'écran et la régie. Lancer l'app dans
une fenêtre PowerShell, **Claude Code fermé** : il arrête ses commandes quand la mémoire manque.

1. **Le pare-feu**, une seule fois : `powershell -ExecutionPolicy Bypass -File scripts\soiree\pare-feu.ps1`,
   puis accepter l'autorisation. Windows peut classer le réseau du routeur en « Privé », que ses
   règles habituelles n'ouvrent pas : sans celle-ci, aucun téléphone n'entre.
2. **Le routeur.** L'allumer, puis brancher le PC **en câble** sur un port LAN. Son adresse
   habituelle est `192.168.10.244`. Si elle change, le démarrage reconstruit l'app et le QR suit.
3. **Le démarrage** : `powershell -ExecutionPolicy Bypass -File scripts\soiree\demarrer.ps1 -Code PS4EPT`.
   - Il démarre Docker, la base et l'app, lance la vérification, puis ouvre la régie et l'écran.
     Ce qui tourne déjà est laissé tel quel : **après une panne ou un redémarrage du PC, c'est la
     même commande**.
   - L'app tourne dans sa propre fenêtre, réduite : **ne pas la fermer**. Si elle plante, elle
     redémarre seule.
4. **L'écran** : glisser sa fenêtre sur le projecteur, F11, puis « Activer le son ». **La musique
   doit s'entendre avant de toucher « Accueil ».**
   - Toujours l'ouvrir par `localhost` sur le PC : ses fichiers et sa musique sont là.
5. **La régie**, avec le compte du PC, ou depuis une tablette branchée au wifi `TeamUp` (adresse
   affichée par le démarrage).
6. **Les invités** se branchent au wifi `TeamUp` (avec l'affiche), puis scannent le QR de l'écran.
   Un téléphone qui reste sur sa 4G ne joint pas le PC : lui faire couper ses données mobiles.

## Seuls les capitaines en direct (PS4EPT)

Pour cette soirée, d'environ 100 invités, **seuls les téléphones des capitaines suivent en direct**.
Les autres se mettent à jour **toutes les 15 à 20 s**. L'écran et la régie ne changent pas. Il n'y a
rien à régler : la vérification doit dire « seuls les téléphones des capitaines sont en direct ».

- **Après la formation des équipes**, attendre 20 s avant de lancer un jeu : chaque capitaine passe
  alors en direct.
- **Un capitaine nommé en cours de soirée** passe en direct en 20 s au plus. Pour aller plus vite, il
  éteint l'écran de son téléphone, puis le rallume.
- **Au tournoi**, un joueur peut voir son poste avec 20 s de retard : il regarde le grand écran.
- **Au Blind test**, le buzz part dès que le doigt touche le bouton : prévenir les joueurs de ne
  pas le garder sous le pouce. Au karaoké, laisser chanter 10 s au moins avant « Couper en fondu » :
  l'écran répond alors plus vite. Tout le monde y buzze (2026-12-15), donc tous les téléphones y
  sont en direct : à remesurer sur le PC avant une grosse soirée.
- **Ne pas jouer de quiz au téléphone** ce soir-là : les joueurs verraient la question trop tard.
- Si la vérification affiche « tous les téléphones sont en direct », fermer la fenêtre de l'app, puis
  relancer le démarrage.

Le réglage est dans `CAPITAINES_EN_DIRECT` (`apps/app/scripts/soiree-commun.mjs`). Pour répéter sur
une copie, ajouter son code avant de lancer l'app et la vérification, dans la même fenêtre :
`$env:TU_CAPITAINES_EN_DIRECT = 'CODE'`.

## Si quelque chose lâche

- **L'app ou un service** : attendre 30 s, tout redémarre seul. Sinon, relancer le démarrage.
- **Le wifi** : l'écran, la régie et les jeux continuent. Sans aucun téléphone, inscrire les invités
  à la Salle, et lancer le Blind test normalement : la régie buzze pour l'équipe qui lève la main
  (« Buzz <équipe> »).
- **Les sauvegardes** : toutes les 3 minutes, la base entière (60 dernières) et
  `ou-en-est-la-soiree.txt` (classement, jeux, équipes) vont dans `TeamUp sauvegardes\<CODE>`, dans
  le dossier de l'utilisateur, et sur la clé USB. Le fichier texte suffit pour finir sur papier.
  Pour relire une sauvegarde, sans toucher à la base de la soirée :
  `docker exec supabase_db_teamup createdb -U postgres relecture`, puis `pg_restore` dedans.
- **La construction échoue** : l'app démarre sur la dernière version réussie pour cette adresse.
  `pnpm soiree:pc --code PS4EPT --sans-construire` la démarre directement.
- **Vérifier sans rien changer** : `pnpm soiree:verifier --code PS4EPT`. « BLOQUANT » se règle
  avant de commencer ; « À VOIR » n'empêche pas de jouer.

## Sur un second PC

Pour remplacer le PC des soirées. **À préparer à l'avance, avec internet** : sans connexion dans la
salle, rien ne se télécharge. GitHub garde le code, la base en ligne garde la soirée, ses chansons et
ses films. Le dossier privé de la soirée (thème, script d'après-copie, boutons) est **hors de ce
dépôt, qui est public** : le reprendre de sa sauvegarde privée.

1. Installer Git, Node 22.20, pnpm 10.17 (`npm install -g pnpm@10.17.0`), Docker Desktop et Chrome.
   Démarrer Docker Desktop.
2. Dans PowerShell, récupérer la version figée pour la soirée :

   ```powershell
   git clone --branch jour-j-2026-12-05 https://github.com/darvinho93-boop/TeamUp.git
   cd TeamUp
   pnpm install --frozen-lockfile
   pnpm db:start
   node scripts/soiree/env-local.mjs
   ```

   - Git parle de « detached HEAD » : c'est normal, la version est figée.
   - Le premier `pnpm db:start` télécharge plusieurs gigaoctets.
   - Le dernier script écrit les réglages de l'app. Ne pas recopier les clés à la main : avec leurs
     guillemets, elles ne marchent pas.

3. Se connecter à la base en ligne : `pnpm exec supabase login`, puis `pnpm exec supabase link` et
   choisir le projet de l'app. Elle n'est ensuite que lue. Ne jamais lancer `supabase db push`.
4. `pnpm soiree:descendre --code PS4EPT`, et **noter le mot de passe** donné pour ce PC.
5. Remettre le dossier privé à la racine du projet, **sous son nom d'origine**, puis lancer son
   `apres-la-copie.mjs` (étape 3 de « La veille »). Sans lui, la soirée marche, mais avec le thème et
   les réglages en ligne, plus anciens.
6. Suivre « Sur place ». Le pare-feu et la construction sont à refaire sur ce PC, dont l'adresse
   sur le routeur est différente.

Les joueurs et les points ne sont **pas** sur GitHub. Une soirée commencée sur le premier PC se
finit avec la sauvegarde de la clé USB, sur papier : la reprendre sur un autre PC n'a pas été essayé.

## Après

- Fermer la fenêtre de l'app.
- Retirer la règle du pare-feu :
  `powershell -ExecutionPolicy Bypass -File scripts\soiree\pare-feu.ps1 -Fermer`.
- Rouvrir les comptes de démo : `node apps/app/scripts/soiree-comptes.mjs --ouvrir-demo`.
- Effacer `TeamUp sauvegardes` et le contenu de la clé : ils portent les prénoms des invités.
- Lancer `pnpm db:stop`.
- Les scores, les photos et les avis restent sur le PC. La régie les exporte en CSV et en ZIP.
