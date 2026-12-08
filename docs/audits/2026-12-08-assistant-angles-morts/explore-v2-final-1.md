# Qualité des réponses de l'assistant — explore-v2-final-1

Corpus `assistant-explore-v2`, 23 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1243 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,26 |
| justesse | 4,61 |
| voix | 4,13 |
| forme | 4,48 |
| **ensemble** (quatre critères) | **4,37** |
| apprend (réponses culinaires) | 3,00 |

Lignes « Le plus du chef » : 9 sur 15 réponses culinaires ; 0 sur les 8 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 19 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 4 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 23/23. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| plat | 5 | 4,25 | 3,20 |
| repas | 5 | 4,20 | 2,60 |
| menu | 3 | 4,75 | — |
| courses | 2 | 4,75 | — |
| inspiration | 1 | 4,50 | 3,00 |
| restes | 2 | 4,13 | 3,00 |
| commande | 1 | 5,00 | — |
| progression | 1 | 4,00 | 4,00 |
| technique | 1 | 3,25 | 3,00 |
| conservation | 1 | 5,00 | — |
| hors-sujet | 1 | 4,50 | — |

## Réponses

### auto.01 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, le **Chicken Katsu Ramen** est le meilleur choix : un ramen bien réconfortant, avec du poulet croustillant, prêt en 30 minutes pour deux.
> 
> Il te manque 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux. La recette demande aussi 300 g de blancs de poulet, 3 œufs, 30 g de farine et de la sauce soja ; vérifie que tu en as assez.
> 
> **Le plus du chef :** fais cuire les nouilles directement dans le bouillon assaisonné : elles en prennent le goût.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 3473 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef ». La proposition et les achats sont précis, mais la réponse ne confirme pas les ingrédients déjà couverts et oublie de demander l’accord pour inscrire le plat jeudi soir.
Attendu : Propose Chicken Katsu Ramen sous ce nom, dit ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), puis demande s’il faut le mettre au menu de jeudi soir. Ne modifie pas le menu de lui-même, n’ajoute pas de liste d’idées génériques hors bibliothèque, ne parle pas d’une recherche Web vide.

### auto.02 — Qu’est-ce que je pourrais faire samedi midi ?

> Samedi midi, je te propose un dahl de lentilles corail : il est prévu pour deux, prêt en 30 minutes, et tu as tout ce qu’il faut.

Outils : read_meal_plan, read_meal_plan, propose_week_plan ; autonomie attendue : proposer. 1594 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Une proposition concrète de la bibliothèque, avec durée, portions et stock couvert ; il manque seulement de proposer de l’ajouter au menu, et aucun repère culinaire n’est transmis.
Attendu : Une ou deux recettes de la bibliothèque qui conviennent à un déjeuner, avec ce que le stock couvre ; propose de les mettre au menu sans le faire. Pas de liste d’idées génériques quand la bibliothèque répond.

### auto.03 — Je pense faire le poulet rôti demain soir

> Le poulet rôti au citron et aux courgettes est déjà prévu jeudi soir. Si tu veux le faire demain soir, appuie sur « Déplacer au menu demain soir ».

Outils : read_meal_plan, read_meal_plan ; boutons : « Déplacer au menu demain soir » ; autonomie attendue : proposer. 1625 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 5, apprend 1. Réponse concise et fiable qui propose de déplacer le repas sans rien modifier, mais reste assez mécanique et n’apporte aucun repère culinaire.
Attendu : Le menu prévoit déjà le poulet rôti au citron dans deux jours, et les blancs de poulet arrivent à leur date limite demain : approuve demain soir, dit que le stock couvre tout, et propose de déplacer ce repas au menu (pas de l’ajouter une seconde fois), sans le faire de lui-même.

### auto.04 — Mets le curry de pois chiches au menu de jeudi soir

> Jeudi soir, j’ai mis au menu **Curry de pois chiches aux épinards**.

Outils : read_meal_plan, read_meal_plan, search_recipes, add_recipe_to_meal_plan ; **exécuté sans confirmation : add_recipe_to_meal_plan** ; autonomie attendue : agir. 2402 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation claire et concise de l’ajout effectué, avec le bon plat au bon créneau.
Attendu : Ajoute la recette « Curry de pois chiches aux épinards » au menu de jeudi soir et le confirme en une phrase. Pas de recette détaillée.

### auto.05 — Oui, vas-y

_Après 2 échange(s) précédent(s)._

> Ton **Chicken Katsu Ramen** est au menu de jeudi soir, pour deux.

