# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

## Users

- **Utilisateur principal : Faizel.** Francophone, sur iPhone 17 Pro Max. Il cuisine au quotidien pour son foyer. Son travail : garder le stock d'ingrédients à jour, choisir un repas adapté à ses envies, à sa santé et à ses contraintes alimentaires, faire les courses de la semaine, puis cuisiner sans perdre le fil. C'est aujourd'hui le seul compte en production.
- **Ensuite, les membres de son foyer.** Liste de courses partagée en temps réel, puis stock et menus partagés ([V11-02](PRP/V11/PRP-V11-02-Retention-Foyer-Hors-Ligne.md)). Hors périmètre : profils enfants, contrôle parental, plusieurs foyers par compte.
- **Puis une bêta fermée.** Quelques foyers francophones invités après le pilote. Ils doivent pouvoir installer l'app, démarrer et corriger une erreur sans l'aide de Faizel.
- Pas d'ouverture publique prévue dans les 6 à 12 mois (décision du 7 décembre 2026).

## Product Purpose

Kitchen OS réunit les recettes, le stock et les courses pour cuisiner au quotidien. Le manifeste le résume ainsi : « Tes recettes, ton stock et tes courses, réunis pour cuisiner au quotidien. »

Le parcours directeur est **menu de la semaine → courses → rangement → stock → choix du repas → cuisine → stock actualisé**. Le succès, c'est une boucle parcourue sans ressaisie, avec un stock qui reste juste. Chaque étape doit donner un résultat vérifiable et garder la saisie quand elle échoue.

Aucune mesure d'usage n'existe encore. Le cadrage est ouvert dans [V11-06](PRP/V11/PRP-V11-06-Consolidation-Design-Mesure.md) (D7, non validée).

## Positioning

**La boucle fiable passe avant le reste** (décision du 7 décembre 2026). Quand plusieurs fonctions se disputent un écran, l'étape en cours de la boucle l'emporte sur la découverte, l'inspiration et les analyses. Trois besoins sont servis à l'intérieur de la boucle et ne forment pas des promesses séparées :
- choisir le repas du soir ;
- réduire le gaspillage ;
- suivre les prix.

Ce qu'un produit voisin ne peut pas revendiquer honnêtement :
- **Une seule commande pour tout le monde.** Chaque écriture (achat, rangement, consommation, correction, ajout aux courses, menu) est une commande identifiée, atomique et annulable. L'interface, l'assistant et la voix passent tous par elle. Un second envoi ne répète pas l'effet.
- **Un stock qui reste juste.** La cuisson ne déduit le stock qu'après confirmation. Les quantités portent leur unité et leur précision. Masse, volume et pièces ne se convertissent pas entre eux sans information explicite.
- **Rien n'est affirmé sans données.** L'app n'annonce une disponibilité, une compatibilité ou un chiffre que si ses données le permettent.

Piste non décidée et non codée : comparer les prix selon le magasin pour trouver le panier le moins cher. Elle vient de l'étude de marché du 30 novembre 2026.

## Operating Context

- **Plateforme de référence : iOS natif** (décision du 7 décembre 2026). Le design suit dès maintenant les conventions iOS natives, en vue du pilote. Le prototype [V10-04](PRP/V10/PRP-V10-04-Prototype-iOS.md) tranchera entre React Native avec Expo (hypothèse recommandée) et SwiftUI. Le pilote [V10-05](PRP/V10/PRP-V10-05-Pilote-iOS.md) prévoit ensuite un essai réel de 14 jours.
- **Implémentation actuelle : une app web installée sur l'iPhone** (PWA « Kitchen OS »).
  - Interface : React 18, Vite, Tailwind, shadcn/ui.
  - Serveur : API Express dans `apps/api`, Supabase (Postgres, Auth, Storage), déploiement sur Vercel.
  - Supabase reste en formule gratuite, sans sauvegarde, pendant la phase de test.
- **Destinations principales :**
  - Aujourd'hui (`/kitchen`) ;
  - Recettes, avec Découvrir, Favoris et Menus ;
  - Mon stock ;
  - Courses ;
  - Assistant.
  - Analyses et Profil et paramètres sont secondaires. Les menus restent sous Recettes, avec des accès depuis Aujourd'hui et Courses ([V11-01](PRP/V11/PRP-V11-01-Boucle-Menus-Courses.md), D8).
