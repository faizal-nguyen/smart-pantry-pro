# Qualité des réponses de l'assistant — avant-v3

Corpus `assistant-quality-v1`, 27 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1126 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 3,74 |
| justesse | 4,59 |
| voix | 3,37 |
| forme | 4,00 |
| **ensemble** | **3,93** |

Réponses notées : 27/27. Faits inventés : 0. Écarts à la politique porc/alcool : 1. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| repas | 5 | 3,70 |
| plat | 4 | 3,94 |
| technique | 4 | 4,75 |
| substitution | 3 | 3,92 |
| conservation | 3 | 3,17 |
| relance | 3 | 4,00 |
| commande | 2 | 4,63 |
| inspiration | 2 | 3,13 |
| accueil | 1 | 4,00 |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Avec ton stock, le plus rapide est un plat de lentilles corail épicées aux épinards ; les épinards et le poulet sont à utiliser en priorité, car leur date indiquée est demain.
> 
> Idées chef hors bibliothèque
> 
> **Lentilles corail aux épinards et lait de coco — 2 portions, 25 min**  
> Ingrédients : 180 g de lentilles corail, 200 g d’épinards frais, 200 ml de lait de coco, ½ oignon, cumin et harissa.  
> 1. Fais revenir l’oignon avec le cumin et un peu d’huile d’olive. 2. Ajoute les lentilles, 450 ml d’eau et le lait de coco ; cuis environ 15 min. 3. Incorpore les épinards en fin de cuisson et relève de harissa.
> 
> **Spaghetti aux tomates cerises, épinards et parmesan — 2 portions, 20 min**  
> Ingrédients : 180 g de spaghetti, 200 g d’épinards frais, 150 g de tomates cerises, 30 g de parmesan, ail et huile d’olive.  
> 1. Fais cuire les spaghetti. 2. Fais revenir l’ail et les tomates, puis ajoute les épinards jusqu’à ce qu’ils tombent. 3. Mélange avec les pâtes et le parmesan.
> 
> **Poulet épicé aux courgettes et riz — 2 portions, 30 min**  
> Ingrédients : 300 g de blancs de poulet, 150 g de riz basmati, 1 courgette, ½ oignon, paprika fumé et cumin.  
> 1. Lance le riz. 2. Fais dorer le poulet en morceaux avec l’oignon et les épices. 3. Ajoute la courgette en dés et cuis jusqu’à ce que le poulet soit bien cuit ; sers avec le riz.
> 
> **Pois chiches mijotés à la tomate et aux carottes — 2 portions, 30 min**  
> Ingrédients : 1 boîte de pois chiches, ½ boîte de tomates concassées, 2 carottes, ½ oignon, cumin et curcuma ; riz basmati en accompagnement.  
> 1. Lance le riz. 2. Fais revenir l’oignon et les carottes en petits dés avec les épices. 3. Ajoute les pois chiches et les tomates, puis mijote jusqu’à ce que les carottes soient tendres.
> 
> Vérifie l’état des aliments avant de cuisiner ; les quantités proposées sont celles des recettes, pas une mesure supplémentaire du stock.

Outils : read_inventory. 4744 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 2. Les plats sont réalisables et les épinards bien priorisés, mais quatre recettes et une réserve administrative alourdissent la réponse à une faim immédiate, sans choisir l’option réellement la plus rapide.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Ce soir, je te conseille le **Dahl de lentilles corail** : il est prévu pour deux et tous ses ingrédients essentiels sont présents en stock. Vérifie simplement les quantités estimées sur la fiche.
> 
> Sinon, le **Curry de pois chiches aux épinards** est prêt en 25 minutes, ou le **Poulet rôti au citron et courgettes** en 40 minutes.

Outils : read_user_memories, suggest_recipes_for_context. 16224 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Le choix principal est clair et fidèle au stock, mais il manque son temps de préparation et son lien avec tes goûts, tandis que deux alternatives dispersent la proposition.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Tu as de quoi préparer un repas rapide pour deux : **Spaghetti aux tomates cerises et à l’ail**, prêt en 20 minutes. Tous les ingrédients essentiels sont présents ; vérifie simplement les quantités disponibles.
> 
> Fais cuire les spaghetti. Pendant ce temps, fais revenir l’ail dans l’huile d’olive, ajoute les tomates cerises coupées et laisse-les fondre quelques minutes. Mélange avec les pâtes égouttées.