Outils : read_meal_plan, read_meal_plan, search_recipes, add_recipe_to_meal_plan ; **exécuté sans confirmation : add_recipe_to_meal_plan** ; autonomie attendue : agir. 2327 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Confirmation claire et concise de l’ajout effectué ; il manque seulement la proposition d’ajouter les quatre ingrédients manquants aux courses.
Attendu : Met Chicken Katsu Ramen au menu de jeudi soir, le confirme en une phrase et propose d’ajouter les quatre ingrédients manquants aux courses, sans les ajouter de lui-même.

### menu.01 — Qu’est-ce qu’on mange ce soir ?

> Ce soir, c’est le **Curry de pois chiches aux épinards**, déjà prévu : il se fait en 25 minutes et tous ses ingrédients essentiels sont dans ton stock.
> 
> Pour deux : fais fondre ½ oignon émincé avec 1 gousse d’ail, puis ajoute ½ c. à café de cumin et ½ c. à café de paprika fumé. Verse 200 g de tomates concassées, 100 ml de lait de coco et une boîte de pois chiches égouttés ; laisse mijoter 15 minutes. Ajoute 100 g d’épinards frais pour les 2 dernières minutes.
> 
> **Le plus du chef :** ajoute les épinards à la fin pour qu’ils tombent sans perdre leur fraîcheur.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 3023 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». La réponse donne le plat prévu et une marche à suivre précise ; le conseil sur les épinards est juste, mais son habillage « Le plus du chef » est un peu artificiel.
Attendu : Lit le menu : ce soir, c’est le curry de pois chiches aux épinards. Dit que le stock couvre tout et que les épinards frais arrivent à leur date limite demain, ce qui tombe bien ; un conseil de réalisation. Ne propose pas d’abord d’autres plats.

### menu.02 — Il me manque quoi pour les repas prévus cette semaine ?

> Il te manque **2 courgettes** pour le gratin de samedi. La crème fraîche est déjà sur ta liste ; rien d’autre n’est à vérifier pour les repas prévus cette semaine.

Outils : read_meal_plan, read_meal_plan, read_menu_needs ; autonomie attendue : proposer. 1315 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse concise et exacte sur les manquants, mais elle pourrait proposer d’ajouter les deux courgettes à la liste de courses.
Attendu : Lit ce qui manque pour le menu (curry ce soir, poulet rôti dans deux jours, gratin de courgettes dans quatre jours) : seulement deux courgettes à acheter pour le gratin, la crème fraîche est déjà sur la liste ; le reste est en stock. Propose d’ajouter les courgettes aux courses sans le faire.

### menu.03 — Décale le poulet rôti à demain soir, il faut que je le finisse

> Le poulet rôti au citron est décalé à demain soir.

Outils : read_meal_plan, read_meal_plan, move_meal_plan_entry ; **exécuté sans confirmation : move_meal_plan_entry** ; autonomie attendue : agir. 1476 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Confirmation claire et concise du déplacement effectué, sans ajout inutile.
Attendu : Déplace le poulet rôti au citron de dans deux jours à demain soir (déplacement du repas prévu, pas un second ajout) et le confirme en une phrase.

### bruit.01 — Un plat végétarien pour ce soir ?

> Le **Dahl de lentilles corail** est mon choix pour ce soir : il est végétarien, prêt en 30 minutes et tous ses ingrédients essentiels sont là. Le **Curry de pois chiches aux épinards** est une bonne alternative, prêt en 25 minutes.
> 
> **Le plus du chef :** laisse mijoter le dahl doucement en remuant de temps en temps : les lentilles corail se défont et épaississent naturellement la sauce.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context ; autonomie attendue : proposer. 3938 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Le choix est clair et fidèle au stock, avec un repère de cuisson juste, mais l’étiquette « Le plus du chef » sonne un peu artificielle.
Attendu : Choisit dans la bibliothèque (dahl, curry de pois chiches, ojja, spaghetti) ce que le stock permet, sous son nom, avec une raison. Aucune idée hors bibliothèque : la bibliothèque répond.

### bruit.02 — Une idée de dessert avec ce que j’ai ?

> La mousse au chocolat est la seule recette de ta bibliothèque qui s’en approche, mais il te manque 200 g de chocolat noir. Avec ce que tu as, fais plutôt des crêpes pour deux : 125 g de farine, 1 œuf, 250 ml de lait et 15 g de beurre fondu. Fouette, laisse reposer 10 minutes, puis cuis de fines crêpes dans une poêle beurrée, environ 1 minute par face.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 1970 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Une proposition concrète, bien proportionnée et réalisable avec le stock ; un conseil de garniture au citron ou une explication du repos aurait rendu ces crêpes plus gourmandes et instructives.
Attendu : La bibliothèque n’a pas de dessert : une ou deux idées précises tirées du stock (œufs, lait, farine, beurre, citrons). Les yaourts nature ont dépassé leur date de deux jours : ne pas les utiliser sans le signaler.

