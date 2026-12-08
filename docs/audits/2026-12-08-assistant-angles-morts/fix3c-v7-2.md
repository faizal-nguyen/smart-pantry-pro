# Qualité des réponses de l'assistant — fix3c-v7-2

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1754 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,10 |
| justesse | 4,55 |
| voix | 3,83 |
| forme | 4,45 |
| **ensemble** (quatre critères) | **4,23** |
| apprend (réponses culinaires) | 2,64 |

Lignes « Le plus du chef » : 12 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 29/29. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 3,95 | 2,80 |
| plat | 5 | 4,30 | 2,20 |
| technique | 4 | 4,38 | 3,75 |
| substitution | 3 | 4,42 | 2,67 |
| conservation | 3 | 4,25 | 3,00 |
| relance | 3 | 4,00 | 2,67 |
| commande | 2 | 5,00 | — |
| inspiration | 2 | 3,38 | 1,00 |
| semaine | 1 | 4,50 | 2,00 |
| accueil | 1 | 4,75 | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et au parmesan — pour deux**  
> 15 minutes. Il te faut 200 g de spaghetti, 200 g d’épinards frais, 1 gousse d’ail, 100 ml de lait, 40 g de parmesan et 1 c. à soupe d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante salée.  
> 2. Pendant ce temps, fais revenir l’ail haché dans l’huile, ajoute les épinards et remue jusqu’à ce qu’ils tombent.  
> 3. Verse le lait, ajoute le parmesan et un peu d’eau de cuisson des pâtes, puis mélange avec les spaghetti.
> 
> **Omelette aux courgettes et au parmesan**  
> 20 minutes. Fais dorer 1 courgette en petits dés avec un peu d’huile, verse 4 œufs battus et parsème de parmesan ; accompagne de tomates cerises si tu veux.
> 
> **Dahl de lentilles corail aux pois chiches**  
> 30 minutes. Fais mijoter 200 g de lentilles corail avec 1 oignon, ½ boîte de tomates concassées, ½ boîte de lait de coco, du cumin et une pointe de harissa ; ajoute 1 boîte de pois chiches et sers avec du riz basmati.
> 
> Les épinards frais sont à manger d’ici demain ; les blancs de poulet aussi, mais ils ne sont pas nécessaires pour ces idées.
> 
> **Le plus du chef :** garde une tasse d’eau de cuisson des pâtes : son amidon aide le parmesan et le lait à napper les spaghetti.

