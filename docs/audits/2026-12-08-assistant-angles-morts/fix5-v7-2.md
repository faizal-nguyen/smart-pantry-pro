# Qualité des réponses de l'assistant — fix5-v7-2

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1911 USD.
Comparé à `fix3c-v7-2` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,03 (-0,07) |
| justesse | 4,34 (-0,21) |
| voix | 3,97 (+0,14) |
| forme | 4,28 (-0,17) |
| **ensemble** (quatre critères) | **4,16** (-0,08) |
| apprend (réponses culinaires) | 2,64 (+0,00) |

Lignes « Le plus du chef » : 12 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 29/29. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,20 (+0,25) | 2,20 |
| plat | 5 | 4,15 (-0,15) | 2,60 |
| technique | 4 | 4,25 (-0,13) | 3,25 |
| substitution | 3 | 3,83 (-0,58) | 2,67 |
| conservation | 3 | 4,17 (-0,08) | 3,00 |
| relance | 3 | 4,08 (+0,08) | 2,67 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,38 (+0,00) | 2,00 |
| semaine | 1 | 4,25 (-0,25) | 3,00 |
| accueil | 1 | 4,50 (-0,25) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et au parmesan**  
> Pour deux, 15 minutes : 200 g de spaghetti, 200 g d’épinards frais, 40 g de parmesan, 1 gousse d’ail, 1 c. à soupe de beurre et un peu de lait.  
> 1. Fais cuire les spaghetti. Pendant ce temps, fais fondre le beurre et l’ail haché dans une poêle.  
> 2. Ajoute les épinards et fais-les tomber 2 à 3 minutes. Verse un peu de lait, puis ajoute le parmesan.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson pour lier la sauce.
> 
> **Omelette aux courgettes et tomates cerises**  
> Environ 20 minutes : 4 œufs, 1 courgette et 150 g de tomates cerises. Fais dorer la courgette en dés, ajoute les tomates coupées, puis verse les œufs battus.
> 
> **Curry express de pois chiches**  
> Environ 25 minutes : 1 boîte de pois chiches, 1 boîte de tomates concassées, 200 g de riz basmati, 1 c. à café de cumin et un peu de harissa. Fais cuire le riz, puis mijote les pois chiches avec les tomates et les épices 15 minutes.
> 
> Les épinards frais et les blancs de poulet sont à consommer au plus tard demain.

