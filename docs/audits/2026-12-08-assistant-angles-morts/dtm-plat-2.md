# Qualité des réponses de l'assistant — dtm-plat-2

Corpus `assistant-quality-v7`, 2 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.0090 USD.

**Arrêt anticipé : budget.**

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 5,00 |
| justesse | 5,00 |
| voix | 4,00 |
| forme | 5,00 |
| **ensemble** (quatre critères) | **4,75** |
| apprend (réponses culinaires) | 3,00 |

Lignes « Le plus du chef » : 2 sur 2 réponses culinaires ; 0 sur les 0 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 1/2. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| plat | 2 | 4,75 | 3,00 |

## Réponses

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Ton **Dahl de lentilles corail** est prêt en 30 minutes : les ingrédients essentiels sont dans ton stock. La recette est pour deux, à servir avec du riz.
> 
> 1. Émince ½ oignon et hache 1 gousse d’ail. Fais-les revenir 5 minutes dans un peu d’huile.
> 2. Ajoute ½ c. à café de curcuma et ½ c. à café de cumin ; remue 1 minute pour les faire torréfier.
> 3. Rince 125 g de lentilles corail. Ajoute-les avec 200 g de tomates concassées, 200 ml de lait de coco et 40 cl d’eau.
> 4. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps. Sale en fin de cuisson et sers avec du riz et un filet de citron. La coriandre fraîche est facultative.
> 
> **Le plus du chef :** remuer pendant la cuisson aide les lentilles à cuire uniformément et évite qu’elles accrochent au fond.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_recent_recipes. 3456 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». La recette enregistrée est restituée clairement avec les quantités et les portions ; le conseil sur le brassage est juste et utile, mais assez élémentaire.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, **Chicken Katsu Ramen** est mon choix : un bouillon soja bien chaud, des nouilles et du poulet pané croustillant, prêt en 30 minutes pour deux.
> 
> Il te faudra aussi acheter 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux. La recette utilise également 300 g de blancs de poulet, 3 œufs, 30 g de farine et 3 c. à soupe de sauce soja.
> 
> Tu peux le mettre au menu jeudi soir avec le bouton sous ma réponse.
> 
> **Le plus du chef :** tranche le poulet pané juste avant de servir pour garder sa croûte croustillante dans le bouillon.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; boutons : « Mettre au menu jeudi soir ». 3687 ms, 3 appel(s) de modèle.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.
