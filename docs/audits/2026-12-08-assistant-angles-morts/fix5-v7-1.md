# Qualité des réponses de l'assistant — fix5-v7-1

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2041 USD.
Comparé à `fix3c-v7-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,14 (+0,00) |
| justesse | 4,38 (-0,17) |
| voix | 3,90 (-0,10) |
| forme | 4,41 (-0,10) |
| **ensemble** (quatre critères) | **4,21** (-0,09) |
| apprend (réponses culinaires) | 2,56 (+0,12) |

Lignes « Le plus du chef » : 11 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 29/29. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 3,80 (-0,40) | 1,80 |
| plat | 5 | 4,15 (-0,25) | 2,40 |
| technique | 4 | 4,69 (+0,13) | 3,75 |
| substitution | 3 | 4,25 (+0,08) | 2,67 |
| conservation | 3 | 4,08 (-0,17) | 3,00 |
| relance | 3 | 4,00 (-0,33) | 2,33 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,88 (+0,50) | 2,00 |
| semaine | 1 | 4,00 (+0,25) | 3,00 |
| accueil | 1 | 4,75 (+0,00) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger demain.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et au parmesan — pour deux, 15 minutes**  
> Fais cuire 200 g de spaghetti. Pendant ce temps, fais fondre une noix de beurre dans une poêle, ajoute 1 gousse d’ail hachée et 200 g d’épinards, puis laisse-les tomber.  
> Ajoute 100 ml de lait et 50 g de parmesan râpé, mélange avec les spaghetti et un peu d’eau de cuisson jusqu’à obtenir une sauce bien nappante.
> 
> **Omelette aux courgettes et tomates — 20 minutes**  
> Fais dorer 1 courgette en dés et 150 g de tomates cerises dans un filet d’huile d’olive, puis verse 4 œufs battus et cuis à feu doux.
> 
> **Pois chiches épicés au lait de coco et riz — 25 minutes**  
> Fais mijoter 1 boîte de pois chiches égouttés avec ½ boîte de tomates concassées, ½ boîte de lait de coco, 1 c. à café de cumin et une pointe de harissa ; sers avec 150 g de riz basmati cru cuit à part.
> 
> Les épinards et le poulet sont à consommer au plus tard demain, et les yaourts sont périmés depuis le 6 décembre.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2716 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 3, apprend 2. Le choix initial est rapide et bien adapté au stock, mais les trois propositions, la mention « hors bibliothèque » et le rappel final alourdissent la réponse sans expliquer de geste réutilisable.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je choisirais le **Dahl de lentilles corail** : il est bien dans tes goûts, mijoté et épicé, et il se prépare en 30 minutes pour deux. Le **Curry de pois chiches aux épinards** est une bonne option si tu as encore moins de temps : 25 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3137 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 1. Un choix clair et une seule alternative, mais la réponse suppose tes goûts sans preuve et ne souligne pas que les ingrédients essentiels sont déjà en stock.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : la fiche est donnée pour deux et tient en 20 minutes.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir l’ail émincé dans un peu d’huile d’olive, ajoute les tomates cerises coupées en deux et laisse-les fondre quelques minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson.
> 
> **Le plus du chef :** l’eau de cuisson, riche en amidon, aide l’huile et le jus des tomates à enrober les pâtes.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2161 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 4 ; ligne « Le plus du chef ». Une idée réalisable et un bon repère sur l’eau de cuisson, mais il manque les quantités pour deux et l’entrée par « la fiche » sonne un peu administrative.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est le meilleur choix pour finir les deux d’un coup : tous ses ingrédients essentiels sont dans ton stock, et il cuit en 40 minutes. La recette est pour trois ; vérifie simplement les quantités estimées sur les courgettes et le poulet.
> 
> Le **Gratin de courgettes** est une autre possibilité, mais il te faut 200 ml de crème fraîche.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, find_recipes_using_ingredient. 3290 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4, apprend 1 ; **fait inventé**. Le bon plat est proposé, mais les 40 minutes incluent la préparation, les quantités estimées sont attribuées sans preuve au poulet et aux courgettes, et aucun repère culinaire utile n’est transmis.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** me tente le plus ce soir : mijoté, épicé et prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes. Les ingrédients essentiels sont là pour les deux ; vérifie simplement les quantités estimées sur les fiches.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3530 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 1. Le dahl est un choix pertinent et réalisable, mais la réserve sur les quantités sonne administrative et aucun repère culinaire réutilisable n’est donné.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, fais le **Dahl de lentilles corail** : il mijote en 20 minutes et le lait de coco le rend bien onctueux.
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon
> - 1 gousse d’ail
> - ½ c. à café de curcuma
> - ½ c. à café de cumin
> - 40 cl d’eau
> - Un peu d’huile, du sel
> - Coriandre fraîche et ½ citron, si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et de la coriandre si tu en as.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent au mijoté.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 4081 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et fidèle à la fiche, avec une bonne explication sur les épices ; mieux vaudrait toutefois commencer avec 20 cl d’eau pour deux et ajuster, les 40 cl des étapes semblant ne pas avoir été adaptés aux portions.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> La cacio e pepe est parfaite avec tes spaghetti et ton parmesan : voici une version maison pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 100 g de pecorino romano finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une grande casserole d’eau peu salée. Garde une tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, fais chauffer le poivre à sec dans une grande poêle, 30 secondes, jusqu’à ce qu’il soit parfumé.
> 3. Ajoute une petite louche d’eau de cuisson dans la poêle, puis les spaghetti. Mélange.
> 4. Hors du feu, incorpore le pecorino petit à petit en remuant vivement. Ajoute un peu d’eau de cuisson, une cuillère à la fois, jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes.
> 
> Il te faut du pecorino romano : tu as du parmesan, qui donnera une version plus douce et moins salée. **Le plus du chef :** ajoute le fromage hors du feu pour éviter qu’il ne fasse des paquets.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, search_web_recipes. 3957 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». La recette est exploitable et enseigne le bon geste hors du feu, mais l’alternative au parmesan est brouillée par l’affirmation qu’il faut du pecorino.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta recette de **Blanquette de veau**, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La recette est prévue pour six personnes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3042 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Réponse nette et fidèle aux quantités manquantes, mais elle gagnerait à proposer de les ajouter aux courses ; aucun repère culinaire réutilisable n’est donné.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est un bon choix pour ce soir : tunisienne, relevée et prête en 25 minutes. Pour deux, fais revenir 2 poivrons en lanières avec 2 gousses d’ail, ajoute 400 g de tomates concassées, 1 c. à café de harissa et ½ c. à café de cumin, puis laisse réduire 10 minutes. Casse 4 œufs dans la sauce, couvre et cuis 4 minutes.
> 
> Il te manque 2 poivrons. **Le plus du chef :** couvre la poêle après avoir ajouté les œufs : la vapeur les cuit doucement sans dessécher les jaunes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 4007 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». La recette est fidèle et le manque de poivrons est clair, mais proposer explicitement de les acheter ou une adaptation rendrait la réponse plus directement utile.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, je choisirais **Chicken Katsu Ramen** : le poulet pané apporte du croustillant au bouillon, et la recette se prépare en 30 minutes pour deux.
> 
> Il te faudra acheter 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux. La recette demande aussi 300 g de blancs de poulet, 3 œufs, 30 g de farine et 3 c. à soupe de sauce soja ; vérifie que tu en as assez.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3081 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 4, forme 4, apprend 1. La proposition et les achats sont précis, mais elle fait revérifier les ingrédients couverts par le stock et ne propose pas de mettre le ramen au menu de jeudi.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le basmati colle surtout quand il garde trop d’amidon ou qu’il cuit dans trop d’eau. Rince-le 3 à 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 200 g de riz, mets 300 ml d’eau et une pincée de sel ; couvre, porte à ébullition, puis cuis à feu très doux 10 à 12 minutes sans soulever le couvercle. Coupe le feu, laisse reposer 10 minutes couvert, puis aère à la fourchette.
> 
> **Le plus du chef :** ne remue pas le riz pendant la cuisson : les grains libèrent alors davantage d’amidon et s’agglutinent.

Outils : read_meal_plan, read_meal_plan. 1868 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et directement applicable, avec une explication utile du rôle de l’amidon ; seule l’étiquette « Le plus du chef » sonne un peu convenue.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis fais chauffer un filet d’huile à feu moyen. Pose-le côté peau et laisse cuire 4 à 5 min sans le bouger ; retourne-le et cuis encore 1 à 2 min. Retire-le quand le centre est encore légèrement nacré : il finira de cuire en reposant 2 min.
> 
> **Le plus du chef :** une cuisson surtout côté peau protège la chair et la garde moelleuse.

Outils : read_meal_plan, read_meal_plan. 2641 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode concise et directement applicable, avec des temps, un repère visuel et une explication utile du rôle protecteur de la peau ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Le feu est trop fort, ou ta poêle est trop sèche : les oignons doivent cuire doucement, pas saisir. Baisse à feu moyen-doux, ajoute un filet d’huile ou une noix de beurre, puis remue toutes les 2–3 minutes ; compte 30 à 45 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond.
> 
> **Le plus du chef :** la caramélisation vient des sucres des oignons qui brunissent lentement ; monter le feu les brûle avant qu’ils aient le temps de fondre et de dorer.

Outils : read_meal_plan, read_meal_plan. 1670 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Des gestes précis et immédiatement utiles, avec une explication juste du brunissement lent ; seul « Le plus du chef » sonne un peu artificiel.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour bien dorer la surface, souvent avec un peu de matière grasse. **Braiser**, c’est faire dorer l’aliment, puis le cuire doucement et longtemps, à couvert, avec un peu de liquide : la viande devient tendre et la sauce prend du goût.

Outils : read_meal_plan, read_meal_plan. 1710 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Distinction claire et concise, mais un exemple de morceau pour chaque technique aiderait à savoir quand choisir l’une ou l’autre.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait, 1 œuf et 30 g de parmesan**. Bats-les ensemble, verse sur les courgettes et enfourne comme prévu ; le mélange prendra en cuisant.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2086 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Une substitution simple et bien dosée avec le stock disponible ; un conseil pour faire évaporer l’eau des courgettes avant cuisson aurait mieux garanti la tenue du gratin.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Dans ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as déjà de la sauce soja pour compléter la sauce ; le vinaigre de riz apporte l’acidité douce qui manque.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1874 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 2. Le remplacement est concret et sans alcool, mais une cuillère entière de vinaigre risque de rendre la sauce trop acide : mieux vaut le diluer, car le mirin apporte surtout du sucre, pas de l’acidité.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine avec un filet de citron si tu en as ; sinon, laisse-le tel quel. **Le plus du chef :** ajoute les herbes fraîches au dernier moment pour garder leur parfum.

Outils : read_meal_plan, read_meal_plan. 1479 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse courte et rassurante avec une bonne alternative citronnée, mais le « plus du chef » paraît un peu plaqué alors que la coriandre manque.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne cuisine pas ce poulet cru. La volaille crue se garde généralement **1 à 2 jours au réfrigérateur** ; jette-le, surtout si sa date limite est dépassée.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2073 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse nette et concise, mais jeter systématiquement est trop catégorique sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois.

Outils : read_meal_plan, read_meal_plan. 1039 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et sûre, mais il manque une brève explication du risque bactérien propre au riz pour comprendre l’importance du refroidissement rapide.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, 9 décembre. Les courgettes sont datées du 10 décembre ; les tomates cerises et le lait, du 12 décembre.
> 
> Les yaourts nature sont périmés depuis le 6 décembre : ne les consomme pas.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1571 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Réponse claire et exacte, avec une consigne adaptée pour les yaourts à DLC dépassée, mais ceux-ci méritaient de figurer en tête et les quantités auraient été utiles.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu as du lait de coco dans ton placard. Mais si tu n’en as vraiment plus, remplace les 400 ml par 300 ml de lait demi-écrémé et 100 ml d’eau : le dahl sera moins crémeux, mais ça marchera. Ajoute le lait avec les lentilles et les tomates comme prévu.
> 
> **Le plus du chef :** garde un petit feu doux après l’ajout du lait, pour éviter qu’il accroche au fond.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2558 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4, apprend 3 ; ligne « Le plus du chef ». Le remplacement est concret, mais le lait risque de cailler en cuisant avec les tomates : mieux vaudrait le verser en fin de cuisson ; « si tu n’en as vraiment plus » sonne aussi un peu insistant.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : il passe à 375 g de lentilles et reste prêt en 30 minutes.
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 40 cl d’eau
> 
> Fais revenir l’oignon et l’ail émincés 5 minutes dans un peu d’huile. Ajoute les épices et remue 1 minute, puis les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes en remuant de temps en temps. Sale à la fin et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** ajoute les épices avant les ingrédients liquides : une minute dans l’huile chaude libère leurs arômes.

Outils : read_meal_plan, read_meal_plan, read_recent_recipes, read_recipe. 4175 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 1 ; ligne « Le plus du chef ». Les quantités principales sont bien adaptées, mais l’eau reste à 40 cl sans conseil d’ajustement et le « plus du chef » répète une explication déjà donnée.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : le dahl mijotera sans trop réduire. Remue de temps en temps ; s’il est encore trop liquide à la fin, laisse-le épaissir 2 à 3 minutes sans couvercle.

Outils : read_meal_plan, read_meal_plan. 977 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse directe et pratique, avec un bon repère pour maîtriser l’évaporation et ajuster la consistance en fin de cuisson.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 2032 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question ni remplissage.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1463 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, fidèle au stock, avec « environ » pour signaler la quantité estimée.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur un repas chaleureux et épicé : **Dahl de lentilles corail**, qui se prépare en 30 minutes et dont les ingrédients essentiels sont dans ton stock.
> 
> Pour compléter le menu :
> - **Entrée :** carottes râpées au citron.
> - **Plat :** *Dahl de lentilles corail*, avec du riz basmati.
> - **Dessert :** gâteau au yaourt — mais il te faut des yaourts frais, ceux du frigo sont périmés depuis le 6 décembre.
> 
> Le dahl et le riz sont couverts par ton stock ; vérifie simplement la quantité de riz, qui est estimée. Il te faudra acheter les yaourts pour le dessert.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2855 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 4, apprend 1. Le menu est cohérent et adapté au stock, mais les courses oublient le sucre et la levure pour le gâteau au yaourt, et aucun repère culinaire réutilisable n’est donné.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock. Pour deux : fais fondre ½ oignon et 1 gousse d’ail, ajoute ½ c. à café de cumin et de paprika fumé, puis 200 g de tomates concassées, 100 ml de lait de coco et une boîte de pois chiches égouttés. Laisse mijoter 15 minutes et ajoute 100 g d’épinards pour les 2 dernières minutes.
> 
> Tu peux aussi changer de registre avec **Poulet rôti au citron et courgettes**, ou retrouver un plat mijoté avec **Dahl de lentilles corail**.
> 
> **Le plus du chef :** ajoute les épinards à la fin : ils gardent mieux leur couleur et leur texture.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3957 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et réalisable avec le stock, mais les deux alternatives sont peu incarnées et le « plus du chef » reste assez élémentaire.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commence par le paneer et les gambas mercredi, puis je répartis tes deux sortes de nouilles thaïes sur deux repas ; on termine samedi avec le houmous et les pitas, pour ton envie libanaise.
> 
> Tes six œufs et ton lait de coco achetés comptent aussi dans la cuisine. Pour les gambas, je pars bien de celles que tu dis avoir : elles ne figurent pas encore dans ton stock, je peux te proposer de les y ajouter.
> 
> **Mercredi midi — Palak paneer**
> 
> Il finit tes 250 g de paneer et coche ton envie d’indien dès le début de la semaine.
> 
> **Pour 2 · 35 min**  
> Prévois : 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g d’oignon, 2 gousses d’ail, 1 petit morceau de gingembre, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile, quelques brins de coriandre et 150 g de riz basmati.
> 
> 1. Lance le riz dans une casserole à part.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 7 min. Ajoute l’ail, le gingembre râpé et le garam masala ; remue 30 secondes.
> 3. Ajoute les épinards encore surgelés. Cuis 10 à 12 min, jusqu’à évaporation de l’excès d’eau.
> 4. Incorpore la crème et le paneer en cubes. Réchauffe doucement 5 min et termine avec la coriandre.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> C’est le bon créneau pour utiliser rapidement tes gambas crues et entamer les **Rice Stick Noodles Erawan 400 g**.
> 
> **Pour 2 · 25 min**  
> Prévois : 200 g de ces nouilles, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 1 gousse d’ail, 1 citron vert, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile et quelques brins de coriandre.
> 
> 1. Réhydrate les nouilles selon leur paquet, en les gardant légèrement fermes.
> 2. Mélange le tamarin, la sauce poisson, le sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile pendant 7 à 8 min. Ajoute l’ail puis les gambas.
> 4. Quand les gambas deviennent opaques à cœur, ajoute les nouilles et la sauce. Mélange 1 à 2 min ; termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Tu utilises aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges, sans refaire le même plat que mercredi.
> 
> **Pour 2 · 20 min**  
> Prévois : 200 g de nouilles larges, 3 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 gousse d’ail, 2 c. à soupe de sauce soja, 1 c. à café de sucre et 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon les indications du paquet, puis égoutte-les soigneusement.
> 2. Fais sauter les poivrons et le maïs dans l’huile pendant 8 min.
> 3. Ajoute l’ail haché. Pousse les légumes sur le côté, verse les œufs battus et brouille-les.
> 4. Ajoute les nouilles, la sauce soja et le sucre. Fais sauter 2 à 3 min à feu vif.
> 
> Il restera **200 g de Rice Stick Noodles Erawan** pour plus tard ; ton paquet de nouilles larges sera terminé.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Je garde ce poisson rapide pour vendredi : une sauce chaude et parfumée, sans longue préparation.
> 
> **Pour 2 · 30 min**  
> Prévois : 350 g de filets de merlu, 400 g de pulpe de tomates, 150 g d’oignon, 1 c. à café de cumin, quelques brins de thym frais, ½ citron jaune, 1 c. à soupe d’huile d’olive et 150 g de riz basmati.
> 
> 1. Lance le riz.
> 2. Fais fondre l’oignon émincé dans l’huile pendant 6 à 7 min.
> 3. Ajoute le cumin, la tomate et le thym. Laisse mijoter 10 min.
> 4. Dépose le merlu dans la sauce, couvre et cuis doucement 8 à 12 min selon son épaisseur, jusqu’à ce que sa chair soit opaque et se détache facilement. Termine avec le jus de citron.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Ton envie libanaise trouve sa place ici ; j’accompagne le houmous de boulgour et de poivrons pour en faire un vrai dîner.
> 
> **Pour 2 · 25 min**  
> Prévois : 300 g de pois chiches égouttés, 2 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 1 c. à soupe d’huile d’olive, ½ c. à café de cumin, 4 pains pita, 100 g de boulgour fin, 200 g de poivrons surgelés et 1 pincée de sumac.
> 
> 1. Couvre le boulgour d’eau bouillante selon son paquet et laisse gonfler.
> 2. Fais revenir les poivrons 8 à 10 min, puis mélange-les au boulgour avec le sumac.
> 3. Mixe les pois chiches avec le tahin, l’ail, le jus du citron vert, le cumin et l’huile. Ajoute progressivement quelques cuillerées d’eau froide pour obtenir une texture souple.
> 4. Grille les pitas directement depuis le congélateur et sers avec le houmous et le boulgour.
> 
> ### À décongeler
> 
> - **Mardi soir**, si tes gambas sont congelées : mets **300 g au réfrigérateur**, dans un récipient couvert, pour mercredi soir.
> - **Jeudi soir** : passe **350 g de merlu du congélateur au réfrigérateur**, dans un plat couvert, pour vendredi soir.
> - **Épinards, poivrons et maïs** : directement à la cuisson. **Pitas** : directement au grille-pain ou au four.
> 
> ### Courses
> 
> Le compte pour les ingrédients partagés :
> - **Ail : 5 gousses sur la semaine ; tu en as 4 → achète 1 tête**, qui couvre aussi le complément nécessaire au palak paneer.
> - **Citrons verts : 2 utilisés, 2 disponibles → rien à acheter.**
> - **Poivrons : 650 g utilisés sur 750 g → rien à acheter.**
> - **Œufs : 3 utilisés sur les 6 achetés → rien à acheter.**
> - **Riz basmati : 300 g sur la semaine → largement couvert.**
> 
> **Indispensable**
> - 1 tête d’ail.
> - 1 citron jaune pour le merlu.
> - 1 petit bouquet de thym frais.
> 
> **Optionnel**
> - Rien : tu as déjà de quoi accompagner les cinq repas.
> 
> Si le thym manque au magasin, garde simplement le cumin ; si le citron jaune manque, prends un citron vert supplémentaire.
> 
> ### À vérifier
> 
> Vérifie dès maintenant la date et la conservation des gambas, du paneer et de la crème : des gambas crues fraîches se gardent seulement 1 à 2 jours au réfrigérateur, sans dépasser leur DLC ; utilise la coriandre avant sa DLC du 10 décembre, vérifie qu’il reste au moins 2 c. à soupe d’huile d’olive et assez de pois chiches pour obtenir 300 g égouttés ; enfin, les tortillas de maïs Casa Azul sont périmées depuis le 18 novembre selon leur DDM, pas leur DLC : hors de ce menu, vérifie leur état et, seulement si rien n’est suspect, goûte-les avant utilisation.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 38668 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 3, apprend 3. Un plan complet et actionnable, fidèle au stock et aux envies, avec un bon compte des ingrédients et des décongélations ; les vérifications finales trop compactes et quelques répétitions alourdissent toutefois la lecture sur téléphone.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, organiser ton menu ou ta liste de courses, et tenir ton stock à jour. Tu veux qu’on trouve quoi manger ce soir ?

Outils : read_meal_plan, read_meal_plan. 1768 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une présentation courte et concrète, qui débouche naturellement sur le choix du repas de ce soir.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