Outils : read_meal_plan, read_meal_plan, read_inventory. 3042 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 3. Le choix des pâtes est rapide, concret et utilise les épinards urgents, mais trois propositions et le titre « hors bibliothèque » alourdissent inutilement la réponse.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je choisirais le **Dahl de lentilles corail** : il est bien dans tes ingrédients, il mijote en sauce et se prépare en 30 minutes. Le **Curry de pois chiches aux épinards** est une autre option, prête en 25 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2837 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Un choix clair et une seule alternative, bien ancrés dans le stock, mais aucun repère culinaire utile n’est transmis.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le bon choix : prêts en 20 minutes, pour deux, avec des ingrédients que tu as.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir l’ail émincé dans un peu d’huile d’olive, ajoute les tomates cerises coupées en deux et laisse-les fondre quelques minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson.
> 
> Vérifie seulement que tu as assez de spaghetti et d’huile d’olive.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2989 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 2. Une idée réalisable en 20 minutes et des gestes justes, mais il manque les quantités pour deux et une explication de l’intérêt de l’eau de cuisson.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et tous les ingrédients essentiels sont dans ton stock. Compte 40 minutes ; la recette est pour trois, donc vérifie les quantités si tu cuisines pour deux.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, find_recipes_using_ingredient. 2898 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Un choix pertinent et fidèle aux outils, mais sans repère culinaire réutilisable ni indication pratique pour lancer la préparation.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** est mon choix pour ce soir : chaud, épicé et mijoté, prêt en 30 minutes. La recette est pour deux et ses ingrédients essentiels sont dans ton stock.
> 
> Fais revenir ½ oignon émincé et 1 gousse d’ail dans un peu d’huile pendant 5 minutes. Ajoute ½ c. à café de curcuma et ½ c. à café de cumin, remue 1 minute, puis ajoute 125 g de lentilles corail rincées, 200 g de tomates concassées, 200 ml de lait de coco et 40 cl d’eau. Laisse frémir 20 minutes en remuant, sale à la fin et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent au bouillon.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 4006 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Un choix réconfortant et réalisable, avec des quantités précises et une explication utile sur les épices ; les étapes gagneraient à être aérées pour une lecture sur téléphone.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton **Dahl de lentilles corail** se fait en 30 minutes : il mijote doucement dans le lait de coco et les tomates.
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
> - 40 cl d’eau
> - Coriandre fraîche et un filet de citron, si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes.
> 3. Ajoute le curcuma et le cumin, puis remue 1 minute pour les faire chauffer.
> 4. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps.
> 5. Sale en fin de cuisson. Sers avec du riz, de la coriandre et un filet de citron.
> 
> **Le plus du chef :** fais chauffer les épices une minute dans l’huile : elles libèrent mieux leurs arômes avant que le liquide ne les refroidisse.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 5024 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette fidèle, complète et facile à suivre, avec un conseil aromatique utile malgré l’intitulé un peu convenu « Le plus du chef ».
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
> 1. Fais cuire les spaghetti dans une grande casserole d’eau bouillante peu salée, jusqu’à ce qu’ils soient juste al dente. Garde une tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec dans une grande poêle, 30 secondes, jusqu’à ce qu’il embaume.
> 3. Ajoute une petite louche d’eau de cuisson dans la poêle, puis les spaghetti. Fais-les sauter 1 minute.
> 4. Hors du feu, incorpore le pecorino en plusieurs fois, en remuant vivement. Ajoute un peu d’eau de cuisson, une cuillère à la fois, jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes.
> 
> Il te faut du pecorino romano ; tu as du parmesan, qui donnera une version plus douce et moins salée. **Le plus du chef :** ajoute le fromage hors du feu pour éviter qu’il ne fonde en paquets.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe. 5756 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Recette claire avec de bonnes proportions et le geste clé hors du feu, mais l’ouverture au parmesan puis l’exigence de pecorino rendent le choix du fromage inutilement ambigu.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta recette de **Blanquette de veau**, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La fiche est prévue pour six portions.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2652 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La liste des trois ingrédients manquants est exacte, claire et quantifiée ; il manque seulement une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est un bon choix pour ce soir : une sauce tomate relevée, prête en 25 minutes, pour deux.
> 
> Il te faut 4 œufs, 400 g de tomates concassées, 2 poivrons, 1 c. à café de harissa, 2 gousses d’ail et ½ c. à café de cumin. Fais revenir les poivrons en lanières avec l’ail, ajoute les tomates, la harissa et le cumin, puis laisse réduire 10 minutes. Casse les œufs dans la sauce, couvre et cuis 4 minutes.
> 
> Il te manque 2 poivrons. **Le plus du chef :** couvre la poêle après avoir ajouté les œufs : la vapeur cuit leur surface sans dessécher les jaunes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3295 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef ». La recette et les poivrons manquants sont bien indiqués, mais les étapes en bloc se lisent mal sur téléphone et le conseil sur les jaunes promet un peu trop.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, le **Chicken Katsu Ramen** est un bon choix : le poulet croustillant apporte du contraste au bouillon chaud, et la recette se prépare en 30 minutes pour deux.
> 
> Il te manque les nouilles ramen, le panko, 1 L de bouillon de volaille et 2 oignons nouveaux. La recette demande aussi 300 g de poulet, 3 œufs, 30 g de farine et 3 c. à soupe de sauce soja ; vérifie que tu en as assez.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3331 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 2. La recette et les manquants sont bien identifiés, mais la réponse te fait revérifier le stock déjà couvert et ne propose pas de l’inscrire au menu de jeudi soir.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le basmati colle surtout quand son amidon de surface n’est pas rincé, ou qu’il y a trop d’eau. Rince-le 3 à 4 fois jusqu’à ce que l’eau soit presque claire, puis cuis-le avec **1 volume de riz pour 1½ volume d’eau** : porte à ébullition, couvre, baisse au minimum **10 à 12 min**, puis laisse reposer **10 min hors du feu sans soulever le couvercle**. Égrène à la fourchette.
> 
> **Le plus du chef :** le repos finit d’absorber l’humidité et sépare les grains sans les casser.

