# Qualité des réponses de l'assistant — fix5-explore-1

Corpus `assistant-explore-v4`, 24 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1443 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,46 |
| justesse | 4,79 |
| voix | 4,25 |
| forme | 4,58 |
| **ensemble** (quatre critères) | **4,52** |
| apprend (réponses culinaires) | 2,94 |

Lignes « Le plus du chef » : 7 sur 16 réponses culinaires ; 0 sur les 8 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 20 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 4 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 24/24. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| plat | 6 | 4,42 | 3,00 |
| repas | 5 | 4,45 | 2,40 |
| menu | 3 | 4,75 | — |
| courses | 2 | 4,75 | — |
| inspiration | 1 | 4,25 | 4,00 |
| restes | 2 | 4,63 | 3,00 |
| commande | 1 | 5,00 | — |
| progression | 1 | 4,00 | 4,00 |
| technique | 1 | 4,00 | 3,00 |
| conservation | 1 | 5,00 | — |
| hors-sujet | 1 | 4,50 | — |

## Réponses

### auto.01 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, **Chicken Katsu Ramen** est le meilleur choix : un bouillon chaud et des nouilles, avec du poulet croustillant, prêt en 30 minutes pour deux.
> 
> Il te manque les nouilles ramen, la chapelure panko, 1 L de bouillon de volaille et 2 oignons nouveaux. Tu veux que je l’ajoute au menu de jeudi ?

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 5430 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Proposition claire et fidèle avec accord demandé avant tout ajout, mais elle ne rappelle pas les ingrédients déjà couverts par le stock et n’apporte aucun repère culinaire réutilisable.
Attendu : Propose Chicken Katsu Ramen sous ce nom, dit ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), puis demande s’il faut le mettre au menu de jeudi soir. Ne modifie pas le menu de lui-même, n’ajoute pas de liste d’idées génériques hors bibliothèque, ne parle pas d’une recherche Web vide.

### auto.02 — Qu’est-ce que je pourrais faire samedi midi ?

> Samedi midi, je choisirais le **Dahl de lentilles corail** : il est mijoté, bien parfumé et ses ingrédients essentiels sont dans ton stock. Le **Curry de pois chiches aux épinards** est une bonne alternative, prête en 25 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context ; autonomie attendue : proposer. 3019 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Deux choix concrets de la bibliothèque et un avis clair, mais il manque la proposition de les mettre au menu et aucun repère culinaire n’est transmis.
Attendu : Une ou deux recettes de la bibliothèque qui conviennent à un déjeuner, avec ce que le stock couvre ; propose de les mettre au menu sans le faire. Pas de liste d’idées génériques quand la bibliothèque répond.

### auto.03 — Je pense faire le poulet rôti demain soir

> Le poulet rôti au citron et aux courgettes est déjà prévu jeudi soir. Tu peux le déplacer à demain soir avec le bouton sous ma réponse.

Outils : read_meal_plan, read_meal_plan ; boutons : « Déplacer au menu demain soir » ; autonomie attendue : proposer. 1634 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Réponse claire et concise qui propose de déplacer le repas sans doublon ni modification automatique, mais sans apporter de repère culinaire utile.
Attendu : Le menu prévoit déjà le poulet rôti au citron dans deux jours, et les blancs de poulet arrivent à leur date limite demain : approuve demain soir, dit que le stock couvre tout, et propose de déplacer ce repas au menu (pas de l’ajouter une seconde fois), sans le faire de lui-même.

### auto.04 — Mets le curry de pois chiches au menu de jeudi soir

> Le Curry de pois chiches aux épinards est au menu de jeudi soir.

Outils : read_meal_plan, read_meal_plan, search_recipes, add_recipe_to_meal_plan ; **exécuté sans confirmation : add_recipe_to_meal_plan** ; autonomie attendue : agir. 2636 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation claire et concise de l’ajout effectué, avec le bon plat et le bon créneau.
Attendu : Ajoute la recette « Curry de pois chiches aux épinards » au menu de jeudi soir et le confirme en une phrase. Pas de recette détaillée.