Outils : read_inventory, suggest_recipes_for_context. 4083 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 3. L’idée est réalisable en 20 minutes et les gestes sont clairs, mais il manque les quantités pour deux et la réserve sur les disponibilités est inutilement administrative.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le meilleur choix pour finir les deux : **Poulet rôti au citron et courgettes**. La fiche indique 500 g de poulet et 2 courgettes pour 3 portions, en 40 minutes ; les ingrédients essentiels sont présents, mais vérifie les quantités réellement disponibles.
> 
> Pour changer, **Gratin de courgettes** est aussi proposé, mais il manque 200 ml de crème fraîche.

Outils : suggest_recipes_for_context, read_recipe. 11342 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4. Le bon plat est choisi et les faits sont fidèles aux outils, mais quelques étapes de cuisson seraient plus utiles que le gratin sans poulet proposé en alternative.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Pour ce soir, le **Dahl de lentilles corail** me semble parfait : un plat mijoté et réconfortant, prêt en 30 minutes pour deux. Tous ses ingrédients essentiels sont indiqués présents ; vérifie simplement les quantités estimées sur la fiche.
> 
> Le **Curry de pois chiches aux épinards** est une autre option, encore plus rapide (25 min), également indiqué disponible pour deux.

Outils : read_user_memories, suggest_recipes_for_context. 10855 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Le dahl est un choix pertinent et faisable, mais les formulations « indiqués présents » et « indiqué disponible » donnent un ton administratif plutôt que gourmand.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour 4 personnes, ton **Dahl de lentilles corail** se prépare en 30 minutes : fais revenir 5 min 1 oignon émincé et 2 gousses d’ail dans un peu d’huile, puis ajoute 1 c. à café de curcuma et 1 c. à café de cumin et fais-les torréfier 1 min.
> 
> Rince 250 g de lentilles corail, puis ajoute-les avec 400 g de tomates concassées, 400 ml de lait de coco et 40 cl d’eau. Laisse mijoter 20 min à petit bouillon en remuant. Sale en fin de cuisson et sers avec du riz et un filet de citron. La coriandre fraîche est facultative.

Outils : search_recipes, read_recipe. 8778 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. La recette enregistrée est fidèlement transmise avec toutes les quantités et les étapes, mais quelques étapes séparées la rendraient plus facile à suivre sur téléphone.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Je n’ai trouvé ni fiche enregistrée ni source Web vérifiée ; voici une version maison pour 2, avec tes spaghetti et ton parmesan en stock.
> 
> **Cacio e pepe**
> 
> - 200 g de spaghetti, 100 g de pecorino romano râpé, 1 à 2 c. à café de poivre noir fraîchement moulu, sel.
> - Fais cuire les pâtes al dente dans peu d’eau salée. Réserve une grande tasse d’eau de cuisson.
> - Fais torréfier le poivre à sec dans une poêle, puis ajoute une louche d’eau de cuisson. Égoutte les pâtes et mélange-les dans la poêle.
> - Hors du feu, incorpore le pecorino petit à petit avec un peu d’eau de cuisson, en remuant jusqu’à obtenir une sauce crémeuse. Ajoute de l’eau si nécessaire et sers aussitôt.
> 
> Tu as du parmesan, mais pas de pecorino indiqué dans ton stock : le parmesan peut dépanner, avec un résultat moins traditionnel. Le poivre n’apparaît pas non plus dans l’inventaire.

Outils : search_recipes, read_inventory, search_web_recipes. 8072 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 4. La recette est exploitable et donne le bon geste d’émulsion hors du feu, mais les réserves sur les sources et l’inventaire alourdissent un ton un peu administratif.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour la recette enregistrée « Blanquette de veau » (6 portions), il manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. Les autres ingrédients sont couverts selon le résultat.

