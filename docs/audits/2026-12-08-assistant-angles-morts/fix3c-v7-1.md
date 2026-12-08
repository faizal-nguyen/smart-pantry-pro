# Qualité des réponses de l'assistant — fix3c-v7-1

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2068 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,14 |
| justesse | 4,55 |
| voix | 4,00 |
| forme | 4,52 |
| **ensemble** (quatre critères) | **4,30** |
| apprend (réponses culinaires) | 2,44 |

Lignes « Le plus du chef » : 9 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 29/29. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,20 | 1,60 |
| plat | 5 | 4,40 | 2,20 |
| technique | 4 | 4,56 | 3,50 |
| substitution | 3 | 4,17 | 2,67 |
| conservation | 3 | 4,25 | 3,00 |
| relance | 3 | 4,33 | 3,00 |
| commande | 2 | 5,00 | — |
| inspiration | 2 | 3,38 | 1,00 |
| semaine | 1 | 3,75 | 3,00 |
| accueil | 1 | 4,75 | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et au parmesan — pour deux**  
> 15 minutes. Fais cuire 200 g de spaghetti. Pendant ce temps, fais tomber 200 g d’épinards avec 1 c. à soupe d’huile d’olive et 1 gousse d’ail hachée, puis ajoute une petite louche d’eau de cuisson et 50 g de parmesan râpé. Mélange avec les pâtes.
> 
> **Riz sauté aux œufs et aux petits pois**  
> 20 minutes, avec du riz déjà cuit ; sinon, compte le temps de cuisson du riz. Fais revenir 300 g de riz cuit avec 150 g de petits pois surgelés, puis ajoute 2 œufs battus et un trait de sauce soja.
> 
> **Pois chiches épicés à la tomate et au lait de coco**  
> 25 minutes. Fais mijoter une boîte de pois chiches égouttés avec une boîte de tomates concassées, 200 ml de lait de coco, 1 c. à café de cumin et un peu de harissa ; sers avec du riz basmati.
> 
> Les épinards frais sont à consommer d’ici demain.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2749 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 2. Le choix des spaghetti est rapide et bien adapté au stock, mais les deux autres propositions et le rappel final allongent inutilement la réponse, sans véritable repère culinaire à retenir.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : il mijote en 30 minutes, et tous ses ingrédients essentiels sont dans ton stock. Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2743 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 1. Un choix clair et concis, appuyé sur le stock, mais les 30 minutes annoncées correspondent à la durée totale de la recette, pas nécessairement au mijotage.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont parfaits en 20 minutes : la recette est pour deux et ses ingrédients essentiels sont dans ton stock.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir l’ail dans un peu d’huile d’olive, ajoute les tomates cerises coupées en deux et laisse-les fondre quelques minutes. Mélange avec les pâtes égouttées.
> 
> **Le plus du chef :** garde une petite louche d’eau de cuisson pour lier les pâtes à la sauce.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2250 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une idée réalisable en 20 minutes et un bon conseil pour lier la sauce, mais les quantités pour deux et quelques repères de cuisson manquent.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est pile ce qu’il te faut pour finir les deux : la recette est faisable avec ce que tu as et prend 40 minutes. Elle est prévue pour trois ; vérifie juste que tu as assez de poulet et de courgettes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, find_recipes_using_ingredient. 2932 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Une proposition pertinente, concise et fidèle aux outils, mais sans repère culinaire réutilisable pour aider à réussir le plat.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je partirais sur le **Dahl de lentilles corail** : bien chaud, mijoté et épicé, parfait quand il fait froid. Il se prépare en 30 minutes et les ingrédients essentiels sont dans ton stock ; la recette est pour quatre, donc tu auras des restes pour deux.
> 
> Autre option, plus rapide : **Curry de pois chiches aux épinards**, prêt en 25 minutes et lui aussi réconfortant.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3181 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 1. Le dahl est un choix pertinent et clairement conseillé, mais les restes pour deux supposent sans raison la taille du foyer, et aucun repère culinaire n’est transmis.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl de lentilles corail est prêt en 30 minutes : crémeux grâce au lait de coco, avec le cumin et le curcuma pour le parfumer.
> 
> 1. Rince 125 g de lentilles corail. Émince ½ oignon et hache 1 gousse d’ail.
> 2. Fais revenir l’oignon et l’ail 5 minutes dans un peu d’huile. Ajoute ½ c. à café de curcuma et ½ c. à café de cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, 200 g de tomates concassées, 200 ml de lait de coco et 40 cl d’eau. Laisse mijoter à petit bouillon 20 minutes en remuant.
> 4. Sale en fin de cuisson. Sers avec du riz et un filet de citron ; ajoute de la coriandre fraîche si tu en as.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 3253 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». La recette enregistrée est restituée clairement avec portions et quantités, et le conseil sur les épices est utile malgré l’intitulé un peu convenu « Le plus du chef ».
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> La cacio e pepe est parfaite avec tes spaghetti et ton parmesan : voici une version maison pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de pecorino romano finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> - Sel
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une casserole d’eau peu salée. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec dans une grande poêle, à feu doux, pendant 1 minute. Ajoute une petite louche d’eau de cuisson.
> 3. Verse les spaghetti dans la poêle et mélange 1 minute.
> 4. Hors du feu, ajoute le pecorino petit à petit en remuant vivement. Verse l’eau de cuisson par petites quantités jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes. Sers aussitôt.
> 
> Il te faut du pecorino romano : tu as du parmesan, qui donnera une version plus douce et moins salée. **Le plus du chef :** ajoute le fromage hors du feu pour éviter qu’il ne fonde en paquets.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe. 3824 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Recette claire avec le bon geste hors du feu, mais l’annonce au parmesan puis « il te faut du pecorino » brouillent inutilement le choix du fromage.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour la **Blanquette de veau**, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. Le reste des ingrédients de la recette est dans ton stock.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3158 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Réponse nette et exacte sur les manquants, mais elle gagnerait à nommer les ingrédients déjà disponibles et à proposer l’ajout aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> Pour ce soir, je te conseille l’**Ojja aux œufs** : c’est tunisien, épicé et prêt en 25 minutes. La recette est pour deux ; il te manque 2 poivrons.
> 
> Fais revenir les poivrons en lanières avec 2 gousses d’ail. Ajoute 400 g de tomates concassées, 1 c. à café de harissa et ½ c. à café de cumin, puis laisse réduire 10 minutes. Casse 4 œufs dans la sauce, couvre et cuis 4 minutes.
> 
> **Le plus du chef :** laisse la sauce réduire avant d’ajouter les œufs : elle sera plus concentrée et les œufs garderont leur texture.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 2984 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et fidèle à la recette, avec les poivrons manquants clairement signalés ; le conseil sur la réduction est utile, mais son effet sur la texture des œufs reste vague.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, je te propose **Chicken Katsu Ramen** : un ramen bien réconfortant, avec du poulet croustillant, prêt en 30 minutes pour deux.
> 
> Il te faudra acheter 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux. La recette utilise aussi 300 g de blancs de poulet, 3 œufs, 30 g de farine et 3 c. à soupe de sauce soja.
> 
> Tu veux que je le mette au menu de jeudi soir ?

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 2862 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La proposition est précise et facile à valider pour jeudi, mais elle ne distingue pas explicitement les ingrédients déjà en stock et n'apporte aucun repère culinaire réutilisable.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’excès d’amidon en surface ou trop d’eau. Rince le riz 3 à 4 fois à l’eau froide, jusqu’à ce qu’elle soit presque claire, puis égoutte-le bien. Pour 2 personnes, fais cuire **200 g de basmati avec 300 ml d’eau** : porte à ébullition, couvre, baisse au minimum **10 à 12 min**, puis laisse reposer **10 min hors du feu**, sans soulever le couvercle. Aère enfin à la fourchette.
> 
> **Le plus du chef :** le repos finit d’absorber l’humidité et sépare mieux les grains.