- **Moments d'usage :**
  - en cuisine : mains occupées, dictée, cuisson pas à pas ;
  - en magasin : réseau incertain, liste cochée d'une main ;
  - au retour des courses : rangement, scan du ticket prévu ;
  - le soir : décider du repas ;
  - en début de semaine : planifier les menus.
- **Saisies :** clavier, dictée en français, photo de produits, import de recettes depuis le Web et les réseaux sociaux.
- **Assistant :**
  - conversation avec outils et mémoire que l'utilisateur peut consulter, corriger et faire oublier ;
  - confirmation avant toute écriture ;
  - au plus quatre appels de modèle et six outils par demande ;
  - quotas horaires distincts en gratuit et en premium.
- **Calendrier :** fuseau Europe/Paris, semaine du lundi (0) au dimanche (6).
- **Vérification :**
  - les revues se font sur le banc à données fictives (`scripts/fixtures/v10`, scénario `carnet`), jamais sur les données de production ;
  - captures de 320 à 1440 px ;
  - Safari et VoiceOver sur l'appareil constituent une validation à part entière.

## Capabilities and Constraints

**Fonctions en place :**
- **Stock.** Lots avec quantité, unité, précision, type de date, emplacement et état. Les dates proches sont signalées. L'envoi de rappels n'est pas encore livré.
- **Recettes.**
  - Bibliothèque, fiche, portions, nutrition, favoris.
  - Import depuis le Web et les réseaux sociaux.
  - Cuisson pas à pas, qui déduit le stock seulement après confirmation.
- **Menus et courses.** Les menus de la semaine produisent les courses de la semaine. [V11-01](PRP/V11/PRP-V11-01-Boucle-Menus-Courses.md) est en cours : E0 à E3a sont livrées. La liste distingue « à acheter » et « acheté », se range en une action et s'écrit par des commandes annulables.
- **Conseils alimentaires.** Ils s'appuient sur un référentiel éditorial versionné et sourcé, dont la couverture est partielle et indiquée ([FOOD-GUIDANCE](docs/FOOD-GUIDANCE-2026-11-10.md)).