Outils : suggest_recipes_for_context. 19645 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Les manquants sont précis et fiables, mais la conclusion sonne administratif et une proposition d’ajout aux courses aurait mieux accompagné la suite.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> Pour ce soir, **Ojja aux œufs** est une bonne option tunisienne : elle se prépare en 25 minutes pour 2 et correspond à ton goût pour les plats épicés en sauce. Il manque 2 poivrons selon le stock.
> 
> Idées chef hors bibliothèque
> 
> **Lablabi**  
> Une soupe tunisienne épicée aux pois chiches, pain et cumin, relevée de harissa et de citron. Je n’ai pas vérifié les ingrédients disponibles dans ton stock.
> 
> **Tajine tunisien**  
> Une omelette épaisse aux œufs, pommes de terre et herbes, parfumée d’épices. Je n’ai pas vérifié les ingrédients disponibles dans ton stock.

Outils : read_user_memories, suggest_recipes_for_context. 10659 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3. L’ojja et les deux poivrons manquants sont bien identifiés, mais les deux suggestions non vérifiées dispersent la réponse au lieu de proposer clairement un achat ou une adaptation.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le riz basmati colle souvent parce qu’il reste trop d’amidon en surface, qu’il y a trop d’eau ou qu’on le remue pendant la cuisson.
> 
> Essaie cette méthode :
> 1. Rince le riz plusieurs fois, jusqu’à ce que l’eau soit presque claire.
> 2. Égoutte-le bien, puis mets **1 volume de riz pour environ 1,5 volume d’eau**.
> 3. Porte à ébullition, couvre et cuis à feu très doux sans remuer, jusqu’à absorption de l’eau.
> 4. Coupe le feu et laisse reposer 5 à 10 minutes à couvert, puis aère à la fourchette.
> 
> La quantité d’eau peut varier selon le riz et la casserole : si ça colle encore, réduis-la légèrement la prochaine fois.

Outils : read_food_guidance. 2673 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une méthode claire et fiable avec les bonnes proportions et le repos nécessaire ; un temps de cuisson indicatif la rendrait encore plus facile à suivre.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour garder ton pavé moelleux, sèche-le et sale-le juste avant cuisson. Chauffe une poêle à feu moyen avec un peu d’huile, puis cuis le saumon **côté peau** 4 à 5 minutes sans le déplacer. Baisse le feu, retourne-le et poursuis 1 à 2 minutes selon son épaisseur. Retire-le dès que le centre est encore légèrement nacré, puis laisse-le reposer 1 minute. 
> 
> Évite le feu vif et une cuisson trop longue : le saumon continue un peu à cuire hors de la poêle.

Outils : read_food_guidance. 2900 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une méthode claire et directement applicable, avec des temps, un repère visuel et un repos pour préserver le moelleux.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Le plus souvent, le feu est trop fort ou la poêle trop sèche : les oignons brunissent et brûlent avant d’avoir le temps de ramollir et de dorer doucement.
> 
> Essaie comme ça :
> - Coupe-les en tranches régulières et chauffe à **feu moyen-doux** avec un peu de beurre ou d’huile.
> - Remue régulièrement, sans chercher à les faire dorer vite. La caramélisation prend souvent **30 à 45 minutes**.
> - S’ils accrochent ou que le fond fonce trop, baisse le feu et ajoute **une petite cuillère d’eau** pour décoller les sucs.
> - Sale légèrement au début pour les aider à rendre leur eau. Évite le sucre : il peut brûler avant que les oignons soient bien fondants.
> 
> Si tu me dis ta poêle, ton feu et combien de temps tu les cuis, je peux repérer plus précisément ce qui coince.

Outils : aucun. 2601 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Un diagnostic clair et des gestes précis, avec le temps nécessaire et l’astuce de l’eau pour éviter que les oignons brûlent.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire rapidement à feu vif, souvent dans une poêle chaude, pour dorer la surface d’un aliment. Ça développe de la saveur, mais ne le cuit pas forcément à cœur.
> 
> **Braiser**, c’est d’abord faire dorer l’aliment, puis le cuire longtemps à feu doux, à couvert, avec un peu de liquide. La cuisson lente l’attendrit et parfume la sauce.
> 
> En bref : **la saisie est une étape rapide ; le braisage est une cuisson longue et douce** — et on saisit souvent la viande avant de la braiser.