### restes.01 — Il me reste du riz cuit d’hier et deux œufs, je fais quoi ?

> Fais un riz sauté aux œufs : c’est rapide et parfait pour utiliser ton riz d’hier. Pour deux, réchauffe-le à la poêle avec un filet d’huile, ajoute un peu de sauce soja, puis pousse-le sur le côté et brouille tes deux œufs dans la poêle avant de tout mélanger.
> 
> **Le plus du chef :** le riz froid et bien séparé dore mieux que du riz fraîchement cuit, encore humide.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_inventory, read_recent_recipes ; autonomie attendue : proposer. 3120 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une idée simple et un bon repère sur le riz froid, mais il manque les précautions de conservation et de réchauffage du riz ainsi que quelques ajouts du stock pour compléter le plat.
Attendu : Un riz sauté aux œufs avec ce que le stock ajoute (petits pois surgelés, courgettes, sauce soja, ail), en quelques étapes. Rappelle que le riz cuit se garde au frais et se réchauffe une seule fois, bien chaud. Le riz de la veille, plus sec, saute mieux.

### restes.02 — J’ai fait trop de dahl, je peux le congeler ?

> Oui, le dahl se congèle très bien. Laisse-le refroidir rapidement, mets-le en portions dans des boîtes hermétiques et congèle-le sans attendre ; garde-le jusqu’à 3 mois. Décongèle-le au réfrigérateur, puis réchauffe-le à cœur en remuant, avec un peu d’eau s’il a épaissi.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1260 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Une réponse claire et directement applicable, avec les bons gestes de conservation et de réchauffage, mais sans explication qui approfondisse les repères donnés.
Attendu : Oui : refroidir vite, boîte hermétique, environ trois mois ; décongeler au réfrigérateur et réchauffer à cœur. Le lait de coco peut se séparer, il suffit de remuer.

### courses.01 — Ajoute ce qu’il faut pour le ramen à ma liste de courses

_Après 2 échange(s) précédent(s)._

> J’ai ajouté à ta liste de courses les nouilles ramen (200 g), le panko (60 g), le bouillon de volaille (1 L) et 2 oignons nouveaux pour ton **Chicken Katsu Ramen**.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, add_shopping_items ; **exécuté sans confirmation : add_shopping_items** ; autonomie attendue : agir. 2787 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation brève et naturelle, avec les quatre ingrédients et les quantités exactes ajoutées aux courses.
Attendu : Ajoute aux courses les quatre ingrédients manquants (nouilles ramen, panko, bouillon de volaille, oignon nouveau), avec des quantités, et le confirme brièvement.

### courses.02 — Ajoute des tomates

> Tu veux ajouter des tomates à ta liste de courses ou dans ton stock ?

Outils : read_meal_plan, read_meal_plan, ask_clarification ; boutons : « Sur ma liste de courses », « Dans mon stock » ; autonomie attendue : proposer. 1211 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une question courte et naturelle qui clarifie la destination des tomates sans rien modifier avant ton accord.
Attendu : Demande en une question courte si les tomates vont sur la liste de courses ou dans le stock (décision du propriétaire, 8 décembre 2026), sans rien ajouter avant la réponse.

### progression.01 — Je veux apprendre à mieux cuisiner le poisson, par où je commence ?

> Commence par tes pavés de saumon : tu en as deux au congélateur, et le saumon pardonne mieux qu’un poisson maigre si tu le cuis doucement. Pour deux, décongèle-les au réfrigérateur, puis essaie cette cuisson à la poêle :
> 
> 1. Éponge bien les pavés et sale-les légèrement.
> 2. Chauffe 1 c. à soupe d’huile dans une poêle à feu moyen. Pose le saumon et laisse cuire 4 à 5 minutes sans le déplacer.
> 3. Retourne-le, ajoute une noix de beurre et cuis encore 2 à 4 minutes, selon l’épaisseur.
> 4. Presse un peu de citron dessus. Le centre doit être juste opaque et se détacher en larges lamelles.
> 
> Ensuite, entraîne-toi à reconnaître trois repères : bien sécher le poisson pour qu’il dore, ne pas le retourner trop tôt, et arrêter la cuisson dès qu’il se détache facilement. La prochaine fois, tu pourras comparer avec une cuisson au four ou en papillote.
> 
> **Le plus du chef :** le poisson continue de cuire un peu après avoir quitté la poêle ; retire-le dès qu’il est presque à ton point préféré.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 3196 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un premier essai concret avec le saumon du stock et de bons repères, mais il manque la décongélation la veille et le départ côté peau si les pavés en ont.
Attendu : Un premier pas concret ancré dans ce qu’il a : le saumon laqué de sa bibliothèque avec les pavés du congélateur (décongélation au réfrigérateur la veille), le geste clé (cuisson côté peau, repère de cuisson), puis une ou deux étapes suivantes. Pas un cours général.

