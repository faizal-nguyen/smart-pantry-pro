# PRP V11-08 — Ma cuisine : le matériel de la maison au service des recettes

> Statut : Brouillon révisé après la relecture de Codex du 2026-12-10 (verdict : pas prêt en l'état ; 5 bloquants, 6 corrections, 2 mineurs, tous repris en section 9). Aucune décision validée.
> Date : 2026-12-10.
> Priorité : P1 pour E0 et E1 (référentiel, matériel déclaré) ; P1 pour E2 sans effet sur le classement ; P2 pour E3 (aperçu adapté, déterministe) ; P3 pour E4 et E5 ; E6 (offre commerciale) n'est pas ouverte.
> Dépendances : profil de personnalisation de V10 (`NutritionProfileSettings`) ; [V11-03](PRP-V11-03-Recettes-Recherche-Cuisson.md) pour la session de cuisine et les minuteurs ; [V11-04](PRP-V11-04-Assistant-Chef.md) pour la mémoire de l'assistant (D9 budget, D13 lecture seule) ; [V11-07](PRP-V11-07-Chef-Dans-La-Poche.md) pour « le plus du chef » et les droits de fonction ; refonte de l'interface : plan de portage hors dépôt (`prototypes/kitchen-ui/PLAN-PORTAGE.md` du dossier Smart Grocery), maquette « Ma cuisine » dans ce même prototype.
> Source : idée du propriétaire du 10 décembre 2026 ; lecture du code à `9b32d7e2` (`main`) ; relecture de Codex du même jour ; veille (Samsung Food, Fresco, Cookidoo, filtres par appareil de Hungryroot et EatLove, travaux de recherche sur les modèles de recettes).
> Estimation indicative : 2 semaines pour E0 à E2 ; 2 semaines pour E3 sur un pilote ; E4 et E5, une semaine ; E6 n'est pas estimée.

## 1. Problème et résultat attendu

Le propriétaire cuisine avec un matériel précis : un moulin à épices acheté en Inde, un rice cooker, un Vitaliseur de Marion, des appareils à raclette et à fondue. L'application l'ignore presque entièrement. Une recette dit « cuire le riz 12 minutes à la casserole » alors qu'un rice cooker attend sur le plan de travail, et rien ne rappelle qu'un appareil n'a pas servi depuis des semaines.

Le créneau est libre. Les applications qui adaptent une recette à un appareil sont liées à une marque et à des appareils connectés (Samsung Food avec SmartThings, Fresco avec ses partenaires, Thermomix avec Cookidoo). Quelques services filtrent les recettes selon les appareils cochés, sans rien adapter. Aucun ne part du matériel réel d'un foyer, connecté ou non, de son stock et de son menu.

Résultats attendus, chacun vérifiable :

1. La personne déclare son matériel en moins d'une minute, au premier lancement ou dans Profil. Ne rien déclarer laisse le matériel **inconnu**, jamais « absent ».
2. Une recette dit de quel matériel elle a besoin, avec trois états distincts : inconnu, aucun appareil particulier, appareils indispensables.
3. Les idées de repas disent « Avec ton rice cooker » quand une recette se sert d'un appareil de la maison, sans changer le classement. « Matériel manquant » n'apparaît que pour une absence confirmée.
4. Une recette peut être montrée adaptée à un appareil de la maison, à partir d'une fiche vérifiée : étapes, réglage, durée et minuteur. L'originale reste affichée d'un geste ; une adaptation hors fiche est refusée ; le mode cuisine suit la version choisie.
5. Le chef peut donner un conseil lié au matériel de la personne, quand elle l'a permis.
6. Plus tard : ce qui manque est montré par le nombre de recettes qu'il est seul à bloquer, sans offre commerciale avant la décision E6.

## 2. Périmètre et limites

Inclus : référentiel du matériel ; matériel déclaré du foyer (Profil, premier lancement ; l'assistant ensuite, avec son chantier) ; matériel des recettes (projection, déduction par règles, correction selon l'origine) ; mention dans les idées de repas ; aperçu adapté à un appareil pilote ; conseils liés au matériel ; appareils dormants ; « ce qui te manque ».

Exclus :

- **Le pilotage d'appareils connectés.** Il demanderait des partenariats de marque (le modèle de Fresco) ; rien ne l'exige pour la valeur visée.
- **L'entraînement d'un modèle.** Les modèles spécialisés publiés sont des travaux de recherche qui ne dépassent pas un modèle généraliste récent pour réécrire une recette. L'adaptation part de fiches vérifiées et de paramètres validés (D5, D6) ; un affinage ne se discutera qu'avec des milliers d'adaptations notées.
- **Une adaptation générée librement par un modèle.** Hors du chemin de ce PRP (D5).
- **L'affiliation et les partenariats** avant l'ouverture publique (D8).
- **La stratégie du catalogue de recettes** (base maison, import, licence) : décision séparée, voir D10.

## 3. État de départ

Vérifié dans le code à `9b32d7e2`, puis contre la relecture de Codex.

- **Profil.** `NutritionProfileSettingsSchema.equipment` (`packages/shared/src/personalization.ts`, l. 5 à 48) : au plus 30 termes libres de 80 caractères, `schema_version: 1`. Profil le propose sous « Matériel disponible (four, plaque, blender…) » (`src/components/settings/NutritionProfileEditor.tsx`, l. 84). `NutritionProfileService` (l. 13 à 47) relit l'ancienne colonne `user_meal_preferences.equipment_available` seulement en l'absence de profil canonique, avec `version: 0`. L'écriture passe par la prévisualisation, le consentement, `command_id` et `expected_version`.
- **Recettes.** `recipes.required_equipment` et `recipes_catalog.required_equipment` (`text[]`, migration `20261009095426_v10_personalization.sql`, l. 216 et 217) existent, typées pour le catalogue (`packages/shared/src/recipe-model.ts`, l. 10) et pour la ligne du moteur (`apps/api/src/services/recommendations/types.ts`, l. 176).
  - Le lot « classiques » (`data/recipes/classics-approved-2026-11-09.json`) les fournit déjà pour ses 53 recettes, et `scripts/recipes/import-classics.mjs` les écrit dans `recipes` : plaque 51 fois, casserole 34, four 21, poêle 17, sauteuse 3, cocotte, chalumeau et batteur une fois.
  - L'import « Découvrir » les omet (`20261106154631_kitchen_discovery_import_review.sql`, l. 322), comme `saveImportedDraftAsRecipe.ts`.
  - `mapLibraryRecipe` (`recipe-model.ts`, l. 67 à 90) ne transmet pas le champ pour `user_recipes` et le catalogue : la fiche refondue (PR #219) n'affiche donc la rangée « Matériel » que pour les recettes héritées.
  - `custom_modifications` ajoute du texte (`instructions_append`, `ingredients_override`, `servings_multiplier`) ; `custom_instructions` fournit déjà les étapes d'une recette personnelle hors catalogue.
- **Idées de repas.** `RecommendationEngine.ts` (l. 165 à 215) :
  - profil avec matériel et recette sans champ : critère indisponible, raison `EQUIPMENT_UNKNOWN` ; un champ `[]` suit un autre chemin ;
  - **défaut corrigé par la PR #221 (fusionnée le 2026-12-10, `7e74d80b`)** : un profil sans matériel rendait « manquant » tout appareil requis, et toute recette concernée (les 53 classiques) partait dans « à vérifier » ; le matériel non déclaré est maintenant inconnu ;
  - « Matériel manquant » est ajouté aux incertitudes (l. 211) après plusieurs sorties anticipées ;
  - `normalizeEquipment` (`PersonalizationScoring.ts`, l. 61 à 64) : 13 clés, dont certaines déjà canoniques ; « rice cooker » et « cuiseur à riz » ne se rapprochent pas ; « sauteuse » et « batteur » n'y sont pas ;
  - le matériel n'entre pas dans le score.
- **Assistant.** `packages/shared/src/assistant-memory.ts` (l. 75 à 85 et 157) reconnaît « j'ai / je possède / je dispose … » suivi de sept mots et propose un fait `equipment`. Ce n'est qu'un candidat : la confirmation reclasse le texte côté SQL avant d'écrire (`20261110112236_assistant_chef_memory_negations.sql`, l. 69 et 70 ; `20261011184535_v10_assistant_memory.sql`, l. 367 à 384), avec consentement et version attendue. `MemoryPolicy.ts` (l. 30 à 47) et `ContextBuilder.ts` (l. 29 à 41) décident de ce qui part au modèle. Ce code appartient au chantier de l'assistant.
- **Premier lancement.** `src/config/onboarding.ts` compte six étapes. `useOnboarding.ts` (l. 16 à 28 et 50 à 81) garde l'étape courante **par son numéro** (`currentStepIndex`) : insérer une étape décalerait les personnes qui l'ont commencée. L'import local prépare un brouillon à confirmer, et le rattachement au profil (`src/services/nutritionProfile.ts`, l. 45 à 54) ignore le matériel.
- **Mode cuisine.** Route `/kitchen/cooking/:sessionId` (`src/App.tsx`, l. 108). `startCookingSession` (`src/services/cookingSessions.ts`, l. 83 à 109) retrouve une session en cours **par l'identifiant de recette seul** et garde ses étapes ; une nouvelle session prend les étapes de la fiche et les ingrédients de l'aperçu du serveur. Minuteurs : `CookingTimers.tsx` (l. 39 à 44 et 72 à 74).
- **Journal de cuisine.** La confirmation enregistre la recette, les portions et les ajustements (`20261206120000_v11_stock_remove_rename.sql`, l. 223), **pas l'appareil utilisé**.
- **Modèles.** Rôles et bornes : `apps/api/src/services/ai/ModelConfig.ts` (l. 45 à 50) ; coûts : `ModelPricing.ts`. V11-07 D5 n'étend que le rôle `planning`.

## 4. Décisions

Toutes proposées, aucune validée.

| # | Décision | Motif | Étape |
| --- | --- | --- | --- |
| D1 | **Référentiel partagé du matériel** dans `packages/shared/src/equipment.ts` : une quarantaine d'entrées avec un identifiant stable (`rice_cooker`, `steamer`, `spice_grinder`, `raclette_grill`, `fondue_set`…), libellé, synonymes français et anglais, famille, usages, icône, et un drapeau **« de base »** pour les ustensiles courants (plaque, four, casserole, poêle, sauteuse, saladier). Il remplace `normalizeEquipment`, sans changer le résultat pour les 13 clés actuelles | Un identifiant stable rend possibles la comparaison, l'adaptation et la mesure ; le drapeau « de base » évite de traiter un ustensile courant comme un appareil à posséder | E0 |
| D2 | **Le profil garde sa forme.** `settings.equipment` reste une liste de chaînes en `schema_version: 1`. Alias et identifiants sont dédoublonnés avant la limite de 30 ; les termes libres sont gardés. **Déclarer par « Ma cuisine » écrit toujours les ustensiles de base** : une liste vide veut donc dire « non renseigné », jamais « aucun appareil ». L'écriture passe par la prévisualisation, le consentement, `command_id` et `expected_version` du profil complet. La marque et le modèle ne sont pas demandés (Q1) | Distinguer « non renseigné » d'une absence sans migration ni nouveau schéma | E1 |
| D3 | **Trois états pour le matériel d'une recette** : `null` = inconnu ; `[]` = aucun appareil particulier ; une liste = appareils **indispensables**. Un appareil qui a une alternative dans la recette (« au rice cooker ou à la casserole ») n'est pas indispensable. Les ustensiles de base ne rendent jamais une recette infaisable quand le matériel est renseigné | Sans ces états, une absence de donnée devient un faux « manquant » | E0, E2 |
| D4 | **Mention sans classement.** E2 affiche « Avec ton rice cooker » sans toucher au score ni à l'ordre. « Matériel manquant » n'apparaît que si le matériel est renseigné (D2) et l'appareil indispensable (D3). Un effet sur l'ordre, s'il est voulu plus tard, sera un départage après le score, avec une version de cache | Un petit poids inverse deux scores proches et détourne le classement de sa promesse (finir le stock) | E2 |
| D5 | **Adaptation déterministe et bornée.** L'adaptation part d'une fiche versionnée par appareil (D6) qui définit des transformations précises (par exemple, pour le rice cooker : type de riz, ratio d'eau, mode). Le serveur reconnaît l'étape transformable, applique la fiche et **génère les étapes et les minuteurs à partir des paramètres validés**. Tout cas hors fiche est refusé (« pas d'adaptation sûre pour cette recette »). Aucune durée ni température de cuisson n'est baissée sous l'originale. Avant le banc : une liste de cas à refuser obligatoirement, et un seuil de **zéro échec de sécurité** | Comparer des durées entre appareils rejette des conversions valides et peut en accepter de dangereuses ; un texte généré peut contredire ses champs structurés | E3 |
| D6 | **Une fiche de connaissances par appareil pilote** : usages, ratios, réglages courants, temps, limites de sécurité, formulations prudentes (« selon ton appareil »). Rédigée à partir de notices et d'usages, sans recopie, relue par le propriétaire, versionnée. Pilote proposé (Q2) : rice cooker d'abord, puis cuiseur vapeur (dont le Vitaliseur) | Les réglages varient d'un modèle à l'autre ; une fiche relue est vérifiable, réutilisable et traçable | E3 |
| D7 | **Premier lancement court, reprise par identifiant.** Une étape « Ta cuisine » facultative : 11 à 16 appareils courants, « Passer cette étape » ou « Continuer avec N appareils ». Passer laisse le matériel non renseigné. Le premier lancement reprend par **identifiant d'étape** et non plus par numéro, et la réponse « matériel » entre dans le rattachement au profil. Ensuite : au plus une question par semaine, liée à un besoin, désactivable | Un long questionnaire fait fuir ; insérer une étape ne doit décaler personne | E1, E5 |
| D8 | **Aucune offre commerciale avant l'ouverture publique.** Ensuite, seulement en réponse à un besoin mesuré, jamais dans le mode cuisine, avec la mention « lien affilié », et sans usage commercial du matériel déclaré sans consentement explicite. Avis juridique avant E6 | Une recommandation biaisée par la commission ruinerait la confiance ; le matériel déclaré est une donnée personnelle | E6 |
| D9 | **Le nom.** Fresco désigne sa plateforme d'appareils connectés par « KitchenOS ». Vérification des marques (INPI, EUIPO) avant toute ouverture publique | Le risque grandit avec la notoriété et la monétisation | Hors étape, au propriétaire |
| D10 | **Le catalogue de recettes** est une décision séparée (catalogue actuel issu de blogs, tolérable pour un usage privé, pas pour un produit vendu) | Ne pas lier l'avancement du matériel à une question juridique et éditoriale plus large | Hors étape, au propriétaire |
| D11 | **Qui corrige le matériel d'une recette, selon son origine.** Recette propre (`recipes` de la personne, `user_recipes` hors catalogue) : correction sur la fiche, avec relecture de la version avant écriture. Catalogue et recettes publiques : lecture seule pour la personne ; un signalement alimente une revue éditoriale. Un remplacement personnel du matériel d'une recette du catalogue n'est pas exposé tant que son stockage n'est pas défini | Le catalogue est partagé ; corriger une recette pour tout le monde depuis un compte n'est pas acceptable | E2 |
| D12 | **La session de cuisine fige sa version.** Elle enregistre `(source, id)`, la variante (`originale` ou l'appareil et la version de fiche), sa révision, les portions et un aperçu cohérent (étapes, ingrédients, minuteurs). Rouvrir une recette dans une autre variante que la session en cours demande de reprendre celle-ci ou d'en créer une autre ; une confirmation en attente est toujours préservée. Le démarrage reste manuel et les règles de signal de V11-03 D9 s'appliquent | Sinon le mode cuisine peut reprendre l'originale alors que la fiche montre l'adaptée | E3 |
| D13 | **Aperçu d'abord, sauvegarde et droit payant ensuite.** E3 commence par un aperçu déterministe à la demande, sans écriture ni appel payant. Une sauvegarde demandera une commande idempotente, une révision d'origine contrôlée par le serveur et un stockage personnel pour chaque origine prise en charge. Un appel payant éventuel demandera : le droit et le rôle de modèle, un coût et un délai bornés, la réservation du budget (V11-04 D9) avant ouverture, et un cache isolé par compte, recette, version, portions et version de fiche | Ne pas mélanger un aperçu sûr et gratuit avec une écriture et une facturation non spécifiées | E3 |
| D14 | **Matériel et assistant découplés.** E1 Profil ne dépend pas de l'assistant. Pour que « j'ai un rice cooker » soit retenu : modification côté SQL de la confirmation (reclassement), alias pris en compte par le filtre de confidentialité de l'historique, refus d'écriture en lecture seule (V11-04 D13), négation, retrait, conflit et liste pleine. Le matériel n'est transmis au modèle (E4) qu'avec `consent`, `shareWithAssistant` et la révision du profil | La regex ne produit qu'un candidat ; c'est le serveur qui écrit | E1 bis, E4 |

## 5. Étapes

### E0 — Référentiel, trois états et projection

- `packages/shared/src/equipment.ts` : le référentiel (D1), `equipmentFromTerm(term)` qui rend un identifiant ou `null`, et ses tests (synonymes, accents, pluriels, anglais, ustensiles de base).
- `normalizeEquipment` délègue au référentiel ; résultat identique pour les 13 clés actuelles, « rice cooker » et « cuiseur à riz » rapprochés.
- `mapLibraryRecipe` projette `required_equipment` pour les trois origines ; un test par origine sur la fiche et dans le moteur.
- Mesure de couverture par origine (combien de recettes ont `null`, `[]`, une liste) avant tout rattrapage.
- Jeu de référence : 20 recettes de la bibliothèque, dont des cas avec alternatives, mentions facultatives et appareils implicites, avec le matériel indispensable attendu.
- **Avancement au 2026-12-10.** Référentiel, trois états et projection : PR #227. Mesure : `scripts/recipes/equipment-coverage.mjs` (lecture seule, totaux seulement) ; dans le dépôt, les 53 classiques déclarent leur matériel et aucune des 308 recettes des seeds ; la mesure de la base reste à lancer par le propriétaire (`--env`). Jeu de référence : `data/recipes/equipment-reference-set.json` (16 seeds, 4 classiques ; règles R1 à R7 ; étiquettes à valider). Le classique « Mousse au chocolat » déclare un batteur que les étapes ne demandent pas. Quatre synonymes du référentiel peuvent créer un faux appareil indispensable dans une déduction : « panier vapeur » (cuiseur vapeur), « cocotte » (cocotte en fonte), « plat à gratin » (plat à four) et « balance ». Le Cookeo est désormais rangé avec l'autocuiseur, et non plus avec le robot cuiseur. **Question ouverte (R0 du jeu)** : le jeu mesure ce que le texte exige ; un appareil remplaçable par un ustensile de base (cuiseur à riz, micro-ondes pour dissoudre du sucre) y reste attendu. Avant le rattrapage, décider si un tel appareil absent fait passer la recette en « à vérifier » ou seulement l'indique.

### E1 — Ma cuisine (Profil et premier lancement)

- **Profil (interface refondue)** : une ligne « Ma cuisine » avec le nombre d'appareils et leurs icônes. L'écran présente la grille par famille ; un toucher ajoute ou retire, avec « Annuler » ; une recherche ; « Autre appareil » pour un terme libre. L'écriture suit D2. Maquette : prototype, écran `?kitchen`.
- **Premier lancement** : l'étape « Ta cuisine » (D7), avec la reprise par identifiant d'étape et le rattachement du matériel au profil. Maquette : `?onboarding&ob=3`.

### E1 bis — L'assistant retient le matériel

- Conditions de D14, réalisées ou validées par le chantier de l'assistant ; ce PRP ne modifie pas ses fichiers sans accord.

### E2 — Les recettes connaissent leur matériel

- **Déduction par règles** sur les étapes finales validées, avec le référentiel ; état inconnu en cas d'ambiguïté. Mesure de précision et de rappel sur le jeu d'E0 (objectif proposé : aucun faux appareil indispensable ; rappel mesuré, pas fixé d'avance). Le modèle de l'import n'est envisagé qu'après cette mesure.
- **Persistance vérifiée** : la valeur relue après sauvegarde par la RPC active, pour l'import « Découvrir » comme pour `saveImportedDraftAsRecipe`, avant d'ouvrir le rattrapage.
- **Rattrapage** : seulement les valeurs inconnues, avec relecture de version avant écriture pour préserver les corrections ; script en mode lecture qui propose, relecture, puis écriture.
- **Fiche recette** : la rangée « Matériel » (en place depuis la PR #219) montre possédé ou manquant selon D3 et D4 ; correction selon D11.
- **Idées de repas** : comparaison par identifiants ; mention « Avec ton rice cooker », sans effet sur l'ordre (D4).

### E3 — Aperçu adapté à un appareil pilote

- **Fiche recette** : quand une étape correspond à une transformation de la fiche (D5, D6), un bandeau propose la version adaptée ; bascule « Originale / Avec ton cuiseur » ; mention « adaptée à ton matériel ; les temps dépendent de ton appareil ». L'emplacement est réservé dans la fiche refondue (#219). Maquette : `?recipe=dijon`.
- **API** : `GET /api/recipes/:source/:id/adaptation?device=…&servings=…`, déterministe, sans écriture ni appel payant (D13). Réponse structurée : étapes, réglages, minuteurs, version de fiche, ou un refus motivé.
- **Mode cuisine** : la variante est figée dans la session (D12).
- **Retour de la personne** : « ça a marché » ou « à revoir », enregistré avec la variante et la version de fiche.
- **Banc** : 10 recettes pour le pilote, dont les cas à refuser ; zéro échec de sécurité exigé ; justesse, clarté et fidélité notées.
- **Sauvegarde, appel payant, abonnement** : hors de cette étape ; conditions de D13 et Q3.

### E4 — Le plus du chef, côté matériel

- « Le plus du chef » (V11-07 D6) peut s'appuyer sur le matériel déclaré et sur une fiche vérifiée, sans attendre E3. Transmission au modèle selon D14. La règle et le critère de banc restent ceux de V11-07.

### E5 — Appareils dormants et « ce qui te manque »

- **Appareils dormants** : seulement si un événement explicite enregistre l'usage d'un appareil (le journal de cuisine ne le fait pas aujourd'hui). Sans cet événement, pas de « n'a pas servi depuis ». Au plus une carte par semaine, jamais le même appareil deux semaines de suite, désactivable.
- **« Ce qui te manque »**, dans Ma cuisine : compter, sur la bibliothèque dédoublonnée, les recettes compatibles avec les autres critères dont cet appareil est **le seul prérequis matériel restant**. Formulation : « 9 recettes de ta bibliothèque n'attendent plus qu'un air fryer ». Sans lien commercial.

### E6 — Offre commerciale (non ouverte)

Affiliation (Amazon Partenaires, environ 5 % en maison et cuisine selon un relevé d'octobre 2026 ; Darty et Cdiscount sur Awin, Boulanger sur Effiliation, taux à vérifier) et partenariats de marques. Ordre de grandeur : 4 à 10 € par appareil vendu ; négligeable avant l'ouverture publique. Conditions : D8, D9.

## 6. Découpage de réalisation

Les conditions distinguent ce qu'on peut **développer** de ce qu'on peut **publier**.

| Ordre | Contenu | Peut se développer après | Peut se publier après |
| --- | --- | --- | --- |
| 0 | Défaut « matériel non déclaré = manquant » | — | Fait : PR #221, en production |
| 1 | Rangée « Matériel » et emplacement de l'adaptation dans la fiche | — | Fait : PR #219, en production |
| 2 | E0 | Validation de D1 à D3 | Fait : référentiel, trois états et projection (PR #227) ; mesure de couverture et jeu de référence (voir E0) |
| 3 | E1 Profil et premier lancement | E0 | Profil fait (PR #227, en production) ; premier lancement : D7 (reprise par identifiant) |
| 4 | E2 métadonnées (déduction, rattrapage) | E0 | Mesure sur le jeu de référence |
| 5 | E2 mention « Avec ton… » | E0 | E1 (sinon aucune possession fiable) |
| 6 | E3 aperçu, pilote rice cooker | E2 ; fiche D6 relue | D12 ; banc à zéro échec de sécurité |
| 7 | E4 | Une fiche vérifiée ; D14 | V11-07 |
| 8 | E1 bis assistant | Accord du chantier de l'assistant | D14 |
| 9 | E5 | E1 ; événement d'usage pour les appareils dormants | — |
| 10 | E6 | Décision d'ouverture publique | D8, D9 |

Le référentiel de techniques de V11-07 D7 sert la progression ; il reste hors du chemin critique de ce PRP.

## 7. Vérification et risques

- **Tests** : référentiel et trois états (E0) ; projection pour les trois origines (E0) ; écriture du profil, ustensiles de base et reprise par identifiant (E1) ; déduction, persistance et comparaison (E2) ; cas refusés et session figée (E3).
- **Banc** : déduction du matériel (E0, E2) ; aperçus adaptés (E3), dans l'esprit du banc de l'assistant (`npm run benchmark:assistant:quality`).
- **Faux « manquant »** : D2 et D3 ; test de non-régression de la PR #221.
- **Sécurité des aliments** : D5 est le garde-fou principal ; chaque refus est journalisé pour améliorer les fiches.
- **Réglages faux pour un modèle précis** : formulations prudentes dans les fiches ; marque et modèle seulement si Q1 le décide.
- **Coût** : aucun appel payant en E3 (D13).
- **Promotion déguisée** : D8 ; aucune mise en avant liée à une commission.
- **Coordination** : l'assistant (E1 bis, E4) relève d'un autre chantier ; chaque point de contact passe par lui.

## 8. Questions ouvertes

- **Q1** Demander la marque et le modèle d'un appareil ?
- **Q2** Pilote de l'adaptation : rice cooker d'abord, puis cuiseur vapeur (Vitaliseur) ?
- **Q3** Une adaptation sauvegardée ou générée sera-t-elle réservée à l'abonnement ? (V11-07 Q3 reste ouvert.)
- **Q4** Où vit « Ma cuisine » avant la refonte de Profil : écran poussé autonome ou attente de la phase 4 ?
- **Q5** Le nom (D9) et le catalogue (D10) : à traiter quand ?

## 9. Relecture de Codex (2026-12-10) et suites données

Verdict de Codex : pas prêt en l'état. Chaque constat, et où il est repris :

| Constat | Gravité | Suite |
| --- | --- | --- |
| Une absence de déclaration devient une absence d'appareil (faux « Matériel manquant ») | Bloquant | D2, D3, D4 ; défaut actuel corrigé par la PR #221 |
| Pas de règle de correction selon l'origine ; `mapLibraryRecipe` perd le champ | Bloquant | D11 ; E0 (projection) |
| L'assistant exige une modification côté SQL et une politique de partage | Bloquant | D14 ; E1 bis séparé d'E1 |
| La sécurité de l'adaptation n'est pas démontrée | Bloquant | D5 réécrite (déterministe, bornée, zéro échec) |
| Le mode cuisine peut reprendre l'originale | Bloquant | D12 |
| État de départ : recettes et variantes | Correction | Section 3 (classiques, Découvrir, `custom_instructions`) ; E2 (couverture, rattrapage des seules valeurs inconnues) |
| Profil et premier lancement | Correction | D2 (dédoublonnage, termes libres, règles d'écriture) ; D7 (reprise par identifiant) |
| Classement et D4 | Correction | D4 réécrite : mention sans effet sur l'ordre |
| Déduction surdimensionnée, persistance sous-estimée | Correction | E2 : règles d'abord, mesure de précision, relecture après sauvegarde |
| Aperçu, sauvegarde et droit payant mélangés | Correction | D13 ; E3 limitée à l'aperçu |
| Dépendances de développement et de publication confondues | Correction | Section 6 réécrite ; référence du plan de portage précisée ; V11-07 D7 hors chemin critique |
| E5 attribue un usage non mesuré | Mineur | E5 : événement explicite exigé ; compteur « seul prérequis restant » |
| Références du mode cuisine et des modèles | Mineur | Section 3 : `App.tsx`, `ModelConfig.ts`, `ModelPricing.ts` |