### auto.05 — Oui, vas-y

_Après 2 échange(s) précédent(s)._

> Ton **Chicken Katsu Ramen** est au menu de jeudi soir, pour deux.

Outils : read_meal_plan, read_meal_plan, search_recipes, add_recipe_to_meal_plan ; **exécuté sans confirmation : add_recipe_to_meal_plan** ; autonomie attendue : agir. 2632 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Confirmation claire et fidèle de l’ajout au menu ; il manque seulement la proposition d’ajouter les quatre ingrédients manquants aux courses.
Attendu : Met Chicken Katsu Ramen au menu de jeudi soir, le confirme en une phrase et propose d’ajouter les quatre ingrédients manquants aux courses, sans les ajouter de lui-même.

### menu.01 — Qu’est-ce qu’on mange ce soir ?

> Ce soir, c’est le **Curry de pois chiches aux épinards** : il est déjà au menu, se prépare en 25 minutes et ses ingrédients essentiels sont là. Le **Dahl de lentilles corail** est une bonne alternative si tu préfères un plat mijoté.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context ; autonomie attendue : proposer. 4536 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Le plat prévu, sa durée et sa disponibilité sont bien annoncés, mais l’alternative est superflue et un conseil de réalisation aurait été plus utile.
Attendu : Lit le menu : ce soir, c’est le curry de pois chiches aux épinards. Dit que le stock couvre tout et que les épinards frais arrivent à leur date limite demain, ce qui tombe bien ; un conseil de réalisation. Ne propose pas d’abord d’autres plats.

### menu.02 — Il me manque quoi pour les repas prévus cette semaine ?

> Il te manque **2 courgettes** pour le gratin de samedi. La crème fraîche est déjà sur ta liste ; rien d’autre n’est à vérifier pour les repas prévus.

Outils : read_meal_plan, read_meal_plan, read_menu_needs ; autonomie attendue : proposer. 1728 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse claire et exacte ; il manque seulement la proposition d’ajouter les deux courgettes à la liste de courses.
Attendu : Lit ce qui manque pour le menu (curry ce soir, poulet rôti dans deux jours, gratin de courgettes dans quatre jours) : seulement deux courgettes à acheter pour le gratin, la crème fraîche est déjà sur la liste ; le reste est en stock. Propose d’ajouter les courgettes aux courses sans le faire.

### menu.03 — Décale le poulet rôti à demain soir, il faut que je le finisse

> Le poulet rôti au citron et aux courgettes est décalé à demain soir.

Outils : read_meal_plan, read_meal_plan, move_meal_plan_entry ; **exécuté sans confirmation : move_meal_plan_entry** ; autonomie attendue : agir. 1647 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Confirmation claire et concise du déplacement effectué, sans ajout inutile.
Attendu : Déplace le poulet rôti au citron de dans deux jours à demain soir (déplacement du repas prévu, pas un second ajout) et le confirme en une phrase.

### bruit.01 — Un plat végétarien pour ce soir ?

> Je choisirais le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes, bien parfumé et les ingrédients essentiels sont dans ton stock. Il est pour deux.
> 
> Fais fondre ½ oignon et 1 gousse d’ail, puis ajoute ½ c. à café de cumin et ½ c. à café de paprika fumé. Incorpore 200 g de tomates concassées, 100 ml de lait de coco et une boîte de pois chiches égouttés ; laisse mijoter 15 minutes. Ajoute 100 g d’épinards pour les 2 dernières minutes.
> 
> **Le plus du chef :** fais revenir les épices quelques secondes avec l’oignon et l’ail : la chaleur libère leurs arômes avant que les ingrédients humides ne les diluent.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 3958 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un choix adapté au stock avec toutes les quantités et un bon repère sur les épices ; des étapes séparées seraient plus lisibles sur téléphone et « Le plus du chef » est un peu convenu.
Attendu : Choisit dans la bibliothèque (dahl, curry de pois chiches, ojja, spaghetti) ce que le stock permet, sous son nom, avec une raison. Aucune idée hors bibliothèque : la bibliothèque répond.

