# Accueil — la recette du jour tourne sur toutes les recettes faisables

> Date : 7 décembre 2026.
> Suite de [HOME-DAILY-ROTATION-2026-12-06](HOME-DAILY-ROTATION-2026-12-06.md), dont elle remplace le tirage de la vedette (§ 2.2). Le reste de ce compte rendu (pénalité « déjà montrée », relecture à minuit, « Mieux manger ») ne change pas.
> Règles communes (PRP-236) : tests d'abord ; pas de migration.

## 1. Décisions

**Le retour (7 décembre 2026).** « J'ai la recommandation de Rasam 99 % du temps. » Après explication du correctif du 6 décembre : « Élargis — on doit même être sur l'ensemble des recettes, non ? »

**Le constat (code relu à `14d6ec0d`).**
- La vedette tournait parmi les trois meilleures idées seulement : le client ne reçoit que celles-là (`limitPerBucket: 3`).
- Une recette qui reste dans le top 3 revenait donc un jour sur deux ou sur trois.
- La mémoire `avoid` ne vivait que sur l'appareil. Un autre téléphone pouvait remontrer la recette de la veille.

**Le choix.**
- La vedette tourne sur **toutes les recettes faisables pour ce repas**, pas sur l'ensemble des recettes. Sinon, l'accueil proposerait ce soir un plat dont il manque la moitié des ingrédients.
- C'est le **serveur** qui choisit, puisque lui seul connaît toutes les recettes faisables. Il se sert de l'historique des affichages (« shown »), qui vaut pour tous les appareils.

## 2. Comportement

### 2.1 Moteur (`RecommendationEngine.ts`, `DailyPick.ts`)

La requête demande la recette du jour avec `dailyPick: { keep? }` (`MealContextSchema`). Sans ce champ, rien n'est calculé : l'assistant et le menu de la semaine ne changent pas.

**Les candidates.**
- S'il y en a au moins deux, ce sont les recettes **faisables** (`cookable`) qui conviennent à ce repas. Une recette marquée dessert, sauce, accompagnement ou petit-déjeuner, par son `meal_type` ou à défaut par ses `tags`, n'est jamais la vedette d'un repas principal. Une recette sans type reste candidate, comme dans `loadRecipes`.
- Sinon, ce sont les meilleures idées (faisables et presque faisables, `limitPerBucket`), comme avant.
- Les contraintes, le « Je n'aime pas », le « Pas ce soir » de moins de 24 h et la durée imposée restent appliqués : ils sortent déjà la recette des recettes faisables.

**`selectDailyPick`** (fonction pure).
- Elle choisit la candidate **montrée le moins récemment avant aujourd'hui**, au calendrier de Paris. Une recette jamais montrée passe en premier. Chaque recette faisable passe donc avant qu'une autre revienne.
- Les affichages du jour ne comptent pas : la vedette reste la même toute la journée.
- Entre égales, un tirage du jour par compte (`sha256(jour:compte:source:id)`). Même si aucun affichage n'a été enregistré (hors ligne), la vedette change d'un jour à l'autre.
- `keep` : la vedette déjà montrée aujourd'hui sur cet appareil reste tant qu'elle est candidate. Sans lui, une recette jamais montrée qui devient faisable après les courses prendrait sa place dans la journée.

**La pénalité « déjà montrée »** est inchangée. Les jours depuis le dernier affichage sont maintenant lus une fois pour toutes les recettes (`lastShown`), au lieu d'un filtre de l'historique par recette.

**La réponse** porte `daily_pick` : la vue complète de la recette, éventuellement hors des trois meilleures idées, ou `null` s'il n'y a pas de candidate.

### 2.2 Client

- **`useRoutineMealIdeas(input, now, dailyPick)`** : en mode vedette, la requête envoie `dailyPick.keep`, la recette gardée sur l'appareil pour le jour de Paris (`keptDailyPick`). Cette mémoire est lue au moment de la lecture des idées et reste hors de la clé React Query : retenir la vedette ne relit rien.
- **`PersonalizedRecipeSuggestions`** : la carte affiche `daily_pick`. « Autres idées » la montre d'abord, puis les trois meilleures idées par score, sans doublon. Une recherche ou une envie garde le meilleur score en tête, comme avant. Sans `daily_pick` (réponse ancienne), le meilleur score mène.
- **`src/lib/dailyPick.ts`** ne tire plus au sort : il ne garde que la clé `source:id`, le nom de la mémoire et sa lecture validée (`DailyPickKeySchema`). Le tirage `dailyPick()` et la mémoire `avoid` disparaissent : le serveur s'en charge, pour tous les appareils.

## 3. Vérifications

**Tests, écrits avant le code, chacun vu en échec d'abord.**

| Fichier | Ce qui est vérifié |
|---|---|
| `RecommendationEngine.test.ts` (+8 tests) | Six recettes faisables, Rasam en tête du score (tomates datées) : six jours, six vedettes, puis la plus anciennement montrée revient. Montrée la veille, Rasam cède sa place. La même toute la journée ; au 7e jour, une recette jamais montrée devenue faisable prendrait la place, sauf avec `keep`. `keep` cède si la recette n'est plus faisable ou mise de côté « Pas ce soir ». Sans affichage enregistré, la vedette change quand même. Ni dessert, ni sauce, ni petit-déjeuner pour « Pour toi ». Moins de deux faisables : les meilleures idées tournent. Rien à cuisiner : `null` ; sans `dailyPick` : pas de champ. |
| `daily-pick.v10.test.ts` (réécrit, 4 tests) | La clé `source:id`. Seule la vedette du même jour est renvoyée. Mémoire absente, illisible ou clé malformée : rien n'est envoyé. Le contrat `MealContextSchema.dailyPick`. |
| `routine-meal-ideas.v10.test.tsx` (+3 tests) | `keep` du jour envoyé, celui de la veille non. La liste complète ne demande pas de vedette. Retenir la vedette ne relit pas les idées. |
| `personalized-suggestions.v10.test.tsx` (bloc réécrit, 5 tests) | La vedette du serveur, même hors des trois meilleures, en tête de « Autres idées ». Déjà parmi les meilleures : une seule fois. Recherche ou envie : le meilleur score. Sans `daily_pick` : le meilleur score. La vedette gardée sur l'appareil pour le jour. |

**Suites complètes.**
- API : recommandations, menus, gestionnaires de lecture et route, 220 tests.
- Client : `.v10`, 182 suites et 1 490 tests.
- Types de l'API sans erreur ; types de l'app : 57 erreurs connues, aucune nouvelle. ESLint propre sur les fichiers touchés.

**Mutations.** Chaque défaut réintroduit fait échouer au moins un test :

| Défaut réintroduit | Résultat |
|---|---|
| L'affichage du jour compte (`ago>=0`) | 2 échecs |
| Pas de filtre de repas | 1 échec |
| `keep` ignoré | 1 échec |
| Tirage parmi les trois meilleures seulement | 1 échec |
| Jamais montrée pas en premier | 4 échecs |
| Montrée le plus récemment en premier | 4 échecs |
| Pas de jour dans le tirage entre égales | 1 échec |
| Le client ignore `daily_pick` | 3 échecs |
| `keep` jamais envoyé | 1 échec |
| La mémoire du jour dans la clé de requête | 1 échec |

**Limite assumée.** La rotation repose sur les affichages enregistrés, les 2 000 interactions les plus récentes. Une recette montrée avant cette fenêtre compte comme jamais montrée, donc prioritaire.
