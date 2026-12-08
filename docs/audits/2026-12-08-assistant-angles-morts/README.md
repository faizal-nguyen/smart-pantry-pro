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
