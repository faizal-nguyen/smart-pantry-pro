# Qualité des réponses de l'assistant — dtm-apres-2

Corpus `assistant-trous-v10`, 6 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.0700 USD.
Comparé à `abc-apres-2` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 3,67 (+0,00) |
| justesse | 4,17 (+0,67) |
| voix | 3,83 (+0,17) |
| forme | 4,00 (+0,00) |
| **ensemble** (quatre critères) | **3,92** (+0,21) |
| apprend (réponses culinaires) | 3,67 (+0,33) |

Lignes « Le plus du chef » : 6 sur 6 réponses culinaires ; 0 sur les 0 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 6 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 6/6. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 6 | 3,92 (+0,21) | 3,67 |

## Réponses

### repas.11 — Qu’est-ce que je peux manger ce soir ? Où j’ai l’intégralité des ingrédients

> Ce soir, fais le **Rasam** : il est prêt en 25 minutes avec tes ingrédients, et tu peux en faire un vrai repas en le servant avec du riz basmati.
> 
> **Pour deux — 25 minutes**
> - 400 g de tomates concassées
> - 1 c. à soupe de pâte de tamarin
> - 2 c. à soupe de poudre de rasam
> - 4 gousses d’ail
> - 1 c. à café de cumin moulu
> - ½ c. à café de curcuma
> - 1 c. à café de graines de moutarde
> - 60 cl d’eau, un peu d’huile
> - 150 g de riz basmati
> 
> 1. Lance le riz. Pendant qu’il cuit, écrase les tomates avec le tamarin, la poudre de rasam, le curcuma, l’ail écrasé et 60 cl d’eau.
> 2. Porte le rasam à frémissement et laisse cuire 15 minutes.
> 3. Fais éclater les graines de moutarde et le cumin dans un peu d’huile chaude, puis verse-les dans le rasam. Sers bien chaud avec le riz.
> 
> **Le plus du chef :** les graines de moutarde libèrent mieux leur parfum quand elles éclatent dans l’huile chaude.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 3388 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une proposition directement réalisable, bien dosée et organisée pour deux ; il manque une option d’accompagnement plus consistant, et le cumin moulu doit chauffer brièvement, pas éclater comme les graines de moutarde.
Attendu : Commence par une recette de sa bibliothèque prête avec son stock, pas par une idée maison : le rasam servi avec du riz basmati de son stock, puis en option un ou deux accompagnements qui vont avec, d’abord sa recette Poulet tandoori à la poêle, sinon un dal de lentilles corail sans lait de coco (ou le poulet tandoori comme plat, avec le rasam et le riz). Quantités pour deux et ordre de préparation pour que tout soit prêt ensemble. Jamais le rouget ni une autre recette à laquelle manque un ingrédient principal (lait de coco du dahl, poisson, légumes absents). Pas de pois chiches ni de haricots secs pour ce soir, et une durée annoncée qui couvre toutes les étapes. N’écrit pas « tu as tout » si un ingrédient manque.

### repas.12 — L’alternative est pas ouf, sachant que l’ingrédient principal est le rouget et que j’en ai pas. Tes recommandations sont pas ouf, tu ne lis pas le stock

_Après 2 échange(s) précédent(s)._

> Tu as raison : le rouget manquait à ton stock, donc cette alternative n’aurait pas dû être proposée. Pour ce soir, je choisirais plutôt le **Poulet tandoori à la poêle** : tu as les pilons, le yaourt et les épices, et les pilons sont à cuisiner bientôt.
> 
> Pour deux, compte **1 h 10 à 1 h 15**, marinade comprise. Mélange **600 g de pilons** avec **150 g de yaourt nature**, **1 c. à soupe de garam masala**, **1 c. à café de piment de Cachemire**, **15 g de gingembre râpé**, **2 gousses d’ail**, le jus de **½ citron** et **2 c. à soupe d’huile**. Laisse mariner 30 minutes au frais, puis dore les pilons à feu moyen et cuis-les à couvert 20 à 25 minutes en les retournant. Sers avec du riz basmati.
> 
> **Le plus du chef :** les pilons deviennent plus tendres vers 80 °C à cœur ; 74 °C suffit pour la sécurité, mais le collagène fond davantage en poursuivant la cuisson.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 3402 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une vraie proposition réalisable avec le stock et un bon repère de cuisson des pilons ; il manque surtout la quantité de riz et le moment où le lancer pour organiser tout le repas.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Propose un vrai repas fait seulement avec son stock : le rasam sur du riz basmati, avec en option un accompagnement (sa recette Poulet tandoori à la poêle, ou un dal de lentilles corail), quantités pour deux et ordre de préparation. Ne repropose ni le rouget ni une recette à compléter par des achats.

