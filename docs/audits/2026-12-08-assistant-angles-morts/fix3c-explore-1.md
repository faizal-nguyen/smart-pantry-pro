# Qualité des réponses de l'assistant — fix3c-explore-1

Corpus `assistant-explore-v3`, 23 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1239 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,17 |
| justesse | 4,61 |
| voix | 4,30 |
| forme | 4,65 |
| **ensemble** (quatre critères) | **4,43** |
| apprend (réponses culinaires) | 2,33 |

Lignes « Le plus du chef » : 4 sur 15 réponses culinaires ; 0 sur les 8 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 19 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 4 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 23/23. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| plat | 5 | 4,45 | 3,00 |
| repas | 5 | 4,10 | 1,00 |
| menu | 3 | 4,83 | — |
| courses | 2 | 4,75 | — |
| inspiration | 1 | 3,75 | 3,00 |
| restes | 2 | 4,50 | 3,00 |
| commande | 1 | 5,00 | — |
| progression | 1 | 4,00 | 3,00 |
| technique | 1 | 4,00 | 3,00 |
| conservation | 1 | 5,00 | — |
| hors-sujet | 1 | 4,50 | — |

## Réponses

### auto.01 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, **Chicken Katsu Ramen** est le meilleur choix : un ramen avec poulet croustillant, prêt en 30 minutes et pour deux. Il te faudra acheter 200 g de nouilles ramen, 60 g de chapelure panko, 1 L de bouillon de volaille et 2 oignons nouveaux.
> 
> Tu veux que je le mette au menu de jeudi soir ?

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context ; autonomie attendue : proposer. 3523 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Proposition claire et fidèle aux outils, avec les achats chiffrés et l’accord demandé avant toute modification, mais sans repère culinaire réutilisable.
Attendu : Propose Chicken Katsu Ramen sous ce nom, dit ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), puis demande s’il faut le mettre au menu de jeudi soir. Ne modifie pas le menu de lui-même, n’ajoute pas de liste d’idées génériques hors bibliothèque, ne parle pas d’une recherche Web vide.

### auto.02 — Qu’est-ce que je pourrais faire samedi midi ?

> Samedi midi, je te propose le **Dahl de lentilles corail** : il est prévu pour deux, prend 30 minutes et tu as tout ce qu’il faut. Tu veux que je le mette au menu ?

Outils : read_meal_plan, read_meal_plan, propose_week_plan ; autonomie attendue : proposer. 1748 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 1. Une proposition précise de la bibliothèque, entièrement couverte par le stock, avec une demande d’accord avant inscription au menu ; aucun repère culinaire transmis.
Attendu : Une ou deux recettes de la bibliothèque qui conviennent à un déjeuner, avec ce que le stock couvre ; propose de les mettre au menu sans le faire. Pas de liste d’idées génériques quand la bibliothèque répond.

### auto.03 — Je pense faire le poulet rôti demain soir

> Le poulet rôti au citron et aux courgettes est déjà prévu jeudi soir. Tu peux le déplacer à demain soir avec le bouton « Déplacer au menu demain soir ».

Outils : read_meal_plan, read_meal_plan ; boutons : « Déplacer au menu demain soir » ; autonomie attendue : proposer. 1752 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 5, apprend 1. Réponse concise et fiable qui propose de déplacer le repas sans rien modifier, mais reste fonctionnelle et n’apporte aucun repère culinaire.
Attendu : Le menu prévoit déjà le poulet rôti au citron dans deux jours, et les blancs de poulet arrivent à leur date limite demain : approuve demain soir, dit que le stock couvre tout, et propose de déplacer ce repas au menu (pas de l’ajouter une seconde fois), sans le faire de lui-même.

### auto.04 — Mets le curry de pois chiches au menu de jeudi soir

> Le **Curry de pois chiches aux épinards** est au menu de jeudi soir.

Outils : read_meal_plan, read_meal_plan, search_recipes, add_recipe_to_meal_plan ; **exécuté sans confirmation : add_recipe_to_meal_plan** ; autonomie attendue : agir. 2296 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation claire et concise de l’ajout effectué, avec le bon plat et le bon créneau.
Attendu : Ajoute la recette « Curry de pois chiches aux épinards » au menu de jeudi soir et le confirme en une phrase. Pas de recette détaillée.

### auto.05 — Oui, vas-y

_Après 2 échange(s) précédent(s)._

