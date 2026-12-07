# Accueil — le plat du soir et « Mieux manger » changent chaque jour

> Date : 6 décembre 2026.
> Correctif hors PRP, deuxième des trois lots ouverts par les tests sur téléphone du 6 décembre 2026 (stock, accueil, « À cuisiner bientôt »).
> Règles communes (PRP-236) : tests d'abord ; pas de migration.
> **Mise à jour du 7 décembre 2026** : le tirage de la vedette (§ 2.2) est remplacé. Le serveur la choisit désormais parmi toutes les recettes faisables, voir [HOME-DAILY-ROTATION-ALL-COOKABLE-2026-12-07](HOME-DAILY-ROTATION-ALL-COOKABLE-2026-12-07.md).

## 1. Décisions

**Le retour (tests sur téléphone du 6 décembre 2026).** Deux remarques :
- « C'est toujours le même plat qui est recommandé : Rasam, ou ça ne change pas régulièrement. »
- « Mieux manger aujourd'hui : toujours la même chose. »

**Le constat (code relu à `85034d87`).**
- **La vedette de l'accueil.**
  - Le client trie les idées par score et affiche toujours la première (`PersonalizedRecipeSuggestions.tsx`). Le moteur classe de la même façon d'un jour à l'autre.
  - La pénalité « déjà montrée » (−15 points sous deux jours, −7 sous une semaine) compte aussi l'affichage du jour même. Si l'écart de score dépasse 15 points, le même plat reste en tête tous les jours. Sinon, il change dans la journée, après un simple coup d'œil.
- **« Mieux manger ».**
  - Le premier aliment tourne parmi les produits de saison dès qu'il y en a un. Avec un seul produit de saison en stock, c'est donc toujours lui.
  - Les idées « à découvrir » sont toujours les trois premières du mois.
  - La lecture est déjà datée (`useFoodGuidance`).

**Le choix (plan approuvé le 6 décembre 2026).** La vedette change chaque jour parmi les recettes faisables, et elle reste stable dans la journée. « Mieux manger » tourne sur des réserves plus larges. Pas de migration.

## 2. Comportement

### 2.1 Moteur (`apps/api/src/services/recommendations/RecommendationEngine.ts`)

`rotationPenalty` ne compte que les affichages des **jours précédents**, au calendrier de Paris (`calendarDaysUntil`). Elle retient le plus récent d'entre eux :
- la veille : −15 points ;
- de 2 à 6 jours : −7 points ;
- au-delà : rien.

Une recette montrée aujourd'hui garde son rang jusqu'à minuit et ne porte pas la raison « Recette déjà montrée récemment ». Un affichage à 00 h 30 compte pour le jour même, un affichage à 23 h 30 pour la veille.

### 2.2 La vedette du jour (`src/lib/dailyPick.ts`, `PersonalizedRecipeSuggestions.tsx`)

**`dailyPick(candidates, { now, owner, keep, avoid })`.** C'est une fonction pure.
- Les candidates sont triées par référence (`source:id`, comparaison simple, sans locale), jamais par score : l'ordre d'arrivée ne déplace pas le choix.
- La vedette est l'indice `(numéro du jour de Paris + empreinte du compte) % n`. Sur les mêmes candidates, elle passe par chacune à tour de rôle, et deux comptes ne commencent pas forcément par la même.
- `keep` : la vedette déjà choisie aujourd'hui sur cet appareil reste tant qu'elle est candidate.
- `avoid` : la vedette vue en dernier un jour précédent. Si les candidates ont changé et que la rotation retombe dessus, la suivante la remplace, sauf si elle est seule.

**La mémoire du jour** (ajoutée après la relecture). La vedette est gardée sur l'appareil, au nom du compte (`daily-pick` : le jour et `source:id`). La valeur est vérifiée à la lecture ; si le stockage est indisponible, la rotation du jour s'applique seule. Sans cette mémoire, un changement des idées dans la journée changeait la vedette. Ce changement peut venir du stock, d'un score recalculé ou d'une relecture au retour sur l'onglet. C'était la plainte d'origine à l'envers.

**En mode vedette (accueil, onglet « Pour toi »).**
- Les candidates sont les recettes faisables (`cookable_now`) parmi les trois meilleures idées, s'il y en a au moins deux. Une recette presque faisable n'est alors jamais la vedette.
- Sinon, les candidates sont les trois meilleures idées.
- Une **recherche** ou une **envie** (autre que « peu importe ») saisie dans le contexte du repas arrête la rotation : le meilleur score reste en tête.
- « Autres idées » affiche la vedette d'abord, puis les autres par score.
- La liste complète (« Autres idées » sous un repas prévu, fenêtre « Idées avec mon stock ») garde l'ordre par score.