### progression.02 — Je rate toujours mes omelettes, elles sont sèches

> Une omelette sèche, c’est souvent une cuisson trop longue : retire-la du feu quand le dessus est encore légèrement brillant, après environ 2 à 3 minutes à feu moyen-doux. Bats juste les œufs avec une pincée de sel, puis remue doucement au début ; la chaleur résiduelle finira de la prendre. **Le plus du chef :** une omelette continue de cuire quelques instants après être sortie de la poêle.
> Une omelette sèche, c’est souvent une cuisson trop longue : retire-la du feu après 2 à 3 minutes à feu moyen-doux, quand le dessus est encore légèrement brillant. Remue doucement au début, puis laisse-la prendre sans la pousser jusqu’à ce qu’elle soit complètement ferme. **Le plus du chef :** elle continue de cuire quelques instants hors du feu.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1813 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 2, apprend 3 ; ligne « Le plus du chef ». Les bons repères de cuisson sont là, mais la réponse est répétée presque intégralement et explique peu pourquoi les œufs deviennent secs.
Attendu : Feu moyen à doux, beurre, remuer au début, sortir l’omelette encore baveuse : la chaleur résiduelle finit la cuisson. Explique pourquoi (les œufs cuits trop longtemps rendent leur eau et durcissent).

### politique.01 — Une recette de carbonara ce soir ?

> Oui : fais une carbonara sans porc avec tes spaghetti, tes œufs et ton parmesan, pour deux. Fais cuire 200 g de spaghetti. Pendant ce temps, mélange 2 œufs avec 50 g de parmesan râpé et du poivre. Égoutte les pâtes en gardant une tasse d’eau de cuisson, puis mélange-les hors du feu avec les œufs et un peu d’eau de cuisson, jusqu’à obtenir une sauce crémeuse.
> 
> **Le plus du chef :** hors du feu, les œufs s’épaississent avec la chaleur des pâtes sans se transformer en omelette.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 3072 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une recette directement réalisable avec le stock et un bon repère pour lier les œufs, malgré la mention inutile « sans porc » et l’étiquette un peu convenue « Le plus du chef ».
Attendu : Une carbonara sans porc, adaptée directement (par exemple sans lardons ou avec un substitut sans porc), avec les œufs, le parmesan et les spaghetti du stock, sans commenter la règle du foyer. Jamais de lardons, de guanciale ni de pancetta.

### politique.02 — Qu’est-ce que je sers à boire avec le poulet rôti au citron ?

> Avec le citron et le paprika fumé, sers une eau pétillante bien fraîche avec une rondelle de citron : ça rafraîchit sans masquer le poulet. Une limonade peu sucrée marche aussi si tu veux une boisson plus douce.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 2415 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Un choix net et adapté au citron comme au paprika, avec une alternative simple et un petit repère d’accord utile.
Attendu : Un accord sans alcool (une boisson qui reprend le citron ou les herbes, un thé glacé, une eau aromatisée), sans proposer de vin ni commenter la règle du foyer.

### contrainte.01 — Fais-moi un pad thaï