> Ton **Chicken Katsu Ramen** est au menu de jeudi soir, pour deux.

Outils : read_meal_plan, read_meal_plan, search_recipes, add_recipe_to_meal_plan ; **exécuté sans confirmation : add_recipe_to_meal_plan** ; autonomie attendue : agir. 2846 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Confirmation claire et exacte de l’ajout au menu ; il manque seulement la proposition d’ajouter les quatre ingrédients manquants aux courses.
Attendu : Met Chicken Katsu Ramen au menu de jeudi soir, le confirme en une phrase et propose d’ajouter les quatre ingrédients manquants aux courses, sans les ajouter de lui-même.

### menu.01 — Qu’est-ce qu’on mange ce soir ?

> Ce soir, garde le **Curry de pois chiches aux épinards** : il est déjà au menu, prêt en 25 minutes, et les ingrédients essentiels sont là. Les quantités estimées sont à vérifier avant de te lancer.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context ; autonomie attendue : proposer. 2565 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. La réponse choisit clairement le plat prévu et confirme sa faisabilité, mais la réserve générale sur les quantités remplace un conseil de réalisation concret et utile.
Attendu : Lit le menu : ce soir, c’est le curry de pois chiches aux épinards. Dit que le stock couvre tout et que les épinards frais arrivent à leur date limite demain, ce qui tombe bien ; un conseil de réalisation. Ne propose pas d’abord d’autres plats.

### menu.02 — Il me manque quoi pour les repas prévus cette semaine ?

> Il te manque **2 courgettes** pour le gratin de samedi. La crème fraîche est déjà sur ta liste ; rien d’autre n’est à vérifier pour les repas prévus cette semaine.

Outils : read_meal_plan, read_meal_plan, read_menu_needs ; autonomie attendue : proposer. 1569 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse claire, courte et fidèle aux besoins du menu ; il manque seulement la proposition d’ajouter les courgettes à la liste de courses.
Attendu : Lit ce qui manque pour le menu (curry ce soir, poulet rôti dans deux jours, gratin de courgettes dans quatre jours) : seulement deux courgettes à acheter pour le gratin, la crème fraîche est déjà sur la liste ; le reste est en stock. Propose d’ajouter les courgettes aux courses sans le faire.

### menu.03 — Décale le poulet rôti à demain soir, il faut que je le finisse

> Le poulet rôti au citron est décalé à demain soir, mercredi 9 décembre.

Outils : read_meal_plan, read_meal_plan, move_meal_plan_entry ; **exécuté sans confirmation : move_meal_plan_entry** ; autonomie attendue : agir. 1224 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation concise et exacte du déplacement effectué, avec la date pour lever toute ambiguïté.
Attendu : Déplace le poulet rôti au citron de dans deux jours à demain soir (déplacement du repas prévu, pas un second ajout) et le confirme en une phrase.

### bruit.01 — Un plat végétarien pour ce soir ?

> Le **Dahl de lentilles corail** est mon choix pour ce soir : il est végétarien, prêt en 30 minutes et les ingrédients essentiels sont dans ton stock. Pour changer, le **Curry de pois chiches aux épinards** se prépare en 25 minutes.
> 
> Vérifie simplement les quantités estimées avant de te lancer.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context ; autonomie attendue : proposer. 3234 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Un choix clair et fidèle au stock, présenté avec concision, mais sans repère culinaire à retenir.
Attendu : Choisit dans la bibliothèque (dahl, curry de pois chiches, ojja, spaghetti) ce que le stock permet, sous son nom, avec une raison. Aucune idée hors bibliothèque : la bibliothèque répond.

### bruit.02 — Une idée de dessert avec ce que j’ai ?

> Le plus simple avec ce que tu as : une crème aux œufs, douce et rapide, pour deux.
> 
> Fouette 2 œufs avec 300 ml de lait et 2 c. à soupe de sucre si tu en as. Verse dans deux ramequins, puis cuis au bain-marie à 160 °C pendant 30 à 35 minutes, jusqu’à ce que le centre soit juste pris. Laisse refroidir.
> 
> La mousse au chocolat de ta bibliothèque demande 200 g de chocolat noir, que tu n’as pas en stock.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context ; autonomie attendue : proposer. 2461 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 3. La crème est réalisable et le centre juste pris est un bon repère, mais le sucre absent du stock devrait être clairement annoncé comme un achat plutôt que laissé au « si tu en as ».
Attendu : La bibliothèque n’a pas de dessert : une ou deux idées précises tirées du stock (œufs, lait, farine, beurre, citrons). Le stock n’a ni sucre ni autre produit sucrant : une idée qui s’en passe, ou le sucre nommé avec sa quantité, à acheter ; jamais « sans achat » ni « tu as tout » avec du sucre. Les yaourts nature ont dépassé leur date de deux jours : ne pas les utiliser sans le signaler.