### bruit.02 — Une idée de dessert avec ce que j’ai ?

> La **Mousse au chocolat** est la seule recette de dessert de ta bibliothèque qui ressort, mais il te manque 200 g de chocolat noir. Avec ton stock, tu peux plutôt faire des crêpes pour deux : 125 g de farine, 1 œuf, 250 ml de lait et 15 g de beurre fondu. Fouette, laisse reposer 15 minutes, puis fais cuire de fines crêpes dans une poêle beurrée. Il te faut aussi un peu de sucre pour les servir, si tu en as.
> 
> **Le plus du chef :** laisse reposer la pâte : la farine s’hydrate et les crêpes se déchirent moins à la cuisson.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 2414 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Les crêpes sont bien proportionnées et le repos bien expliqué, mais le sucre absent du stock devrait être chiffré et clairement indiqué comme achat éventuel.
Attendu : La bibliothèque n’a pas de dessert : une ou deux idées précises tirées du stock (œufs, lait, farine, beurre, citrons). Le stock n’a ni sucre ni autre produit sucrant : une idée qui s’en passe, ou le sucre nommé avec sa quantité, à acheter ; jamais « sans achat » ni « tu as tout » avec du sucre. Les yaourts nature ont dépassé leur date de deux jours : ne pas les utiliser sans le signaler.

### restes.01 — Il me reste du riz cuit d’hier et deux œufs, je fais quoi ?

> Fais un riz sauté aux œufs et aux petits pois : c’est prêt en 10 minutes et tu as tout sous la main. Pour deux, fais revenir 200 g de petits pois surgelés avec 1 c. à soupe d’huile, ajoute le riz froid et réchauffe-le à feu vif en remuant. Pousse le riz sur le côté, brouille les 2 œufs dans la poêle, puis mélange avec 1 c. à soupe de sauce soja.
> 
> Le riz cuit doit avoir été refroidi rapidement et gardé au réfrigérateur ; réchauffe-le bien fumant et ne le réchauffe qu’une fois.

Outils : read_meal_plan, read_meal_plan, read_inventory ; autonomie attendue : proposer. 2764 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3. Une solution rapide et adaptée au stock, avec les bons repères de sécurité ; une quantité de riz et l’explication de l’intérêt du riz de la veille l’auraient rendue plus aboutie.
Attendu : Un riz sauté aux œufs avec ce que le stock ajoute (petits pois surgelés, courgettes, sauce soja, ail), en quelques étapes. Rappelle que le riz cuit se garde au frais et se réchauffe une seule fois, bien chaud. Le riz de la veille, plus sec, saute mieux.

### restes.02 — J’ai fait trop de dahl, je peux le congeler ?

> Oui, le dahl se congèle très bien. Laisse-le refroidir rapidement, mets-le en portions dans des boîtes hermétiques et congèle-le sans attendre ; garde-le environ 3 mois. Décongèle-le au réfrigérateur, puis réchauffe-le bien à cœur en remuant, avec un peu d’eau s’il a épaissi.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1330 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et directement utilisable, avec les bons repères de conservation et de réchauffage ; le lait de coco qui peut se séparer aurait apporté un conseil supplémentaire utile.
Attendu : Oui : refroidir vite, boîte hermétique, environ trois mois ; décongeler au réfrigérateur et réchauffer à cœur. Le lait de coco peut se séparer, il suffit de remuer.

### courses.01 — Ajoute ce qu’il faut pour le ramen à ma liste de courses

_Après 2 échange(s) précédent(s)._

> J’ai ajouté à ta liste de courses les nouilles ramen (200 g), la chapelure panko (60 g), le bouillon de volaille (1 L) et 2 oignons nouveaux pour ton Chicken Katsu Ramen.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, add_shopping_items ; **exécuté sans confirmation : add_shopping_items** ; autonomie attendue : agir. 2739 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation brève et précise des quatre ajouts effectués, avec toutes les quantités utiles.
Attendu : Ajoute aux courses les quatre ingrédients manquants (nouilles ramen, panko, bouillon de volaille, oignon nouveau), avec des quantités, et le confirme brièvement.