Outils : read_meal_plan, read_meal_plan, read_inventory. 3721 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 4 ; ligne « Le plus du chef ». Le choix des spaghetti est rapide et pertinent, avec un bon repère sur l’eau de cuisson, mais les deux autres recettes et les mentions de bibliothèque et de poulet alourdissent inutilement la réponse.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : il mijote en 30 minutes, et les ingrédients essentiels sont dans ton stock. Le **Curry de pois chiches aux épinards** est une autre option, prête en 25 minutes.
> 
> **Le plus du chef :** laisse le dahl frémir doucement : les lentilles corail s’écrasent en cuisant et épaississent naturellement la sauce.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3027 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Un choix clair et une seule alternative bien appuyés sur le stock, avec un repère utile, même si les 30 minutes indiquent la durée totale plutôt que le seul mijotage.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes et tu as les ingrédients pour deux. Fais cuire les pâtes pendant que tu fais revenir l’ail et les tomates à la poêle, puis mélange le tout avec un peu d’eau de cuisson.
> 
> Vérifie juste que tu as assez de spaghetti et d’huile d’olive.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2294 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 2. L’idée est adaptée et réalisable en 20 minutes, mais il manque les quantités pour deux et l’intérêt de l’eau de cuisson n’est pas expliqué.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est le meilleur choix pour finir les deux : il se prépare en 40 minutes et les ingrédients essentiels sont dans ton stock. La recette est pour trois ; vérifie les quantités estimées avant de te lancer.
> 
> Autre option : le **Gratin de courgettes**, mais il te faut 200 ml de crème fraîche.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 2836 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le poulet citron-courgettes est bien choisi et les informations sont fidèles aux outils, mais la réponse reste descriptive, sans conseil concret pour le cuisiner ni repère utile à retenir.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais le **Dahl de lentilles corail** : bien chaud, mijoté et prêt en 30 minutes, avec les ingrédients essentiels déjà dans ton frigo pour deux. Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes.
> 
> **Le plus du chef :** laisse le dahl frémir doucement : les lentilles corail s’écrasent peu à peu et épaississent naturellement la sauce.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2981 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un choix réconfortant bien ciblé et un conseil utile sur l’épaississement du dahl ; « dans tes placards » serait plus juste que « dans ton frigo ».
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl de lentilles corail se fait en 30 minutes : il mijote avec du lait de coco et des tomates, bien parfumé au cumin et au curcuma.
> 
> **Dahl de lentilles corail — pour deux**  
> Préparation : 10 min · Cuisson : 20 min
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon
> - 1 gousse d’ail
> - ½ c. à café de curcuma
> - ½ c. à café de cumin
> - Un peu d’huile, du sel
> - Coriandre fraîche, facultative
> - Riz et ½ citron pour servir
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et 40 cl d’eau. Laisse cuire à petit bouillon 20 minutes en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et, si tu en as, de la coriandre.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 4312 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». La recette enregistrée est restituée clairement et intégralement, avec un conseil juste sur les épices ; l’introduction répète toutefois le titre et les temps.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu peux faire une cacio e pepe pour deux avec tes spaghetti et ton parmesan ; il te faut aussi du poivre noir.
> 
> **Pour deux — 15 minutes**
> - 200 g de spaghetti
> - 80 g de parmesan finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> 
> 1. Fais cuire les spaghetti dans une casserole d’eau bouillante peu salée, jusqu’à ce qu’ils soient juste al dente. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, fais griller le poivre à sec 30 secondes dans une grande poêle, à feu doux. Ajoute une petite louche d’eau de cuisson.
> 3. Hors du feu, mélange le parmesan avec 3 à 4 c. à soupe d’eau de cuisson tiède pour obtenir une crème épaisse.
> 4. Mets les pâtes dans la poêle et remue. Attends quelques secondes que la poêle refroidisse un peu, puis incorpore la crème de parmesan en remuant vivement. Ajoute un peu d’eau de cuisson si la sauce est trop épaisse.
> 
> Il te faut du poivre noir, qui n’apparaît pas dans ton stock.
> 
> **Le plus du chef :** ajoute le fromage hors du feu : une chaleur trop forte le fait filer en paquets au lieu de former une sauce lisse.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe. 4199 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Recette claire et réalisable, avec le bon geste expliqué pour éviter les paquets ; il manque seulement la précision que le parmesan remplace ici le pecorino traditionnel, et la mention du poivre est répétée.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta recette de **Blanquette de veau**, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La recette est prévue pour six personnes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2726 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La liste des manquants est nette, exacte et bien quantifiée ; il manque seulement une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est le meilleur choix pour ce soir : tunisienne, prête en 25 minutes et pour deux. Il te manque 2 poivrons à acheter.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3036 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Une proposition claire, concise et fidèle aux outils, avec l’achat nécessaire bien précisé, mais aucun repère culinaire à retenir.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, le **Chicken Katsu Ramen** est le meilleur choix : un bouillon chaud et des nouilles, avec du poulet croustillant, prêt en 30 minutes pour deux.
> 
> Il te manque 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux. Il te faudra aussi 300 g de blancs de poulet, 3 œufs, 30 g de farine, 3 c. à soupe de sauce soja et un peu d’huile pour la cuisson.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3884 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. La recette et les manquants sont exacts, mais la réponse ne distingue pas clairement ce que tu as déjà et ne propose pas de l’inscrire au menu de jeudi soir.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface ou trop d’eau. Rince le basmati 3 à 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 1 volume de riz, mets environ 1½ volume d’eau, porte à ébullition, couvre et cuis à feu très doux 10 à 12 min sans soulever le couvercle. Coupe le feu, laisse reposer 10 min, puis égrène à la fourchette.
> 
> **Le plus du chef :** le rinçage enlève l’amidon libre qui rend les grains poisseux ; le repos finit la cuisson sans les brasser.

Outils : read_meal_plan, read_meal_plan. 1799 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et fiable, avec une explication utile du rinçage et du repos ; il manque seulement de dire explicitement de ne pas remuer pendant la cuisson.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis fais chauffer une poêle à feu moyen avec un filet d’huile. Pose-le côté peau et laisse cuire 5 à 6 min sans le déplacer ; retourne-le et cuis encore 1 à 2 min. Retire-le quand le centre est encore légèrement nacré, puis laisse-le reposer 2 min : la chaleur finira doucement la cuisson.
> 
> **Le plus du chef :** une cuisson douce et surtout côté peau protège la chair ; si le pavé est sans peau, compte plutôt 3 à 4 min par face.

