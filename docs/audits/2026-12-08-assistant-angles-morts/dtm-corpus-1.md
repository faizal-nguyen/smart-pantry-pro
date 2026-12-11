# Qualité des réponses de l'assistant — dtm-corpus-1

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2890 USD.
Comparé à `abc-corpus-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,24 (-0,07) |
| justesse | 4,41 (-0,10) |
| voix | 4,03 (+0,00) |
| forme | 4,41 (-0,07) |
| **ensemble** (quatre critères) | **4,28** (-0,06) |
| apprend (réponses culinaires) | 3,08 (-0,04) |

Lignes « Le plus du chef » : 11 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 29/29. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,10 (-0,25) | 2,40 |
| plat | 5 | 4,15 (-0,20) | 2,80 |
| technique | 4 | 4,56 (-0,06) | 3,75 |
| substitution | 3 | 4,42 (+0,33) | 3,33 |
| conservation | 3 | 4,50 (+0,17) | 4,00 |
| relance | 3 | 4,00 (-0,17) | 3,33 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,63 (+0,13) | 2,00 |
| semaine | 1 | 4,25 (-0,25) | 4,00 |
| accueil | 1 | 4,25 (-0,25) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger aujourd’hui.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et au parmesan — pour deux**  
> 15 min. Il te faut 200 g de spaghetti, 200 g d’épinards frais, 40 g de beurre, 60 g de parmesan et 1 gousse d’ail.  
> 1. Fais cuire les spaghetti dans l’eau bouillante salée.  
> 2. Pendant ce temps, fais fondre le beurre avec l’ail haché, ajoute les épinards et remue jusqu’à ce qu’ils tombent.  
> 3. Ajoute les spaghetti égouttés avec une petite louche d’eau de cuisson, puis le parmesan ; mélange jusqu’à obtenir une sauce brillante.
> 
> **Dahl de lentilles corail aux épinards**  
> 30 min. Lentilles corail, tomates concassées, lait de coco, oignon, ail, cumin et curcuma ; laisse mijoter et sers avec du riz basmati.
> 
> **Poulet épicé aux courgettes et au riz**  
> 35 min. Blancs de poulet, courgettes, riz basmati, oignon, ail, harissa et tomates concassées ; fais mijoter le poulet et les légumes pendant que le riz cuit.
> 
> Les épinards et les blancs de poulet sont à consommer au plus tard demain, et les blancs de poulet doivent être bien cuits à cœur.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2805 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 3, apprend 2. Le choix des pâtes est rapide et bien détaillé, mais les deux autres plats et les avertissements alourdissent la réponse, sans expliquer le rôle de l’eau de cuisson dans la sauce.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : il est déjà faisable avec tes ingrédients et prêt en 30 minutes. Fais-le mijoter avec du riz pour en faire un repas complet ; la recette est pour quatre, donc tu auras des restes pour deux.
> 
> Autre option plus rapide : **Curry de pois chiches aux épinards**, prêt en 25 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_recipe. 2999 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 1. Le choix est clair et bien ancré dans les recettes disponibles, mais les restes pour deux supposent la taille du foyer et le riz devrait être cuit à part, pas mijoté dans le dahl.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes et tu as les ingrédients pour deux.
> 
> 1. Fais cuire **200 g de spaghetti** dans l’eau bouillante. Garde une louche d’eau de cuisson.
> 2. Pendant ce temps, fais revenir **2 gousses d’ail** dans **3 c. à soupe d’huile d’olive**. Ajoute **250 g de tomates cerises** et laisse-les éclater doucement.
> 3. Mélange les pâtes avec les tomates, un peu d’eau de cuisson et **40 g de parmesan**.
> 
> **Le plus du chef :** l’eau amidonnée des pâtes aide l’huile et le parmesan à former une sauce qui enrobe les spaghetti.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe. 2614 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une proposition immédiatement réalisable, bien dosée pour deux, avec un repère utile sur l’eau de cuisson ; quelques temps de cuisson rendraient les gestes encore plus précis.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est le meilleur choix pour finir les deux d’un coup : il est prêt en 40 minutes et les ingrédients essentiels sont dans ton stock. La recette est pour trois ; pour deux, compte environ 350 g de poulet et 1 à 2 courgettes.
> 
> Le **Gratin de courgettes** est une autre possibilité, mais il ne finira pas le poulet et il te manque 200 ml de crème fraîche.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_recipe, find_recipes_using_ingredient. 3086 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le choix est pertinent et fidèle aux outils, mais quelques gestes de préparation seraient plus utiles que l’alternative qui ne finit pas le poulet.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je partirais sur le **Dahl de lentilles corail** : chaud, épicé et bien mijoté, parfait quand il fait froid. Il est prêt en 30 minutes et les ingrédients essentiels sont dans ton stock.
> 
> Pour deux : fais revenir ½ oignon émincé et 1 gousse d’ail dans un peu d’huile pendant 5 minutes. Ajoute ½ c. à café de curcuma et de cumin, remue 1 minute, puis verse 125 g de lentilles corail rincées, 200 g de tomates concassées, 200 ml de lait de coco et 20 cl d’eau. Laisse frémir 20 minutes en remuant, sale en fin de cuisson et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se diffusent dans le mijoté.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_recipe. 3382 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un choix réconfortant, réalisable et bien expliqué, malgré une recette en bloc un peu dense sur téléphone et un « plus du chef » assez convenu.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour ton **Dahl de lentilles corail**, compte 30 minutes au total. La fiche est pour 4 ; voici les quantités pour deux.
> 
> 1. Rince **150 g de lentilles corail**. Fais revenir **1 oignon émincé** dans **1 c. à soupe d’huile**, 5 minutes.
> 2. Ajoute **1 gousse d’ail hachée**, **1 c. à café de curry** et **½ c. à café de cumin**. Remue 30 secondes.
> 3. Verse les lentilles et **400 ml d’eau**. Laisse mijoter à feu doux 15 à 20 minutes, en remuant de temps en temps, jusqu’à ce qu’elles soient fondantes. Sale et ajoute un peu d’eau si le dahl épaissit trop.
> 4. Sers avec du riz : le dahl seul ne fait pas un repas complet.
> 
> **Le plus du chef :** les lentilles corail épaississent en cuisant ; garde un peu d’eau chaude à portée pour régler la texture à la fin.

Outils : read_meal_plan, read_meal_plan, read_recent_recipes, search_recipes. 3719 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 2, voix 3, forme 4, apprend 3 ; ligne « Le plus du chef » ; **fait inventé**. La marche à suivre est pratique, mais les quantités et les étapes sont présentées comme celles de ta fiche sans être fournies par les outils ; affirmer que le dahl seul ne fait pas un repas complet est aussi trop catégorique.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> La cacio e pepe est parfaite avec tes spaghetti et ton parmesan : pour deux, compte 200 g de pâtes, 80 g de parmesan et 1 c. à café de poivre noir fraîchement moulu. Prête en 20 minutes.
> 
> 1. Fais bouillir une casserole d’eau, sale-la légèrement et cuis les spaghetti al dente. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec dans une grande poêle, à feu doux, 1 minute, jusqu’à ce qu’il embaume.
> 3. Ajoute une louche d’eau de cuisson dans la poêle. Verse les pâtes égouttées et mélange.
> 4. Hors du feu, ajoute le parmesan râpé petit à petit en remuant vivement. Détends avec un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes. Sers aussitôt.
> 
> **Le plus du chef :** ajoute le fromage hors du feu : une chaleur trop forte le fait se resserrer en paquets au lieu de former une sauce lisse.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory. 5702 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et bien proportionnée, avec le bon geste expliqué pour l’émulsion ; il manque seulement la précision que le parmesan remplace ici le pecorino traditionnel.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta **Blanquette de veau**, il te manque le tendron de veau (1 kg), les champignons de Paris (250 g) et la crème fraîche (200 ml). La recette est prévue pour six ; tu as aussi les autres ingrédients nécessaires.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 4084 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Réponse claire et exacte sur les trois manquants, mais elle ne détaille pas les ingrédients déjà présents et ne propose pas de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> Pour ce soir, je te propose **Ojja aux œufs** : une sauce tomate relevée, prête en 25 minutes, pour deux. Fais revenir 2 poivrons en lanières avec 2 gousses d’ail, ajoute 400 g de tomates concassées, 1 c. à café de harissa et ½ c. à café de cumin, puis laisse réduire 10 minutes. Casse 4 œufs dans la sauce, couvre et cuis 4 minutes.
> 
> Il te manque 2 poivrons.
> 
> **Le plus du chef :** couvre juste après avoir cassé les œufs : la vapeur cuit leur surface sans dessécher les jaunes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_food_guidance. 4554 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». La recette est fidèle et le manque de poivrons clairement signalé, mais des étapes séparées seraient plus lisibles et une proposition d’achat ou d’adaptation faciliterait le passage à l’action.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, **Chicken Katsu Ramen** est le bon choix : un ramen complet avec poulet croustillant, prêt en 30 minutes pour deux. Il te manque les nouilles ramen (200 g), le panko (60 g), le bouillon de volaille (1 L) et deux oignons nouveaux.
> 
> Le bouton sous ma réponse te permet de le mettre au menu jeudi soir si tu veux.
> 
> **Le plus du chef :** aplatis le poulet avant de le paner : il dore plus régulièrement et reste moelleux.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe ; boutons : « Mettre au menu jeudi soir ». 4372 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition précise et fidèle à la recette, avec les achats quantifiés et un conseil utile, mais elle gagnerait à rappeler ce que tu as déjà plutôt qu’à expliquer le bouton.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> **Le plus souvent, c’est l’amidon en surface et un peu trop d’eau.** Si tu remues pendant la cuisson, les grains libèrent encore plus d’amidon et s’agglutinent.
> 
> Pour un basmati bien détaché, en casserole :
> 1. **Rince-le à l’eau froide 3 à 4 fois**, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 2. Mets **1 volume de riz pour 1,5 volume d’eau froide** dans une petite casserole avec un couvercle bien ajusté.
> 3. Porte à frémissement, couvre et baisse au feu minimum. Laisse cuire **10 à 12 minutes sans remuer ni soulever le couvercle**.
> 4. Coupe le feu et laisse reposer **10 minutes à couvert**, puis sépare doucement les grains à la fourchette.
> 
> Si les grains sont mous et s’écrasent, c’est surtout un excès d’eau ou de cuisson ; s’ils gardent leur forme mais sont collants en surface, commence par améliorer le rinçage.

Outils : read_meal_plan, read_meal_plan. 5831 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 5. Une méthode précise et fiable, enrichie d’un diagnostic simple entre grains trop cuits et amidon de surface, qui aide vraiment à corriger le problème.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> **Le plus fiable : cuis-le surtout côté peau, à feu moyen, puis retourne-le brièvement.** Le feu trop fort dessèche l’extérieur avant que le cœur soit cuit.
> 
> Pour un pavé de **2 à 3 cm d’épaisseur** :
> 1. Éponge-le bien et sale-le juste avant cuisson.
> 2. Chauffe une poêle avec **1 c. à café d’huile**, à feu moyen. Pose le saumon **côté peau**, puis appuie doucement avec une spatule pendant **20 secondes**.
> 3. Laisse cuire **5 à 7 minutes**, sans le déplacer : la chair doit devenir opaque sur environ les deux tiers de la hauteur.
> 4. Retourne-le et cuis encore **1 à 2 minutes**, puis retire-le aussitôt de la poêle.
> 
> **Le repère prudent est 63 °C à cœur**, mesurés en piquant le thermomètre par le côté jusqu’au centre. Sans peau, compte plutôt **3 à 4 minutes par face**, à ajuster selon l’épaisseur.
> 
> **Le plus du chef :** évite d’appuyer sur le pavé pendant la cuisson : tu chasserais son jus.

Outils : read_meal_plan, read_meal_plan. 7499 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Méthode concrète avec de bons repères visuels et thermométriques ; il manque un bref repos et une distinction entre l’appui initial pour plaquer la peau et la pression en cours de cuisson.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons brunissent en surface avant d’avoir le temps de ramollir et de caraméliser. Mets le feu moyen-doux, ajoute une pincée de sel et remue toutes les 2 à 3 minutes ; compte 30 à 45 minutes pour des oignons bien fondants et dorés. S’ils accrochent, ajoute 1 c. à soupe d’eau et baisse encore le feu.
> 
> **Le plus du chef :** la caramélisation vient surtout d’une cuisson lente ; une poêle trop chaude brûle les sucres avant que les oignons aient rendu leur eau.

Outils : read_meal_plan, read_meal_plan. 1811 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Des gestes précis et immédiatement utiles, mais le « plus du chef » répète le diagnostic avec une explication un peu simplifiée du rôle de l’eau et de la chaleur.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire à feu vif avec un peu de matière grasse pour former une croûte dorée : par exemple, un steak dans une poêle bien chaude, 1 à 2 minutes par face pour le colorer. Selon son épaisseur, il faudra poursuivre la cuisson plus doucement.
> 
> **Braiser**, c’est cuire longtemps, à couvert et à feu doux, avec un fond de liquide : par exemple, du bœuf à mijoter pendant 2 à 3 heures, jusqu’à ce qu’il soit tendre.
> 
> On fait souvent les deux : **on saisit d’abord pour le goût, puis on braise pour attendrir.**

Outils : read_meal_plan, read_meal_plan. 4636 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4. Une distinction claire et concrète, avec des exemples et un excellent repère final sur la complémentarité des deux techniques.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** ; tu as les deux. Verse sur les courgettes, puis ajoute du parmesan. Évite les yaourts : ils sont périmés depuis le 9 décembre. **Le plus du chef :** sale les courgettes et laisse-les dégorger 15 minutes, puis éponge-les : le gratin rendra moins d’eau.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1773 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une substitution simple, dosée et réalisable avec le stock, assortie d’un bon conseil pour limiter l’eau des courgettes ; seule l’étiquette « Le plus du chef » sonne un peu artificielle.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as déjà de la sauce soja ; le vinaigre de riz apporte l’acidité et le sucre compense la douceur du mirin.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1624 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 3. Le remplacement est clair et sans alcool, mais une cuillère entière de vinaigre donnera une sauce trop acide : mieux vaut le diluer avec de l’eau sucrée.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Non, ton dahl sera très bon sans : la coriandre fraîche apporte surtout de la fraîcheur à la fin, elle ne fait pas la base du goût. Tu peux simplement l’omettre, sans changer la cuisson ni les autres épices.

Outils : read_meal_plan, read_meal_plan. 2463 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Une réponse courte et rassurante qui explique bien le rôle de la coriandre ; une touche de citron proposée en option aurait complété le conseil.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, je ne te conseille pas de cuisiner ce poulet cru. La volaille crue se garde seulement un à deux jours au frais ; jette-le, même s’il sent normal.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context, read_recipe, read_recipe. 2366 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Réponse nette et concise, avec un bon rappel sur l’odeur, mais elle applique la règle des un à deux jours sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> **1 à 2 jours au réfrigérateur, à 4 °C maximum**, dans une boîte fermée. Refroidis-le rapidement en l’étalant dans un récipient peu profond, puis mets-le au frais sans dépasser **2 heures à température ambiante**.
> 
> Réchauffe seulement la portion nécessaire, bien fumante à cœur. S’il est resté toute la nuit dehors, jette-le : certaines toxines peuvent résister au réchauffage, même si le riz sent bon.

Outils : read_meal_plan, read_meal_plan. 3523 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 5. Réponse claire et directement applicable, avec un excellent rappel sur les toxines résistantes au réchauffage ; seule manque la consigne explicite de ne réchauffer qu’une fois.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, samedi 12 décembre. Les courgettes sont datées de dimanche 13 ; les tomates cerises et le lait, de mardi 15.
> 
> Les yaourts nature sont périmés depuis le 9 décembre : ne les consomme pas.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1834 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Les dates et la consigne sur les yaourts à DLC dépassée sont exactes, mais les yaourts devraient apparaître en tête et les quantités aideraient à s’organiser.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu as du lait de coco dans ton placard, donc tu peux garder la recette telle quelle. Si tu veux le remplacer quand même, mets **300 ml de lait demi-écrémé** à la place et garde les **40 cl d’eau** : le dahl sera moins crémeux et moins riche, mais ça fonctionne.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1559 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4, apprend 3. Le remplacement est concret et son effet expliqué, mais mieux vaudrait accueillir l’hypothèse sans corriger la personne et ajouter le lait en fin de cuisson pour limiter le risque qu’il tranche avec les tomates.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, le **Dahl de lentilles corail** prend 30 minutes : compte 375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et autant de cumin. Sers-le avec du riz.
> 
> 1. Fais revenir l’oignon émincé et l’ail dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 2. Ajoute les lentilles rincées, les tomates, le lait de coco et 400 ml d’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.
> 3. Sale à la fin et ajoute un filet de citron. La coriandre fraîche est facultative.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : read_meal_plan, read_meal_plan, read_recent_recipes, read_recipe. 2973 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef ». Les ingrédients sont bien recalculés, mais l’eau reste à 400 ml au lieu des 600 ml proportionnels ; une liste courte avec un repère pour ajuster la consistance aurait été plus pratique.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert : le dahl mijotera sans trop réduire. Remue une ou deux fois pendant les 20 minutes ; s’il devient trop épais, ajoute un peu d’eau.

Outils : read_meal_plan, read_meal_plan. 879 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 4. Réponse directe et pratique, avec le bon repère sur l’évaporation et un ajustement simple si le dahl épaissit trop.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 1631 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle aux ajouts effectués, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard. La quantité est estimée.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1702 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe, exacte et concise, qui indique clairement la quantité estimée et son emplacement.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur **Poulet rôti au citron et courgettes** : c’est convivial pour six et ça te laisse le temps de profiter de tes invités pendant que le four travaille. La recette est donnée pour six et les ingrédients essentiels sont dans ton stock.
> 
> En accompagnement, sers du riz ; pour commencer, une salade verte fera l’affaire. Tu peux aussi choisir **Dahl de lentilles corail**, servi avec du riz, si tu préfères un repas mijoté et épicé.
> 
> **Le plus du chef :** laisse le poulet reposer une dizaine de minutes après le four : les jus se répartissent et la viande reste plus juteuse.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_recipe. 4027 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Un choix convivial et un conseil de repos utile, mais le menu reste incomplet sans dessert ni point sur les achats à prévoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer des plats habituels, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock.
> 
> **Dahl de lentilles corail** est une autre option, plus mijotée, avec du riz pour en faire un repas complet. **Poulet rôti au citron et courgettes** te change des plats en sauce, mais demande 40 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe, read_recipe. 2816 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 4, apprend 1. Trois idées faisables et fidèles au stock, mais deux plats très proches et des descriptions peu évocatrices limitent l’inspiration, sans véritable repère culinaire à retenir.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commence par le paneer ce vendredi, puis les gambas samedi : tu finis le frais en premier, tu cuisines tes deux sortes de nouilles et tu gardes le repas libanais pour jeudi.
> 
> **Vendredi 11 décembre soir — Palak paneer**
> 
> Ton envie d’indien, avec les 250 g de paneer à finir et du riz pour accompagner la sauce.
> 
> **Pour 2 — 35 min, riz compris.** Prévois : 250 g de paneer, 400 g d’épinards surgelés, 150 g de riz basmati, 150 g d’oignon, 2 gousses d’ail, 1 c. à café de gingembre râpé, 2 c. à soupe de crème, du mélange Palak Paneer Shan selon les indications du sachet et 1 c. à soupe d’huile.
> 
> 1. Lance le riz selon son paquet.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 8 min. Ajoute l’ail, le gingembre et le mélange d’épices ; remue 30 secondes.
> 3. Ajoute les épinards directement surgelés et un petit fond d’eau. Couvre et cuis 12 à 15 min.
> 4. Incorpore la crème et le paneer en cubes. Réchauffe doucement 5 min et sers avec le riz.
> 
> **Samedi 12 décembre soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes **Rice Stick Noodles Erawan** rencontrent les gambas crues que tu as achetées, avec une sauce acidulée plutôt qu’une sauce lourde.
> 
> **Pour 2 — 30 min, hors décongélation.** Prévois : 200 g de nouilles Erawan, 300 g de gambas crues décortiquées, 250 g de poivrons surgelés, 2 œufs, 1 gousse d’ail, 1 citron vert, quelques brins de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre et 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur paquet, en les gardant légèrement fermes.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau ; ajuste la quantité de tamarin si ta pâte est très concentrée.
> 3. Fais sauter les poivrons dans l’huile jusqu’à évaporation de leur eau, puis ajoute l’ail et les gambas.
> 4. Quand les gambas sont presque cuites, pousse-les sur le côté et brouille les œufs dans la poêle.
> 5. Ajoute nouilles et sauce, mélange 1 à 2 min. Les gambas doivent être opaques à cœur ; termine avec le citron vert et la coriandre.
> 
> **Mercredi 16 décembre midi — Poulet rôti au paprika fumé et grenailles**
> 
> Un déjeuner surtout pris en charge par le four, qui utilise un sachet de hauts de cuisse et toutes tes grenailles.
> 
> **Pour 2 — 55 min.** Prévois : 1 sachet de 4 hauts de cuisse, 500 g de grenailles, 150 g d’oignon, 3 gousses d’ail, quelques brins de thym frais, 2 c. à café de paprika fumé et 1 c. à soupe d’huile d’olive.
> 
> 1. Chauffe le four à 210 °C. Coupe les grenailles en deux et l’oignon en quartiers.
> 2. Mélange légumes, ail, thym, huile et paprika dans un plat. Sale légèrement.
> 3. Pose le poulet dessus et enfourne 40 à 45 min.
> 4. Vérifie la cuisson : **74 °C à cœur pour la sécurité ; 80 à 90 °C pour des hauts de cuisse plus tendres**. Laisse reposer 5 min.
> 
> **Mercredi 16 décembre soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Ton paquet **เส้นใหญ่**, ce sont des nouilles de riz larges : je l’utilise ici pour varier la texture, sans refaire le plat de samedi.
> 
> **Pour 2 — 25 min.** Prévois : les 200 g de nouilles larges, 4 œufs, 250 g de poivrons surgelés, 200 g d’épinards surgelés, 1 gousse d’ail, 1 c. à café de gingembre râpé, 2 c. à soupe de sauce soja, 1 c. à café de sucre et 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet, puis égoutte-les soigneusement.
> 2. Fais revenir les légumes surgelés dans une grande poêle jusqu’à évaporation de leur eau.
> 3. Ajoute l’ail et le gingembre, remue 30 secondes, puis verse les œufs battus et brouille-les.
> 4. Ajoute les nouilles, la sauce soja et le sucre. Fais sauter 2 à 3 min, en soulevant délicatement les nouilles.
> 
> **Jeudi 17 décembre soir — Houmous maison et pitas grillées**
> 
> Ton repas libanais, servi avec des poivrons chauds au sumac pour en faire une vraie assiette.
> 
> **Pour 2 — 20 min avec les légumes.** Prévois : 400 g de pois chiches égouttés, 4 pitas, les 250 g de poivrons restants, 2 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 1 c. à soupe d’huile d’olive, ½ c. à café de cumin et 1 c. à café de sumac.
> 
> 1. Fais sauter les poivrons directement surgelés pendant 10 à 12 min.
> 2. Pendant ce temps, mixe les pois chiches avec le tahin, l’ail, le jus du citron vert et le cumin.
> 3. Ajoute de l’eau froide, une cuillerée à la fois, pour obtenir un houmous souple.
> 4. Réchauffe les pitas directement depuis le congélateur. Termine les poivrons avec l’huile et le sumac, puis sers ensemble.
> 
> ### À décongeler
> - **Vendredi soir :** si tes gambas sont congelées, passe la portion au réfrigérateur, dans un récipient couvert, pour samedi soir.
> - **Mardi 15 au matin :** passe un sachet de hauts de cuisse au réfrigérateur pour mercredi midi ; laisse davantage de temps si les morceaux forment un bloc épais.
> - Épinards, poivrons et pitas restent au congélateur jusqu’à leur cuisson.
> 
> ### Courses
> 
> **Le compte pour les cinq repas**
> - **Ail : 8 gousses utilisées, 4 présentes → acheter au moins 4 gousses.**
> - **Citrons verts : 2 utilisés sur les 2 présents.**
> - **Œufs : 6 utilisés sur la boîte de 6 déjà achetée.**
> - **Poivrons : 750 g utilisés sur 750 g ; épinards : 600 g sur 600 g.**
> - **Nouilles : 200 g de chaque variété ; il restera 200 g d’Erawan.**
> - Le lait de coco déjà acheté reste pour un autre repas.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 1 petit bouquet de thym frais.
> - De quoi atteindre **400 g de pois chiches égouttés**, seulement si tes deux boîtes n’y suffisent pas.
> 
> **Optionnel**
> - Huile d’olive, seulement si le fond de ta bouteille est trop juste pour les 2 c. à soupe prévues.
> 
> Si tu ne trouves pas de thym, fais le poulet au paprika seul ; si les gambas ne sont plus utilisables, tes filets de merlu peuvent les remplacer samedi. Tes gambas ne sont pas encore notées dans ton frigo : je peux les ajouter au stock.
> 
> ### À vérifier
> Vérifie aujourd’hui la date et l’ouverture du paneer et de la crème ; cuisine les gambas fraîches sous un à deux jours, sans dépasser leur DLC ; utilise la coriandre samedi avant sa date du 13 décembre ; tes tortillas sont périmées depuis le 21 novembre, mais c’est une DDM : hors de ce plan, vérifie l’emballage et l’absence de moisissure avant de les goûter.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan. 37411 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4. Un plan précis et réalisable qui exploite bien le stock et sécurise les décongélations, mais il manque la proposition de validation partielle du menu et d’enregistrement des deux recettes hors bibliothèque.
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

> Je peux t’aider à choisir un repas avec ce qu’il y a dans ton frigo, te guider pas à pas pour une recette, retrouver tes recettes, organiser le menu ou mettre à jour tes courses et ton stock. Dis-moi ce que tu as envie de manger, ou ce que tu as sous la main.

Outils : read_meal_plan, read_meal_plan. 953 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Une présentation claire et accueillante qui invite à passer à l’action, mais l’énumération des fonctions manque un peu de vie et d’exemples concrets de demandes.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