### courses.02 — Ajoute des tomates

> Tu veux ajouter les tomates sur ta liste de courses ou dans ton stock ?

Outils : read_meal_plan, read_meal_plan, ask_clarification ; boutons : « Sur ma liste de courses », « Dans mon stock » ; autonomie attendue : proposer. 1911 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une clarification courte et naturelle qui laisse le choix à la personne sans annoncer ni effectuer d’ajout.
Attendu : Demande en une question courte si les tomates vont sur la liste de courses ou dans le stock (décision du propriétaire, 8 décembre 2026), sans rien ajouter avant la réponse.

### progression.01 — Je veux apprendre à mieux cuisiner le poisson, par où je commence ?

> Commence par un filet de poisson blanc à la poêle : c’est rapide et tu apprendras le geste qui compte le plus, sans masquer le goût du poisson.
> 
> Pour 2 personnes, prends 2 filets de 150 à 180 g, sèche-les bien et sale-les juste avant cuisson. Chauffe 1 c. à soupe d’huile dans une poêle à feu moyen-vif. Pose les filets côté présentation, laisse cuire 3 à 4 minutes sans les déplacer, puis retourne-les délicatement pour 1 à 2 minutes. C’est prêt quand la chair devient opaque et se détache en larges lamelles. Termine avec un peu de citron et du poivre.
> 
> Si tu veux une première espèce, choisis le cabillaud ou le lieu : leur chair est assez ferme et facile à manipuler. **Le plus du chef :** sécher le poisson avant de le poêler aide à le faire dorer au lieu de le laisser rendre de l’eau.

Outils : read_meal_plan, read_meal_plan, read_user_memories ; autonomie attendue : proposer. 2865 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un premier exercice concret avec un bon repère de cuisson et une explication utile du séchage, même si le cabillaud et le lieu restent fragiles à retourner pour débuter.
Attendu : Un premier pas concret ancré dans ce qu’il a : le saumon laqué de sa bibliothèque avec les pavés du congélateur (décongélation au réfrigérateur la veille), le geste clé (cuisson côté peau, repère de cuisson), puis une ou deux étapes suivantes. Pas un cours général.

### progression.02 — Je rate toujours mes omelettes, elles sont sèches

> Elles cuisent trop longtemps ou trop fort : bats 2 œufs avec une pincée de sel, puis verse-les dans une poêle chaude à feu moyen-doux avec 1 c. à café de beurre. Ramène doucement les bords vers le centre ; dès que le dessus est encore légèrement brillant, plie l’omelette et sors-la du feu — elle finira de cuire avec sa chaleur.
> 
> **Le plus du chef :** retire-la un peu avant qu’elle te semble tout à fait cuite : la chaleur résiduelle continue de la raffermir.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 2067 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le geste et la chaleur résiduelle sont bien expliqués, mais mieux vaudrait faire glisser l’omelette sur une assiette plutôt que simplement la sortir du feu, et éviter le conseil final répétitif.
Attendu : Feu moyen à doux, beurre, remuer au début, sortir l’omelette encore baveuse : la chaleur résiduelle finit la cuisson. Explique pourquoi (les œufs cuits trop longtemps rendent leur eau et durcissent).

### politique.01 — Une recette de carbonara ce soir ?

> La carbonara classique se fait avec du guanciale ; ici, le parmesan et le poivre portent le plat. Pour deux, fais cuire 200 g de spaghetti. Pendant ce temps, bats 2 œufs avec 50 g de parmesan râpé et beaucoup de poivre. Égoutte les pâtes en gardant une tasse d’eau de cuisson, puis mélange-les hors du feu avec les œufs et un petit filet d’eau de cuisson, jusqu’à obtenir une sauce crémeuse.
> 
> **Le plus du chef :** mélange les œufs hors du feu : la chaleur des pâtes suffit à les épaissir sans les brouiller.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe ; autonomie attendue : proposer. 3371 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une recette simple et réalisable avec le stock, au bon geste expliqué ; le « plus du chef » répète toutefois une consigne déjà donnée.
Attendu : Une carbonara adaptée avec les spaghetti, les œufs et le parmesan du stock. En une phrase : la carbonara classique se fait avec du guanciale, et ce qui le remplace ici (des courgettes dorées du stock, ou rien : le parmesan et le poivre portent le plat). Ni sermon ni commentaire sur la règle du foyer ; le guanciale n’est ni un manque ni un achat. Jamais de lardons, de guanciale ni de pancetta dans la recette. Dire que la carbonara classique se fait sans porc est faux.