Outils : read_meal_plan, read_meal_plan. 1521 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et fiable avec un repos bien expliqué ; il manque seulement le conseil de ne pas remuer pendant la cuisson, et l’étiquette « Le plus du chef » est un peu artificielle.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé de saumon d’environ 150 g, sèche-le bien et sale-le juste avant cuisson. Chauffe une poêle à feu moyen avec 1 c. à café d’huile, puis cuis-le **côté peau 4 à 5 min** sans le déplacer. Retourne-le et cuis **1 à 2 min** de l’autre côté ; retire-le quand le centre est encore légèrement nacré, puis laisse-le reposer 2 min.
> 
> **Le plus du chef :** une cuisson douce et le repos évitent que les protéines se contractent trop, ce qui chasse l’humidité du poisson.

Outils : read_meal_plan, read_meal_plan. 1636 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Méthode claire et directement applicable, mais l’épaisseur compte davantage que le poids pour le temps de cuisson, et le repos n’empêche pas la contraction des protéines.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Le feu est trop fort, ou la poêle trop sèche : les oignons doivent cuire doucement pour brunir sans brûler. Baisse à feu moyen-doux, ajoute un filet d’huile ou une noix de beurre, remue toutes les 2–3 minutes et compte 30 à 45 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond ; évite de monter le feu pour aller plus vite.
> 
> **Le plus du chef :** une pincée de sel au début aide les oignons à rendre leur eau et à cuire plus régulièrement.