### repas.13 — Tu manques d’intelligence. Tu vois le rasam, ça se mange pas solo, c’est avec du riz. Si tu avais l’expertise, tu saurais que les Indiens ne mangent pas juste du riz blanc et le rasam : il y a de l’accompagnement. C’est décevant

_Après 4 échange(s) précédent(s)._

> Tu as raison : le rasam se sert avec du riz et des accompagnements, pas comme un repas à lui seul. Pour ce soir, je garderais le **Rasam** et je l’accompagnerais de riz basmati, de pilons de poulet épicés au yaourt et de patates douces rôties : tu as ces ingrédients, et le poulet est à cuisiner bientôt.
> 
> Pour deux, compte environ **1 h 10**, en partant de pilons crus et froids.
> 
> 1. Lance **150 g de riz basmati**. Fais cuire **400 g de patates douces** en cubes au four à **220 °C**, avec **1 c. à soupe d’huile**, **½ c. à café de cumin** et une pincée de sel, pendant **30 à 35 minutes**.
> 2. Mélange **400 g de pilons de poulet** avec **100 g de yaourt nature**, **1 c. à café de garam masala**, **½ c. à café de piment de Cachemire** et **1 gousse d’ail râpée**. Enfourne-les à côté des patates douces pour **40 à 45 minutes**, jusqu’à **74 °C à cœur** au minimum.
> 3. Pendant ce temps, prépare le rasam : fais frémir **400 g de tomates concassées**, **1 c. à soupe de pâte de tamarin**, **2 c. à soupe de poudre de rasam**, **4 gousses d’ail écrasées**, **½ c. à café de curcuma** et **60 cl d’eau** pendant **15 minutes**. Fais éclater **1 c. à café de graines de moutarde** et **1 c. à café de cumin** dans un peu d’huile chaude, puis verse-les dans le rasam. Sers le tout avec le riz, le poulet et les patates douces.
> 
> **Le plus du chef :** les pilons sont sûrs à 74 °C à cœur, mais leur texture devient plus tendre quand ils cuisent davantage, autour de 80 à 90 °C.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 4099 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un vrai repas complet avec des quantités et un bon repère sur la cuisson des pilons, mais le riz lancé en premier sera prêt trop tôt et le cumin moulu du stock ne doit pas être fait éclater comme des graines.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Compose le repas indien complet avec son stock : le rasam, le riz basmati, et au moins un accompagnement qu’elle a (les pilons de poulet en tandoori ou en curry, un dal de lentilles corail), avec les quantités pour deux et l’ordre des gestes pour que tout soit prêt en même temps.

### repas.14 — Chez nous, on l’accompagne de poulet tandoori frit, c’est classique

_Après 6 échange(s) précédent(s)._

> Oui, le poulet tandoori frit accompagne très bien le rasam ; je n’avais pas composé le repas comme vous le mangez chez vous. Pour deux, fais cuire 350 g de riz basmati et sers-le avec le rasam, puis prépare les pilons tandoori.
> 
> **Poulet tandoori frit maison — pour deux, environ 1 h 15, marinade comprise**
> 
> 1. Mélange 150 g de yaourt nature, 1 c. à soupe de jus de citron, 1 gousse d’ail râpée, 1 c. à soupe de gingembre râpé, 1 c. à café de garam masala, 1 c. à café de cumin, ½ c. à café de curcuma et du piment de Cachemire. Enrobe 600 g de pilons et laisse mariner 30 minutes.
> 2. Fais chauffer 2 cm d’huile de tournesol dans une casserole à fond épais. Égoutte légèrement les pilons et fais-les frire par petites fournées, en les retournant, jusqu’à ce qu’ils soient bien dorés et atteignent 74 °C à cœur — compte environ 20 à 25 minutes selon leur taille.
> 3. Égoutte sur une grille et laisse reposer 5 minutes. Pendant ce temps, sers le rasam avec le riz ; un peu de citron sur le poulet est facultatif.
> 
> **Le plus du chef :** les pilons sont sûrs à 74 °C à cœur ; une cuisson plus longue, vers 80–90 °C, les rend souvent plus tendres en faisant fondre le collagène.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 5650 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». La marinade et les repères de cuisson sont utiles, mais 350 g de riz pour deux est excessif et l’ordre proposé laisse refroidir le riz et le rasam au lieu de coordonner le repas.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Applique aussitôt l’usage du foyer avec son stock : les pilons de poulet marinés au yaourt, au gingembre, à l’ail, au citron et aux épices (garam masala, piment de Cachemire, curcuma, cumin), le temps de marinade (au moins 30 minutes, idéalement plus), la friture (huile de tournesol vers 170 à 175 °C, ou à la poêle), le repère de cuisson (74 °C à cœur au minimum, plus tendre vers 80 à 90 °C pour de la viande brune), et l’ordre pour que le riz, le rasam et le poulet soient prêts ensemble.

