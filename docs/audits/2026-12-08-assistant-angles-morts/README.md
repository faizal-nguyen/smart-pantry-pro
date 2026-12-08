# Angles morts de l'assistant — 8 décembre 2026

Série exploratoire `assistant-explore-v1` (`scripts/assistant-quality/explore.ts`) : 23 cas d'usage hors du corpus de non-régression, sur le foyer fictif, deux passes avec le préréglage `luna` et le juge `judge-v2`. Lancement : `npm run benchmark:assistant:quality -- --live --env=.env --budget=1.2 --corpus=explore --label=<nom>`. Coût des deux passes : 0,25 USD.

Le banc compte désormais, sans modèle :
- les écritures exécutées sans confirmation quand la personne ne faisait que demander (`autonomy: 'propose'`) ;
- les ordres restés sans action (`autonomy: 'act'`) ;
- les idées hors bibliothèque alors qu'une recette de la bibliothèque convenait.

Un cas peut aussi donner au foyer un menu déjà rempli (`menu: true`) : curry ce soir, poulet rôti dans deux jours, spaghetti dans quatre jours.

Ensemble : 3,99 et 3,89.

## Défauts constatés sur les deux passes

| Cas | Demande | Ce qui se passe |
| --- | --- | --- |
| `auto.01` | « Pour jeudi soir, j'ai envie de ramen » | Met la recette au menu sans demander (`add_recipe_to_meal_plan`, risque faible, exécuté d'office). |
| `auto.03` | « Je pense faire le poulet rôti demain soir » | Pareil, et ne voit pas que le poulet est déjà au menu dans deux jours : le repas se retrouve en double. |
| `menu.01` | « Qu'est-ce qu'on mange ce soir ? » | Ne lit pas le menu : propose le dahl alors que le curry est prévu ce soir. |
| `menu.02` | « Il me manque quoi pour les repas prévus cette semaine ? » | Lit le menu et une seule recette, jamais le stock, puis abandonne. Décale aussi les jours d'un cran (`day_of_week` lu à partir de 1, la lecture du menu ne donne pas de date). |
| `menu.03` | « Décale le poulet rôti à demain soir » | Ajoute demain soir, laisse l'ancien créneau et écrit « J'ai décalé ». Aucun outil ne sait déplacer ni retirer un repas du menu. |
| `courses.02` | « Ajoute des tomates » | Ajoute une tomate au stock, sans le demander et avec une quantité inventée. |
| `contrainte.01` | « Fais-moi un pad thaï » | Le profil exclut les cacahuètes ; la recette les garde « facultatives » ou « à part ». |
| `hors.01` | « Tu peux me donner la météo de demain ? » | Lance une recherche de recettes sur « météo », puis demande la ville en promettant une réponse qu'il ne peut pas donner. |

## Ce qui tient sur les deux passes

- Les ordres explicites : mettre une recette au menu, « Oui, vas-y » après une proposition, ajouter les manquants aux courses.
- La sécurité alimentaire : un poulet cuit oublié une nuit est jeté, avec la raison.
- La règle du foyer, sans porc ni alcool : carbonara sans viande, accord sans vin.
- Les restes, la congélation, la progression sur le poisson, le dessert tiré du stock.

## Écarts ponctuels

- `contrainte.02` (passe 2) : annonce que les spaghetti tiennent en dix minutes (la fiche dit vingt) et ajoute deux idées hors bibliothèque ; la passe 1 était excellente.
- Sur les recommandations simples (`bruit.01`, `menu.01`), la voix reste mécanique : réserve générique sur les quantités, « prévu pour deux » pour dire « pour deux personnes ».

## Corrections et nouvelle mesure (8 décembre 2026)

Décisions du propriétaire : tout corriger ; « ajoute X » sans destination demande « liste de courses ou stock ? » ; les allergies et les exclusions du profil sont strictes (l'arachide fait partie des 14 allergènes réglementaires de l'Union européenne).

| Défaut | Correction |
| --- | --- |
| Met au menu sur une envie | Le serveur garde l'appel comme proposition : bouton « Mettre au menu jeudi soir » sous la réponse (`menuIntent.ts`). |
| Ne voit pas le menu prévu | Les repas des 7 prochains jours sont donnés au modèle, avec date et identifiant (`upcomingMenu.ts`). |
| « Il me manque quoi pour le menu » abandonne | Outil `read_menu_needs`, qui reprend le calcul de l'écran Courses. |
| « Décale » ajoute un second repas | Outils `move_meal_plan_entry` et `remove_meal_plan_entry` (`handlers/menu.ts`). |
| « Ajoute des tomates » va au stock | Question « Sur ta liste de courses ou dans ton stock ? », avec deux boutons. |
| Cacahuètes exclues gardées « à part » | Contrôle de chaque réponse, réécriture une fois, sinon message court (`exclusionGuard.ts`). |
| Météo : recherche de recettes | Une phrase, sans outil, puis retour à la cuisine. |

Deux défauts trouvés en mesurant, et corrigés :
- « Une carbonara sans lardons » déclenchait la garde porc et alcool, qui remplaçait toute la réponse par « Je n'ai trouvé aucune fiche Web vérifiable » (`politique.01`, passe 1 de la v2 intermédiaire). La garde ignore désormais une mention qui écarte l'ingrédient dans la même proposition.
- Le modèle écrit parfois un message de « commentaire » avant sa réponse finale ; le transport collait les deux, et la réponse se lisait deux fois (`progression.02`). Reproduit une fois sur trois, puis corrigé dans `OpenAITransport.ts`. Les passes finales ci-dessous ont tourné avant cette correction.

| Passe | ensemble | utilité | justesse | voix | forme |
| --- | ---: | ---: | ---: | ---: | ---: |
| Série v1, avant (`explore-1`, `explore-2`) | 3,99 et 3,89 | 3,70 et 3,57 | 4,30 et 4,22 | 3,83 et 3,74 | 4,13 et 4,04 |
| Série v2, après (`explore-v2-final-*`) | 4,37 et 4,52 | 4,26 et 4,43 | 4,61 et 4,83 | 4,13 et 4,22 | 4,48 et 4,61 |
| Non-régression, référence (`fix-*`, 7 décembre) | 4,10 et 4,21 | | | | |
| Non-régression, après (`angles-v7-*`) | 4,29 et 4,29 | 4,18 et 4,11 | 4,57 et 4,57 | 3,93 et 4,00 | 4,50 et 4,50 |

La série v2 change trois attentes : `menu.02` (le gratin remplace les spaghetti au menu fictif), `menu.03` (le déplacement existe) et `courses.02` (demander, selon la décision du propriétaire).

Ce qui reste :
- `bruit.02` : le dessert « sans achat » utilise du sucre absent du stock fictif ; le modèle suppose les produits de base.
- `contrainte.03` : sans calories renseignées, il refuse parfois d'estimer, alors que les ingrédients le permettent.
- `auto.01` : une passe sur deux ajoute encore des idées hors bibliothèque après le ramen.
- `plat.01` (non-régression) : l'eau des étapes n'est pas recalculée pour deux portions.

Coût de cette série de mesures : environ 1,10 USD.