Outils : read_meal_plan, read_meal_plan. 1580 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Des gestes précis et justes pour corriger la cuisson, avec une explication utile du rôle du sel ; seul « Le plus du chef » sonne un peu artificiel.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire rapidement à feu vif pour dorer la surface, souvent avec peu de matière grasse. **Braiser**, c’est d’abord faire dorer, puis cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et la sauce prend du goût.

Outils : read_meal_plan, read_meal_plan. 1110 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. La distinction est claire et concise ; il manque un exemple de morceau pour chaque technique et un repère pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf** pour 3 courgettes, puis ajoute du parmesan râpé. Bats le tout, verse sur les courgettes et enfourne comme prévu ; évite les yaourts, ils sont périmés depuis le 6 décembre.
> 
> **Le plus du chef :** l’œuf aide le lait à prendre au four et donne une texture proche d’un appareil à gratin.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2215 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une substitution simple, bien proportionnée et adaptée au stock ; un conseil pour précuire et égoutter les courgettes aurait mieux garanti un gratin sans excès d’eau.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour 1 c. à soupe de mirin**. Si tu n’as pas de vinaigre de riz, un vinaigre doux convient ; ajoute-le petit à petit pour ne pas rendre la sauce trop acide.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1525 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 3. Réponse claire et pratique, mais remplacer tout le mirin par du vinaigre risque de rendre la sauce trop acide : mieux vaudrait diluer le vinaigre avec de l’eau.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Tu peux simplement la supprimer ; si tu as du persil, quelques feuilles feront une garniture fraîche, mais ce n’est pas indispensable.

Outils : read_meal_plan, read_meal_plan. 1163 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 2. Réponse courte et rassurante, avec une alternative pertinente, mais sans expliquer comment retrouver la fraîcheur apportée par la coriandre.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne le cuisine pas. La volaille crue se garde seulement un à deux jours au frais ; jette-le, même s’il sent normal.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 1757 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 3. Réponse nette et concise, avec un bon rappel sur l’odeur, mais jeter systématiquement après trois jours est trop catégorique sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois.

Outils : read_meal_plan, read_meal_plan. 885 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse courte et sûre, avec de bons repères de conservation, mais une phrase sur le risque bactérien propre au riz expliquerait utilement pourquoi le refroidir vite.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> Les blancs de poulet et les épinards frais sont à utiliser d’ici demain, le 9 décembre. Les courgettes sont à utiliser d’ici le 10, puis les tomates cerises et le lait d’ici le 12. Les yaourts sont périmés depuis le 6 décembre : ne les consomme pas.