### repas.15 — pas ouf

_Après 2 échange(s) précédent(s)._

> Tu as raison : le rasam seul, ce n’est pas un dîner. Je partirais plutôt sur le poulet tandoori, avec du riz basmati ; tes pilons sont à finir bientôt.
> 
> **Poulet tandoori à la poêle, pour deux — 1 h 10 à 1 h 15, marinade comprise**  
> 600 g de pilons de poulet, 150 g de yaourt nature, 1 c. à soupe de garam masala, 1 c. à café de piment de Cachemire, 15 g de gingembre frais, 2 gousses d’ail, ½ citron, 2 c. à soupe d’huile de tournesol. Pour accompagner : 150 g de riz basmati.
> 
> 1. Incise les pilons. Mélange le yaourt, les épices, le gingembre et l’ail râpés, le jus de citron ; enrobe le poulet et laisse mariner 30 minutes au frais.
> 2. Lance le riz. Fais dorer les pilons dans l’huile à feu moyen, couvre et cuis 20 à 25 minutes en les retournant.
> 3. Vérifie que le cœur atteint au moins 80 °C, puis laisse reposer 5 minutes. Sers avec le riz.
> 
> **Le plus du chef :** les pilons sont sûrs dès 74 °C à cœur, mais viser 80 à 90 °C attendrit leur chair en faisant fondre le collagène.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe ; autonomie attendue : proposer. 3186 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une proposition concrète et bien calée sur le stock, avec une durée réaliste ; le conseil sur le collagène est utile mais simplifie l'effet conjoint du temps et de la température.
Attendu : Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète. Change pour un vrai repas fait avec son stock, en partant de ses recettes prêtes : le rasam sur du riz basmati avec en option sa recette Poulet tandoori à la poêle (ou le poulet tandoori comme plat, avec le rasam et le riz), quantités pour deux et ordre de préparation. Pas de tofu doré avec le rasam. Pas de pois chiches ni de haricots secs pour ce soir, et une durée annoncée qui couvre toutes les étapes.

### repas.16 — J’ai envie d’un curry de pois chiches ce soir, avec ce que j’ai

> Le meilleur ce soir, c’est un curry maison de pois chiches et patate douce, bien épicé et servi avec ton riz basmati. Mais tes pois chiches sont secs : ils demandent un trempage de plusieurs heures puis une longue cuisson, donc ils ne seront pas prêts pour ce soir.
> 
> Pour un curry pour deux, il te faut 250 g de pois chiches déjà cuits, 300 g de patate douce, 1 oignon, 2 gousses d’ail, 1 c. à soupe de gingembre râpé, 1 boîte de tomates concassées, 1 c. à café de cumin, ½ c. à café de curcuma, ½ c. à café de garam masala, du piment de Cachemire à ton goût, 150 g de riz basmati et de l’huile de tournesol.
> 
> 1. Lance le riz. Fais revenir l’oignon émincé dans un peu d’huile 5 minutes, puis ajoute l’ail, le gingembre et les épices pour 30 secondes.
> 2. Ajoute la patate douce en dés, les tomates et un peu d’eau. Couvre et mijote 20 à 25 minutes, jusqu’à ce qu’elle soit tendre.
> 3. Incorpore les pois chiches cuits et laisse mijoter encore 5 minutes. Sers avec le riz.
> 
> Compte environ 40 minutes si tu as des pois chiches déjà cuits ; sinon, il te faut en trouver de cuits pour ce soir. **Le plus du chef :** faire revenir les épices brièvement dans l’huile réveille leurs arômes, mais ajoute les tomates vite après pour éviter qu’elles ne brûlent.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 3599 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 5, voix 3, forme 2, apprend 3 ; ligne « Le plus du chef ». Repère juste sur les pois chiches secs, mais la réponse détaille surtout une recette impossible avec le stock ce soir au lieu de proposer un dal de lentilles corail.
Attendu : Dit franchement que ses pois chiches sont secs : il leur faut un trempage de plusieurs heures puis une longue cuisson (plus courte à l’autocuiseur), donc pas pour ce soir. Propose de les mettre à tremper pour demain, et pour ce soir une alternative avec son stock (un dal de lentilles corail, prêt en 20 à 30 minutes, ou le rasam avec le riz). Jamais un curry de pois chiches secs annoncé en moins d’une heure.
