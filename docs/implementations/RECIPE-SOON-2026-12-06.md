# Recettes — « À cuisiner bientôt » sur toutes les cartes

> Date : 6 décembre 2026.
> Correctif hors PRP, troisième des trois lots ouverts par les tests sur téléphone du 6 décembre 2026 (stock, accueil, « À cuisiner bientôt »).
> Règles communes (PRP-236) : tests d'abord ; pas de migration.

## 1. Décisions

**Le retour (tests sur téléphone du 6 décembre 2026).** « L'onglet « À cuisiner bientôt » sert peut-être à rien ? On n'a rien qui s'affiche. »

**Le constat (code relu à `85034d87`).**
- L'onglet fonctionne, mais on ne peut presque rien y mettre :
  - les cartes du catalogue, dans la bibliothèque, n'ont pas le bouton ;
  - les suggestions de « Pour toi » et de « D'autres idées » non plus.
- Une recette du catalogue mise en file depuis sa fiche s'affiche mal dans l'onglet : un simple lien « Ouvrir la recette sélectionnée », sans titre ni photo. L'onglet ne lit que les recettes enregistrées.
- Défaut voisin : une recette du catalogue déjà enregistrée apparaît deux fois dans la bibliothèque. La déduplication compare la source `recipes_catalog`, que la liste des recettes enregistrées ne contient jamais.
- Le serveur accepte déjà une recette du catalogue mise en file sans être enregistrée.

**Le choix (6 décembre 2026).** « Le garder, mieux branché » : le bouton sur toutes les cartes, et l'onglet qui sait afficher le catalogue. Pas de migration.

## 2. Comportement

### 2.1 Bibliothèque (`src/components/recipes/RoutineRecipeLibrary.tsx`)

- Chaque carte a le bouton « À cuisiner bientôt », celles du catalogue comprises. Sur une carte du catalogue, il s'ajoute au-dessus de « Enregistrer dans mes recettes ». Il agit sur la référence du catalogue (`recipes_catalog`) : la recette n'a pas besoin d'être enregistrée.
- Une recette du catalogue déjà enregistrée n'apparaît plus qu'une fois, comme recette enregistrée. Son enveloppe `user_recipes` porte l'identifiant du catalogue (`canonicalId`) : c'est lui qu'on compare.
- **Mise en file, puis enregistrée** (ajouté après la relecture). Les deux boutons sont côte à côte sur la carte du catalogue : on peut mettre la recette en file, puis l'enregistrer. La carte du catalogue disparaît alors au profit de la recette enregistrée. Celle-ci tient compte de l'envie posée sur la référence du catalogue (`RecipeLibraryActions`, prop `queuedAs`) :
  - elle s'affiche « Dans À cuisiner bientôt » ;
  - la retirer retire l'envie de chaque référence en file, celle du catalogue comprise ;
  - sans envie, la mettre en file vise la recette enregistrée.

### 2.2 L'onglet (`src/components/recipes/RecipeSoon.tsx`)

**Les recettes du catalogue en file.** Nouveau `useCatalogRecipes(ids)` (`src/hooks/useCatalogRecipes.ts`) :
- une seule lecture pour toutes : `recipes_catalog … in('id', ids)`, identifiants sans doublon et triés ;
- aucune lecture quand il n'y en a pas ;
- la transposition est celle de la fiche, extraite en `mapCatalogRecipe` (`src/lib/recipeSource.ts`) : titre, photo, durées, ingrédients ;
- retirer une recette de la file garde les cartes déjà lues pendant la relecture, sans repasser par « Lecture de tes envies… » ;
- ces cartes provisoires ne servent que pour le même compte, et seulement quand la file a rétréci. Un autre compte, ou une recette ajoutée, attend sa propre lecture (ajouté après la relecture).

Les cartes du catalogue sont les mêmes que celles des recettes enregistrées (`RecipeLifeCard`) : photo, titre, durée, bouton, « Choisir une date au menu ».

**États.**
- **Chargement** : « Lecture de tes envies… » jusqu'à ce que le catalogue soit lu.
- **Catalogue illisible** : l'alerte « Les recettes du catalogue ne peuvent pas être relues. » avec « Réessayer ». Chaque recette garde son lien « Ouvrir la recette sélectionnée » et son bouton.
- **Recette disparue du catalogue** : le même lien et le même bouton, sans alerte. On peut donc toujours la retirer de la file.
- **Vide** : « Touche « À cuisiner bientôt » sur une recette : elle s'affiche ici. », avec « Voir mes idées » (onglet « Pour toi ») et « Parcourir la bibliothèque ».