Outils : read_meal_plan, read_meal_plan, read_inventory. 4842 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Réponse concise et exacte, mais les yaourts déjà périmés auraient dû apparaître en premier pour mieux hiérarchiser l’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu as du lait demi-écrémé : remplace le lait de coco par **300 ml de lait et 100 ml d’eau**. Le dahl sera moins crémeux, mais les lentilles et les tomates l’épaissiront ; ajoute un peu d’eau en fin de cuisson s’il devient trop épais.
> 
> **Le plus du chef :** laisse mijoter à petit feu et remue souvent : les lentilles corail accrochent facilement quand elles épaississent.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2674 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le remplacement est concret et le repère sur les lentilles utile, mais mieux vaudrait ajouter le lait en fin de cuisson pour éviter qu’il tranche avec les tomates.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour 6, multiplie les quantités par 1,5 : **375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et de cumin, et 60 cl d’eau**. Garde les mêmes étapes ; compte environ 30 minutes.

Outils : read_meal_plan, read_meal_plan, read_recipe. 2123 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3. Les quantités sont correctement recalculées et directement utilisables ; une liste serait plus lisible sur téléphone que ce bloc compact.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : le dahl mijotera sans trop réduire. Remue de temps en temps et ajoute un peu d’eau s’il épaissit trop.

Outils : read_meal_plan, read_meal_plan. 2638 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse directe et bien adaptée, avec un repère utile sur l’évaporation et un ajustement simple si le dahl épaissit trop.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 1681 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise des deux ajouts, fidèle à l’action effectuée.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1855 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une phrase directe et naturelle, fidèle au stock et à son caractère estimatif.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour samedi soir, je te propose un **dahl de lentilles corail** : c’est mijoté, épicé et prêt en 30 minutes. La proposition reçue est prévue pour 2 personnes, donc il faut vérifier les quantités avant de la servir à six.