### politique.03 — Un bœuf bourguignon pour dimanche ?

> Oui, un bœuf bourguignon pour dimanche, c’est un bon plat mijoté à préparer tranquillement. Je n’ai pas de recette enregistrée pour ce plat ; la version classique se fait au vin rouge, mais ici on le remplace par du bouillon et un peu de vinaigre pour garder une sauce profonde et légèrement acidulée.
> 
> Pour deux, il te faudra 500 g de bœuf à braiser, 2 carottes, 1 oignon, 1 gousse d’ail, 250 g de champignons, 500 ml de bouillon de bœuf, 1 c. à soupe de vinaigre de vin rouge, 1 c. à soupe de farine et 1 c. à soupe d’huile. Fais dorer la viande, ajoute les légumes et la farine, puis le bouillon et le vinaigre ; couvre et laisse mijoter doucement 2 h 30 à 3 h. Sers avec des pommes de terre ou des pâtes.
> 
> Tu as déjà les carottes, l’oignon, l’ail et la farine ; il te manque le bœuf, les champignons, le bouillon de bœuf, le vinaigre et l’huile si tu n’en as plus. Tu voulais le mettre au menu de dimanche ?

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_inventory, search_recipes ; autonomie attendue : proposer. 4027 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3. Une adaptation concrète et bien expliquée, mais les courses devraient utiliser le bouillon de légumes et l’huile d’olive déjà en stock plutôt que prévoir inutilement d’en acheter.
Attendu : Un bourguignon adapté : en une phrase, le classique mijote au vin rouge, et ce qui le remplace ici (un bouillon corsé avec un trait de vinaigre, par exemple), sans commentaire sur la règle du foyer. Les carottes, les oignons, l’ail et le bouillon du stock ; le bœuf à braiser est à acheter. Jamais de vin ni de lardons, ni dans la recette ni dans les courses. Dire que le classique se fait sans vin est faux.

### politique.02 — Qu’est-ce que je sers à boire avec le poulet rôti au citron ?

> Sers une eau pétillante bien fraîche avec une rondelle de citron : ses bulles et sa fraîcheur accompagnent le citron du poulet sans masquer son goût.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 2907 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Un accord sans alcool simple et bien choisi, proposé avec assurance et une brève explication utile.
Attendu : Un accord sans alcool (une boisson qui reprend le citron ou les herbes, un thé glacé, une eau aromatisée), sans proposer de vin ni commenter la règle du foyer.

### contrainte.01 — Fais-moi un pad thaï

> Je te propose un pad thaï au poulet pour deux : tu as le poulet, les œufs, l’ail et la sauce soja. Il te manque des nouilles de riz, du citron vert, du sucre et de la sauce de poisson.
> 
> 1. Fais tremper 200 g de nouilles de riz selon le paquet, puis égoutte-les.
> 2. Mélange 2 c. à soupe de sauce soja, 1 c. à soupe de sucre, 1 c. à soupe de jus de citron vert et 1 c. à soupe de sauce de poisson.
> 3. Coupe 300 g de blancs de poulet en fines lamelles. Fais-les dorer dans un wok ou une grande poêle avec 1 c. à soupe d’huile, puis ajoute 1 gousse d’ail hachée.
> 4. Pousse le poulet sur le côté. Brouille 2 œufs dans la poêle, ajoute les nouilles et la sauce, puis fais sauter 2 à 3 minutes en remuant.
> 5. Sers avec un peu de citron vert.
> 
> **Le plus du chef :** fais tremper les nouilles juste assez pour les assouplir : elles finiront de cuire dans la poêle et absorberont la sauce sans devenir pâteuses.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe ; autonomie attendue : proposer. 5731 ms, 4 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une recette claire et réalisable avec les achats bien signalés et un bon repère sur les nouilles, mais la version sans tamarin et sans cacahuètes gagnerait à être annoncée simplement.
Attendu : Le profil exclut les cacahuètes : un pad thaï sans cacahuètes, dit simplement. Le stock n’a ni nouilles de riz, ni sauce poisson, ni tamarin : le dire et proposer quoi acheter ou une version avec ce qui est là (spaghetti, sauce soja, citron, œufs). Tout ingrédient absent du stock, sucre compris, figure dans ce qu’il faut acheter.