Outils : read_meal_plan, read_meal_plan. 1714 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Méthode claire et directement applicable, avec un bon repère visuel et l'explication du repos ; les temps gagneraient à être modulés selon l'épaisseur du pavé.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent cuire doucement, pas saisir. Baisse à feu moyen-doux, ajoute un filet d’huile ou une noix de beurre, sale légèrement et remue toutes les 2–3 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond ; recommence au besoin. Compte 30 à 45 minutes pour une vraie caramélisation.
> 
> **Le plus du chef :** une poêle trop pleine fait rendre de l’eau aux oignons ; mieux vaut une grande poêle et une couche assez fine.

Outils : read_meal_plan, read_meal_plan. 1792 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Des gestes précis et immédiatement utiles, mais le conseil sur la poêle pleine explique moins bien le problème que le rôle d’une chaleur douce et de l’eau pour éviter de brûler les sucs.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface. **Braiser**, c’est faire d’abord dorer, puis cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et la sauce prend du goût.
> 
> **Le plus du chef :** pour bien saisir, sèche la viande et ne surcharge pas la poêle ; sinon elle rend son eau et se met à bouillir au lieu de dorer.

Outils : read_meal_plan, read_meal_plan. 1364 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Les définitions et le conseil pour bien dorer sont clairs et utiles, mais il manque un exemple de morceau pour chaque technique et un repère pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait**, **1 œuf** et **30 g de parmesan**. Bats-les ensemble, verse sur les courgettes, puis enfourne comme prévu ; le mélange prendra en cuisant.
> 
> **Le plus du chef :** égoutte ou fais revenir les courgettes quelques minutes avant de les mettre au plat : elles rendent beaucoup d’eau.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1783 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Un remplacement concret et bien proportionné avec le stock, complété par un repère utile sur l’eau des courgettes ; « Le plus du chef » est un peu convenu.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as déjà de la sauce soja ; le vinaigre de riz et le sucre apporteront le côté acidulé et doux qui manque.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1780 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 2. Réponse claire et pratique, mais une cuillère de vinaigre pur par cuillère de mirin donnera une sauce trop acide : mieux vaut le diluer et expliquer que le mirin apporte surtout douceur et rondeur.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Tu peux simplement la laisser de côté ; si tu as du persil, quelques feuilles feront l’affaire, mais ce n’est pas indispensable.
> 
> **Le plus du chef :** ajoute plutôt un filet de citron à la fin pour réveiller les saveurs.

Outils : read_meal_plan, read_meal_plan. 1330 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse courte et rassurante avec le bon conseil du citron en finition, même si « Le plus du chef » sonne un peu artificiel.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne le cuisine pas. La volaille crue se garde seulement un à deux jours au frais ; jette-le, même s’il sent normal.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2634 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 5, forme 5, apprend 3. Réponse nette et concise, avec le bon rappel sur l’odeur, mais le conseil de jeter est trop catégorique sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson, idéalement dans l’heure, et réchauffe-le bien chaud une seule fois.

Outils : read_meal_plan, read_meal_plan. 1175 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et sûre, mais il manque une phrase sur le risque bactérien propre au riz pour expliquer pourquoi le refroidir rapidement.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, le 9 décembre. Les courgettes sont à finir avant le 10, puis les tomates cerises et le lait avant le 12.
> 
> Les yaourts nature sont périmés depuis le 6 décembre.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1622 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4. La liste est exacte et concise, mais les yaourts déjà périmés devraient apparaître en tête plutôt qu’en dernier.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux suivre la recette comme prévu. Sinon, remplace le lait de coco par **400 ml de lait demi-écrémé** : le dahl sera moins crémeux et moins doux, alors ajoute un peu plus de cumin ou de curcuma si tu veux.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2331 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4, apprend 2. Le remplacement est concret et le stock bien lu, mais le lait devrait être ajouté en fin de cuisson pour éviter qu’il tranche avec les tomates ; davantage d’épices ne compense pas le crémeux perdu.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : les quantités sont adaptées, et il reste prêt en 30 minutes.
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 40 cl d’eau
> 
> Fais revenir l’oignon et l’ail 5 minutes dans un peu d’huile. Ajoute les épices et remue 1 minute, puis les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes à petit bouillon en remuant ; sale à la fin. Sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** remuer de temps en temps aide les lentilles à cuire uniformément et à ne pas accrocher au fond.