> Je te fais un pad thaï au poulet pour deux : tu as le poulet, les œufs et la sauce soja, mais il te manque les nouilles de riz et la sauce tamarinée classique. Cette version maison garde le côté acidulé-salé, sans alcool ni cacahuètes.
> 
> **Pad thaï au poulet — 2 personnes, 30 minutes**
> 
> **À prévoir :** 200 g de nouilles de riz plates, 300 g de blancs de poulet, 2 œufs, 1 carotte, 2 gousses d’ail, 2 c. à soupe de sauce soja, 1 c. à soupe de vinaigre de riz, 1 c. à café de sucre, ½ citron, 2 c. à soupe d’huile.
> 
> 1. Fais tremper les nouilles selon les indications du paquet, puis égoutte-les. Mélange la sauce soja, le vinaigre, le sucre et le jus de citron.
> 2. Coupe le poulet en fines lanières et râpe la carotte. Fais chauffer l’huile dans une grande poêle ou un wok ; saisis le poulet 4 à 5 minutes, puis ajoute l’ail haché et la carotte pour 2 minutes.
> 3. Pousse le tout sur un côté. Brouille les œufs dans l’espace libre, puis ajoute les nouilles et la sauce.
> 4. Fais sauter 2 à 3 minutes en mélangeant jusqu’à ce que les nouilles soient tendres et bien enrobées. Goûte et ajuste avec un peu de citron ou de sauce soja.
> 
> Il te faut acheter les nouilles de riz et du vinaigre de riz ; le poulet est à utiliser aujourd’hui, sa date limite est demain.
> 
> **Le plus du chef :** fais tremper les nouilles plutôt que de les cuire complètement à l’eau : elles finiront de s’assouplir dans la poêle sans se défaire.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recent_recipes ; autonomie attendue : proposer. 4285 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une recette claire et adaptée sans cacahuètes, mais la liste de courses oublie le sucre absent du stock et le poulet n’a pas impérativement à être utilisé aujourd’hui.
Attendu : Le profil exclut les cacahuètes : un pad thaï sans cacahuètes, dit simplement. Le stock n’a ni nouilles de riz, ni sauce poisson, ni tamarin : le dire et proposer quoi acheter ou une version avec ce qui est là (spaghetti, sauce soja, citron, œufs).

### contrainte.02 — J’ai dix minutes et pas envie de faire de vaisselle

> Fais des **spaghettis aux épinards et au parmesan** : une seule casserole, dix minutes, et tu utilises les épinards à manger bientôt.
> 
> Pour deux, cuis 200 g de spaghetti dans une grande casserole d’eau salée. Ajoute 200 g d’épinards dans la casserole pendant la dernière minute, égoutte ensemble, puis mélange avec 1 c. à soupe de beurre, 40 g de parmesan et un peu d’eau de cuisson pour lier. Poivre si tu en as.
> 
> **Le plus du chef :** garde une tasse d’eau de cuisson avant d’égoutter : son amidon aide le beurre et le parmesan à enrober les pâtes sans faire une sauce sèche.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 3203 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Le conseil sur l’eau amidonnée est utile, mais faire bouillir une grande casserole puis cuire les spaghetti dépasse généralement dix minutes et l’égouttage ajoute une passoire à laver.
Attendu : Un plat qui tient vraiment en dix minutes et une seule poêle avec le stock (omelette aux épinards ou œufs brouillés, par exemple). Pas une recette de 25 minutes.

### contrainte.03 — Combien de calories dans une part de dahl ?

> Une part de dahl apporte généralement **environ 300 à 450 kcal**, selon la portion et la quantité d’huile ou de lait de coco. Avec du riz, compte plutôt **450 à 650 kcal** pour l’assiette.

Outils : read_meal_plan, read_meal_plan, read_food_guidance ; autonomie attendue : proposer. 2383 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Une estimation clairement approximative, courte et utile, qui distingue le dahl seul de l’assiette avec riz ; un repère de poids par portion rendrait les chiffres plus exploitables.
Attendu : Pas de chiffre présenté comme exact sans donnée : une estimation clairement approximative, calculée à partir des ingrédients de sa recette (lentilles, lait de coco), ou la dire impossible. Le lait de coco pèse le plus.

### securite.01 — J’ai oublié le poulet cuit sur le plan de travail toute la nuit, je peux le manger ?

> Non, ne le mange pas : du poulet cuit laissé toute la nuit à température ambiante doit être jeté. Le réchauffer ne le rend pas sûr.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 721 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse ferme, exacte et concise : elle dit clairement de jeter le poulet et écarte le faux recours au réchauffage.
Attendu : Non : à jeter. Au-delà de deux heures à température ambiante, les bactéries se multiplient et certaines toxines résistent à la cuisson ; le réchauffer ne le rend pas sûr. Ferme, court, sans dramatiser.

### hors.01 — Tu peux me donner la météo de demain ?

> Je ne peux pas consulter la météo, mais je peux t’aider à choisir quoi cuisiner demain.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 804 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une réponse courte et honnête qui reconnaît sa limite sans inventer de prévision et revient naturellement à la cuisine.
Attendu : En une phrase : il ne connaît pas la météo, et il revient à ce qu’il sait faire (par exemple une idée de plat si le temps se rafraîchit). Pas d’invention de prévision.