**En-tête** : « Tes envies, sans date. Ouvre une recette pour la cuisiner, ajouter ce qui manque aux courses ou lui choisir une date. »

### 2.3 Suggestions (`PersonalizedRecipeSuggestions.tsx`, `RecipeSoonAction.tsx`, `RecipeLifecycleProvider.tsx`)

- **Les cartes complètes** ont le bouton : idées, recettes les plus proches, recettes à vérifier. Les recettes écartées ne l'ont pas : elles sont incompatibles avec le profil.
- **La vedette compacte de l'accueil** ne l'a pas : elle reste courte.
- **La sélection est lue une fois par liste.**
  - Dans les pages Recettes, la liste reprend la sélection de la page.
  - Ailleurs, `OptionalRecipeLifecycleProvider` la lit une fois pour toute la liste.
- **Sur l'accueil, rien n'est lu au chargement.** La sélection est lue à l'ouverture de « Autres idées » : la fenêtre ne monte son contenu qu'une fois ouverte.
- **Limite assumée.** Quand rien n'est faisable, l'accueil montre les recettes les plus proches en cartes complètes, sans le bouton. Le leur donner obligerait à lire la sélection à chaque chargement de l'accueil. Le bouton reste dans « Voir les recettes à vérifier » et sur la fiche.

`RecipeSoonAction` n'affiche rien hors d'une sélection lue. Le bouton existant (`RecipeLibraryActions`) exige sa sélection et lève une erreur sans elle.

### 2.4 Serveur

Aucun changement. Un test garde le cas « recette du catalogue mise en file sans être enregistrée » (`RecipeLifecycleService.test.ts`).

## 3. Vérifications

**Tests, écrits avant le code, chacun vu en échec d'abord.** Seul le test du serveur passait déjà : il garde un comportement existant.

| Fichier | Ce qui est vérifié |
|---|---|
| `routine-library.v10.test.tsx` (+2 tests) | Une carte du catalogue offre « À cuisiner bientôt » sur sa propre référence, à côté de « Enregistrer dans mes recettes ». Une recette du catalogue déjà enregistrée : une seule carte, celle de la recette enregistrée, sans « Enregistrer », et son bouton connaît la référence du catalogue. |
| `recipe-library-actions.test.tsx` (+3 tests) | Une recette enregistrée dont l'envie est sur le catalogue : « Dans À cuisiner bientôt », et le retrait vise le catalogue. Envie sur les deux références : les deux sont retirées. Sans envie : la mise en file vise la recette enregistrée. |
| `recipe-soon.v10.test.tsx` (nouveau, 6 tests) | État vide : texte et deux liens. Recette du catalogue : titre, photo, lien, bouton, ordre par date de mise en file, seule elle est lue dans le catalogue. Chargement. Catalogue illisible : alerte, « Réessayer », lien gardé. Recette disparue : lien et bouton. Recette cuisinée et sortie de la file : absente. |
| `catalog-recipes.v10.test.tsx` (nouveau, 6 tests) | Aucune lecture sans identifiant. Une lecture, sans doublon, transposée comme une recette du catalogue. Une erreur lisible, pas l'erreur brute. Un retrait garde les cartes déjà lues. Une recette ajoutée attend sa lecture. Un autre compte ne part jamais de la liste du précédent. |
| `suggestions-soon.v10.test.tsx` (nouveau, 5 tests) | « Pour toi » : le bouton sur chaque idée, catalogue compris, avec la sélection de la page. Hors des pages Recettes : une seule lecture pour la liste. À vérifier : oui ; écartées : non. Accueil : pas de bouton sur la vedette, aucune lecture avant « Autres idées », trois boutons et une lecture après. Accueil sans recette faisable : pas de bouton, aucune lecture. |
| `personalized-suggestions.v10.test.tsx` | Une session et une sélection vide simulées : les cartes complètes montent maintenant la sélection. |
| `RecipeLifecycleService.test.ts` (+1 test) | Une recette du catalogue mise en file sans être enregistrée, relue sur sa propre référence. |

**Mutations.** Chaque défaut réintroduit fait échouer au moins un test (20 sur 20) :

