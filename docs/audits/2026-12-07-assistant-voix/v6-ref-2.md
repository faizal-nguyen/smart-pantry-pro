# Qualité des réponses de l'assistant — v6-ref-2

Corpus `assistant-quality-v6`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1808 USD.
Comparé à `v6-ref-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,10 (+0,00) |
| justesse | 4,45 (-0,14) |
| voix | 3,83 (-0,07) |
| forme | 4,34 (-0,03) |
| **ensemble** (quatre critères) | **4,18** (-0,06) |
| apprend (réponses culinaires) | 2,56 (-0,12) |

Lignes « Le plus du chef » : 12 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 29/29. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,00 (-0,25) | 2,00 |
| plat | 5 | 4,05 (+0,10) | 2,60 |
| technique | 4 | 4,38 (+0,06) | 4,00 |
| substitution | 3 | 4,17 (+0,00) | 2,33 |
| conservation | 3 | 4,33 (+0,17) | 3,00 |
| relance | 3 | 4,00 (-0,50) | 2,33 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,75 (+0,00) | 1,00 |
| semaine | 1 | 4,00 (-0,25) | 3,00 |
| accueil | 1 | 4,50 (+0,00) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais un curry express de lentilles corail et pois chiches : c’est chaud, épicé et prêt en 25 minutes.
> 
> Idées chef hors bibliothèque
> 
> **Curry de lentilles corail et pois chiches — mon choix**
> Pour 2, 25 min. Fais revenir un oignon avec 1 c. à café de cumin et de curcuma, ajoute 150 g de lentilles corail, ½ boîte de tomates concassées, ½ boîte de lait de coco et 300 ml d’eau avec un peu de bouillon. Laisse mijoter 15 à 18 min, puis ajoute une boîte de pois chiches égouttés et une pointe de harissa. Sers avec 120 g de riz basmati cuit à côté.
> 
> **Spaghetti aux épinards et tomates cerises**
> Environ 20 min. Fais cuire 180 g de spaghetti ; poêle 200 g d’épinards et 150 g de tomates cerises avec de l’ail et de l’huile d’olive, puis mélange avec un peu de parmesan.
> 
> **Omelette aux courgettes et parmesan**
> Environ 20 min. Fais dorer une courgette en dés avec un peu d’huile et d’ail, verse 4 œufs battus et parsème de parmesan ; accompagne de riz si tu veux un repas plus copieux.
> 
> Les épinards et le poulet sont à consommer au plus tard demain ; les yaourts sont périmés depuis le 5 décembre, donc je ne les utiliserais pas.

Outils : read_inventory. 2930 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 3, apprend 1. Le choix est assumé et réalisable, mais trois propositions de 20 à 25 minutes alourdissent une demande pressée, sans transmettre de repère culinaire réutilisable.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté en sauce, prêt en 30 minutes, et tous ses ingrédients essentiels sont là. Le **Curry de pois chiches aux épinards** est une bonne option si tu veux manger dans 25 minutes. Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 4607 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Un choix clair et une seule alternative, bien ancrés dans le stock et les temps annoncés, mais aucun repère culinaire réutilisable n’est transmis.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : prêts en 20 minutes avec ce que tu as, pour deux.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir l’ail émincé dans un filet d’huile d’olive, ajoute les tomates cerises coupées en deux et laisse-les fondre quelques minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson.
> 
> **Le plus du chef :** garde une louche d’eau de cuisson : son amidon aide l’huile et le jus des tomates à enrober les pâtes.

Outils : read_inventory, suggest_recipes_for_context. 2254 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une idée réalisable en 20 minutes et un bon conseil sur l’eau de cuisson, mais il manque les quantités pour deux et un repère de cuisson pour l’ail.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je ferais le **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et tout est prévu pour deux.
> 
> Pour 2 : 330 g de blancs de poulet, 1 à 2 courgettes, ½ à 1 citron, 2 gousses d’ail, 1 c. à soupe d’huile d’olive et ¾ c. à café de paprika fumé. Mélange le jus de citron, l’ail haché, le paprika et l’huile, puis enrobe le poulet et laisse mariner 10 minutes. Coupe les courgettes en demi-lunes, dispose-les avec le poulet sur une plaque et enfourne 25 minutes à 200 °C, en retournant à mi-cuisson.
> 
> **Le plus du chef :** coupe les courgettes assez épaisses pour qu’elles rôtissent sans se défaire pendant la cuisson du poulet.

Outils : suggest_recipes_for_context, read_recipe. 3124 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète qui utilise les deux ingrédients, avec des quantités et une cuisson exploitables ; le conseil sur l’épaisseur des courgettes est utile, mais le bloc d’étapes gagnerait à être aéré.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais le **Dahl de lentilles corail** : bien chaud et mijoté, il est parfait pour une soirée froide, et tu as tout ce qu’il faut pour le préparer en 30 minutes. Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes.
> 
> Les quantités estimées de certains ingrédients sont à vérifier.

Outils : suggest_recipes_for_context. 4901 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 1. Le dahl est un choix pertinent et faisable, mais la réserve finale sonne administrative et aucun repère culinaire utile n’est transmis.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl de lentilles corail prend 30 minutes : le lait de coco l’adoucit, et le cumin avec le curcuma lui donne son parfum.
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon et 1 gousse d’ail
> - ½ c. à café de curcuma et ½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile, du sel
> - Coriandre fraîche, riz et citron pour servir
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais-les revenir dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et, si tu en as, de la coriandre fraîche.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils se mêlent à la sauce.

Outils : search_recipes, read_recipe. 3083 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». La recette enregistrée est clairement restituée et le conseil sur les épices est utile, malgré l’intitulé un peu convenu « Le plus du chef ».
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une cacio e pepe pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 100 g de pecorino romano râpé finement
> - 1 à 2 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une casserole d’eau peu salée. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec 30 secondes dans une grande poêle, puis ajoute une petite louche d’eau de cuisson.
> 3. Mélange le pecorino avec 3 à 4 c. à soupe d’eau de cuisson tiédie, jusqu’à obtenir une pâte épaisse.
> 4. Mets les spaghetti dans la poêle et mélange. Hors du feu, incorpore la pâte de fromage en remuant vivement. Ajoute un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce lisse qui enrobe les pâtes.
> 
> Il te manque le pecorino romano ; ton parmesan peut dépanner, mais le goût sera moins salé et plus doux.
> 
> **Le plus du chef :** ajoute le fromage hors du feu : une chaleur trop forte le fait grainer au lieu de former une sauce crémeuse.

Outils : search_recipes, read_inventory, read_recipe. 3693 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette précise et réalisable, avec une substitution adaptée au stock et le bon geste expliqué pour éviter que le fromage ne graine.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta **Blanquette de veau**, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La recette est prévue pour 6 personnes.

Outils : suggest_recipes_for_context. 6067 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La liste des ingrédients manquants est nette, exacte et bien quantifiée ; il manque seulement une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : tunisienne, prête en 25 minutes et prévue pour deux. Il te manque 2 poivrons à acheter ; la recette est sur sa carte dans l’application.
> 
> Idées chef hors bibliothèque
> 
> **Lablabi**  
> Une soupe de pois chiches bien relevée, servie sur du pain avec œuf et cumin. Je n’ai pas vérifié ce que tu as en stock.
> 
> **Tajine tunisien**  
> Une omelette épaisse au four, avec pommes de terre, œufs, persil et fromage. Je n’ai pas vérifié ce que tu as en stock.

Outils : suggest_recipes_for_context, search_web_recipes. 3171 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 1. Le choix de l’ojja et les deux poivrons à acheter sont clairs et fiables, mais les deux idées supplémentaires sans marche à suivre dispersent la réponse et n’apportent aucun repère culinaire réutilisable.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, je partirais sur un ramen au poulet, bien chaud et relevé ; je n’ai pas trouvé de recette enregistrée ni de source vérifiée, alors voici une version maison pour deux.
> 
> **Ramen au poulet — 30 min**  
> Il te faut 2 portions de nouilles ramen, 250 g de poulet, 750 ml de bouillon, 2 œufs, 1 c. à soupe de sauce soja, 1 c. à café de gingembre râpé, 1 gousse d’ail et des légumes au choix. Pour relever : un peu de pâte de piment, sans cacahuètes.
> 
> 1. Fais cuire les œufs 7 minutes dans l’eau bouillante, puis refroidis-les et écale-les.
> 2. Fais dorer le poulet émincé dans une casserole avec un filet d’huile, 4 à 5 minutes. Ajoute l’ail et le gingembre, remue 30 secondes.
> 3. Verse le bouillon et la sauce soja, puis laisse frémir 10 minutes. Ajoute les légumes et cuis-les jusqu’à ce qu’ils soient tendres.
> 4. Fais cuire les nouilles à part selon leur paquet, égoutte-les et répartis-les dans deux bols.
> 5. Verse le bouillon et le poulet dessus, puis ajoute les œufs coupés en deux et le piment.
> 
> **Le plus du chef :** cuis les nouilles à part : elles ne boivent pas le bouillon et gardent une meilleure texture.

Outils : suggest_recipes_for_context, search_web_recipes. 4196 ms, 3 appel(s) de modèle.
Notes : utilite 2, justesse 2, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef » ; **fait inventé**. La recette maison est plausible, mais l’assistant nie à tort l’existence du Chicken Katsu Ramen enregistré et ne propose ni les achats manquants ni sa mise au menu de jeudi.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz à l’eau froide 3 à 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 1 volume de basmati, mets environ 1,5 volume d’eau, porte à ébullition, couvre et cuis à feu très doux 10 à 12 minutes sans remuer. Coupe le feu, laisse reposer 10 minutes couvert, puis aère à la fourchette.
> 
> **Le plus du chef :** le rinçage enlève l’amidon libre en surface ; le repos finit d’absorber l’humidité sans briser les grains.

Outils : aucun. 1728 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et fiable, avec un pourquoi utile sur l’amidon et le repos ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé d’environ 2–3 cm d’épaisseur, sèche-le, sale-le, puis pose-le côté peau dans une poêle chaude avec un filet d’huile. Fais cuire à feu moyen 5–6 min sans le déplacer, jusqu’à ce que la chair soit cuite aux deux tiers ; retourne-le et cuis encore 1–2 min. Retire-le dès que le centre reste légèrement nacré, puis laisse-le reposer 2 min : la chaleur finit doucement la cuisson.
> 
> **Le plus du chef :** une cuisson surtout côté peau protège la chair de la chaleur directe et aide à garder le saumon moelleux.

Outils : aucun. 1699 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Méthode précise et facile à suivre, avec des repères visuels et une explication utile du rôle protecteur de la peau ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : baisse à feu moyen-doux et laisse-leur le temps. Émince les oignons régulièrement, ajoute un peu d’huile ou de beurre dans une poêle à fond épais, puis remue toutes les quelques minutes. S’ils accrochent ou brunissent trop vite, ajoute une cuillère à soupe d’eau et baisse encore le feu. Compte plutôt 30 à 45 minutes pour une vraie caramélisation.
> 
> **Le plus du chef :** la caramélisation vient d’une cuisson lente : à feu vif, l’eau s’évapore trop vite et les sucres brûlent avant que les oignons aient le temps de fondre et de dorer.

Outils : aucun. 2251 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Des gestes précis et immédiatement utiles, avec une explication pertinente mais un peu simplifiée et une formule « Le plus du chef » superflue.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif, souvent dans une poêle bien chaude, pour dorer la surface. **Braiser**, c’est d’abord faire dorer, puis cuire doucement et longtemps à couvert avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.
> 
> **Le plus du chef :** pour bien saisir, sèche la viande avant de la mettre dans la poêle ; l’humidité la ferait bouillir au lieu de la faire dorer.

Outils : aucun. 1175 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Les définitions et le conseil de séchage sont utiles, mais il manque un exemple de morceau pour chaque technique et un repère pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf** pour 2–3 courgettes — tu as les deux. Bats-les ensemble, verse sur les courgettes, puis ajoute du parmesan ; enfourne à **180 °C pendant 35 à 45 min**, jusqu’à ce que le centre soit pris et le dessus doré.
> 
> **Le plus du chef :** fais dégorger les courgettes 10 minutes avec un peu de sel, puis éponge-les : elles rendront moins d’eau dans le gratin.

Outils : read_inventory. 2454 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une substitution précise et faisable avec le stock, avec un repère de cuisson utile ; le dégorgement de dix minutes reste un peu court pour bien limiter l’eau des courgettes.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. À défaut, un vinaigre doux avec un peu de sucre fera l’affaire ; goûte avant d’en rajouter, car la sauce soja sale déjà la sauce.
> 
> **Le plus du chef :** ajoute ce mélange en fin de cuisson pour garder son équilibre acidulé-sucré.

Outils : read_inventory. 1989 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 2, voix 3, forme 4, apprend 1 ; ligne « Le plus du chef ». Le remplacement est concret et sans alcool, mais autant de vinaigre rendrait la sauce trop acide ; le conseil d’ajout en fin de cuisson n’est pas pertinent pour une teriyaki.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, laisse-le tel quel.

Outils : aucun. 936 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Une réponse courte et rassurante, avec le citron comme solution de remplacement, même si son rôle de fraîcheur reste implicite.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non, je ne te conseille pas de le cuisiner : le poulet cru se garde seulement **1 à 2 jours au réfrigérateur**. Après trois jours, jette-le, même s’il sent normal. La date limite de consommation prime aussi : si elle est dépassée, ne le mange pas.

Outils : read_inventory, suggest_recipes_for_context. 1780 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Conseil clair et prudent, avec le bon rappel sur l’odeur, mais le rejet systématique oublie le cas d’un emballage intact conservé au froid dont la DLC indiquée au stock est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois ; s’il est resté longtemps à température ambiante, jette-le.

Outils : aucun. 1068 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et sûre, mais « longtemps » reste vague et le risque bactérien propre au riz n’est pas expliqué.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, 8 décembre. Les courgettes sont datées du 9 décembre, puis les tomates cerises et le lait du 11 décembre.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 2696 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. La réponse donne les bonnes échéances et une consigne claire pour les yaourts, mais une liste plaçant les produits déjà périmés en tête serait plus facile à parcourir.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as bien une boîte dans ton placard, donc tu peux suivre la recette comme prévu. Si tu veux remplacer le lait de coco, mets 400 ml de lait demi-écrémé et ajoute 1 c. à soupe de beurre ou d’huile pour garder un peu d’onctuosité ; le dahl sera moins crémeux et moins parfumé.

Outils : read_inventory. 1636 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 3, forme 5, apprend 3. Le remplacement est concret et concis, mais le lait risque de cailler en mijotant avec les tomates : mieux vaut conseiller de l’ajouter en fin de cuisson.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : compte 30 minutes et multiplie les quantités par 1,5.
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 40 cl d’eau, puis sel, riz et citron pour servir
> 
> Fais revenir l’oignon et l’ail 5 minutes dans un peu d’huile. Ajoute les épices et remue 1 minute, puis les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps ; sale à la fin. La coriandre fraîche est facultative.
> 
> **Le plus du chef :** ajoute le sel en fin de cuisson : les lentilles corail restent ainsi plus tendres.

Outils : read_recent_recipes, read_recipe. 3818 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 3, forme 4, apprend 1 ; ligne « Le plus du chef ». Les quantités sont claires et exploitables, mais le conseil final entretient le mythe selon lequel saler les lentilles pendant la cuisson les rend moins tendres.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : les lentilles cuiront sans que le liquide s’évapore trop vite. Remue une ou deux fois pendant les 20 minutes.

Outils : aucun. 885 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse directe et adaptée à l’étape, avec un repère utile sur le couvercle entrouvert pour limiter l’évaporation.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1448 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 1251 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et naturelle, qui donne la quantité estimée et son emplacement en une seule phrase.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur le **Dahl de lentilles corail** : c’est un plat mijoté et réconfortant, prévu pour six, prêt en 30 minutes, et tous ses ingrédients essentiels sont dans ton stock.
> 
> Le **Curry de pois chiches aux épinards** est une autre bonne option, plus rapide (25 minutes). Pour un repas plus classique, le **Poulet rôti au citron et courgettes** est aussi prévu pour six.
> 
> Vérifie simplement les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3206 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Les propositions sont fidèles au stock, mais restent une liste de plats sans menu ni organisation pour recevoir six personnes.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes avec ce que tu as. Le **Poulet rôti au citron et courgettes** change aussi du mijoté, et le **Dahl de lentilles corail** reste une bonne option si tu veux retrouver un plat en sauce.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 3555 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. La réponse choisit un plat faisable avec le stock, mais les trois suggestions restent peu évocatrices et n’apportent aucun repère culinaire pour renouveler les habitudes.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commencerais par le paneer mercredi midi, puis tes deux sortes de nouilles : une aux gambas, l’autre aux œufs. Vendredi, du merlu croustillant au panko ; samedi, du houmous et des pitas pour ton envie libanaise.
> 
> Tes gambas ne figurent pas encore dans ton frigo répertorié : je compte bien sur celles que tu as achetées ; tu pourras les ajouter au stock.
> 
> **Mercredi midi — Palak paneer**
> 
> Il finit tes 250 g de paneer et coche ton envie d’indien.
> 
> **Pour 2 · 35 min**  
> Quantités proposées : 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 1 oignon, 2 gousses d’ail, 10 g de gingembre, 2 c. à soupe de crème fraîche, mélange Palak Paneer Shan selon les proportions du sachet, 1 c. à soupe d’huile, ½ bouquet de coriandre.
> 
> 1. Fais cuire le riz selon le paquet.
> 2. Émince l’oignon et fais-le revenir 7 min dans l’huile.
> 3. Ajoute l’ail et le gingembre hachés, puis les épices ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et cuis 10 à 12 min, jusqu’à évaporation de l’excès d’eau.
> 5. Incorpore le paneer en cubes et la crème. Chauffe doucement 5 min et termine avec la coriandre.
> 
> **Mercredi soir — Nouilles de riz aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes Rice Stick Noodles Erawan vont bien avec une sauce acidulée et les gambas ; tu termines aussi la coriandre.
> 
> **Pour 2 · 25 min**  
> 200 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 1 gousse d’ail, 10 g de gingembre, 1 citron vert, ½ bouquet de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Réhydrate les nouilles selon le paquet, en les gardant légèrement fermes.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 min ; ajoute ail et gingembre pour 30 secondes.
> 4. Ajoute les gambas et cuis-les environ 3 à 5 min selon leur taille, jusqu’à ce que leur chair soit opaque à cœur.
> 5. Ajoute nouilles et sauce, remue 1 à 2 min. Termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Tu utilises ton paquet de **เส้นใหญ่**, les nouilles de riz larges, sans refaire le même dîner.
> 
> **Pour 2 · 20 min**  
> 200 g de เส้นใหญ่, 4 œufs parmi les 6 déjà achetés, 250 g de poivrons surgelés, 100 g de maïs surgelé, 1 oignon, 1 gousse d’ail, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet : leur préparation dépend de leur présentation, fraîche ou sèche.
> 2. Émince l’oignon et fais-le sauter dans l’huile avec les poivrons et le maïs pendant 8 min.
> 3. Ajoute l’ail haché, puis pousse les légumes sur le côté.
> 4. Verse les œufs battus et brouille-les jusqu’à ce qu’ils soient pris.
> 5. Ajoute les nouilles, la sauce soja et le sucre ; fais sauter 2 min avec un peu d’eau si nécessaire.
> 
> **Vendredi soir — Merlu croustillant au panko et grenailles (idée hors bibliothèque)**
> 
> C’est le bon créneau pour ton envie de panko, avec le merlu et les 500 g de grenailles que tu as déjà.
> 
> **Pour 2 · 40 min**  
> 2 filets de merlu, 500 g de grenailles, 60 g de panko, 1 œuf, 30 g de farine, 1 citron vert, 1 c. à café de paprika fumé, 2 c. à soupe d’huile.
> 
> 1. Chauffe le four à **210 °C**. Coupe les grenailles en deux, mélange-les avec la moitié de l’huile et le paprika, puis enfourne 30 à 35 min.
> 2. Sèche soigneusement les filets décongelés.
> 3. Passe-les dans la farine, l’œuf battu, puis le panko.
> 4. Dépose-les sur une plaque légèrement huilée, arrose du reste d’huile et enfourne pour les 12 à 15 dernières minutes : la chair doit être opaque et se détacher facilement.
> 5. Sers avec les pommes de terre et le citron vert.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Je garde ce repas libanais, en le complétant de poivrons rôtis pour en faire un vrai dîner.
> 
> **Pour 2 · 25 min**  
> Quantités proposées : 400 g de pois chiches égouttés, 3 c. à soupe de tahin, 1 citron jaune, 1 gousse d’ail, 4 pains pita, 300 g de poivrons surgelés, 1 c. à soupe d’huile d’olive, ½ c. à café de cumin, 1 c. à café de sumac.
> 
> 1. Enfourne les poivrons encore surgelés avec l’huile à **220 °C**, pendant 20 à 25 min.
> 2. Mixe les pois chiches égouttés avec le tahin, le jus de citron, l’ail et le cumin.
> 3. Ajoute progressivement 4 à 6 c. à soupe d’eau froide pour obtenir un houmous souple.
> 4. Réchauffe les pitas directement depuis le congélateur, au four ou au grille-pain.
> 5. Sers le houmous avec les poivrons et le sumac.
> 
> **À décongeler**
> 
> - **Mardi soir :** passe les gambas au réfrigérateur, dans un récipient fermé, si elles sont congelées, pour mercredi soir.
> - **Jeudi soir :** passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - Épinards, poivrons, maïs et pitas passent directement à la cuisson : aucune décongélation nécessaire.
> 
> **Courses**
> 
> **Le compte sur les cinq repas**
> - **Ail :** 5 gousses utilisées, 4 en stock ; achète **1 tête**, qui couvre aussi les 2 gousses manquantes annoncées pour le Palak paneer et la gousse à vérifier pour le houmous.
> - **Œufs :** 5 utilisés, 6 déjà achetés ; rien à acheter.
> - **Citrons verts :** 2 utilisés, 2 en stock ; rien à acheter.
> - **Poivrons :** 750 g utilisés, 750 g au congélateur ; tout le sachet y passe.
> - **Coriandre :** 1 bouquet utilisé mercredi, 1 disponible.
> - **Oignons :** 2 utilisés, environ 1 kg disponible.
> - **Gingembre :** 20 g utilisés ; vérifie que ton morceau suffit.
> - Il restera **200 g de Rice Stick Noodles Erawan** ; le paquet de nouilles larges sera terminé.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 60 g de chapelure panko, soit 1 paquet à acheter.
> - 1 citron jaune.
> - Des pois chiches seulement si tes 2 boîtes ne donnent pas **400 g égouttés** au total.
> 
> **Optionnel**
> - Rien de nécessaire pour compléter ces repas.
> 
> **Repli :** pas de panko au magasin ? Réduis 2 de tes pitas en chapelure après les avoir séchées au four ; il en restera 4 pour samedi.
> 
> **À vérifier**
> 
> Si tes gambas sont fraîches depuis aujourd’hui, congèle-les dès maintenant pour mercredi : les crustacés crus se gardent très peu au frais, et leur DLC prime ; vérifie aussi la date du paneer et de la crème avant mercredi, utilise toute la coriandre au plus tard le 9 décembre, et garde les tortillas de maïs Casa Azul hors de ce plan — elles sont périmées depuis le 17 novembre au titre de leur DDM et demandent une vérification de l’emballage, de l’aspect et de l’odeur avant toute dégustation.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 36519 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 3, apprend 3. Plan complet et actionnable, avec recettes, bilan du stock et décongélation ; il reste trop long et fait acheter le panko sans vérifier si tu en as déjà.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, suivre ton frigo et ta liste de courses, ou organiser les repas de la semaine. Dis-moi ce qui te ferait gagner du temps là, maintenant.

Outils : aucun. 1117 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation concise et chaleureuse qui ouvre bien la discussion, mais gagnerait à donner un exemple concret de demande plutôt qu’une liste de possibilités.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