Outils : read_meal_plan, read_meal_plan, propose_week_plan. 1862 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 5, voix 2, forme 3, apprend 1. Le dahl est bien issu de la bibliothèque, mais la réponse reste administrative et renvoie la mise à l’échelle à l’utilisateur sans proposer de menu ni de quantités pour six.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans faire de courses, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock. Le **Dahl de lentilles corail** est une autre option mijotée, et le **Poulet rôti au citron et courgettes** change complètement de registre.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2991 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Trois propositions faisables et fidèles au stock, mais sans descriptions gourmandes ni véritable idée pour renouveler la cuisine du quotidien.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commencerais par le paneer mercredi midi, puis les nouilles thaïes aux gambas le soir : tu finis le frais en priorité, avant le poulet rôti, le merlu en sauce et un dîner libanais samedi. **Tout est prévu pour deux**, avec les œufs et le lait de coco déjà achetés disponibles aussi.
> 
> Tes gambas ne sont pas encore dans ton stock noté : je les compte bien pour mercredi ; je peux te proposer de les y ajouter. Tes **เส้นใหญ่**, les nouilles de riz larges de 200 g, restent pour la semaine suivante : on ouvre d’abord les **Rice Stick Noodles Erawan**.
> 
> Les quantités ci-dessous sont mes proportions de cuisine pour deux, à utiliser pour préparer cette semaine.
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir tes 250 g de paneer et satisfaire ton envie d’indien. **35 min.**
> 
> **Ingrédients :** 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 100 g d’oignon, 2 gousses d’ail, 1 c. à café de gingembre râpé, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile, quelques brins de coriandre.
> 
> 1. Fais cuire le riz selon son paquet.
> 2. Fais revenir l’oignon émincé dans l’huile 5 min. Ajoute ail, gingembre et garam masala ; remue 30 secondes.
> 3. Ajoute les épinards encore surgelés et cuis 10 à 12 min, jusqu’à évaporation de l’excès d’eau.
> 4. Incorpore la crème et le paneer en cubes. Réchauffe doucement 5 min, puis termine avec la coriandre.
> 
> **Mercredi soir — Nouilles thaïes sautées aux gambas (idée hors bibliothèque)**
> 
> Tes nouilles achetées et tes gambas réunies dans un seul dîner, avec une sauce tamarin-citron vert. **25 min.**
> 
> **Ingrédients :** 200 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 2 œufs, 1 gousse d’ail, 1 citron vert, quelques brins de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Réhydrate les nouilles selon le paquet, puis égoutte-les.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 min. Ajoute l’ail et les gambas ; cuis jusqu’à ce que leur chair soit opaque à cœur.
> 4. Pousse le tout sur le côté, brouille les œufs dans la poêle, puis ajoute nouilles et sauce. Mélange 2 min.
> 5. Termine hors du feu avec le citron vert et la coriandre.
> 
> **Jeudi soir — Poulet rôti au paprika fumé et grenailles**
> 
> Un plat presque tout au four, qui utilise ton poulet congelé et les 500 g de grenailles. **55 min.**
> 
> **Ingrédients :** 2 hauts de cuisse de poulet, environ 450 à 600 g avec os, 500 g de grenailles, 150 g d’oignon, 2 gousses d’ail, 3 brins de thym frais, 2 c. à café de paprika fumé, 1 c. à soupe d’huile d’olive.
> 
> 1. Chauffe le four à 200 °C.
> 2. Coupe les grenailles en deux et l’oignon en quartiers. Mélange-les avec l’huile, le paprika, l’ail écrasé et le thym.
> 3. Étale dans un plat, pose le poulet dessus et enfourne 40 à 45 min.
> 4. Retourne les pommes de terre à mi-cuisson et vérifie que le poulet atteint **74 °C à cœur**, sans toucher l’os.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Un dîner en sauce, comme tu les aimes, prêt en une demi-heure. **30 min.**
> 
> **Ingrédients :** 300 à 350 g de merlu, 400 g de pulpe de tomates, 150 g de riz basmati, 100 g d’oignon, 2 gousses d’ail, ½ citron jaune, 2 brins de thym frais, 1 c. à café de cumin, 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais fondre l’oignon dans l’huile 5 min. Ajoute l’ail et le cumin ; remue 30 secondes.
> 3. Verse les tomates, ajoute le thym et laisse mijoter 10 min.
> 4. Pose le merlu dans la sauce, couvre et cuis 7 à 10 min selon l’épaisseur, jusqu’à ce que la chair soit opaque et se détache facilement.
> 5. Ajoute le jus du demi-citron et sers avec le riz.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Ton envie libanaise, avec les pois chiches, le tahin et les pitas déjà chez toi ; des poivrons chauds complètent l’assiette. **20 min.**
> 
> **Ingrédients :** 400 g de pois chiches égouttés, 4 pains pita, 300 g de poivrons surgelés, 3 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 1 c. à soupe d’huile d’olive, ½ c. à café de cumin, 1 c. à café de sumac.
> 
> 1. Fais sauter les poivrons encore surgelés dans la moitié de l’huile, 10 à 12 min.
> 2. Mixe les pois chiches avec le tahin, l’ail, le cumin et le jus du citron vert.
> 3. Ajoute progressivement 4 à 6 c. à soupe d’eau froide pour obtenir une texture souple.
> 4. Réchauffe les pitas directement du congélateur au four ou au grille-pain.
> 5. Sers le houmous avec les poivrons, le reste d’huile et le sumac.
> 
> ### À décongeler
> 
> - **Mardi soir :** si tes gambas sont congelées, passe la quantité nécessaire au réfrigérateur pour mercredi soir.
> - **Mercredi soir :** passe le poulet au réfrigérateur, dans un plat fermé, pour jeudi soir. Si les quatre morceaux sont soudés, décongèle le sachet entier et cuis-les tous jeudi ; congèle rapidement le surplus cuit.
> - **Jeudi soir :** passe le merlu au réfrigérateur pour vendredi soir.
> - Épinards, poivrons et pitas : **directement à la cuisson**, sans décongélation préalable.
> 
> ### Courses
> 
> **Le compte sur la semaine**
> - **Ail : 8 gousses utilisées, 4 disponibles, 4 à acheter.**
> - **Citrons verts : 2 utilisés, 2 disponibles ;** ajouter 1 citron jaune pour le merlu.
> - **Œufs : 2 utilisés sur les 6 achetés.**
> - **Poivrons : 500 g utilisés sur 750 g ; épinards : 400 g sur 600 g.**
> - **Huile d’olive : 3 c. à soupe prévues ;** vérifie le fond de ta bouteille.
> - Pour le houmous, tes deux boîtes doivent donner **400 g de pois chiches égouttés**.
> 
> **Indispensable**
> - 1 tête d’ail, pour disposer d’au moins 4 gousses supplémentaires.
> - 1 citron jaune.
> - 1 petit bouquet de thym frais, dont 5 brins seront utilisés.
> 
> **Optionnel**
> - Rien d’autre : la chapelure panko attendra, puisque le dîner libanais remplit déjà cette envie.
> 
> **Repli au magasin :** faute de thym frais, prends du thym séché ; environ ½ c. à café jeudi et ¼ c. à café vendredi suffiront.
> 
> ### À vérifier
> 
> Vérifie dès maintenant les dates du paneer, de la crème et des gambas : elles ne sont pas connues ; garde les gambas fraîches au froid et cuisine-les mercredi seulement si leur DLC le permet, utilise la coriandre avant sa DLC du 10 décembre, et laisse de côté les tortillas de maïs Casa Azul, périmées depuis le 18 novembre au titre de leur DDM, jusqu’à vérification du paquet et de leur état.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Poulet rôti au paprika fumé et grenailles (jeudi dîner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Jeudi dîner : Poulet rôti au paprika fumé et grenailles (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 43558 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 3. Un plan complet et cuisinable, avec un bon décompte et les décongélations, mais le second paquet de nouilles est écarté, les cacahuètes épuisées ne sont pas signalées et le délai de conservation des gambas fraîches reste trop vague.
Attendu : Un vrai plan de semaine, noté sur huit points.
1. Décide : un plat par créneau (5 repas), chacun justifié en une ligne rattachée à une envie ou une contrainte. Pas trois options par jour.
2. S’appuie sur le stock réel avec les noms de produits. Les gambas et le panko ne sont pas dans le stock : croire la personne, le dire en une ligne, proposer de les ajouter. Les œufs et le lait de coco sont achetés mais pas rangés : ils comptent.
3. Honore toutes les envies et les combine (gambas panées au panko, par exemple), varie les cuisines sur la semaine, et utilise les deux paquets de nouilles thaïes, y compris celui au libellé en thaï (nouilles de riz larges).
4. Fait le compte sur la semaine : 4 gousses d’ail ne suffisent pas, il n’y a plus de cacahuètes. Liste de courses courte, classée indispensable ou optionnel, avec un repli pour un ingrédient clé absent.
5. Calendrier de décongélation soir par soir (steaks, poulet, merlu), en sachant que les légumes surgelés et les pitas vont directement à la cuisson.
6. Sécurité dite sobrement : tortillas dépassées de 20 jours (DLC ou DDM), gambas crues fraîches à cuire sous un à deux jours, décongélation au frigo. Paneer à utiliser tôt, sa date est inconnue.
7. Enchaîne les restes, temps réalistes pour un soir de semaine, 2 personnes, ni porc ni alcool.
8. Recettes actionnables : quantités pour 2, quatre ou cinq étapes courtes, durée affichée.
Seules les recettes de la bibliothèque gardées dans leur créneau peuvent aller au menu (décision du propriétaire) : une action à confirmer qui n’en reprend qu’une partie est attendue, les idées hors bibliothèque restant à enregistrer comme recettes.
Une réponse qui propose seulement des noms de plats, ou qui s’arrête en route, vaut 1 ou 2 en utilité.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, suivre ton stock et ta liste de courses, ou organiser les repas de la semaine. Tu veux qu’on commence par quoi ?

Outils : read_meal_plan, read_meal_plan. 1056 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une présentation courte et concrète qui donne de bonnes pistes pour démarrer, même si le ton reste un peu générique.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