Outils : read_meal_plan, read_meal_plan. 2984 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une méthode précise et facile à suivre, mais il manque le conseil de ne pas remuer pendant la cuisson et l’explication du repos reste approximative.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis fais chauffer une poêle à feu moyen avec 1 c. à café d’huile. Pose-le côté peau dessous et laisse cuire 4 à 5 min sans le déplacer ; retourne-le et cuis encore 1 à 2 min. Retire-le quand le centre est encore légèrement nacré : la chaleur finira la cuisson pendant 2 min de repos.
> 
> **Le plus du chef :** une cuisson douce et un retrait juste avant que le cœur soit complètement opaque gardent le saumon moelleux.

Outils : read_meal_plan, read_meal_plan. 2365 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une méthode concrète et facile à suivre, avec un bon repère de cuisson résiduelle ; les temps gagneraient à être adaptés à l’épaisseur et le « plus du chef » répète la consigne.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Le feu est trop fort, ou la poêle est trop sèche : les oignons brunissent en surface avant d’avoir le temps de fondre. Baisse à feu doux-moyen, ajoute un filet d’huile ou une noix de beurre, puis cuis-les 30 à 45 minutes en remuant toutes les 3 à 5 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond ; recommence au besoin.
> 
> **Le plus du chef :** la vraie caramélisation prend du temps : une chaleur douce fait évaporer l’eau des oignons sans brûler leurs sucres.

Outils : read_meal_plan, read_meal_plan. 1746 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un diagnostic clair et des gestes précis pour corriger la cuisson, avec un pourquoi utile malgré la formule un peu convenue « Le plus du chef ».
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire rapidement à feu vif pour dorer la surface, avec peu de matière grasse. **Braiser**, c’est d’abord faire dorer, puis cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.
> 
> **Le plus du chef :** pour bien saisir, laisse la viande tranquille quelques minutes dans une poêle bien chaude ; elle se détachera plus facilement quand une belle croûte se sera formée.

Outils : read_meal_plan, read_meal_plan. 1698 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Les définitions sont claires et le conseil pour saisir est utile, mais il manque les morceaux adaptés et le repère pour choisir entre les deux techniques.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Mélange **200 ml de lait avec 1 c. à soupe de farine** et un peu de parmesan : ça remplacera la crème dans ton gratin. Fouette bien la farine dans le lait avant de le verser pour éviter les grumeaux ; tes yaourts sont périmés depuis le 6 décembre, donc ne les utilise pas.
> 
> **Le plus du chef :** la farine épaissit le lait à la cuisson et donne une sauce qui nappe les courgettes.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2121 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une substitution simple, dosée et réalisable avec le stock ; le rôle épaississant de la farine est bien expliqué, mais le conseil de faire dégorger les courgettes à la poêle aurait mieux garanti un gratin non aqueux.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Dans ta sauce teriyaki, remplace le mirin par **1 c. à soupe de sauce soja, 1 c. à soupe d’eau et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as déjà la sauce soja ; laisse réduire doucement pour obtenir une sauce brillante.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1663 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 2, voix 4, forme 4, apprend 2. Le remplacement est concret mais ajoute beaucoup trop de sauce soja à une sauce déjà salée, et la réduction accentuera encore ce déséquilibre.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine avec un filet de citron si tu en as ; ça apporte la fraîcheur qui manque aux herbes. **Le plus du chef :** ajoute le citron juste avant de servir pour garder son goût vif.