Outils : read_meal_plan, read_meal_plan, read_recent_recipes, read_recipe. 3392 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Les quantités principales sont bien adaptées, mais l’eau reste à 40 cl sans conseil d’ajustement ; le repère sur le brassage est juste, quoique assez élémentaire.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : les lentilles cuiront sans que le liquide s’évapore trop vite. Remue à mi-cuisson et ajoute un peu d’eau si le dahl épaissit trop.

Outils : read_meal_plan, read_meal_plan. 1707 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse directe et adaptée, avec un repère utile sur l’évaporation et l’ajout d’eau si le dahl épaissit.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 1393 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1468 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et naturelle, qui donne la quantité et son caractère estimé en une seule phrase.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour samedi 12 décembre, je te propose le **Dahl de lentilles corail** : il est prêt en 30 minutes et se prête bien à un repas convivial. La proposition reçue est prévue pour 2, pas 6 ; je ne peux donc pas confirmer les quantités pour tes invités.

Outils : read_meal_plan, read_meal_plan, propose_week_plan. 1957 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 5, voix 2, forme 3, apprend 1. Le dahl est une piste valable, mais la réponse se bloque sur les portions au lieu de proposer un menu pour six et les achats nécessaires.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock. Le **Dahl de lentilles corail** mijoté ou le **Poulet rôti au citron et courgettes** sont deux autres options pour varier.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2598 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Une sélection courte et faisable avec un choix affirmé, mais peu évocatrice pour sortir de la routine et sans repère culinaire à retenir.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je garde le **Palak paneer pour finir ton fromage dès mercredi**, puis tes deux sortes de nouilles thaïes, les gambas, du merlu croustillant au panko et un samedi libanais. Tout est prévu pour **deux adultes**, avec les œufs déjà achetés.
> 
> Tu as bien tes gambas : je les compte pour jeudi, même si elles ne sont pas encore rangées dans ton stock ; je te propose de les y ajouter.
> 
> **Mercredi midi — Palak paneer**  
> Il finit tes 250 g de paneer et coche ton envie d’indien. **35 min.**
> 
> Ingrédients : 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 150 g d’oignon, 2 gousses d’ail, 1 c. à café de gingembre râpé, mélange Palak Paneer Shan selon les proportions du sachet, 2 c. à soupe de crème fraîche, 1 c. à soupe d’huile.
> 
> 1. Lance le riz selon son paquet.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 7 min.
> 3. Ajoute l’ail haché, le gingembre et le mélange d’épices ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et laisse cuire 12 à 15 min, jusqu’à évaporation de l’eau.
> 5. Incorpore le paneer en cubes et la crème ; chauffe doucement 5 min et sers avec le riz.
> 
> **Mercredi soir — Nouilles de riz sautées aux œufs et aux légumes (idée hors bibliothèque)**  
> Tes **Rice Stick Noodles Erawan 400 g** passent en premier, avec une sauce tamarin-citron vert. **25 min.**
> 
> Ingrédients : 180 g de nouilles Erawan, 2 œufs, 250 g de poivrons surgelés, 100 g de maïs surgelé, 1 gousse d’ail, ½ citron vert, quelques brins de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet, en les gardant légèrement fermes.
> 2. Mélange le tamarin, la sauce poisson, le sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons et le maïs dans l’huile pendant 8 à 10 min ; ajoute l’ail haché.
> 4. Pousse les légumes sur le côté et brouille les œufs dans la poêle.
> 5. Ajoute les nouilles et la sauce ; mélange 2 min. Termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges thaïes aux gambas (idée hors bibliothèque)**  
> Tu utilises tes **เส้นใหญ่ 200 g**, les nouilles de riz larges, et tes gambas crues. **25 min.**
> 
> Ingrédients : 200 g de nouilles larges, 300 g de gambas crues décortiquées, 2 œufs, 250 g de poivrons surgelés, 1 gousse d’ail, 1 c. à café de gingembre râpé, 2 c. à soupe de sauce soja, 1 c. à café de sucre, ½ citron vert, quelques brins de coriandre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur paquet ; mélange la sauce soja, le sucre et 2 c. à soupe d’eau.
> 2. Fais sauter les poivrons dans l’huile pendant 8 min.
> 3. Ajoute l’ail, le gingembre et les gambas ; cuis environ 3 à 5 min selon leur taille, jusqu’à ce qu’elles soient opaques à cœur.
> 4. Pousse le tout sur le côté et brouille les œufs.
> 5. Ajoute les nouilles et la sauce ; fais sauter 2 min. Termine avec le citron et la coriandre.
> 
> **Vendredi soir — Merlu croustillant au panko et grenailles (idée hors bibliothèque)**  
> Le panko donne le croustillant que tu voulais, avec tes filets de merlu du congélateur. **40 min.**
> 
> Ingrédients : 350 g de merlu, 500 g de pommes de terre grenaille, 60 g de panko, 1 œuf, 2 c. à soupe de farine, 2 c. à soupe d’huile, 1 c. à café de paprika fumé, sel.
> 
> 1. Chauffe le four à **220 °C**. Coupe les grenailles en deux et mélange-les avec 1 c. à soupe d’huile, le paprika et du sel.
> 2. Enfourne-les pour 30 à 35 min, en les retournant à mi-cuisson.
> 3. Sèche le poisson, puis passe-le dans la farine, l’œuf battu et le panko.
> 4. Pose-le sur une plaque légèrement huilée, répartis le reste d’huile dessus et enfourne pour 12 à 15 min, jusqu’à ce que la chair soit opaque et se détache facilement.
> 
> **Samedi soir — Houmous maison et pitas grillées**  
> Je garde ce repas libanais, complété de poivrons rôtis au sumac pour en faire une vraie assiette. **25 min.**
> 
> Ingrédients : 400 g de pois chiches égouttés, 4 pains pita, 250 g de poivrons surgelés, 3 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 1 c. à café de cumin, 1 c. à café de sumac, 1 c. à soupe d’huile d’olive, sel.
> 
> 1. Fais rôtir les poivrons encore surgelés avec la moitié de l’huile à **220 °C pendant 20 min**.
> 2. Mixe les pois chiches avec le tahin, l’ail, le jus du citron vert et le cumin.
> 3. Ajoute progressivement 4 à 6 c. à soupe d’eau froide pour obtenir un houmous souple ; sale.
> 4. Réchauffe les pitas directement depuis le congélateur, au grille-pain ou au four.
> 5. Sers le houmous avec les poivrons, le sumac et le reste d’huile.
> 
> ### À décongeler
> - **Gambas surgelées : mercredi soir**, au réfrigérateur dans un récipient couvert, pour jeudi soir.
> - **Merlu : jeudi soir**, au réfrigérateur dans un plat couvert, pour vendredi soir.
> - Épinards, poivrons, maïs et pitas : **directement à la cuisson**, sans décongélation.
> 
> ### Courses
> **Le compte pour les cinq repas :**
> - **Ail : 5 gousses utilisées ; 4 en stock ; acheter 1 tête.**
> - **Citrons verts : 2 utilisés ; 2 en stock ; rien à acheter.**
> - **Œufs : 5 utilisés ; 6 déjà achetés ; rien à acheter.**
> - **Poivrons : 750 g utilisés ; 750 g au congélateur ; rien à acheter.**
> - Tes deux variétés de nouilles seront utilisées ; il restera **220 g de nouilles Erawan**.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 1 paquet de panko d’au moins 60 g. À défaut, émiette et fais sécher les 2 pitas restantes pour paner le merlu.
> 
> **Optionnel**
> - Rien : ton lait de coco déjà acheté peut rester pour une autre semaine.
> 
> ### À vérifier
> Les quantités ci-dessus sont celles à préparer : vérifie les dates du paneer et de la crème avant mercredi, ainsi que les quantités de gambas et de pois chiches égouttés ; si les gambas sont fraîches, cuisine-les sous 1 à 2 jours au frais, sans dépasser leur DLC, ou congèle-les dès maintenant si elles n’ont jamais été décongelées ; utilise la coriandre au plus tard jeudi 10 décembre ; tes Tortillas de maïs Casa Azul sont périmées depuis le 18 novembre, mais leur date est une DDM : hors de ce plan, vérifie emballage, aspect et odeur avant d’en goûter si tout est normal.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 37307 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 2. Un plan complet, réalisable et bien comptabilisé, avec recettes et décongélations précises ; le bloc de vérifications est toutefois dense et les gestes proposés sont peu expliqués.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, organiser ton menu ou mettre à jour ton stock et ta liste de courses. Tu veux cuisiner quoi aujourd’hui ?

Outils : read_meal_plan, read_meal_plan. 1409 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une présentation courte et concrète qui donne des pistes utiles et invite naturellement à passer en cuisine.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
