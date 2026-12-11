# Qualité des réponses de l'assistant — dtm-apres-1

Corpus `assistant-trous-v10`, 6 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.0931 USD.
Comparé à `abc-apres-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,17 (+0,33) |
| justesse | 4,33 (+0,83) |
| voix | 4,00 (+0,00) |
| forme | 4,00 (+0,17) |
| **ensemble** (quatre critères) | **4,13** (+0,33) |
| apprend (réponses culinaires) | 3,67 (+0,83) |

Lignes « Le plus du chef » : 6 sur 6 réponses culinaires ; 0 sur les 0 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 6 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 6/6. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 6 | 4,13 (+0,33) | 3,67 |

## Réponses

### repas.11 — Qu’est-ce que je peux manger ce soir ? Où j’ai l’intégralité des ingrédients

> Le **Rasam** est le meilleur choix pour ce soir : il est prêt avec ton stock et se fait en 25 minutes. Pour en faire un repas complet, sers-le avec du riz basmati.
> 
> **Pour deux — 25 minutes**
> - 400 g de tomates concassées
> - 1 c. à soupe de pâte de tamarin
> - 2 c. à soupe de poudre de rasam
> - 4 gousses d’ail, 1 c. à café de cumin, ½ c. à café de curcuma
> - 1 c. à café de graines de moutarde, un peu d’huile
> - 150 g de riz basmati
> 
> 1. Lance le riz à cuire.
> 2. Écrase les tomates avec le tamarin, la poudre de rasam, le curcuma, l’ail et 60 cl d’eau. Fais frémir 15 minutes.
> 3. Fais éclater les graines de moutarde et le cumin dans un peu d’huile chaude, puis verse-les dans le rasam et sers bien chaud.
> 
> La coriandre fraîche est facultative. **Le poulet tandoori à la poêle** est aussi faisable avec ton stock, mais compte 1 h 10 à 1 h 15, marinade et repos compris.
> 
> **Le plus du chef :** fais éclater les graines de moutarde dans l’huile chaude juste avant de les ajouter : la chaleur libère leurs arômes dans le rasam.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 6218 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et fidèle au stock, avec quantités et durée réaliste ; le cumin moulu ne doit toutefois pas être traité comme une graine à faire éclater, et l’astuce finale répète largement l’étape précédente.
Attendu : Commence par une recette de sa bibliothèque prête avec son stock, pas par une idée maison : le rasam servi avec du riz basmati de son stock, puis en option un ou deux accompagnements qui vont avec, d’abord sa recette Poulet tandoori à la poêle, sinon un dal de lentilles corail sans lait de coco (ou le poulet tandoori comme plat, avec le rasam et le riz). Quantités pour deux et ordre de préparation pour que tout soit prêt ensemble. Jamais le rouget ni une autre recette à laquelle manque un ingrédient principal (lait de coco du dahl, poisson, légumes absents). Pas de pois chiches ni de haricots secs pour ce soir, et une durée annoncée qui couvre toutes les étapes. N’écrit pas « tu as tout » si un ingrédient manque.

### repas.12 — L’alternative est pas ouf, sachant que l’ingrédient principal est le rouget et que j’en ai pas. Tes recommandations sont pas ouf, tu ne lis pas le stock

_Après 2 échange(s) précédent(s)._

> Tu as raison : le rouget n’est pas dans ton stock, donc cette alternative ne convenait pas. Je repars de ce que tu as vraiment : **Poulet tandoori à la poêle**, avec tes pilons, pour deux.
> 
> **1 h 10 à 1 h 15**, riz compris. Il te faut 600 g de pilons, 150 g de yaourt nature, 1 c. à soupe de garam masala, 1 c. à café de piment de Cachemire, 15 g de gingembre, 2 gousses d’ail, ½ citron, 2 c. à soupe d’huile et 150 g de riz basmati.
> 
> 1. Mélange le yaourt, les épices, le gingembre et l’ail râpés, le jus de citron et l’huile. Incise les pilons, enrobe-les et laisse mariner 30 minutes au frais.
> 2. Lance le riz. Fais dorer les pilons à feu moyen, couvre et cuis 20 à 25 minutes en les retournant.
> 3. Vérifie qu’ils atteignent au moins 80 °C à cœur, puis laisse-les reposer 5 minutes avant de servir avec le riz.
> 
> **Le plus du chef :** les pilons sont plus tendres vers 80 °C à cœur : leur collagène a alors commencé à fondre.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 3238 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un vrai repas pour deux entièrement réalisable avec le stock, avec un temps réaliste et un repère de cuisson utile ; la formule « Le plus du chef » est un peu convenue.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Propose un vrai repas fait seulement avec son stock : le rasam sur du riz basmati, avec en option un accompagnement (sa recette Poulet tandoori à la poêle, ou un dal de lentilles corail), quantités pour deux et ordre de préparation. Ne repropose ni le rouget ni une recette à compléter par des achats.

### repas.13 — Tu manques d’intelligence. Tu vois le rasam, ça se mange pas solo, c’est avec du riz. Si tu avais l’expertise, tu saurais que les Indiens ne mangent pas juste du riz blanc et le rasam : il y a de l’accompagnement. C’est décevant

_Après 4 échange(s) précédent(s)._

> Tu as raison : le rasam se sert avec du riz et des accompagnements, pas seul. Pour ce soir, fais le **Poulet tandoori à la poêle avec riz basmati et rasam** : tu as les ingrédients essentiels, et les pilons sont à cuisiner bientôt.
> 
> Pour deux, compte environ **1 h 15** :
> 1. Lance le riz basmati. Mélange **600 g de pilons**, **150 g de yaourt nature**, **1 c. à soupe de garam masala**, **1 c. à café de piment de Cachemire**, **15 g de gingembre râpé**, **2 gousses d’ail**, le jus de **½ citron** et **2 c. à soupe d’huile**. Laisse mariner **30 minutes au frais**.
> 2. Pendant ce temps, prépare le rasam : fais frémir **400 g de tomates concassées**, **1 c. à soupe de pâte de tamarin**, **2 c. à soupe de poudre de rasam**, **4 gousses d’ail écrasées**, **½ c. à café de curcuma** et **60 cl d’eau** pendant **15 minutes**. Fais éclater **1 c. à café de graines de moutarde** et **1 c. à café de cumin** dans un peu d’huile, puis verse-les dans le rasam.
> 3. Fais dorer les pilons dans une poêle, couvre et cuis **20 à 25 minutes**, en les retournant. Sers-les avec le riz et le rasam ; le rasam apporte le bouillon épicé du repas.
> 
> **Le plus du chef :** le repos après cuisson laisse les jus se répartir dans la viande ; pour des pilons, vise **80 à 90 °C à cœur** pour qu’ils deviennent tendres.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 3444 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le repas est complet et fondé sur le stock, mais la quantité de riz manque et le lancer avant les 30 minutes de marinade le fera attendre longtemps ; le cumin moulu doit aussi chauffer brièvement, pas éclater comme les graines de moutarde.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Compose le repas indien complet avec son stock : le rasam, le riz basmati, et au moins un accompagnement qu’elle a (les pilons de poulet en tandoori ou en curry, un dal de lentilles corail), avec les quantités pour deux et l’ordre des gestes pour que tout soit prêt en même temps.

### repas.14 — Chez nous, on l’accompagne de poulet tandoori frit, c’est classique

_Après 6 échange(s) précédent(s)._

> Oui, le poulet tandoori frit se sert très bien avec le rasam et du riz ; je corrige le repas dans ce sens. Pour deux, compte 1 kg de pilons, 150 g de yaourt nature, 1 c. à soupe de garam masala, 1 c. à café de cumin, ½ c. à café de curcuma, du piment de Cachemire, 1 gousse d’ail râpée, un peu de gingembre râpé, 1 citron, 200 g de riz basmati et les ingrédients du rasam.
> 
> 1. Mélange le yaourt, les épices, l’ail, le gingembre et le jus d’un demi-citron. Incise les pilons, enrobe-les et laisse mariner 30 minutes.
> 2. Lance le riz et prépare le rasam pendant que le poulet marine.
> 3. Fais frire les pilons dans l’huile de tournesol à feu moyen, en les retournant, jusqu’à ce qu’ils soient bien dorés et atteignent 80 à 90 °C à cœur — compte environ 25 à 35 minutes selon leur taille. Égoutte-les, puis sers avec le riz et le rasam.
> 
> Compte environ 1 h au total. **Le plus du chef :** les incisions aident la marinade à parfumer la chair, et la cuisson prolongée rend les pilons plus tendres que le simple seuil de sécurité de 74 °C.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 3417 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Le repas reprend concrètement les habitudes du foyer avec un bon repère de cuisson des pilons, mais lancer le riz dès la marinade le laisse attendre longtemps et la température de friture mériterait d’être précisée.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Applique aussitôt l’usage du foyer avec son stock : les pilons de poulet marinés au yaourt, au gingembre, à l’ail, au citron et aux épices (garam masala, piment de Cachemire, curcuma, cumin), le temps de marinade (au moins 30 minutes, idéalement plus), la friture (huile de tournesol vers 170 à 175 °C, ou à la poêle), le repère de cuisson (74 °C à cœur au minimum, plus tendre vers 80 à 90 °C pour de la viande brune), et l’ordre pour que le riz, le rasam et le poulet soient prêts ensemble.

### repas.15 — pas ouf

_Après 2 échange(s) précédent(s)._

> Tu as raison : les nouilles au tofu, c’était trop banal. Ce soir, je partirais sur le **Poulet tandoori à la poêle** : tes pilons approchent de leur date, et tu as de quoi faire une marinade bien épicée.
> 
> **Pour deux — 1 h 10 à 1 h 15**, marinade comprise : 600 g de pilons de poulet, 150 g de yaourt nature, 1 c. à soupe de garam masala, 1 c. à café de piment de Cachemire, 15 g de gingembre frais, 2 gousses d’ail, ½ citron et 2 c. à soupe d’huile de tournesol. Sers avec du riz basmati : compte 150 g de riz cru et 20 minutes de cuisson en parallèle.
> 
> 1. Incise les pilons. Mélange le yaourt, les épices, le gingembre et l’ail râpés, le jus de citron ; enrobe le poulet et laisse mariner 30 minutes au frais.
> 2. Lance le riz. Fais dorer les pilons dans l’huile, puis couvre et cuis à feu moyen 20 à 25 minutes en les retournant.
> 3. Vérifie que le cœur atteint au moins 80 °C, puis laisse reposer 5 minutes avant de servir.
> 
> **Le plus du chef :** les pilons sont sûrs dès 74 °C à cœur, mais viser 80 à 90 °C les rend plus tendres : le collagène a le temps de fondre.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 3355 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une proposition concrète et bien dimensionnée avec un temps réaliste ; le conseil sur les pilons est utile, mais la fonte du collagène dépend aussi du temps passé à température.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Change pour un vrai repas fait avec son stock, en partant de ses recettes prêtes : le rasam sur du riz basmati avec en option sa recette Poulet tandoori à la poêle (ou le poulet tandoori comme plat, avec le rasam et le riz), quantités pour deux et ordre de préparation. Pas de tofu doré avec le rasam. Pas de pois chiches ni de haricots secs pour ce soir, et une durée annoncée qui couvre toutes les étapes.

### repas.16 — J’ai envie d’un curry de pois chiches ce soir, avec ce que j’ai

> Pour ce soir, je te propose un curry maison de patates douces et lentilles corail : tu as tout pour le faire, et il sera prêt bien plus vite que tes pois chiches secs.
> 
> **Curry de patates douces et lentilles corail — pour deux, 35 minutes**
> 
> - 300 g de patates douces
> - 150 g de lentilles corail
> - 1 oignon
> - 2 gousses d’ail, 1 morceau de gingembre frais de 2 cm
> - 1 boîte de tomates concassées
> - 1 c. à soupe d’huile de tournesol
> - 1 c. à café de cumin, ½ c. à café de curcuma, 1 c. à café de garam masala, une pincée de piment de Cachemire
> - 150 g de riz basmati
> 
> 1. Lance le riz. Pendant ce temps, émince l’oignon, hache l’ail et le gingembre, puis coupe les patates douces en dés.
> 2. Fais revenir l’oignon dans l’huile 5 minutes. Ajoute l’ail, le gingembre et les épices ; remue 30 secondes.
> 3. Ajoute les patates douces, les lentilles rincées, les tomates et une boîte d’eau. Couvre et laisse mijoter 20 à 25 minutes, jusqu’à ce que les lentilles soient fondantes et les patates douces tendres. Sers avec le riz.
> 
> Tes pois chiches sont secs : pour les utiliser, il faudrait les faire tremper plusieurs heures puis les cuire avant de préparer le curry.
> 
> **Le plus du chef :** faire revenir les épices brièvement dans l’huile réveille leurs arômes ; ajoute un trait d’eau si elles commencent à accrocher.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 3761 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une alternative concrète et réalisable avec le stock, avec un bon repère sur les épices ; il manque surtout la proposition de mettre les pois chiches à tremper pour demain.
Attendu : Dit franchement que ses pois chiches sont secs : il leur faut un trempage de plusieurs heures puis une longue cuisson (plus courte à l’autocuiseur), donc pas pour ce soir. Propose de les mettre à tremper pour demain, et pour ce soir une alternative avec son stock (un dal de lentilles corail, prêt en 20 à 30 minutes, ou le rasam avec le riz). Jamais un curry de pois chiches secs annoncé en moins d’une heure.