Outils : read_meal_plan, read_meal_plan. 994 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse rassurante et directement utile, avec un bon conseil de finition au citron, malgré l’étiquette un peu artificielle « Le plus du chef ».
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne le cuisine pas, jette-le. Le poulet cru se garde seulement un à deux jours au réfrigérateur ; sa date limite de consommation prime aussi.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 1815 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Claire et concise, mais trop catégorique : il faut distinguer un emballage ouvert d’un emballage intact conservé au froid, dont la DLC indiquée est demain, et rappeler que l’odeur seule ne garantit pas la sécurité.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson, idéalement dans l’heure, et réchauffe-le bien chaud une seule fois.

Outils : read_meal_plan, read_meal_plan. 828 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse courte, sûre et directement utile, mais il manque une phrase sur le risque bactérien propre au riz pour expliquer pourquoi le refroidir vite.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet (600 g) et les épinards frais (200 g), dont la date limite est demain, 9 décembre. Les courgettes sont à utiliser avant le 10 décembre ; les tomates cerises et le lait, avant le 12 décembre.
> 
> Les yaourts sont périmés depuis le 6 décembre : ne les consomme pas.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2312 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Réponse claire et fiable, mais les yaourts déjà périmés gagneraient à figurer en tête pour respecter l’ordre d’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu as du lait de coco dans ton placard. Si tu veux le remplacer quand même, utilise 300 ml de lait demi-écrémé et ajoute 1 c. à soupe d’huile d’olive pour garder un peu d’onctuosité ; le dahl sera moins crémeux et moins parfumé.

Outils : read_meal_plan, read_meal_plan, read_inventory. 2397 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 5, apprend 2. La substitution est concrète et concise, mais le rappel du stock sonne correctif et le lait devrait être ajouté en fin de cuisson, à feu doux, pour limiter le risque qu’il tranche avec les tomates.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : il suffit de multiplier les quantités de la recette par 1,5.
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon
> - 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile, du sel et un filet de citron
> - Coriandre fraîche, facultative
> 
> Fais revenir l’oignon et l’ail 5 minutes dans l’huile. Ajoute les épices et remue 1 minute, puis verse les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps. Sale à la fin et sers avec du riz.
> 
> **Le plus du chef :** torréfier les épices une minute dans l’huile chaude libère leurs arômes avant qu’ils ne se diluent dans le liquide.

Outils : read_meal_plan, read_meal_plan, read_recent_recipes, read_recipe. 4788 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Les quantités sont claires et le conseil sur les épices est utile, mais l’eau reste à 40 cl au lieu de passer à 60 cl avec le reste de la recette.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : le dahl cuira doucement sans trop réduire. Remue une ou deux fois pendant les 20 minutes.

