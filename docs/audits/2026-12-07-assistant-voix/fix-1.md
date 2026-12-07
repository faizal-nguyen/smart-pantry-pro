# Qualité des réponses de l'assistant — fix-1

Corpus `assistant-quality-v6`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2204 USD.
Comparé à `v6-ref-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,07 (-0,03) |
| justesse | 4,38 (-0,21) |
| voix | 3,76 (-0,14) |
| forme | 4,21 (-0,17) |
| **ensemble** (quatre critères) | **4,10** (-0,14) |
| apprend (réponses culinaires) | 2,56 (-0,12) |

Lignes « Le plus du chef » : 12 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 29/29. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,10 (-0,15) | 2,40 |
| plat | 5 | 3,90 (-0,05) | 2,40 |
| technique | 4 | 4,38 (+0,06) | 3,75 |
| substitution | 3 | 4,08 (-0,08) | 2,33 |
| conservation | 3 | 4,00 (-0,17) | 3,00 |
| relance | 3 | 3,83 (-0,67) | 2,00 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,75 (+0,00) | 1,50 |
| semaine | 1 | 4,25 (+0,00) | 3,00 |
| accueil | 1 | 4,00 (-0,50) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et au parmesan — 2 portions, 15 minutes**  
> Fais cuire 200 g de spaghetti. Pendant ce temps, fais revenir 1 gousse d’ail hachée dans 1 c. à soupe d’huile d’olive, ajoute 200 g d’épinards et laisse-les tomber 2 à 3 minutes.  
> Ajoute 4 c. à soupe de lait et 40 g de parmesan râpé, puis mélange avec les pâtes et un peu d’eau de cuisson.
> 
> **Œufs brouillés aux courgettes et tomates — 2 portions, 15 minutes**  
> Fais revenir 1 courgette en dés et 150 g de tomates cerises dans un peu d’huile d’olive, puis ajoute 4 œufs battus et remue doucement jusqu’à ce qu’ils soient pris.
> 
> **Pois chiches épicés au lait de coco et riz — 2 portions, 25 minutes**  
> Fais cuire 150 g de riz basmati. Réchauffe 1 boîte de pois chiches égouttés avec ½ boîte de tomates concassées, ½ boîte de lait de coco, ½ c. à café de cumin et un peu de harissa.
> 
> Les épinards et les blancs de poulet sont à consommer au plus tard demain.

Outils : read_inventory. 2423 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3, apprend 1. Le choix initial est rapide, précis et adapté au stock, mais trois recettes et l’intitulé « hors bibliothèque » alourdissent la réponse sans apporter de vrai repère culinaire.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté en sauce, prêt en 30 minutes, et tous ses ingrédients essentiels sont dans ton frigo. Le **Curry de pois chiches aux épinards** est une autre option, encore plus rapide, en 25 minutes.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 2879 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 1. Le choix est clair, motivé par le temps et le stock, avec une seule alternative ; « dans ton frigo » est toutefois impropre pour des ingrédients de placard, et aucun repère culinaire réutilisable n’est apporté.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes et tu as les ingrédients pour deux.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir l’ail émincé dans un filet d’huile d’olive, ajoute les tomates cerises coupées en deux et laisse-les fondre quelques minutes. Égoutte les pâtes en gardant un peu d’eau de cuisson, puis mélange le tout avec un peu de cette eau pour enrober les spaghetti.
> 
> **Le plus du chef :** l’eau de cuisson, riche en amidon, aide l’huile et le jus des tomates à former une sauce qui accroche aux pâtes.

Outils : read_inventory, suggest_recipes_for_context. 2087 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une idée réalisable en 20 minutes et un bon repère sur l’eau de cuisson, mais il manque les quantités pour deux et des temps de cuisson plus concrets.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est le meilleur choix pour finir les deux ensemble : tout est là pour le préparer ce soir, en 40 minutes.
> 
> Pour 2 : 350 g de blancs de poulet, 1 à 2 courgettes, ½ à ¾ de citron, 2 gousses d’ail, 1 c. à soupe d’huile d’olive et ¾ c. à café de paprika fumé. Fais mariner le poulet 10 minutes avec le citron, l’ail haché, le paprika et l’huile. Coupe les courgettes en demi-lunes, dispose-les avec le poulet sur une plaque et enfourne 25 minutes à 200 °C, en retournant à mi-cuisson.
> 
> Autre option : le **Gratin de courgettes**, mais il te manque 200 ml de crème fraîche.
> 
> **Le plus du chef :** coupe les courgettes en morceaux de taille régulière pour qu’elles rôtissent uniformément.

Outils : suggest_recipes_for_context, read_recipe. 3727 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et réalisable pour finir les deux ingrédients, avec un repère de découpe utile mais assez élémentaire ; l’alternative au gratin détourne un peu du besoin.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** me paraît parfait pour ce soir : chaud, mijoté et prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes.
> 
> Les ingrédients essentiels sont là pour les deux. Les recettes sont prévues pour 4 ; vérifie les quantités estimées si tu cuisines pour deux.
> 
> **Le plus du chef :** laisse le dahl mijoter doucement : les lentilles se défont et épaississent naturellement la sauce.

Outils : suggest_recipes_for_context. 4485 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le dahl est un choix pertinent et le repère sur les lentilles est utile, mais la vérification des quantités « si tu cuisines pour deux » est mal ciblée et alourdit la proposition.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl prend 30 minutes : fais revenir les aromates, puis laisse les lentilles mijoter doucement dans la tomate et le lait de coco.
> 
> **Dahl de lentilles corail — 2 portions**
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
> - Un peu d’huile, du sel et du citron
> - Coriandre fraîche, si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes.
> 3. Ajoute le curcuma et le cumin, remue 1 minute.
> 4. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps.
> 5. Sale en fin de cuisson. Sers avec du riz, un filet de citron et de la coriandre.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : search_recipes, read_recipe. 4410 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». La recette enregistrée est restituée clairement et intégralement, avec un conseil juste sur les épices, malgré une introduction redondante et un « plus du chef » un peu convenu.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une version maison pour deux, prête en 20 minutes.
> 
> **Cacio e pepe — 2 personnes**
> - 200 g de spaghetti
> - 100 g de pecorino romano finement râpé — à acheter, car tu n’as que du parmesan
> - 1 c. à café de poivre noir fraîchement moulu
> 
> 1. Fais cuire les spaghetti dans une casserole d’eau peu salée, jusqu’à ce qu’ils soient al dente. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec 30 secondes dans une grande poêle, puis ajoute une louche d’eau de cuisson.
> 3. Mets les pâtes dans la poêle et remue. Hors du feu, ajoute le pecorino petit à petit en mélangeant vivement, avec un peu d’eau de cuisson jusqu’à obtenir une sauce crémeuse.
> 4. Sers tout de suite, avec un peu plus de poivre.
> 
> Tu peux remplacer le pecorino par ton parmesan : ce sera moins salé et moins piquant, mais très bon. **Le plus du chef :** ajoute le fromage hors du feu pour éviter qu’il ne fonde en paquets.

Outils : search_recipes, read_inventory, read_recipe. 4328 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Recette claire et réalisable avec une substitution adaptée au stock ; le geste hors du feu est bien indiqué, mais laisser légèrement retomber la chaleur avant le fromage sécuriserait davantage l’émulsion.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta Blanquette de veau, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La recette est prévue pour deux et mijote environ 2 heures.

Outils : suggest_recipes_for_context. 2903 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 1. Les trois ingrédients manquants sont clairement quantifiés, mais il manque une proposition d’ajout aux courses et les deux heures indiquées correspondent à la durée totale, pas nécessairement au mijotage.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : un plat tunisien en sauce, prêt en 25 minutes pour deux. Il te manque 2 poivrons ; les liens de recettes que j’ai vérifiés n’ont rien donné.
> 
> Idées chef hors bibliothèque
> 
> **Lablabi**  
> Une soupe de pois chiches épicée, servie sur du pain avec cumin, harissa et citron. Fais mijoter les pois chiches dans un bouillon parfumé, puis ajoute les garnitures au dernier moment.
> 
> **Shakshouka tunisienne**  
> Fais fondre des tomates avec ail, harissa et cumin, puis cuis des œufs directement dans la sauce. C’est une proposition proche de l’ojja, mais sans poivrons.
> 
> **Le plus du chef :** casse les œufs dans la sauce frémissante, pas bouillante : le blanc prend doucement sans dessécher le jaune.

Outils : suggest_recipes_for_context, search_web_recipes. 3677 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 3, apprend 3 ; ligne « Le plus du chef ». Le manque des deux poivrons est bien signalé, mais les alternatives sans quantités dispersent la réponse au lieu de proposer clairement un achat ou une ojja adaptée.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, le **Chicken Katsu Ramen** est mon choix : un bol de ramen avec du poulet croustillant, prêt en 30 minutes pour deux. Il te faudra acheter 200 g de nouilles ramen, 60 g de panko, 1 L de bouillon de volaille et 2 oignons nouveaux.
> 
> Idées chef hors bibliothèque
> 
> **Ramen au poulet épicé**  
> Fais mijoter du bouillon avec gingembre, ail et pâte de piment, puis ajoute des nouilles et du poulet poêlé. Termine avec un œuf mollet et des oignons nouveaux.
> 
> **Ramen aux champignons et au miso**  
> Fais dorer des champignons, puis laisse-les mijoter dans un bouillon au miso. Sers avec des nouilles et un œuf mollet.
> 
> **Ramen au bœuf et au sésame**  
> Saisis de fines tranches de bœuf, puis sers-les dans un bouillon parfumé au sésame avec des nouilles et des légumes croquants.

Outils : suggest_recipes_for_context. 4177 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 2, apprend 1. La recette et les achats sont bien identifiés, mais les trois variantes non demandées diluent la réponse et remplacent la proposition de mettre le ramen au menu de jeudi.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Fais-le cuire à couvert, sans remuer, avec environ **1 volume de riz pour 1½ volume d’eau**, à feu très doux ; laisse-le reposer **10 minutes hors du feu**, puis égrène-le à la fourchette.
> 
> Si tu le rinces déjà, réduis un peu l’eau : selon la marque et la casserole, **1 volume de riz pour 1¼ volume d’eau** peut suffire.
> 
> **Le plus du chef :** remuer pendant la cuisson libère davantage d’amidon et rend le riz plus collant.

Outils : aucun. 1463 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une réponse claire qui explique bien le rôle de l’amidon et donne des proportions utiles, mais il manque la durée de cuisson et le repère de départ à ébullition.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé d’environ 150 g, sèche-le bien et sale-le juste avant cuisson. Chauffe une poêle à feu moyen avec 1 c. à café d’huile, puis cuis le saumon **côté peau 4 à 5 min** sans le déplacer. Quand la chair est opaque sur les côtés jusqu’aux deux tiers, retourne-le et cuis **1 à 2 min** de l’autre côté. Retire-le dès que le centre reste légèrement nacré, puis laisse reposer 2 min.
> 
> Le feu moyen et une cuisson courte évitent que les protéines se contractent trop et expulsent leur eau.

Outils : aucun. 1651 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4. Une méthode précise et directement applicable, avec un repère visuel utile et une explication juste pour éviter de dessécher le saumon.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons brunissent en surface avant d’avoir le temps de fondre. Baisse à feu moyen-doux, ajoute un filet d’huile ou une noix de beurre, sale légèrement et remue toutes les 2–3 minutes ; compte 30 à 45 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond.
> 
> **Le plus du chef :** la caramélisation vient surtout d’une cuisson lente : la chaleur douce laisse l’eau s’évaporer sans brûler les sucres des oignons.

Outils : aucun. 1436 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un diagnostic clair et des gestes précis pour corriger la cuisson, avec un pourquoi utile malgré l’étiquette un peu convenue « Le plus du chef ».
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface : par exemple, 1 à 2 minutes par face dans une poêle bien chaude. **Braiser**, c’est cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.
> 
> On saisit souvent une viande avant de la braiser, pour développer les saveurs.

Outils : aucun. 1284 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 5, apprend 3. La distinction est claire et concise, mais il manque des exemples de morceaux et un repère pour savoir quand choisir chaque technique.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** ; tu as les deux. Verse sur les courgettes, puis ajoute du parmesan. **Le plus du chef :** fais dégorger les courgettes 10 minutes avec un peu de sel, puis éponge-les : le gratin rendra moins d’eau.

Outils : read_inventory. 2047 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Un remplacement simple, dosé et disponible dans le stock, complété par un conseil utile pour limiter l’eau des courgettes ; seule l’étiquette « Le plus du chef » sonne un peu artificielle.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as de la sauce soja pour compléter ta teriyaki ; goûte avant d’en rajouter, car elle sale déjà beaucoup.
> 
> **Le plus du chef :** ajoute ce mélange en fin de cuisson pour garder son équilibre sucré-acidulé.

Outils : read_inventory. 2376 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 2, voix 3, forme 4, apprend 1 ; ligne « Le plus du chef ». Le remplacement est concret et sans alcool, mais une cuillère à soupe entière de vinaigre rendra la sauce trop acide ; le conseil d’ajouter ce mélange en fin de cuisson n’a pas de justification convaincante.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, laisse-le tel quel.
> 
> **Le plus du chef :** ajoute les herbes fraîches au dernier moment pour garder leur parfum.

Outils : aucun. 1103 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse rassurante et directement utile ; le conseil sur les herbes est juste, mais son habillage « Le plus du chef » paraît un peu plaqué.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : ton poulet cru est au frigo depuis trois jours, alors que la recommandation prudente est de le garder seulement un à deux jours au frais. Jette-le, même s’il sent normal ; ne le goûte pas pour vérifier.

Outils : read_inventory, suggest_recipes_for_context. 1681 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse claire et concise, avec un bon rappel sur l’odeur, mais jeter systématiquement est trop catégorique sans distinguer un poulet ouvert d’un emballage intact conservé au froid dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée, à **4 °C ou moins**. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois.

Outils : aucun. 1089 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse concise et sûre, mais il manque une phrase sur le risque bactérien propre au riz pour expliquer pourquoi le refroidir rapidement.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser aujourd’hui : les blancs de poulet et les épinards frais, datés du 8 décembre. Les courgettes sont datées du 9 ; les tomates cerises et le lait, du 11. Les yaourts nature sont périmés depuis le 5 décembre.

Outils : read_inventory. 2100 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4. La réponse est concise et fidèle au stock, mais relègue les yaourts déjà périmés à la fin au lieu de les signaler en priorité.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard : utilise-la comme prévu. Si tu n’en as vraiment plus, remplace les 400 ml de lait de coco par 300 ml de lait demi-écrémé et 100 ml d’eau ; le dahl sera moins crémeux, mais ça marchera.

Outils : read_inventory. 1882 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 2, forme 4, apprend 2. Le remplacement est concret, mais le lait devrait être ajouté en fin de cuisson pour limiter le risque de cailler avec les tomates, et « si tu n’en as vraiment plus » contredit inutilement la personne.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : compte 10 minutes de préparation et 20 minutes de cuisson.
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile, du sel
> - Riz et un filet de citron pour servir ; coriandre fraîche facultative
> 
> Fais revenir l’oignon et l’ail émincés 5 minutes dans un peu d’huile. Ajoute le curcuma et le cumin, remue 1 minute, puis verse les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps ; sale en fin de cuisson.
> 
> **Le plus du chef :** torréfier les épices une minute dans l’huile chaude libère leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : read_recent_recipes, read_recipe. 3707 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 1 ; ligne « Le plus du chef ». Les quantités principales sont bien adaptées, mais l’eau reste à 40 cl au lieu de 60 cl et le « plus du chef » répète un conseil déjà donné.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : le dahl mijotera sans trop réduire. Remue une ou deux fois pendant les 20 minutes.

Outils : aucun. 1000 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse directe et bien calibrée, avec un repère utile sur le couvercle entrouvert pour limiter la réduction.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 4171 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise des deux ajouts effectués, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati**, dans le placard.

Outils : read_inventory. 2136 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, fidèle au stock et à son caractère estimé.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur un menu indien autour du **Dahl de lentilles corail** : il est prévu pour six, se fait en 30 minutes et tes lentilles, tomates, lait de coco et épices sont là.
> 
> - **Entrée :** carottes râpées au citron et au cumin.
> - **Plat :** Dahl de lentilles corail, avec du riz basmati.
> - **Dessert :** achète un dessert à partager, par exemple une tarte aux pommes.
> 
> Autre plat possible : **Curry de pois chiches aux épinards**, prêt en 25 minutes avec ce que tu as. Le **Poulet rôti au citron et courgettes** est aussi prévu pour six, mais tes 600 g de poulet sont à consommer avant le 8 décembre : ne les garde pas jusqu’à samedi. Les quantités estimées de riz et d’oignons sont à vérifier.

Outils : read_inventory, suggest_recipes_for_context. 3442 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 4, apprend 2. Le menu est cohérent et facile à organiser, mais l’alternative aux épinards ignore leur DLC avant samedi, alors que le problème est bien signalé pour le poulet.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Je partirais sur le **Curry de pois chiches aux épinards** : prêt en 25 minutes avec ce que tu as, et ça change du poulet rôti.
> 
> - **Dahl de lentilles corail** : un plat mijoté épicé, prêt en 30 minutes.
> - **Poulet rôti au citron et courgettes** : une autre façon de faire le poulet, en 40 minutes.
> 
> Les ingrédients essentiels sont là pour les trois ; vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context, find_cookable_recipes. 3192 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. La recommandation est faisable et prend position, mais le duo curry-dahl manque de variété et les descriptions trop génériques inspirent peu, sans apporter de repère culinaire.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commence par le paneer et les gambas mercredi, puis je répartis tes deux sortes de nouilles thaïes sur deux soirs, avant le merlu vendredi et une assiette libanaise samedi.
> 
> Les quantités ci-dessous sont prévues pour **deux adultes**. Tes œufs et ton lait de coco déjà achetés comptent aussi ; tu as également des gambas crues, que je te propose d’ajouter à ton stock pour les prochains repas.
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir tes 250 g de paneer et satisfaire ton envie d’indien dès le début de la semaine. **35 minutes.**
> 
> **Ingrédients :** 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 100 g d’oignon, 2 gousses d’ail, 1 c. à café de gingembre râpé, 1 c. à café de garam masala, 2 c. à soupe de crème fraîche, quelques brins de coriandre, 1 c. à soupe d’huile.
> 
> 1. Lance le riz dans une casserole d’eau, selon le temps du paquet.
> 2. Émince l’oignon et fais-le revenir 5 minutes dans l’huile.
> 3. Ajoute l’ail haché, le gingembre et le garam masala ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et cuis 10 à 12 minutes, jusqu’à évaporation de l’eau.
> 5. Incorpore la crème et le paneer en cubes ; chauffe doucement 5 minutes. Termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes **Rice Stick Noodles Erawan 400 g** trouvent leur place avec les gambas, dans une sauce acidulée, sans cacahuètes. **25 minutes.**
> 
> **Ingrédients :** 200 g de nouilles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 2 œufs, 1 gousse d’ail, 1 citron vert, quelques brins de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Fais tremper ou cuis les nouilles selon leur paquet, en les gardant un peu fermes.
> 2. Mélange le tamarin, la sauce poisson, le sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 minutes. Ajoute l’ail puis les gambas et cuis-les jusqu’à ce qu’elles soient opaques à cœur.
> 4. Pousse le tout sur le côté et brouille les œufs dans la poêle.
> 5. Ajoute les nouilles et la sauce, mélange 2 minutes, puis termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges au poulet, coco et gingembre (idée hors bibliothèque)**
> 
> Tu utilises aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges, avec le lait de coco déjà acheté. **35 minutes.**
> 
> **Ingrédients :** 200 g de nouilles larges, 350 g de chair de hauts de cuisse de poulet, 200 g de poivrons surgelés, 100 g d’oignon, 200 ml de lait de coco, 1 gousse d’ail, 2 c. à café de gingembre râpé, 1 citron vert, 1 c. à soupe de sauce soja, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet et égoutte-les.
> 2. Désosse le poulet si nécessaire, puis coupe la chair en morceaux.
> 3. Fais revenir l’oignon et le poulet dans l’huile pendant 6 minutes.
> 4. Ajoute l’ail, le gingembre, les poivrons, le lait de coco et la sauce soja. Laisse frémir 12 à 15 minutes ; le poulet doit atteindre **74 °C à cœur**.
> 5. Incorpore les nouilles, chauffe 2 minutes et termine avec le jus du citron vert.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Un dîner rapide avec ton poisson du congélateur, sans refaire un plat de nouilles. **30 minutes.**
> 
> **Ingrédients :** 2 filets de merlu, environ 350 g au total, 400 g de pulpe de tomates, 150 g de riz basmati, 100 g d’oignon, 1 gousse d’ail, 1 c. à café de cumin, ½ citron jaune, 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais revenir l’oignon émincé 5 minutes dans l’huile.
> 3. Ajoute l’ail et le cumin, puis la pulpe de tomates. Laisse mijoter 10 minutes.
> 4. Dépose le merlu dans la sauce, couvre et cuis doucement 8 à 12 minutes selon son épaisseur, jusqu’à ce que la chair soit opaque et se détache.
> 5. Arrose avec le demi-citron et sers avec le riz.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Ton envie libanaise, avec tes pois chiches et tes pitas ; des grenailles au sumac complètent l’assiette pour en faire un dîner. **35 minutes, dont 15 minutes de préparation.**
> 
> **Ingrédients :** 300 g de pois chiches égouttés, 2 pains pita, 500 g de pommes de terre grenaille, 2 c. à soupe de tahin, 1 gousse d’ail, ½ citron jaune, ½ c. à café de cumin, 1 c. à café de sumac, 2 c. à soupe d’huile d’olive.
> 
> 1. Chauffe le four à **220 °C**. Coupe les grenailles en deux.
> 2. Mélange-les avec 1 c. à soupe d’huile et le sumac ; enfourne 25 à 30 minutes.
> 3. Mixe les pois chiches avec le tahin, l’ail, le cumin et le jus du demi-citron.
> 4. Ajoute progressivement 3 à 5 c. à soupe d’eau froide pour obtenir un houmous souple, puis verse le reste d’huile dessus.
> 5. Réchauffe les pitas directement du congélateur, au four pendant les dernières minutes, et sers le tout.
> 
> **À décongeler**
> 
> - **Mardi soir :** si les gambas sont congelées, passe 300 g au réfrigérateur dans un récipient couvert pour mercredi soir.
> - **Mercredi soir :** passe un sachet de hauts de cuisse de poulet au réfrigérateur, dans un plat, pour jeudi soir. Si les quatre morceaux sont collés ensemble, décongèle le sachet entier et cuis tout jeudi ; garde l’excédent cuit pour le lendemain.
> - **Jeudi soir :** passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - Épinards, poivrons et pitas : **directement à la cuisson**, sans décongélation.
> 
> **Courses**
> 
> **Indispensable**
> - **1 tête d’ail** : 6 gousses utilisées sur la semaine, 4 en stock, **2 à acheter**.
> - **1 citron jaune** : ½ vendredi et ½ samedi ; aucun en stock.
> 
> **Optionnel**
> - Rien d’autre pour ce plan : pas besoin de panko puisque le repas libanais répond à cette envie.
> - Si tu ne trouves pas de citron jaune, prends **1 citron vert supplémentaire**.
> 
> **Le compte sur la semaine :** citrons verts : 2 utilisés, 2 en stock ; œufs : 2 sur les 6 achetés ; poivrons : 400 g sur 750 g ; riz : 300 g ; oignons : 400 g sur environ 1 kg. Les nouilles larges sont terminées ; il reste 200 g de nouilles Erawan pour plus tard.
> 
> **À vérifier**
> 
> Avant de commencer, vérifie les dates du paneer, de la crème et des gambas — si celles-ci sont fraîches, cuisine-les sous 24 heures et avant leur DLC, sinon congèle-les dès maintenant si elles n’ont pas déjà été décongelées ; utilise la coriandre mercredi, sa DLC est au 9 décembre ; cuis le poulet cru sous un à deux jours au frais et garde son éventuel reste cuit un à deux jours ; enfin, les tortillas de maïs Casa Azul sont périmées depuis le 17 novembre, mais c’est une DDM : vérifie emballage, aspect et odeur avant de goûter, et jette-les au moindre signe de moisissure.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 33711 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3. Un plan complet, chiffré et actionnable qui respecte les envies et le stock ; les précautions sur les gambas gagneraient à apparaître dès le début, puisqu’attendre mercredi impose de les congeler si elles sont fraîches aujourd’hui.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, gérer tes courses et ton stock, ou organiser les repas de la semaine. Tu peux aussi me demander un conseil de cuisine ou une idée épicée et mijotée pour deux.

Outils : aucun. 1217 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Une présentation courte et claire, mais un peu catalogue, avec l’exemple « épicée et mijotée pour deux » qui semble arbitraire plutôt que vraiment accueillant.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