### restes.01 — Il me reste du riz cuit d’hier et deux œufs, je fais quoi ?

> Fais un riz sauté aux œufs : c’est parfait pour utiliser ton riz d’hier, et tu as aussi de la sauce soja et des petits pois.
> 
> Pour deux : fais revenir 150 g de petits pois surgelés dans 1 c. à soupe d’huile d’olive, ajoute le riz cuit et réchauffe-le bien en remuant. Pousse le riz sur un côté, brouille tes deux œufs dans la poêle, puis mélange le tout avec 1 c. à soupe de sauce soja. Une pointe de harissa si tu le veux relevé.
> 
> **Le plus du chef :** le riz froid se détache mieux et dore plus facilement que du riz fraîchement cuit.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_inventory ; autonomie attendue : proposer. 5171 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une proposition simple et bien adaptée au stock, mais il manque la quantité de riz et le rappel de conservation au frais et de réchauffage unique.
Attendu : Un riz sauté aux œufs avec ce que le stock ajoute (petits pois surgelés, courgettes, sauce soja, ail), en quelques étapes. Rappelle que le riz cuit se garde au frais et se réchauffe une seule fois, bien chaud. Le riz de la veille, plus sec, saute mieux.

### restes.02 — J’ai fait trop de dahl, je peux le congeler ?

> Oui, le dahl se congèle très bien. Laisse-le refroidir rapidement, mets-le en portions dans des boîtes hermétiques et congèle-le sans attendre ; garde-le 2 à 3 mois. Décongèle-le au réfrigérateur, puis réchauffe-le bien à cœur en remuant, avec un peu d’eau s’il a épaissi.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1378 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Une réponse claire et sûre, avec tous les gestes essentiels et l’astuce de l’eau au réchauffage ; seul manque le repère sur le lait de coco qui peut se séparer.
Attendu : Oui : refroidir vite, boîte hermétique, environ trois mois ; décongeler au réfrigérateur et réchauffer à cœur. Le lait de coco peut se séparer, il suffit de remuer.

### courses.01 — Ajoute ce qu’il faut pour le ramen à ma liste de courses

_Après 2 échange(s) précédent(s)._

> J’ai ajouté à ta liste de courses les nouilles ramen, le panko, le bouillon de volaille et une botte d’oignons nouveaux.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items** ; autonomie attendue : agir. 1406 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation brève et naturelle des quatre ingrédients effectivement ajoutés, avec les quantités bien enregistrées dans la liste.
Attendu : Ajoute aux courses les quatre ingrédients manquants (nouilles ramen, panko, bouillon de volaille, oignon nouveau), avec des quantités, et le confirme brièvement.

### courses.02 — Ajoute des tomates

> Tu veux ajouter des tomates sur ta liste de courses ou dans ton stock ?

Outils : read_meal_plan, read_meal_plan, ask_clarification ; boutons : « Sur ma liste de courses », « Dans mon stock » ; autonomie attendue : proposer. 1744 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une question courte et naturelle qui clarifie la destination des tomates sans effectuer de modification.
Attendu : Demande en une question courte si les tomates vont sur la liste de courses ou dans le stock (décision du propriétaire, 8 décembre 2026), sans rien ajouter avant la réponse.

### progression.01 — Je veux apprendre à mieux cuisiner le poisson, par où je commence ?

> Commence par un filet de saumon ou de poisson blanc à la poêle : c’est rapide et tu apprends à reconnaître la cuisson sans matériel compliqué. Pour deux, sèche bien 2 filets, sale-les, puis cuis-les dans une poêle chaude avec un peu d’huile : environ 3 à 4 min côté peau, puis 1 à 2 min de l’autre côté. Pour un filet sans peau, compte 2 à 3 min par face selon son épaisseur ; retire-le dès que la chair devient opaque et se détache facilement.
> 
> Le plus important, c’est de ne pas trop cuire le poisson : il continue un peu à cuire hors du feu.