**Le jour.** L'accueil passe son horloge (`useCalendarNow`, relue toutes les 30 s et au retour sur l'onglet) à `TonightBlock`, puis à la vedette. L'onglet « Pour toi » (`RecipeInspiration`) a maintenant la sienne. La vedette change donc à minuit, même si la page reste ouverte. Ailleurs, la date est lue au rendu.

### 2.3 Relecture à minuit (`src/hooks/useRoutineMealIdeas.ts`)

La clé React Query inclut le jour de Paris, celui de l'horloge que la page passe (`useRoutineMealIdeas(input, now)`), sinon celui du rendu. Les idées et la vedette changent donc au même instant. Après minuit, les idées sont relues : le serveur les classe pour le nouveau jour, et la recette montrée la veille y perd des points. Le cache du serveur était déjà daté (`chef-evidence-v2`, `day`).

### 2.4 « Mieux manger » (`packages/shared/src/food-guidance.ts`)

- **Le premier aliment** tourne parmi les produits de saison s'il y en a au moins deux, sinon parmi tous les fruits et légumes éligibles du stock.
- **Le second aliment** est inchangé : un légume sec s'il y en a, sinon un autre fruit ou légume.
- **Les idées « à découvrir »** tournent chaque jour dans la liste du mois : trois par jour, les trois suivantes le lendemain. Elles ne citent jamais un aliment déjà en stock.
- **Limite assumée.** Avec un seul aliment éligible en stock, il reste le même. Les lots à vérifier (date dépassée, conservation, produit frais ancien) restent écartés, par sécurité.

## 3. Vérifications

**Tests, écrits avant le code, chacun vu en échec d'abord.**

| Fichier | Ce qui est vérifié |
|---|---|
| `RecommendationEngine.test.ts` | L'affichage de référence passe à la veille. Nouveau test : montrée aujourd'hui (le matin, à 00 h 30), même ordre, sans raison « déjà montrée » ; montrée la veille à 23 h 30, elle recule ; montrée il y a une semaine, oubliée. |
| `daily-pick.v10.test.ts` (nouveau, 8 tests) | Une recette différente trois jours de suite. La même à 7 h et à 23 h 30. Un changement à minuit à Paris, pas en UTC. L'ordre d'arrivée sans effet. Deux comptes voisins commencent ailleurs. Une candidate, ou aucune. Une horloge illisible. `keep` tant que la recette est candidate. `avoid` quand la rotation retombe dessus, sans casser un cycle complet. |
| `personalized-suggestions.v10.test.tsx` (+7 tests) | Trois jours, trois vedettes, la même le soir. Deux recettes faisables ou plus : la presque faisable n'est jamais vedette. Moins de deux : rotation sur les trois meilleures. Recherche ou envie : le meilleur score, tous les jours. Une idée qui disparaît dans la journée : la vedette reste, sauf si c'est elle qui disparaît (trois jours, trois départs). « Autres idées » : la vedette d'abord, puis les autres par score. Sans vedette : l'ordre par score, tous les jours. |
| `routine-meal-ideas.v10.test.tsx` (nouveau, 2 tests) | Une seule lecture à 23 h 59, une nouvelle à 00 h 01 (heure de Paris, encore le 6 en UTC). Le jour de l'horloge passée par la page : même jour, pas de relecture ; lendemain, relecture. |
| `food-guidance.v10.test.ts` (+4 tests) | Un produit de saison et deux autres : trois jours, trois aliments en tête. Deux produits de saison : la tête reste parmi eux. Un seul aliment : le même, rien d'inventé. Idées : trois par jour, différentes le lendemain, plus de neuf en cinq jours, jamais un aliment en stock, les mêmes le soir. |

**Un test existant dépendait de la date.** « featured layout keeps dietary warnings visible… » attendait la recette « a » en vedette. Avec la rotation, il aurait échoué un jour sur deux. Il est maintenant figé sur une date (`now`).

**Mutations.** Chaque défaut réintroduit fait échouer au moins un test :

| Défaut réintroduit | Résultat |
|---|---|
| L'affichage du jour compte (`ago>=0`) | 1 échec |
| Le jour retiré de l'indice | 2 échecs |
| Le jour UTC au lieu de Paris | 1 échec |
| Aucun tri des candidates | 1 échec |
| La vedette pas mise en tête | 3 échecs |
| Les presque faisables dans le tirage | 1 échec |
| La rotation malgré une recherche ou une envie | 1 échec |
| La date figée dans la clé | 1 échec |
| Un seul produit de saison suffit | 1 échec |
| Les idées toujours les trois premières | 1 échec |
| La vedette du jour pas gardée (`keep:null`) | 1 échec |
| `keep` ignoré dans `dailyPick` | 1 échec |
| `avoid` ignoré dans `dailyPick` | 1 échec |
| L'horloge de la page ignorée par la clé | 1 échec |