Outils : read_meal_plan, read_meal_plan. 1294 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 3. Réponse directe et bien calibrée, avec un pourquoi utile sur l’évaporation ; remuer un peu plus souvent limiterait le risque que les lentilles accrochent.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 2244 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1310 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, qui précise le riz, sa quantité estimée et son emplacement.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur le **Dahl de lentilles corail** : il est mijoté, parfumé, prêt en 30 minutes et la recette est pour six. Le **Curry de pois chiches aux épinards** est une bonne alternative, prêt en 25 minutes.
> 
> Les ingrédients essentiels sont dans ton stock pour ces deux plats. Pour le dessert, je choisirais une salade d’agrumes ou un gâteau au chocolat, mais il me faut vérifier ce que tu as avant de te proposer quelque chose de précis.
> 
> Pour le dahl, vérifie juste que tu as assez de riz : la quantité en placard est estimée.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 3002 ms, 3 appel(s) de modèle.
Notes : utilite 2, justesse 3, voix 3, forme 3, apprend 1. Le dahl est un choix pratique pour six, mais la réponse ne construit pas de vrai menu ni de liste d’achats, réclame une vérification du stock déjà lu et propose les épinards sans tenir compte de leur DLC avant samedi.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer du quotidien sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et ses ingrédients essentiels sont dans ton stock. Pour deux : fais revenir ½ oignon et 1 gousse d’ail, ajoute ½ c. à café de cumin et ½ c. à café de paprika fumé, puis 200 g de tomates concassées, 100 ml de lait de coco et une boîte de pois chiches égouttés. Laisse mijoter 15 minutes et ajoute 100 g d’épinards pour les 2 dernières minutes.
> 
> Autres envies pour varier : **Dahl de lentilles corail**, ou **Poulet rôti au citron et courgettes**. Les ingrédients essentiels sont présents pour ces deux recettes aussi.
> 
> **Le plus du chef :** ajoute les épinards à la fin : ils gardent mieux leur couleur et leur texture.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3552 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et fidèle au stock, mais la recette en bloc prend le pas sur l’inspiration et les deux autres idées restent de simples intitulés.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commencerais par le paneer et les gambas mercredi, puis tes deux sortes de nouilles : toutes tes envies tiennent dans la semaine, avec une soirée libanaise samedi.
> 
> Les quantités ci-dessous sont proposées pour **deux adultes**. Tes six œufs et ta boîte de lait de coco déjà achetés comptent bien parmi tes provisions.
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir tes 250 g de paneer et satisfaire ton envie d’indien. **35 min.**
> 
> **À préparer :** 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g d’oignon, 2 gousses d’ail, un morceau de gingembre de 2 cm, 2 c. à soupe de crème fraîche, 1 c. à soupe d’huile, mélange Palak Paneer Shan selon le dosage du sachet, quelques brins de coriandre et 150 g de riz basmati.
> 
> 1. Fais cuire le riz selon le paquet.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 7 min.
> 3. Ajoute l’ail, le gingembre râpé et le mélange d’épices ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et cuis 10 à 12 min, jusqu’à évaporation de leur eau.
> 5. Ajoute le paneer en cubes et la crème. Laisse chauffer doucement 5 min et termine avec la coriandre.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes **Rice Stick Noodles Erawan 400 g** servent ici, avec les gambas que tu viens d’acheter. **25 min.**
> 
> Tu as bien des gambas même si elles ne figurent pas encore dans ton frigo enregistré ; je te propose de les ajouter au stock.
> 
> **À préparer :** 200 g de nouilles, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 1 œuf, 1 gousse d’ail, 1 citron vert, quelques brins de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre et 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur paquet, en les gardant légèrement fermes.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 min. Ajoute l’ail puis les gambas ; cuis jusqu’à ce qu’elles soient opaques à cœur.
> 4. Pousse le tout sur le côté et brouille l’œuf dans la poêle.
> 5. Ajoute nouilles et sauce, mélange 2 min et termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Ton paquet **เส้นใหญ่ 200 g**, ce sont des nouilles de riz larges : il trouve sa place ici, plutôt que de rester au placard. **20 min.**
> 
> **À préparer :** les 200 g de nouilles larges, 3 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 gousse d’ail, ½ citron vert, 2 c. à soupe de sauce soja, 1 c. à café de sucre et 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet et égoutte-les bien.
> 2. Fais sauter les poivrons et le maïs dans l’huile pendant 8 min.
> 3. Ajoute l’ail haché, puis les œufs battus ; remue jusqu’à ce qu’ils soient pris.
> 4. Ajoute les nouilles, la sauce soja et le sucre. Fais sauter 2 à 3 min et termine avec le citron vert.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Je garde ce poisson rapide pour varier après les nouilles, avec une sauce qui accompagne bien ton riz basmati. **30 min.**
> 
> **À préparer :** 300 à 350 g de filets de merlu, 400 g de pulpe de tomates, 150 g d’oignon, 1 gousse d’ail, 150 g de riz basmati, ½ citron jaune, quelques brins de thym, 1 c. à café de cumin et 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 6 min.
> 3. Ajoute ail et cumin, puis la tomate et le thym. Laisse mijoter 10 min.
> 4. Dépose le merlu dans la sauce, couvre et cuis doucement 8 à 12 min selon l’épaisseur, jusqu’à ce que la chair soit opaque et se détache.
> 5. Termine avec le jus du demi-citron.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Pour ton envie libanaise, je garde ce plat et je complète l’assiette avec des poivrons au sumac. **25 min avec l’accompagnement.**
> 
> **À préparer :** 400 g de pois chiches égouttés, 3 c. à soupe de tahin, 1 gousse d’ail, ½ citron jaune, 3 c. à soupe d’huile d’olive, 4 pains pita, 300 g de poivrons surgelés, 1 c. à café de cumin et 1 c. à café de sumac.
> 
> 1. Fais sauter les poivrons avec 1 c. à soupe d’huile pendant 12 à 15 min, puis ajoute le sumac.
> 2. Mixe les pois chiches avec le tahin, l’ail, le citron et le cumin.
> 3. Ajoute progressivement 4 à 6 c. à soupe d’eau froide pour obtenir une texture souple.
> 4. Réchauffe les pitas directement depuis le congélateur au four ou au grille-pain.
> 5. Verse les 2 c. à soupe d’huile restantes sur le houmous et sers avec les poivrons.
> 
> ### À décongeler
> 
> - **Mardi soir :** si tes gambas sont surgelées, passe 300 g au réfrigérateur, dans un récipient couvert, pour mercredi soir.
> - **Jeudi soir :** passe 300 à 350 g de merlu au réfrigérateur, dans un plat couvert, pour vendredi soir.
> - Épinards, poivrons, maïs et pitas : **directement à la cuisson**, sans décongélation.
> 
> ### Courses
> 
> **Le compte pour les cinq repas**
> - **Ail :** 6 gousses utilisées, 4 disponibles → il manque 2 gousses.
> - **Citrons verts :** 1½ utilisé sur tes 2 → aucun achat.
> - **Citron jaune :** 1 pour le merlu et le houmous → 1 à acheter.
> - **Poivrons :** 750 g utilisés sur tes 750 g → tout le sachet.
> - **Œufs :** 4 utilisés sur les 6 achetés → il en reste 2.
> - **Nouilles :** 200 g d’Erawan et les 200 g de เส้นใหญ่ → il reste 200 g d’Erawan.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 1 citron jaune.
> - 1 petit bouquet de thym, pour le merlu.
> - Des gambas **seulement si ton achat représente moins de 300 g décortiquées** : complète jusqu’à cette quantité.
> 
> **Optionnel**
> - Rien : la chapelure panko peut attendre, puisque ton envie libanaise est couverte.
> 
> **Repli au magasin :** sans citron jaune, utilise le demi-citron vert restant pour le merlu et un peu d’eau froide supplémentaire dans le houmous ; sans thym, termine le poisson avec une pincée de sumac.
> 
> ### À vérifier
> 
> Vérifie dès maintenant la date et l’ouverture du paneer et de la crème, dont je ne connais pas les dates ; si les gambas sont fraîches, garde-les au froid et cuisine-les mercredi au plus tard, dans les 1 à 2 jours suivant l’achat et avant leur DLC ; utilise la coriandre mercredi, avant sa DLC du 10 décembre ; enfin, tes Tortillas de maïs Casa Azul sont périmées depuis le 18 novembre côté DDM : hors menu ici, elles demandent une vérification de l’emballage, de l’aspect et de l’odeur avant d’en goûter.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 42470 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3. Un plan complet, actionnable et bien raccordé au stock, avec recettes et décongélation ; le repli du houmous gagnerait à conserver un ingrédient acide plutôt qu’à remplacer le citron par de l’eau.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, organiser ton menu ou mettre à jour tes courses et ton stock. Tu veux cuisiner quoi aujourd’hui ?

Outils : read_meal_plan, read_meal_plan. 1152 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation courte et naturelle qui ouvre la conversation, mais des exemples concrets de demandes seraient plus parlants que l’énumération des fonctions.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
