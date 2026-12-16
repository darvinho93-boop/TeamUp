# Ajouter des témoignages

Les cartes de l’accueil sont alimentées par `src/data/temoignages.json`.

Dupliquer une entrée, saisir la citation fidèle, l’auteur (anonyme si nécessaire), l’événement et sa source. `publie: true` affiche la carte ; `publie: false` la conserve en brouillon. La grille accepte de nouvelles entrées sans modifier la page.

Les trois premiers extraits proviennent du sondage Excel dans `Majorie & Harri/Témoignages`, colonne X, lignes 4, 19 et 25. Seuls les espaces en début et fin ont été retirés. Aucune identité ni note n’a été inventée.

Déposer un fichier dans le dossier ne modifie pas automatiquement le site : sélectionner les extraits dans le JSON, puis reconstruire et déployer selon le processus habituel. Le classeur brut n’est pas publié.

Le témoignage affiché pour ce mariage provient de la ligne 32, colonne X. Les trois précédents sont conservés en brouillon (`publie: false`).

Champs facultatifs : `structure` (l’organisation de l’auteur, affichée après son nom), `lien` (adresse vers laquelle ce nom renvoie) et `complet` (le message entier, un texte par paragraphe : la carte montre `citation`, et « Lire tout le message » déplie `complet` à sa place).

Le témoignage de South Asian Events vient du message de Nisha & Flora reçu après le Bar à jeux du 14 novembre 2026. La carte n’en montre que les passages les plus forts, mot pour mot, les coupes marquées « (…) » ; « Lire tout le message » déplie ses deux paragraphes en entier (sans la salutation, le « Encore merci » ni la signature). Leur nom renvoie à leur compte Instagram.