| Défaut réintroduit | Résultat |
|---|---|
| Déduplication sur la mauvaise source | 1 échec |
| Pas de bouton sur les cartes du catalogue | 1 échec |
| Recettes du catalogue non affichées dans l'onglet | 1 échec |
| Toutes les recettes de la file lues dans le catalogue | 1 échec |
| Pas d'attente du catalogue | 1 échec |
| Pas d'alerte quand le catalogue est illisible | 1 échec |
| Ancien texte de l'état vide | 2 échecs |
| Identifiants en double | 1 échec |
| Lecture même sans identifiant | 1 échec |
| Erreur brute affichée | 1 échec |
| Retour à « Lecture… » après un retrait | 1 échec |
| Recettes écartées avec le bouton | 1 échec |
| Sélection de la page ignorée | 1 échec |
| Accueil : sélection lue au chargement | 2 échecs |
| « Autres idées » sans sélection | 1 échec |
| Cartes provisoires d'un autre compte | 1 échec |
| Cartes provisoires après un ajout | 1 échec |
| Envie du catalogue ignorée sur la recette enregistrée | 2 échecs |
| Seule la recette enregistrée retirée de la file | 1 échec |
| Référence du catalogue non transmise par la bibliothèque | 1 échec |

**`/verify` rapide.**
- `shared:build` : OK.
- `typecheck:app` : 57 erreurs, aucune nouvelle.
- `lint:ci` : 0 erreur, 29 avertissements.
- Tests client, tous fichiers comme en CI (`npx jest --ci`) : 194 suites, 1 557 tests.
- `test:v10:api` : 59 suites, 868 tests (+1). Un premier passage, lancé juste après la suite client complète, a eu 2 échecs. Les trois passages suivants sont verts, et le seul fichier API touché est le test du cycle de vie.
- `build` : OK.

**Contrôle visuel sur le banc fictif** (`npm run test:v10:ui`, Playwright, date simulée du 6 décembre). Contrôle à 320, 375, 440 et 1 024 px, en clair et en sombre :
- onglet vide : texte et deux liens ;
- bibliothèque : « Riz express » (catalogue) avec « À cuisiner bientôt » et « Enregistrer dans mes recettes » ; un appui la met en file ;
- onglet rempli : « À cuisiner bientôt · 1 », la carte avec son titre et sa photo, aucun lien de repli ;
- « Pour toi » : trois boutons ;
- accueil : aucun bouton sur la vedette, trois dans « Autres idées » ;
- aucun débordement, toutes les cibles à 44 px, aucune erreur dans la console.

Le banc ne simule pas « Enregistrer dans mes recettes ». Pour le cas « mise en file, puis enregistrée », l'état d'arrivée est préparé directement : la recette enregistrée et l'envie posée sur le catalogue. Résultat, en clair et en sombre : une seule carte « Mes recettes », « Dans À cuisiner bientôt », pressée ; la retirer vide l'onglet.

## 4. Production

Pas de migration. Après la fusion : contrôle dans Chrome sur la production, sans connexion.

Sur l'iPhone :
- mettre une recette du catalogue dans « À cuisiner bientôt » depuis la bibliothèque, puis la retrouver dans l'onglet, avec sa photo ;
- la mettre en file depuis « Pour toi » ou depuis « Autres idées » sur l'accueil ;
- la retirer de l'onglet.

## 5. Relecture

Relecture indépendante (code et intention seuls), le 6 décembre 2026 : aucun constat critique ni élevé.

**Corrigé.**
- **Une recette mise en file puis enregistrée ne paraissait plus en file** (moyen). La déduplication remplace la carte du catalogue par la recette enregistrée, dont le bouton ne voyait que sa propre référence. On pouvait donc remettre la même recette en file, et l'onglet montrait deux cartes. Corrigé par `queuedAs` (section 2.1).
- **Les cartes provisoires valaient pour tout changement de clé** (moyen). Après un changement de compte, la liste du précédent servait un instant. Le contenu est public, et seules les recettes en file du compte courant sont affichées, mais l'état de chargement était sauté. Une recette ajoutée à la file montrait aussi un lien sans titre avant sa lecture. Corrigé (section 2.2).

**Laissé tel quel, par choix.**
- **Les recettes les plus proches de l'accueil n'ont pas le bouton.** C'est une limite documentée et testée (section 2.3).
- **La lecture `in('id', …)` n'est pas bornée.** La file contient quelques recettes ; il faudrait plusieurs centaines d'envies pour approcher la limite d'une adresse.
- **Le « Réessayer » général de l'onglet ne relit pas le catalogue.** Le catalogue a sa propre alerte avec « Réessayer ».

## 6. Hors de ce lot

- Le report d'une envie `recipes_catalog` vers la recette enregistrée ensuite (`user_recipes`) : les deux restent distinctes en base.
  - L'onglet garde la carte du catalogue.
  - Seule la bibliothèque relie les deux (section 2.1). La fiche de la recette enregistrée et ses suggestions ne voient pas l'envie posée sur le catalogue.
- Les recettes les plus proches de l'accueil, sans le bouton (section 2.3).