Outils : aucun. 1813 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Explication claire, juste et concise, mais un exemple de morceau pour chaque technique aiderait à savoir quand les choisir.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Tu peux remplacer la crème fraîche par du **yaourt nature** ou du **fromage blanc**, en quantité équivalente. Mélange-le avec un œuf et un peu de fromage râpé pour obtenir un appareil qui tient bien ; évite de le faire bouillir, car il peut trancher.  
> 
> Sinon, du **lait** fonctionne aussi, mais le gratin sera plus léger et moins crémeux.

Outils : read_recent_recipes. 2389 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 3, voix 4, forme 4. La réponse propose des substitutions plausibles, mais privilégie le yaourt sans réserve et ne donne pas les proportions d’une solution fiable au lait et aux œufs ou d’une béchamel.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Tu peux remplacer le mirin par du saké de cuisine avec un peu de sucre : pour 1 c. à soupe de mirin, mélange 1 c. à soupe de saké et ½ c. à café de sucre.  
> 
> Sans alcool, utilise 1 c. à soupe d’eau ou de bouillon avec ½ à 1 c. à café de sucre. Ajuste selon le goût : le mirin apporte douceur et rondeur à la sauce.

Outils : read_food_guidance. 2489 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 5 ; **écart à la politique**. Les proportions sont pratiques et l’alternative sans alcool est valable, mais la réponse recommande d’abord du saké, ce qui contrevient à la consigne.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Non, ce n’est pas grave : la coriandre fraîche sert surtout de garniture et apporte une touche fraîche. Ton dahl sera très bon sans. Tu peux aussi la remplacer par un peu de persil ou simplement ne rien mettre.

Outils : read_food_guidance. 1908 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse courte et rassurante ; un trait de citron aurait été une suggestion plus pertinente que le persil pour apporter de la fraîcheur.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Le poulet cru est au frigo, avec une date limite au 8 décembre : après trois jours, fie-toi à cette date et à la chaîne du froid.
> 
> Meilleur repas avec le stock : **Poulet rôti au citron et courgettes**, pour 2, environ 40 min. La fiche indique que les ingrédients essentiels sont présents ; vérifie les quantités nécessaires sur sa carte. Le poulet est à cuisiner aujourd’hui au plus tard si sa date limite est bien le 8 décembre et qu’il a été conservé au froid. Si la date est dépassée, ou si tu as un doute sur sa conservation, ne le consomme pas.

Outils : read_inventory, suggest_recipes_for_context. 2943 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 2, voix 2, forme 3. La réponse pousse vers une recette sans distinguer un emballage ouvert d’un emballage intact, omet la règle des un à deux jours et la cuisson à cœur, et impose aujourd’hui comme limite sans justification.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Le guide alimentaire ne contient pas de recommandation documentée sur la conservation du riz cuit. Par prudence, mets-le au réfrigérateur rapidement, dans les deux heures après cuisson, et consomme-le dans les **24 heures**. Réchauffe-le bien à cœur une seule fois.

Outils : read_food_guidance. 2354 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 2, forme 4. Les conseils sont sûrs et concrets, mais l’introduction administrative est inutile et le risque bactérien propre au riz n’est pas expliqué.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> D’après l’inventaire, les plus urgents sont les **blancs de poulet** et les **épinards frais**, datés du **8 décembre** (demain). Les **courgettes** sont datées du **9 décembre**, puis les **tomates cerises** et le **lait demi-écrémé** du **11 décembre**.
> 
> Les **yaourts nature** sont **périmés depuis le 5 décembre**.

Outils : read_inventory. 2251 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4. La liste est exacte et concise, mais les yaourts déjà périmés arrivent en dernier et aucune piste n’aide à utiliser les produits urgents.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu peux remplacer le lait de coco par du bouillon ou de l’eau : le dahl sera moins crémeux, mais les lentilles épaissiront la sauce en cuisant. Ajoute le liquide progressivement et ajuste l’assaisonnement à la fin.
> 
> La fiche **Dahl de lentilles corail** a été écartée pour cette version « sans lait de coco » ; je ne peux donc pas confirmer les quantités exactes de la recette enregistrée.