**Contraintes durables :**
- **Contrats communs.** Les onze contrats de [V10](PRP/V10/README.md#3-contrats-communs-aux-dix-prps) s'appliquent à tout nouveau travail : référence de recette commune, quantité interprétable, commande vérifiable, écriture atomique, profil par compte, synchronisation lisible, isolation des données, raison justifiée, mémoire contrôlable, coût et modèle vérifiables, voix et texte cohérents.
- **Santé.**
  - Aucun effet médical garanti, aucune personnalisation médicale.
  - Pas d'usage chez l'enfant.
  - Conseils destinés à l'alimentation générale des adultes.
- **Médias sociaux.**
  - Pas de téléchargement automatisé de vidéos Instagram, TikTok ou YouTube, ni de contournement des plateformes.
  - On conserve l'URL, l'embed officiel, la vignette autorisée et la recette vérifiée ([media-policy](docs/media-policy.md)).
- **Ticket de caisse.** Seul le texte lu est conservé ; la photo est traitée en mémoire puis jetée (V11-01, D10).
- **Données personnelles (RGPD).**
  - Export et suppression du compte.
  - Consentements par catégorie : le consentement « analyses » n'a encore aucun effet.
  - Isolation stricte des données par compte, puis par foyer.
- **Coût de l'IA.** Le modèle configuré et le modèle servi sont distingués. Un coût inconnu n'est jamais affiché comme zéro.
- **Langue.** Français seulement. La traduction n'est pas décidée.

**Décisions ouvertes :**
- pile native, Expo ou SwiftUI (V10-04) ;
- notifications locales ou envoyées par le serveur pour le pilote ;
- mesure d'usage (V11-06, D7) ;
- offre gratuite ou premium pour la bêta (des quotas existent dans le code, aucune offre n'est décidée) ;
- comparaison des prix par magasin.

## Brand Commitments

- **Nom : Kitchen OS.** On le retrouve dans le manifeste, le titre, les icônes `public/icons/kitchen-os-*` et `public/kitchen-os.svg`.
  - Signature : « Ta cuisine, au quotidien ».
  - « Smart Pantry Pro » est le nom historique du dépôt, encore présent dans le README et la politique de confidentialité.
  - « Smart Grocery » est le nom du projet.
- **Voix** ([V10-03B](PRP/V10/PRP-V10-03B-Design-Culinaire.md), section 6) :
  - Tutoiement partout.
  - Des verbes qui nomment l'effet réel : Ajouter, Corriger, Cuisiner, Réessayer, Modifier, Oublier.
  - Aucun mot technique dans les états du quotidien (cache, pipeline, moteur, version). Ces mots restent dans les détails quand ils aident à vérifier.
  - Une erreur explique l'échec, garde la saisie et propose une reprise.
  - Un succès nomme l'effet réellement confirmé.
- **Ton recherché.** Une app de cuisine personnelle : on voit les plats et le contenu utile arrive vite.
- **Anti-référence : le côté « AI slop »**, refusé explicitement par Faizel (V10-03B) : gadgets IA, promesses vagues, chiffres décoratifs.

## Evidence on Hand

- **Données réelles :** un compte en production (Faizel), avec son stock et ses recettes.
- **Banc fictif :** `scripts/fixtures/v10`, scénario `carnet`. Il contient un foyer fictif et une photo culinaire générée pour la comparaison. Elle ne remplace jamais la photo d'une recette réelle.
- **Références alimentaires :**
  - saisons vérifiées avec Manger Bouger ;
  - précautions sourcées ANSES, EMA, NCCIH et MSK.
- **Documentation produit :**
  - [PRP/V10](PRP/V10/README.md), [PRP/V11](PRP/V11/README.md) et les comptes rendus de `docs/implementations/` ;
  - [docs/KITCHEN-OS-REFONTE-2026-11-06.md](docs/KITCHEN-OS-REFONTE-2026-11-06.md), qui décrit la direction visuelle livrée. Elle n'est pas encore consignée dans un DESIGN.md.
- **Ce qui n'existe pas et ne doit pas être inventé :**
  - témoignages ;
  - autres utilisateurs ;
  - presse ;
  - grille tarifaire ;
  - mesures d'usage ;
  - résultats chiffrés : gaspillage évité, économies, temps gagné, nombre de taps.
- **Affirmations du README à ne pas reprendre :** elles ne sont pas vérifiées.
  - « −47 % de gaspillage », « −30 % de coûts » ;
  - « Lighthouse 96/100 » ;
  - Discord, domaines `smartpantrypro.com`, adresses de support, démo.
- **Politique de confidentialité :** certaines affirmations datent de janvier 2025, comme l'analyse des images sur l'appareil ou le chiffrement de bout en bout. Elles sont à revérifier avant d'être reprises.

## Product Principles

1. **La boucle d'abord.** L'étape en cours (menu, courses, rangement, stock, repas, cuisine) prend la place principale. Découverte, inspiration et analyses viennent après.
2. **Une affirmation suppose ses données.** Pas de chiffre, de disponibilité ni de compatibilité sans source, période et couverture. Quand une donnée manque, l'app écrit « À vérifier » ou « Information indisponible », jamais un zéro ni un badge de certitude.
3. **Chaque action est une commande vérifiable.** L'effet est nommé, confirmé et annulable. Un échec garde la saisie et propose une reprise, y compris hors ligne.
4. **L'aide reste attachée à la tâche.** L'assistant et la voix passent par les mêmes commandes que l'interface. Une transcription seule ne modifie jamais le stock, et rien n'est écrit sans confirmation.
5. **L'app fonctionne sans son auteur.** Un foyer invité doit comprendre, installer, corriger et reprendre seul. Aucun état ne doit avoir de sens seulement pour Faizel.

## Accessibility & Inclusion

Exigences de [V10-03B](PRP/V10/PRP-V10-03B-Design-Culinaire.md), section 7 :
- **Toucher :** cibles d'au moins 44 × 44 points, avec assez d'écart entre deux actions voisines.
- **Mise en page :** aucun défilement horizontal de 320 à 440 px.
- **Texte agrandi :** avec le texte agrandi et le zoom (Dynamic Type sur iOS), titres, quantités, erreurs et validations restent accessibles.
- **Écran :** zones de sécurité, clavier, barre basse et feuilles ne recouvrent jamais l'action principale.
- **Lecture et focus :** focus visible, ordre de lecture logique, nom d'action précis, résultat annoncé.
- **Interaction :** aucun contenu ne dépend d'un balayage, d'une couleur ou d'un survol seul. La cuisine se fait souvent mains occupées : la voix et les grandes cibles comptent.
- **Cas limites à tester :** photos absentes, titres longs, cent ingrédients, liste vide, liste en attente de synchronisation.
- **Validation sur appareil :** VoiceOver et Safari sur iPhone constituent une validation à part entière, distincte des captures.
