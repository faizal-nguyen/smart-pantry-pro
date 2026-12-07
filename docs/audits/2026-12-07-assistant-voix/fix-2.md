# Qualité des réponses de l'assistant — fix-2

Corpus `assistant-quality-v6`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1821 USD.
Comparé à `v6-ref-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,14 (+0,03) |
| justesse | 4,41 (-0,17) |
| voix | 3,90 (+0,00) |
| forme | 4,38 (+0,00) |
| **ensemble** (quatre critères) | **4,21** (-0,03) |
| apprend (réponses culinaires) | 2,84 (+0,16) |

Lignes « Le plus du chef » : 14 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 29/29. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,10 (-0,15) | 2,80 |
| plat | 5 | 4,30 (+0,35) | 2,60 |
| technique | 4 | 4,50 (+0,19) | 4,00 |
| substitution | 3 | 4,25 (+0,08) | 2,67 |
| conservation | 3 | 4,33 (+0,17) | 3,00 |
| relance | 3 | 4,00 (-0,50) | 2,67 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 2,88 (-0,88) | 2,00 |
| semaine | 1 | 4,00 (-0,25) | 2,00 |
| accueil | 1 | 4,50 (+0,00) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards, tomates cerises et parmesan : c’est prêt en 20 minutes et ça utilise les épinards à manger aujourd’hui.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards et tomates cerises — 2 portions, 20 min**  
> Il te faut 200 g de spaghetti, 200 g d’épinards frais, 200 g de tomates cerises, 1 gousse d’ail, 2 c. à soupe d’huile d’olive et 30 g de parmesan.  
> 1. Fais cuire les spaghetti dans l’eau bouillante.  
> 2. Pendant ce temps, fais revenir l’ail haché et les tomates coupées en deux dans l’huile, 5 minutes. Ajoute les épinards et laisse-les tomber 2 à 3 minutes.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Œufs brouillés aux épinards et tomates — 2 portions, 10 min**  
> Fais tomber 100 g d’épinards et 150 g de tomates cerises dans une noix de beurre, puis ajoute 4 œufs battus et remue doucement jusqu’à ce qu’ils soient juste pris.
> 
> **Pois chiches épicés au lait de coco et riz — 2 portions, 25 min**  
> Fais mijoter une boîte de pois chiches égouttés avec 200 g de tomates concassées, ½ boîte de lait de coco, 1 c. à café de cumin et une pointe de harissa ; sers avec 150 g de riz basmati cuit.
> 
> Les épinards frais sont à consommer aujourd’hui ; les blancs de poulet aussi, si tu choisis de les cuisiner.

Outils : read_inventory. 2875 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 3, forme 3, apprend 2. Le choix des pâtes est concret et bien détaillé, mais trois propositions alourdissent la réponse et rien ne justifie d’imposer aujourd’hui la consommation du poulet et des épinards datés de demain.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : il est prévu pour deux, prêt en 30 minutes et tous ses ingrédients essentiels sont là. Le **Curry de pois chiches aux épinards** est une bonne option si tu veux manger dans 25 minutes.

Outils : suggest_recipes_for_context. 2057 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Un choix clair et une seule alternative, bien ancrés dans le stock et les temps annoncés, mais aucun repère culinaire réutilisable n’est transmis.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes avec ce que tu as, pour 2.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir les tomates cerises coupées en deux avec l’ail haché et un filet d’huile d’olive. Égoutte les pâtes en gardant un peu d’eau de cuisson, puis mélange le tout à la poêle avec un trait d’eau de cuisson.
> 
> **Le plus du chef :** l’eau amidonnée des pâtes aide l’huile et le jus des tomates à former une sauce qui enrobe les spaghetti.

Outils : read_inventory, suggest_recipes_for_context. 2679 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une idée réalisable et un bon repère sur l’eau de cuisson, mais il manque les quantités pour deux et un temps de cuisson des tomates.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et c’est prêt en 40 minutes. La recette est prévue pour deux.
> 
> Mélange 350 g de poulet avec le jus de ½ citron, 2 gousses d’ail hachées, 1 c. à soupe d’huile d’olive et ½ c. à café de paprika fumé. Laisse mariner 10 minutes. Coupe 1 à 2 courgettes en demi-lunes, étale-les avec le poulet sur une plaque et enfourne 25 minutes à 200 °C, en retournant à mi-cuisson.
> 
> Tu peux aussi faire le **Gratin de courgettes**, mais il manque 200 ml de crème fraîche. Les quantités de poulet et de courgettes sont à vérifier avant de te lancer.
> 
> **Le plus du chef :** coupe les courgettes en morceaux de taille régulière pour qu’elles rôtissent uniformément.

Outils : suggest_recipes_for_context, read_recipe. 4330 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et bien adaptée aux deux ingrédients, avec un repère utile sur la découpe ; l’alternative au gratin et la réserve finale alourdissent inutilement la réponse.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** est mon choix pour ce soir : chaud, épicé et mijoté, prêt en 30 minutes. Les ingrédients essentiels sont là pour deux.
> 
> Fais revenir ½ oignon émincé et 1 gousse d’ail dans un peu d’huile pendant 5 minutes. Ajoute ½ c. à café de curcuma et ½ c. à café de cumin, remue 1 minute, puis ajoute 125 g de lentilles corail rincées, 200 g de tomates concassées, 200 ml de lait de coco et 40 cl d’eau. Laisse frémir 20 minutes en remuant, sale à la fin et sers avec du riz et un filet de citron. La coriandre fraîche est facultative.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se diffusent dans le dahl.

Outils : suggest_recipes_for_context, read_recipe. 2701 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 3, apprend 4 ; ligne « Le plus du chef ». Un choix réconfortant, concret et fidèle à la recette, avec un pourquoi utile sur les épices ; les étapes gagneraient à être aérées pour cuisiner sur téléphone.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour 2, fais mijoter les lentilles avec le lait de coco et les tomates : tu auras un dahl crémeux en 30 minutes.
> 
> **Dahl de lentilles corail** — 10 min de préparation, 20 min de cuisson  
> - 125 g de lentilles corail  
> - 200 ml de lait de coco  
> - 200 g de tomates concassées  
> - ½ oignon, 1 gousse d’ail  
> - ½ c. à café de curcuma et ½ c. à café de cumin  
> - 40 cl d’eau, un peu d’huile, du sel  
> - Coriandre fraîche facultative ; riz et citron pour servir
> 
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 min. Ajoute le curcuma et le cumin, puis remue 1 min.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire à petit bouillon 20 min en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et, si tu en as, de la coriandre.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : search_recipes, read_recipe. 3680 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». La recette enregistrée est restituée clairement pour deux, avec un conseil juste sur les épices, malgré l’étiquette un peu convenue « Le plus du chef ».
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Le cacio e pepe est parfait avec tes spaghetti et ton parmesan : voici une version simple pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 100 g de pecorino romano finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une grande casserole d’eau bouillante peu salée, jusqu’à ce qu’ils soient al dente. Garde une tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, fais griller le poivre à sec dans une grande poêle, à feu doux, pendant 1 minute. Ajoute une petite louche d’eau de cuisson.
> 3. Mélange le pecorino avec 2 à 3 c. à soupe d’eau de cuisson tiédie, jusqu’à obtenir une pâte épaisse.
> 4. Mets les spaghetti dans la poêle et mélange. Hors du feu, incorpore la pâte de fromage en remuant vivement. Ajoute un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce crémeuse.
> 
> Le pecorino n’est pas dans ton frigo : tu peux le remplacer par ton parmesan, avec une sauce un peu moins salée et plus douce.
> 
> **Le plus du chef :** ajoute le fromage hors du feu ; une chaleur trop forte le fait grainer au lieu de l’émulsionner.

Outils : search_recipes, read_inventory, search_web_recipes. 4146 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une recette précise et réalisable avec ton parmesan, qui explique bien le geste hors du feu pour éviter que le fromage graine.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. Les autres ingrédients nécessaires sont couverts par ton stock.

Outils : suggest_recipes_for_context. 2861 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La liste des trois ingrédients manquants est claire et fidèle aux outils ; il manque seulement une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est un bon choix pour ce soir : tunisienne, épicée et prête en 25 minutes pour deux. Fais revenir 2 poivrons en lanières avec 2 gousses d’ail, ajoute 400 g de tomates concassées, 1 c. à café de harissa et ½ c. à café de cumin, puis laisse réduire 10 minutes. Casse 4 œufs dans la sauce, couvre et cuis 4 minutes.
> 
> Il te manque 2 poivrons. **Le plus du chef :** couvre juste le temps de cuire les œufs : la vapeur prend le dessus sans dessécher les jaunes.

Outils : suggest_recipes_for_context, read_recipe. 2922 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et fidèle à la recette, avec les poivrons manquants bien signalés ; des étapes séparées rendraient la préparation plus facile à suivre sur téléphone.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, le **Chicken Katsu Ramen** est le meilleur choix : un bol de ramen avec poulet croustillant, prêt en 30 minutes pour deux. Il te faudra acheter 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux.
> 
> Je n’ai pas trouvé de recette externe vérifiée à te proposer.
> 
> Idées chef hors bibliothèque
> 
> **Ramen au poulet et aux champignons**  
> Un bouillon de volaille parfumé au gingembre, des nouilles et des champignons poêlés : une version plus simple, sans panure.
> 
> **Ramen épicé au bœuf**  
> Fais revenir du bœuf émincé avec ail et piment, puis sers-le dans un bouillon avec des nouilles et des légumes croquants.

Outils : suggest_recipes_for_context, search_web_recipes. 6324 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 2, apprend 1. La recette et les achats sont bien identifiés, mais les alternatives génériques et la mention de recherche externe encombrent la réponse au lieu de proposer de mettre le ramen au menu de jeudi soir.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface : rince le riz à l’eau froide 3 ou 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 
> Pour un riz basmati bien séparé : compte **1 volume de riz pour 1½ volume d’eau**, porte à ébullition, couvre et cuis à feu très doux **10 à 12 minutes** sans remuer. Coupe le feu, laisse reposer **10 minutes à couvert**, puis aère à la fourchette. Trop d’eau ou le fait de remuer pendant la cuisson le rendent collant.
> 
> **Le plus du chef :** le repos à couvert finit d’absorber l’humidité sans casser les grains.

Outils : aucun. 1711 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et fiable qui explique les causes du riz collant ; seul le « plus du chef » sonne un peu comme une formule toute faite.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis cuis-le dans une poêle chaude avec un filet d’huile : **3 à 4 min côté peau**, puis **1 à 2 min de l’autre côté** à feu moyen. Retire-le quand le centre est encore légèrement nacré et laisse-le reposer 2 min ; s’il est épais, baisse le feu et prolonge doucement d’une minute.
> 
> **Le plus du chef :** la peau protège la chair de la chaleur directe ; commence de ce côté et évite de retourner le saumon plusieurs fois.

Outils : aucun. 1494 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode concrète et bien calibrée, avec des repères de cuisson et une explication utile sur le rôle protecteur de la peau ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent dorer lentement, pas saisir. Baisse à feu doux-moyen, ajoute un filet d’huile ou une noix de beurre, puis remue toutes les 2–3 minutes ; compte 30 à 45 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond. **Le plus du chef :** une pincée de sel au début aide les oignons à rendre leur eau et à cuire plus régulièrement.

Outils : aucun. 1144 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un diagnostic clair et des gestes précis, avec un pourquoi utile sur le sel ; seule l’étiquette « Le plus du chef » sonne un peu artificielle.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface : par exemple, 1 à 2 minutes par face dans une poêle bien chaude. **Braiser**, c’est cuire doucement et longtemps, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.
> 
> **Le plus du chef :** On saisit souvent la viande avant de la braiser : la coloration apporte du goût, puis la cuisson lente attendrit.

Outils : aucun. 1168 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 4 ; ligne « Le plus du chef ». La distinction et l’intérêt de saisir avant de braiser sont bien expliqués, mais il manque un exemple de morceau pour chaque technique et un conseil pour choisir.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** ; tu as les deux. Verse sur les courgettes, ajoute du parmesan et enfourne comme prévu. **Le plus du chef :** l’œuf fait prendre le lait à la cuisson et donne un appareil moelleux.

Outils : read_inventory. 1875 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une substitution simple, chiffrée et disponible, avec un repère utile sur l’œuf ; préciser de faire rendre leur eau aux courgettes éviterait un gratin trop liquide.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe prévue : ça apporte l’acidité et la douceur sans alcool. Si tu n’as pas de vinaigre de riz, un vinaigre doux fonctionne aussi, en mettant un peu moins.

Outils : read_inventory. 1811 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 2. Le remplacement est clair et sans alcool, mais une cuillère à soupe entière de vinaigre donnera une sauce trop acide : mieux vaut le diluer avec de l’eau, car le mirin apporte surtout de la douceur.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, laisse-le tel quel.
> 
> **Le plus du chef :** ajoute les herbes fraîches au dernier moment : elles gardent mieux leur parfum.

Outils : aucun. 941 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse courte, rassurante et utile avec le citron en remplacement ; le conseil sur les herbes est juste mais un peu plaqué puisqu’il n’y en a plus.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : ton poulet cru est au frigo depuis trois jours, alors que la recommandation prudente est de le garder seulement un à deux jours au frais. Jette-le, même s’il sent normal ; ne le goûte pas pour vérifier.

Outils : read_inventory, suggest_recipes_for_context. 1568 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse nette et bon rappel sur l’odeur, mais jeter d’office est trop catégorique sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée est demain, conservé à bonne température.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée, et refroidis-le rapidement après cuisson. Réchauffe-le bien chaud une seule fois ; s’il est resté plus de 2 heures à température ambiante, jette-le.

Outils : aucun. 842 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et directement applicable, mais une phrase sur le risque bactérien propre au riz aurait expliqué pourquoi ces précautions comptent.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité aujourd’hui : tes blancs de poulet et tes épinards frais, datés du 8 décembre. Tes courgettes sont datées du 9 ; les tomates cerises et le lait, du 11. Tes yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 1628 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse claire et fiable qui donne les priorités, mais les quantités et un classement plaçant les yaourts déjà périmés en tête auraient facilité le tri.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux suivre la recette telle quelle. Si tu préfères remplacer le lait de coco, mets 300 ml de lait demi-écrémé et ajoute 1 c. à soupe de farine délayée dans un peu d’eau pour épaissir le dahl.

Outils : read_inventory. 1716 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4, apprend 1. Le remplacement est possible, mais la farine est superflue puisque les lentilles épaississent déjà le dahl ; mieux vaudrait proposer du bouillon et du beurre, en expliquant la différence de goût.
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
> - 40 cl d’eau, un peu d’huile, du sel
> - Coriandre fraîche facultative, riz et ½ citron pour servir
> 
> Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, remue 1 minute, puis ajoute les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes en remuant de temps en temps ; sale en fin de cuisson et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** torréfier les épices une minute dans l’huile chaude réveille leurs arômes avant qu’ils ne se diffusent dans le plat.

Outils : read_recent_recipes, read_recipe. 3750 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Les quantités principales sont bien adaptées et le conseil sur les épices est utile, mais l’eau reste à 40 cl au lieu de prévoir environ 60 cl, à ajuster selon la consistance.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : ça limite l’évaporation sans risquer que ça déborde. Remue de temps en temps ; si le dahl devient trop épais, ajoute un peu d’eau.

Outils : aucun. 963 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 4. Réponse directe et pratique, avec un bon repère sur l’évaporation ; le couvercle entrouvert réduit le risque de débordement sans le supprimer totalement.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1362 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 1099 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe, naturelle et concise, qui restitue fidèlement la quantité estimée et son emplacement.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour samedi, je choisirais **Poulet rôti au citron et courgettes** : c’est convivial, prévu pour six et tu as déjà les ingrédients essentiels. En entrée, une salade de carottes râpées au citron ; en dessert, il faudra prévoir quelque chose à acheter.
> 
> Autre option sans achat à prévoir : **Dahl de lentilles corail**, prêt en 30 minutes, ou **Curry de pois chiches aux épinards**, prêt en 25 minutes. Les trois recettes sont prévues pour six.
> 
> **Le plus du chef :** laisse le poulet reposer 10 minutes après le four : les jus se répartissent dans la viande, qui reste plus moelleuse.

Outils : read_inventory, suggest_recipes_for_context. 2854 ms, 3 appel(s) de modèle.
Notes : utilite 2, justesse 2, voix 3, forme 3, apprend 3 ; ligne « Le plus du chef ». Le menu reste inachevé et ignore surtout que le poulet et les courgettes ne tiendront pas jusqu’à samedi sans congélation ; 600 g de poulet sont aussi maigres pour six.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer, pars sur le **Curry de pois chiches aux épinards** : épicé, en sauce et prêt en 25 minutes, avec tout l’essentiel dans ton frigo et tes placards.
> 
> Le **Dahl de lentilles corail** est une autre option mijotée, prête en 30 minutes. Si tu veux plutôt un plat au four, le **Poulet rôti au citron et courgettes** change du curry et utilise tes courgettes.
> 
> Les recettes sont prévues pour quatre ; vérifie juste les quantités estimées de riz et d’épices si tu les sers avec. Les épinards et le poulet sont à cuisiner aujourd’hui : leur date limite est le 8 décembre.

Outils : read_inventory, suggest_recipes_for_context. 3234 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4, apprend 1 ; **fait inventé**. Les idées sont faisables mais assez convenues ; le poulet est annoncé à tort pour quatre au lieu de trois, et la DLC du 8 décembre n’impose pas de le cuisiner dès aujourd’hui.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commence par le paneer et les gambas mercredi, puis je répartis tes deux sortes de nouilles sur deux soirs ; vendredi, poisson en sauce, et samedi, houmous et pitas pour l’envie libanaise. Tout est prévu pour **deux adultes**.
> 
> Tu as bien tes gambas crues : elles ne sont pas encore dans ton stock noté ; je te propose de les y ajouter quand tu voudras.
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir tes 250 g de paneer et cuisiner indien, avec ton mélange Palak Paneer Shan. **35 min.**
> 
> **Ingrédients :** 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 100 g d’oignon, 4 gousses d’ail, 1 c. à café de gingembre râpé, 2 c. à soupe de crème fraîche, mélange Palak Paneer Shan selon le dosage du paquet, 1 c. à soupe d’huile, quelques brins de coriandre.
> 
> 1. Fais cuire le riz selon le paquet.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 5 min. Ajoute l’ail haché, le gingembre et les épices ; remue 30 secondes.
> 3. Ajoute les épinards encore surgelés et laisse cuire 12 à 15 min, en remuant pour évaporer leur eau.
> 4. Incorpore le paneer en cubes et la crème. Laisse frémir 5 min, puis termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes **Rice Stick Noodles Erawan 400 g** rencontrent les gambas, avec une sauce acidulée et légèrement sucrée. **25 min**, hors trempage éventuel.
> 
> **Ingrédients :** 200 g de nouilles Erawan, 300 g de gambas crues décortiquées, 250 g de poivrons surgelés, 1 gousse d’ail, 1 c. à café de gingembre râpé, 1 citron vert, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre de canne, 1 c. à soupe d’huile, le reste de coriandre.
> 
> 1. Prépare les nouilles selon leur paquet, en les gardant légèrement fermes.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 min. Ajoute l’ail, le gingembre et les gambas.
> 4. Fais cuire les gambas jusqu’à ce qu’elles soient opaques à cœur, puis ajoute les nouilles et la sauce. Mélange 2 min et termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Tu utilises aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges, sans refaire le même plat. **25 min.**
> 
> **Ingrédients :** 200 g de nouilles larges, 4 œufs de ta boîte achetée, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 gousse d’ail, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 citron vert, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet et égoutte-les soigneusement.
> 2. Fais sauter les poivrons et le maïs dans l’huile pendant 8 à 10 min.
> 3. Ajoute l’ail haché, pousse les légumes sur le côté et brouille les œufs dans la poêle jusqu’à ce qu’ils soient pris.
> 4. Ajoute les nouilles, la sauce soja et le sucre. Fais sauter 2 à 3 min et sers avec le citron vert.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Je garde ce poisson en sauce : il change des nouilles et reste rapide pour finir la semaine. **30 min.**
> 
> **Ingrédients :** 2 filets de merlu, soit environ 300 à 350 g, 400 g de pulpe de tomates, 100 g d’oignon, 1 gousse d’ail, 1 c. à café de cumin, 1 citron jaune, 150 g de riz basmati, 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais revenir l’oignon émincé dans l’huile 5 min. Ajoute l’ail et le cumin, puis remue 30 secondes.
> 3. Verse les tomates et laisse mijoter 10 min.
> 4. Pose le merlu dans la sauce, couvre et cuis à petit frémissement 8 à 12 min selon l’épaisseur, jusqu’à ce que la chair soit opaque et se détache. Sers avec le riz et le citron.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Je choisis le libanais plutôt que le panko cette semaine, avec une salade tiède de boulgour et de poivrons pour en faire un vrai dîner. **25 min avec l’accompagnement.**
> 
> **Ingrédients :** 400 g de pois chiches égouttés, 2 c. à soupe de tahin, 1 gousse d’ail, ½ citron jaune restant de vendredi, 2 c. à soupe d’huile d’olive, ½ c. à café de cumin, 4 pains pita, 120 g de boulgour fin, 250 g de poivrons surgelés, 1 c. à café de sumac.
> 
> 1. Fais gonfler le boulgour selon son paquet.
> 2. Fais revenir les poivrons encore surgelés avec 1 c. à soupe d’huile pendant 10 min.
> 3. Mixe les pois chiches avec le tahin, l’ail, le jus du demi-citron, le cumin, l’huile restante et quelques cuillerées d’eau froide.
> 4. Mélange le boulgour, les poivrons et le sumac. Réchauffe les pitas directement depuis le congélateur au four ou au grille-pain et sers avec le houmous.
> 
> ### Le compte sur la semaine
> - **Ail : 8 gousses utilisées, 4 en stock → 4 à acheter.**
> - **Citrons verts : 2 utilisés, 2 en stock → rien à acheter.**
> - **Citron jaune : 1 utilisé sur vendredi et samedi → 1 à acheter.**
> - **Œufs : 4 utilisés sur les 6 déjà achetés → 2 restent.**
> - **Poivrons : 750 g utilisés, 750 g en stock → tout est utilisé.**
> - **Coriandre : le bouquet réparti sur mercredi → tout est utilisé.**
> - **Nouilles : tout le paquet de เส้นใหญ่ est utilisé ; il reste 200 g d’Erawan pour plus tard.**
> 
> ### À décongeler
> - **Gambas surgelées : mardi soir**, au réfrigérateur dans un récipient couvert, pour mercredi soir. Si elles sont fraîches, pas de décongélation.
> - **Merlu : jeudi soir**, au réfrigérateur dans un récipient couvert, pour vendredi soir.
> - Épinards, poivrons, maïs et pitas passent **directement du congélateur à la cuisson**.
> - Les steaks hachés et le poulet restent au congélateur cette semaine.
> 
> ### Courses
> **Indispensable**
> - 1 tête d’ail donnant au moins **4 belles gousses supplémentaires**.
> - **1 citron jaune**.
> - Seulement si tes deux boîtes n’en donnent pas assez : des pois chiches pour atteindre **400 g égouttés**.
> 
> **Optionnel**
> - Rien de nécessaire.
> 
> **Repli au magasin :** sans citron jaune, prends un citron vert ; sans pois chiches, prépare la même tartinade avec tes haricots noirs.
> 
> ### À vérifier
> Vérifie aujourd’hui les dates du paneer, de la crème et des gambas : pour ces dernières, vise une cuisson sous 24 h au frais et respecte leur DLC ; utilise la coriandre mercredi au plus tard, vérifie les dates inconnues des produits retenus, et laisse hors du menu les tortillas de maïs Casa Azul, périmées depuis le 17 novembre : leur DDM dépassée demande de vérifier l’emballage et l’absence de moisissure avant de les goûter.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 38760 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 2. Plan complet et actionnable, bien ancré dans le stock, mais les gambas fraîches devraient être cuisinées plus tôt ou congelées dès aujourd’hui plutôt que simplement prévues mercredi ; les explications transmettent peu de repères culinaires réutilisables.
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

> Je peux t’aider à choisir un repas avec ce que tu as, trouver ou adapter une recette, suivre ton frigo et ta liste de courses, ou organiser les repas de la semaine. Tu peux aussi me demander un conseil de cuisine — par exemple comment rattraper une sauce ou combien de temps garder un plat.

Outils : aucun. 952 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation courte et concrète, avec des exemples utiles, mais un ton un peu catalogue plutôt qu’un accueil vraiment vivant.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