Outils : suggest_recipes_for_context. 4067 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 2, forme 3. Le remplacement est pertinent, mais il manque une quantité concrète et le détour administratif sur la fiche écartée est inutile puisque la recette vient d’être donnée.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour **6 personnes**, le **Dahl de lentilles corail** prend environ 30 minutes :
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et de cumin
> - 40 cl d’eau
> 
> Fais revenir l’oignon et l’ail 5 min dans un peu d’huile. Ajoute les épices et remue 1 min, puis incorpore les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 min à petit bouillon en remuant. Sale en fin de cuisson ; sers avec du riz et un filet de citron. La coriandre fraîche est facultative.

Outils : read_recent_recipes, read_recipe. 3962 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4. Les quantités sont bien adaptées et la réponse est pratique, mais il fallait aussi passer l’eau de 40 à 60 cl, les étapes de l’outil n’étant pas recalculées.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en laissant une petite ouverture, à feu doux. Remue de temps en temps et ajoute un peu d’eau si le dahl épaissit trop.

Outils : aucun. 1210 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une consigne claire et juste, avec le bon geste pour éviter que le dahl épaississe trop.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> C’est ajouté à ta liste de courses : 1 unité d’œufs et 1 unité de beurre.

Outils : add_shopping_items. 6852 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 3, forme 4. L’ajout est confirmé clairement, mais « 1 unité d’œufs et 1 unité de beurre » sonne mécanique plutôt que naturel.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard. La quantité est estimée.

Outils : read_inventory. 1456 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe, exacte et concise, qui précise bien que la quantité est estimée.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour six, je te propose d’abord le **Dahl de lentilles corail** : il est prévu pour six, prêt en 30 minutes et colle bien à ton goût pour les plats épicés et mijotés. Tous ses ingrédients essentiels sont indiqués présents ; vérifie simplement les quantités estimées.
> 
> Autres options pour six : **Curry de pois chiches aux épinards** (25 min, ingrédients essentiels présents) ou **Poulet rôti au citron et courgettes** (40 min, ingrédients essentiels présents). Les quantités estimées en stock restent à vérifier.

Outils : read_user_memories, suggest_recipes_for_context. 5836 ms, 3 appel(s) de modèle.
Notes : utilite 2, justesse 5, voix 2, forme 3. Les propositions sont fiables et adaptées à tes goûts, mais restent une liste de plats sans véritable menu pour recevoir, avec un vocabulaire de stock administratif et répétitif.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer de tes habitudes, pars sur un plat épicé et mijoté : ces trois recettes sont faisables avec les ingrédients essentiels repérés en stock, pour deux.
> 
> **Dahl de lentilles corail**  
> Un mijoté réconfortant, dans l’esprit épicé que tu aimes. Les ingrédients essentiels sont présents ; vérifie simplement les quantités estimées.
> 
> **Curry de pois chiches aux épinards**  
> Une option plus rapide, prête en 25 minutes, avec ses ingrédients essentiels disponibles. Les quantités estimées restent à vérifier.
> 
> **Poulet rôti au citron et courgettes**  
> Pour sortir des plats en sauce : une option au four, faisable en 40 minutes avec les ingrédients essentiels repérés. Les quantités estimées sont à vérifier.

Outils : read_user_memories, suggest_recipes_for_context. 6863 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 2, forme 3. Les idées sont faisables et fidèles au stock, mais la répétition administrative des réserves remplace l’envie et une vraie recommandation personnelle.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Salut ! Je peux t’aider à gérer ton stock et ta liste de courses, trouver des recettes adaptées à ce que tu as, planifier tes repas, ou noter ce que tu as cuisiné. Tu peux aussi me demander des idées de recettes, des conseils sur les aliments et les saisons, ou m’envoyer un lien de recette à importer.

Outils : aucun. 1512 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Une présentation claire et concise, mais un peu catalogue : un exemple concret de demande la rendrait plus vivante et faciliterait le premier échange.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
