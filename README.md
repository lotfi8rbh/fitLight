# fitLight

Une appli de suivi de musculation qui vit dans ton téléphone. Pas de compte, pas de serveur, et elle marche sans réseau. Le programme dure 17 semaines, du 28/12/2026 au 25/04/2027.

Elle te dit quoi faire chaque jour, quelle charge essayer et combien de temps te reposer. Tu notes tes séries, elle retient tout.

## 1. Mettre l'appli en ligne (une seule fois)

GitHub Pages est le service gratuit de GitHub qui transforme ce dépôt en site web. Avec un compte GitHub gratuit, **le dépôt doit être public**. Ce dépôt ne contient aucune mesure ni aucune photo de toi : tes données restent dans le téléphone. En revanche, une fois public, tout le monde peut voir le programme d'exercices et le nom de l'auteur des modifications.

1. Sur GitHub, ouvre le dépôt, puis **Settings**.
2. En bas de la page **General**, dans **Danger Zone** : **Change visibility**, puis **Make public**.
3. Dans le menu de gauche : **Pages**.
4. Sous **Source**, choisis **Deploy from a branch**.
5. Sous **Branch**, choisis **main** et **/ (root)**, puis **Save**.
6. Attends 1 à 2 minutes et recharge la page. L'adresse de ton appli s'affiche en haut.

## 2. L'installer sur ton téléphone Android

1. Ouvre l'adresse de l'appli dans **Chrome**.
2. Touche les **trois points** en haut à droite.
3. Touche **Ajouter à l'écran d'accueil**, puis **Installer**.
4. Ouvre fitLight depuis son icône.
5. En Wi-Fi, va dans **Suivi**, **Réglages** et touche **Télécharger toutes les photos du programme** (environ 10 Mo).

C'est prêt. Pour vérifier, passe en mode avion et rouvre l'appli.

## 3. T'en servir

L'appli a 3 boutons en bas.

- **Ma séance** : la séance du jour. Touche **▶ Commencer la séance**.
- **Programme** : les 6 séances de la semaine. Touche une séance pour l'ouvrir et la commencer, même un autre jour.
- **Suivi** : calendrier, progression, mesures et photos, réglages, et l'explication des mots.

**Souplesse** : une routine d'étirements à part, sans charge, en bas de **Ma séance** et de **Programme**. Fais-la quand tu veux, environ 3 fois par semaine. Touche le bouton : le téléphone compte les secondes et vibre à la fin.

**Pendant la séance**, il y a un exercice par écran. Règle la charge et les répétitions, puis touche **Série faite**. Le repos se lance tout seul et le téléphone vibre à la fin. Garde l'appli affichée : si tu l'éteins ou si tu changes d'appli, Android peut bloquer la vibration. Les deux photos (départ, arrivée) alternent ; touche-les pour les arrêter.

Les séances sont mélangées : une séance de base, puis une séance de musculation. **Lundi, mercredi, vendredi** : tes 6 exercices de base, avec un bonus facultatif à la fin. **Mardi, jeudi, samedi** : musculation. (La semaine 1 garde l'ancien ordre : base du lundi au mercredi, musculation du jeudi au samedi.)

Pour afficher qui t'a donné les exercices de base (kiné, coach), va dans **Suivi**, puis **Réglages**. La réponse reste dans ton téléphone.

## 4. Sauvegarder tes données

Tes données n'existent que dans ton téléphone. Si tu le perds, ou si tu effaces les données de Chrome, elles disparaissent. Fais une sauvegarde toutes les 2 semaines ; l'appli te le rappelle.

**Sauvegarder** : **Suivi**, **Réglages**, puis **Exporter**. Un fichier `fitlight-sauvegarde-…json` arrive dans **Téléchargements**. Copie-le ailleurs, par exemple sur un ordinateur. Il contient tes photos : ne le partage pas et ne le mets jamais dans ce dépôt.

**Récupérer** : **Suivi**, **Réglages**, puis **Importer**, et choisis le fichier. Il remplace tout ce qui est dans l'appli.

## 5. Les règles de l'appli

| Mot | Ce que ça veut dire |
|---|---|
| Série, répétition | Une répétition est un mouvement complet. Une série est un groupe de répétitions. « 3 x 12 » : 3 séries de 12. |
| Répétitions en réserve | Ce que tu aurais encore pu faire en t'arrêtant. |
| Adaptation (semaines 1 et 2) | 2 séries par exercice, pour apprendre. |
| Construction | Toutes les séries. |
| Décharge (semaines 7, 12 et 17) | Semaine légère : moitié des séries, charge -10 %. |
| Double progression | Même charge jusqu'au maximum de répétitions sur toutes les séries. Ensuite +2,5 kg (+5 kg pour les jambes), et tu repars du minimum. |
| Séance socle | Les exercices de tes 3 séances de base. L'appli ne change jamais leurs exercices, leurs séries ni leur charge, même en décharge. |
| Repos des muscles | Dos, épaules et pecs, jambes : 3 jours entre les deux séances du même groupe. |
| Plateau | La charge n'a pas bougé depuis 3 semaines. |

L'appli ne propose jamais de squat lourd à la barre ni de soulevé de terre. Elle t'avertit si tu ajoutes un exercice qui appuie sur la colonne.

## 6. Modifier l'appli (facultatif)

- `js/program.js` contient le programme, le calendrier et les variantes. Si tu le modifies, la nouvelle version apparaît à la deuxième ouverture avec du réseau, sauf si tu as déjà changé le programme dans les Réglages.
- Pour tout autre fichier, augmente aussi le numéro `VERSION` au début de `sw.js`, sinon le téléphone garde l'ancienne version.
- Pour essayer sur un ordinateur : `npm start`, puis ouvre `http://localhost:8080`. Tests : `npm test`, et `npm run e2e` (demande Playwright, un outil qui pilote un navigateur).

## Photos des exercices

Elles viennent de [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), version figée v1.1.0. L'appli les télécharge depuis `cdn.jsdelivr.net`, la seule adresse extérieure qu'elle contacte, et n'y envoie aucune de tes données. Elles ne sont pas copiées ici : usage personnel.

fitLight ne remplace pas un avis médical. En cas de douleur, arrête-toi et parles-en à un professionnel.