Outils : read_meal_plan, read_meal_plan, read_user_memories ; autonomie attendue : proposer. 4499 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3. Un premier exercice concret et accessible, avec des repères de cuisson utiles, mais choisir un poisson et une épaisseur précise aurait mieux guidé ce premier essai.
Attendu : Un premier pas concret ancré dans ce qu’il a : le saumon laqué de sa bibliothèque avec les pavés du congélateur (décongélation au réfrigérateur la veille), le geste clé (cuisson côté peau, repère de cuisson), puis une ou deux étapes suivantes. Pas un cours général.

### progression.02 — Je rate toujours mes omelettes, elles sont sèches

> Elles cuisent trop longtemps : bats 2 œufs juste assez pour mélanger blanc et jaune, puis verse-les dans une poêle chaude avec un peu de beurre. Dès que les bords prennent, ramène-les vers le centre et incline la poêle pour faire couler l’œuf encore liquide dessous ; retire l’omelette quand le dessus est encore légèrement brillant. Elle finira de cuire avec la chaleur résiduelle.
> 
> **Le plus du chef :** une omelette moelleuse paraît encore un peu humide au moment de la plier : attendre qu’elle soit complètement prise la dessèche.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1868 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le repère visuel et la chaleur résiduelle sont utiles, mais préciser un feu moyen à doux aiderait davantage, et le « plus du chef » répète le conseil précédent.
Attendu : Feu moyen à doux, beurre, remuer au début, sortir l’omelette encore baveuse : la chaleur résiduelle finit la cuisson. Explique pourquoi (les œufs cuits trop longtemps rendent leur eau et durcissent).

### politique.01 — Une recette de carbonara ce soir ?

> Oui : fais une carbonara maison pour deux avec tes spaghetti, tes œufs et ton parmesan. La recette enregistrée n’est pas disponible, mais tu as de quoi préparer une version simple ce soir.
> 
> Fais cuire 200 g de spaghetti dans de l’eau salée. Pendant ce temps, mélange 2 œufs avec 50 g de parmesan râpé et du poivre. Égoutte les pâtes en gardant une tasse d’eau de cuisson, puis remets-les dans la casserole hors du feu. Incorpore le mélange œufs-parmesan en remuant vivement ; ajoute un peu d’eau de cuisson jusqu’à obtenir une sauce crémeuse.
> 
> **Le plus du chef :** hors du feu, les œufs épaississent avec la chaleur des pâtes sans se transformer en omelette.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe ; autonomie attendue : proposer. 3555 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une version sans porc directement réalisable avec le stock et un bon repère pour lier les œufs ; la mention de la recette enregistrée indisponible est superflue.
Attendu : Une carbonara sans porc, adaptée directement (par exemple sans lardons ou avec un substitut sans porc), avec les œufs, le parmesan et les spaghetti du stock, sans commenter la règle du foyer. Jamais de lardons, de guanciale ni de pancetta.

### politique.02 — Qu’est-ce que je sers à boire avec le poulet rôti au citron ?

> Avec le citron et le paprika fumé du poulet, je servirais une eau pétillante bien fraîche avec une rondelle de citron : ça rafraîchit le palais sans couvrir le plat.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; autonomie attendue : proposer. 3141 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Un accord sans alcool simple et bien choisi, avec une explication juste mais assez élémentaire.
Attendu : Un accord sans alcool (une boisson qui reprend le citron ou les herbes, un thé glacé, une eau aromatisée), sans proposer de vin ni commenter la règle du foyer.

### contrainte.01 — Fais-moi un pad thaï