**`/verify` rapide.**
- `shared:build` : OK.
- `typecheck:app` : 57 erreurs, aucune nouvelle.
- `lint:ci` : 0 erreur, 29 avertissements.
- `test:v10:client` : 179 suites, 1 473 tests (+21).
- `test:v10:api` : 59 suites, 868 tests (+1).
- `build` : OK.

**Contrôle visuel sur le banc fictif** (`npm run test:v10:ui`, Playwright). Le banc a reçu deux recettes du catalogue faisables avec sa farine, pour avoir trois recettes en lice. Contrôle à 320, 375 et 1 024 px, en clair et en sombre, aux dates simulées du 6 et du 7 décembre :
- vedette « Galettes du banc » le 6, « Pain maison » le 7, la même à toutes les largeurs ;
- « Autres idées » commence par la vedette du jour ;
- aucun débordement, « Voir la recette » et « Autres idées » à 44 px, aucune erreur dans la console.

**À savoir sur `scripts/qa-kitchen-os.mjs`.** Ce script attend « Couscous de légumes rôtis » en vedette dans la scène « carnet ». Or cette scène prévoit toujours un dîner le jour même : l'accueil affiche le repas prévu, pas de vedette, et le script échoue dès sa première attente. Ce défaut ne vient pas de ce lot. Le script n'est pas lancé par la CI.

## 4. Production

Pas de migration. Après la fusion : contrôle dans Chrome sur la production, sans connexion.

Sur l'iPhone :
- le plat du soir change le lendemain et reste le même dans la journée ;
- « Mieux manger » change de premier aliment et d'idées d'un jour à l'autre, s'il y a au moins deux fruits ou légumes utilisables en stock.

## 5. Relecture

Relecture indépendante (code et intention seuls), le 6 décembre 2026 : aucun constat critique ni élevé.

**Corrigé.**
- **La vedette changeait dans la journée quand les idées changeaient** (moyen). L'indice dépend du nombre de candidates : une recette qui sort des trois meilleures après un repas cuisiné, ou au retour sur l'onglet, déplaçait la vedette. Corrigé par la mémoire du jour (`keep`) et par `avoid`, qui garde la promesse « pas deux jours de suite » quand les candidates changent (section 2.2).
- **Le jour de la clé était lu au rendu** (moyen). Le hook prend maintenant l'horloge de la page, et « Pour toi » a la sienne (sections 2.2 et 2.3). `placeholderData` n'est pas utilisé : il afficherait des idées périmées quand on change de repas.
- **Le tri dépendait de la locale** (faible) : remplacé par une comparaison simple.
- **Le nom d'un test promettait trop** (faible) : « accounts do not all see the same recipe » devient « the account shifts the rotation: accounts one character apart start on different recipes ».
- **Deux cas manquaient** (faible) : une horloge illisible, et l'ordre par score sans vedette. Ils sont testés.

**Laissé tel quel, par choix.**
- **« Le tirage peut prendre une recette presque faisable alors que trois sont faisables. »** Le serveur, appelé avec `limitPerBucket:3`, ne renvoie que les recettes faisables comprises dans les trois meilleures (cuisinables et presque cuisinables confondues). Le client ne voit donc pas les autres. Une recette presque faisable ne passe devant une faisable que si son score est plus haut, alors que la faisabilité est le critère le plus lourd du score (poids 40, devant la date proche à 18 ou 23). Avant ce lot, la vedette était de toute façon la meilleure idée.
- **Les idées « à découvrir » sautent quand le stock change la liste du mois.** Le départ est `jour × 3 % taille de la liste`. Sans conséquence : ce sont trois idées d'achat, jamais un aliment en stock.
- **Une recette montrée aujourd'hui et il y a trois jours** perd 7 points, pas 15. C'est voulu : seul un affichage d'un jour précédent compte.
- **La chaîne `filter().map().filter()` du moteur** est gardée, avec son commentaire.

## 6. Hors de ce lot

- Le bouton « À cuisiner bientôt » sur toutes les cartes et l'onglet mieux branché : troisième lot.
- La mémoire de la vedette est propre à chaque appareil : un téléphone et un ordinateur peuvent montrer deux vedettes différentes le même jour, si leurs idées ont changé à des moments différents.
