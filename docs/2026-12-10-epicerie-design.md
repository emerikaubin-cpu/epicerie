# App Épicerie — design (court)

**Intention** : app perso (un seul utilisateur, un seul téléphone) pour planifier les repas de la semaine et obtenir automatiquement la liste d'épicerie.

**Objectifs** : cocher des repas → liste générée ; section « Maison » qui retire ce qu'on a déjà ; installable sur l'écran d'accueil (Safari iOS / Chrome Android) ; look iOS.
**Non-objectifs** : comptes, synchro entre appareils, partage, backend.
**Anti-objectifs** : complexité — si ça prend plus de quelques touches pour faire sa liste, c'est raté.

**Approches considérées**
1. **PWA statique (choisie)** — HTML/CSS/JS sans dépendance + manifeste + service worker, hébergée sur GitHub Pages. Gratuit, hors ligne, aucune build.
2. Next.js sur Vercel — inutilement lourd pour une seule page.
3. App native (Swift/Kotlin) — exige App Store / sideload, exclu par la demande.

**Décidé** : 3 onglets (Repas, Épicerie, Maison) ; données dans localStorage ; quantités optionnelles, additionnées si même unité ; articles « Maison » affichés à part en gris ; « Nouvelle semaine » réinitialise ; repas d'exemple modifiables ; mode sombre auto ; hébergement GitHub.

**Laissé au builder** : icône, détails visuels iOS, normalisation des noms (accents, pluriels).