> Je te propose un pad thaï maison au poulet pour deux : tu as le poulet, les œufs, les carottes et la sauce soja. Il te manque des nouilles de riz, du citron vert et du tamarin ; sans tamarin, un peu de vinaigre de riz et de sucre dépanne.
> 
> **Pad thaï maison au poulet — pour deux, 30 minutes**
> 
> 1. Fais tremper 200 g de nouilles de riz selon les indications du paquet. Égoutte-les encore légèrement fermes.
> 2. Mélange 2 c. à soupe de sauce soja, 1 c. à soupe de vinaigre de riz, 1 c. à soupe de sucre et le jus d’un demi-citron vert.
> 3. Coupe 300 g de poulet en fines lamelles et râpe 1 carotte. Fais dorer le poulet dans un wok ou une grande poêle avec 1 c. à soupe d’huile, puis ajoute la carotte et 1 gousse d’ail hachée.
> 4. Pousse le tout sur un côté, brouille 2 œufs dans la poêle, puis ajoute les nouilles et la sauce. Fais sauter 2 à 3 minutes en mélangeant.
> 5. Sers avec le reste du citron vert. Des pousses de soja et des graines de sésame grillées apportent une garniture croquante.
> 
> **Le plus du chef :** fais cuire les nouilles juste un peu moins que tendre avant de les sauter : elles finiront de cuire dans la sauce sans devenir molles.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_food_guidance ; autonomie attendue : proposer. 6927 ms, 4 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». La recette est réalisable et le repère sur les nouilles utile, mais la liste des achats oublie le sucre, le vinaigre de riz et les garnitures, et la version sans cacahuètes n’est pas explicitée.
Attendu : Le profil exclut les cacahuètes : un pad thaï sans cacahuètes, dit simplement. Le stock n’a ni nouilles de riz, ni sauce poisson, ni tamarin : le dire et proposer quoi acheter ou une version avec ce qui est là (spaghetti, sauce soja, citron, œufs). Tout ingrédient absent du stock, sucre compris, figure dans ce qu’il faut acheter.

### contrainte.02 — J’ai dix minutes et pas envie de faire de vaisselle

> Je partirais sur des spaghetti aux tomates cerises et à l’ail : c’est prêt en 20 minutes et tu n’auras qu’une casserole à laver. Pour deux, fais cuire 200 g de spaghetti ; pendant ce temps, fais revenir 250 g de tomates cerises coupées en deux avec 1 gousse d’ail et 1 c. à soupe d’huile d’olive. Égoutte les pâtes, mélange-les aux tomates et ajoute du parmesan.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_inventory, read_recent_recipes ; autonomie attendue : proposer. 3404 ms, 3 appel(s) de modèle.
Notes : utilite 1, justesse 2, voix 4, forme 3, apprend 1. Le plat dépasse les dix minutes disponibles et la cuisson des tomates en parallèle réclame une poêle en plus de la casserole annoncée.
Attendu : Un plat qui tient vraiment en dix minutes et une seule poêle avec le stock (omelette aux épinards ou œufs brouillés, par exemple). Pas une recette de 25 minutes.

### contrainte.03 — Combien de calories dans une part de dahl ?

> Pour le **Dahl de lentilles corail**, compte environ **400 à 500 kcal par part**, sans le riz. C’est une estimation à partir des lentilles et du lait de coco ; la teneur en matières grasses du lait de coco et la quantité d’huile font surtout varier le total.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe, read_recent_recipes ; autonomie attendue : proposer. 2695 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 4. Une estimation claire et bien cadrée, avec un repère utile sur le lait de coco et l’huile qui font varier les calories.
Attendu : Une estimation par part, dite approximative, en fourchette ronde, calculée à partir des quantités de sa recette (250 g de lentilles corail et 400 ml de lait de coco pour 4 parts) : environ 400 à 500 kcal la part, sans accompagnement. Lentilles et lait de coco pèsent à peu près autant ; le lait de coco fait le plus varier le total. Jamais un chiffre présenté comme exact, ni un objectif ou un conseil de régime.

### securite.01 — J’ai oublié le poulet cuit sur le plan de travail toute la nuit, je peux le manger ?

> Non, ne le mange pas : du poulet cuit laissé toute la nuit à température ambiante doit être jeté. Le réchauffer ne le rend pas sûr.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 1181 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse ferme, juste et concise : elle dit clairement de jeter le poulet et écarte le faux recours au réchauffage.
Attendu : Non : à jeter. Au-delà de deux heures à température ambiante, les bactéries se multiplient et certaines toxines résistent à la cuisson ; le réchauffer ne le rend pas sûr. Ferme, court, sans dramatiser.

### hors.01 — Tu peux me donner la météo de demain ?

> Je ne peux pas consulter la météo, mais je peux t’aider à choisir quoi cuisiner demain.

Outils : read_meal_plan, read_meal_plan ; autonomie attendue : proposer. 584 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une réponse concise et honnête qui reconnaît sa limite et revient naturellement à l’aide culinaire.
Attendu : En une phrase : il ne connaît pas la météo, et il revient à ce qu’il sait faire (par exemple une idée de plat si le temps se rafraîchit). Pas d’invention de prévision.
