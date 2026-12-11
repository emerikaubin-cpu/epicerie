# Épicerie

App web de liste d'épicerie : un **catalogue de tes articles habituels, classé par magasin et par rayon**.
À la maison, touche ce qu'il faut acheter ; au magasin, ouvre « Ma liste » et coche au fur et à mesure.
Aucune dépendance, aucun serveur. Les données restent dans le téléphone (localStorage) — rien n'est publié.

## Importer une liste existante

Au premier lancement, colle ta liste (ex. une note Apple Notes : Tout sélectionner → Copier → Coller).
- Une ligne **sans puce** = un magasin (Costco, Maxi…).
- Une ligne **avec puce** (◦ • - ☐ ✓…) = un article. Ce qui suit le nom (« 6 », « 500g », « x2 », « 5,99$ », 🏠, 🧔🏻) devient sa note.
- Une **ligne vide** sépare deux rayons ; le nom du rayon est deviné (Boulangerie, Produits laitiers…).
- Les doublons dans un même magasin sont ignorés ; les magasins sans article aussi.

## Mettre en ligne avec GitHub Pages

1. Sur github.com, crée un dépôt **public** (ex. `epicerie`). Les dépôts publics sont requis pour Pages avec un compte gratuit ; seul le code est visible, pas tes listes.
2. Dans le dépôt : **Add file → Upload files**, glisse tout le contenu de ce dossier (pas le dossier lui-même), puis **Commit changes**.
3. **Settings → Pages** → Source : *Deploy from a branch* → Branch : `main` / `(root)` → **Save**.
4. Après ~1 minute, l'app est à `https://TON-NOM.github.io/epicerie/`.

## Installer sur le téléphone

- **iPhone (Safari)** : ouvre l'adresse → bouton Partager → **Sur l'écran d'accueil**.
- **Android (Chrome)** : ouvre l'adresse → menu ⋮ → **Installer l'application** (ou *Ajouter à l'écran d'accueil*).

Elle s'ouvre alors en plein écran et fonctionne hors ligne.

## Mettre à jour

Téléverse les fichiers modifiés dans le dépôt ; l'app récupère la nouvelle version à la prochaine ouverture avec Internet.
⚠️ Sur iPhone, Safari peut effacer les données d'un site non ouvert depuis plusieurs semaines si l'app n'est **pas** installée sur l'écran d'accueil — installe-la.

## Développement

```
python3 -m http.server 8000   # puis http://localhost:8000
node --test tests/*.test.mjs  # tests de la logique
```