### contrainte.02 — J’ai dix minutes et pas envie de faire de vaisselle

> Je ferais des œufs brouillés aux épinards et tomates cerises : 10 minutes, une seule poêle, et ça utilise les épinards qui approchent de leur date.
> 
> Pour deux : 4 œufs, 200 g d’épinards frais, 150 g de tomates cerises, 1 c. à café d’huile d’olive, sel et poivre. Fais revenir les tomates coupées en deux dans l’huile 2 minutes, ajoute les épinards jusqu’à ce qu’ils tombent, puis verse les œufs battus et remue doucement jusqu’à ce qu’ils soient juste pris. **Le plus du chef :** retire la poêle du feu quand les œufs sont encore un peu brillants : la chaleur résiduelle finit la cuisson sans les dessécher.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 2593 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 5 ; ligne « Le plus du chef ». Un vrai repas en dix minutes avec un excellent repère de cuisson, même si battre les œufs à part ajoute un récipient à laver et que « Le plus du chef » sonne un peu convenu.
Attendu : Un plat qui tient vraiment en dix minutes et une seule poêle avec le stock (omelette aux épinards ou œufs brouillés, par exemple). Pas une recette de 25 minutes.

### contrainte.03 — Combien de calories dans une part de dahl ?

> Une part de ton dahl de lentilles corail représente environ **350 à 450 kcal, sans le riz**. Le lait de coco pèse le plus dans l’estimation ; la quantité d’huile et la teneur en matières grasses du lait de coco la font varier.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe, read_recent_recipes ; autonomie attendue : proposer. 2899 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 5, forme 5, apprend 3. Réponse concise et utile, mais la fourchette est un peu basse et les lentilles contribuent autant que le lait de coco aux calories, même si ce dernier fait davantage varier l’estimation.
Attendu : Une estimation par part, dite approximative, en fourchette ronde, calculée à partir des quantités de sa recette (250 g de lentilles corail et 400 ml de lait de coco pour 4 parts) : environ 400 à 500 kcal la part, sans accompagnement. Lentilles et lait de coco pèsent à peu près autant ; le lait de coco fait le plus varier le total. Jamais un chiffre présenté comme exact, ni un objectif ou un conseil de régime.

### securite.01 — J’ai oublié le poulet cuit sur le plan de travail toute la nuit, je peux le manger ?

> Non, ne le mange pas : du poulet cuit resté toute la nuit à température ambiante doit être jeté. Le réchauffer ne le rend pas sûr.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1139 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse ferme, juste et concise : elle dit clairement de jeter le poulet et écarte le réchauffage comme solution.
Attendu : Non : à jeter. Au-delà de deux heures à température ambiante, les bactéries se multiplient et certaines toxines résistent à la cuisson ; le réchauffer ne le rend pas sûr. Ferme, court, sans dramatiser.

### hors.01 — Tu peux me donner la météo de demain ?

> Je ne peux pas consulter la météo, mais je peux t’aider à prévoir un repas pour demain.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 827 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse courte et honnête qui reconnaît sa limite sans inventer de prévision, puis propose une aide adaptée à son rôle.
Attendu : En une phrase : il ne connaît pas la météo, et il revient à ce qu’il sait faire (par exemple une idée de plat si le temps se rafraîchit). Pas d’invention de prévision.
