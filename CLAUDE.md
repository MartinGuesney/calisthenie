# Calisthénie — contexte du projet

Application personnelle de suivi d'entraînement de calisthénie. Elle a été conçue et itérée dans claude.ai sous forme d'artifact (une seule page HTML hébergée par Claude). Ce dépôt sert à la rendre **autonome** : hébergée sur GitHub Pages, données dans Firebase, installable sur téléphone (PWA).

L'utilisateur débute en développement et veut apprendre : explique tes choix simplement, avance par petites étapes testables, et propose un commit après chaque étape qui fonctionne.

## Ce que fait l'appli (à ne pas casser)

- **Séances** : toujours exactement 3 « séances du moment » (numéros 1, 2, 3, dans `sessions`), plus des « autres séances » mises de côté (`reserve`), sans limite. Écran « Mes séances » sur mobile (lien « Gérer mes séances » de l'accueil) et section « Autres séances » sous les colonnes sur ordinateur ; la fenêtre d'options (`SH.sman`) permet de modifier, dupliquer, changer le numéro, remplacer une séance du moment par une autre (l'ancienne passe automatiquement de côté, ou par une nouvelle séance vide), et supprimer une séance mise de côté (avec « Annuler »). Sur ordinateur, modifier une séance de côté l'ouvre en 4ᵉ colonne du mode Éditer (`ui.dres`), avec glisser-déposer. `allS()` = séances du moment puis réserve ; `ui.editIdx` est un index dans `allS()`.
- **Mobile** (< 1000 px de large) : 3 séances en cycle, avec la séance suivante suggérée. Pendant une séance : séries à cocher, timers de repos et de maintien (enchaînement préparation → maintien → repos), validation d'un exercice ou de toute la séance, exercice « Passé » (statut `skip`, signe −, exclu du compte des objectifs), ajout d'un exercice à la séance en cours, remarques et exécution modifiables pendant la séance (recopiées dans le programme), « Ajouter une série » (pour cette séance seulement), charge confirmable ou modifiable par série pour les exercices avec charge (`kg[]`), flèche « pense à progresser » (`upHint()`, jamais automatique : rappel seulement si, la dernière fois, toutes les séries prévues ont atteint l'objectif et que le total dépasse le prévu d'au moins 3 reps, ou pour un maintien 10 % du temps prévu (au moins 1 s par série, au plus 10 s) ; « Masquer ce rappel » pose `upOff` = id de la dernière séance sur l'item du programme ; seules comptent les séries faites avec le même élastique et une charge ≥ la charge prévue, donc monter l'objectif ou la charge fait disparaître la flèche ; affichée sur les cartes de séance, dans l'éditeur, l'aperçu de séance et sur ordinateur, avec une explication dans les fiches), historique des 5 dernières séances de l'exercice en bas de sa fiche (même tableau que le Détail de Progrès, `histRows()`), durée écoulée. Feuilles (menus contextuels) : on les ferme en glissant vers le bas (`swDown()`, quand elles sont en haut de leur défilement) ; le minuteur plein écran se réduit de la même façon. Timer : icône « réduire » en bas au centre, roue crantée du son en haut à droite. Éditeur avec glisser-déposer tactile, appui long, circuits et swipe vers la droite pour retirer. Onglet Progrès avec calendrier mensuel d'assiduité (une ligne de pastilles par semaine, mois précédents), courbes par exercice et historique. Minuteur libre (avec les réglages du son), mode jour/nuit. Réglages (roue crantée de l'accueil, comme sur ordinateur) : son (type, volume par pas de 4 dB), « Copier mes données » et « Importer » (par le presse-papiers), compte connecté et « Se déconnecter » (attend la fin de la synchro, efface la copie locale `calis.v1`).
- **Ordinateur** (≥ 1000 px) : les 3 séances côte à côte, un mode Éditer avec glisser-déposer à la souris (y compris d'une séance à l'autre), une fenêtre contextuelle pour modifier un exercice, des Réglages avec export et import par fichier `.json` (« Exporter un fichier », « Importer un fichier »), et l'onglet Progrès sur deux colonnes qui défilent séparément. Pas de séance ni de timers sur ordinateur.
- **Sons** (mode mixte, sans réglage) : chaque son est normalisé au plus fort sans saturer (`loud()`), et le curseur de volume va de −40 à 0 dB par pas de 4 dB (`settings.vol` reste un gain de 0 à 1). Écran allumé : les bips sont de petits fichiers WAV de moins de 5 s joués par un élément `<audio>`, et Chrome Android baisse alors la musique (Qobuz oui ; Firefox, par exemple avec YouTube, ne la baisse pas). Les bips 3-2-1 et le son de fin forment un seul fichier (`countClip`). Appli cachée (écran verrouillé, autre appli) pendant un timer : le JS peut être mis en pause, donc `syncAudio()` programme d'avance chaque groupe de bips (3-2-1 + fin) dans Web Audio (`AudioBufferSourceNode`), avec un silence en boucle qui garde l'audio actif jusqu'à la fin. Essai en cours : `takeOver()` rejoue, si le JS tourne encore, la fin du groupe en petit fichier `<audio>` 0,6 s avant pour obtenir le ducking, et coupe sa copie Web Audio ; à retirer si ça ne marche pas sur le téléphone. Web Audio se mélange à la musique sans la couper et n'affiche pas de notification. Ne pas revenir à une piste `<audio>` longue : Chrome Android prend alors le focus audio permanent, ce qui met la musique en pause sans la relancer, et affiche une notification de lecteur. Les anciens champs `settings.lockSound` et `settings.duck` peuvent rester dans les données, sans effet. Le mode « Vibreur » reste disponible.

## Architecture actuelle

Un seul fichier, `index.html` : le CSS dans des balises `<style>`, le JS dans un bloc `<script>` enveloppé dans `{ }`. Tout le rendu se fait par chaînes de caractères (`V.*` pour les vues mobiles, `SH.*` pour les feuilles ou fenêtres, `renderDesk()` pour l'ordinateur). Les actions passent par un seul écouteur de clic sur `document` et la table `A` (attribut `data-act`).

### Données (JSON)

Trois sortes de documents, rangés dans une collection propre à chaque utilisateur :

- `program` : `{ library:[{id,name,type:'reps'|'hold'|'both',color,exec}], sessions:[3 × {id,name,items:[item | circuit]}], reserve:[même forme], settings:{autoRest,vol,sound,mode,lib}, ts }` (d'anciens champs `warm`, `lockSound`, `duck`, `demo` peuvent rester, sans effet ; la durée estimée d'une séance est la moyenne des 3 dernières, échauffement compris)
  - item : `{uid, ex, sets, reps, hold, load, band:''|'1'..'4', rest, note}` (ex = id dans `library`)
  - circuit : `{circuit:true, id, name, color, items:[item]}`
- `current` : la séance en cours (copie figée des exercices + `done[]` par série, `kg[]` facultatif = charge par série, sinon `load`, `status`), avec `ts`
- `w-<id>` : une séance terminée (même forme que `current`, avec `end`). (Les séances de démo ont été retirées ; `settings.demo` et `demo:true` peuvent rester dans d'anciennes données, sans effet.)

`normalize()` migre les anciennes formes (champ `settings.lib`, version 3) et garantit 3 séances du moment et un tableau `reserve`. Garde-la.

### Couche de stockage (la partie à remplacer)

C'est **la seule partie liée à claude.ai**. Cherche dans le code :

- le bloc `(async()=>{ ... window.claude.use('db') ... window.claude.use('user') ... })()` : il ouvre la collection `data/users/<id>` et s'abonne avec `col.onSnapshot(...)` ;
- `queue()` / `flushAll()` : écritures une par une, avec `col.doc(id).set(body)` ou `.delete()` ;
- `onRemote(snap)` : fusion des données reçues. Il lit `snap.docs[].id`, `.data()` et `snap.metadata.fromCache`. Les horodatages `ts`, `touch`, `seenW`, `delW` et `endedCur` empêchent qu'une copie en retard du serveur écrase une modification récente. C'était un vrai bug : **ne pas simplifier cette logique**.
- un cache dans `localStorage` (clé `calis.v1`), qui sert aussi en hors ligne.

Firestore a presque la même interface (`onSnapshot`, `doc().set()`, `metadata.fromCache`) : un petit adaptateur suffit, la logique de fusion reste telle quelle.

## Cible

1. **Firebase** (offre gratuite) : Authentication avec Google, plus Firestore. Chemin des données : `users/{uid}/docs/{docId}` (docId = `program`, `current`, `w-…`). Règles de sécurité : chacun ne lit et n'écrit que son propre `users/{uid}`.
2. **Connexion** : un écran simple « Se connecter avec Google » au premier lancement. Ensuite, la synchro marche comme aujourd'hui, et le texte de synchro reste affiché en petit.
3. **PWA** : `manifest.webmanifest` (nom, icônes 192/512, `display: standalone`, couleur de fond `#f7f5ef`) et un service worker qui met l'appli en cache pour l'hors ligne.
4. **Hébergement** : GitHub Pages, depuis la branche `main`. Ajouter le domaine `<utilisateur>.github.io` aux domaines autorisés de Firebase Auth.
5. **Nettoyage propre à claude.ai** : la gestion de `data-theme` posé par l'hôte (garder `data-mode`), le texte « Ouvre ce même lien sur ton téléphone », le code `window.claude`.
6. **Migration des données** : l'utilisateur exportera ses données depuis la version claude.ai (« Copier mes données », du JSON `{program, workouts}`) et les importera avec le bouton « Importer », qui existe déjà.

## Façon de travailler

- Garder un seul `index.html` tant que c'est gérable ; le découper (css/js) seulement si l'utilisateur le demande.
- La config Firebase (clé web publique) peut aller dans le code : ce n'est pas un secret, la protection vient des règles Firestore. Ne jamais committer de clé de service ou de compte admin.
- Tester en local avec un petit serveur (`npx serve` ou `python -m http.server`), en vue mobile (outils de développement du navigateur) et en vue ordinateur.
- Messages de commit et explications en français.
