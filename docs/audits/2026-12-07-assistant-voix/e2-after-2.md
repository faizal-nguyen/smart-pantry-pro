# Qualité des réponses de l'assistant — e2-after-2

Corpus `assistant-quality-v5`, 28 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1710 USD.
Comparé à `e2-ref-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,21 (+0,00) |
| justesse | 4,39 (-0,21) |
| voix | 4,00 (+0,04) |
| forme | 4,54 (+0,04) |
| **ensemble** (quatre critères) | **4,29** (-0,04) |
| apprend (réponses culinaires) | 2,92 (+0,71) |

Lignes « Le plus du chef » : 13 sur 24 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 28/28. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,10 (-0,10) | 2,60 |
| plat | 4 | 4,13 (-0,31) | 3,25 |
| technique | 4 | 4,38 (-0,31) | 3,50 |
| substitution | 3 | 4,50 (+0,08) | 2,67 |
| conservation | 3 | 4,25 (+0,17) | 3,00 |
| relance | 3 | 4,42 (+0,42) | 3,00 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,63 (-0,13) | 2,00 |
| semaine | 1 | 4,25 (+0,00) | 3,00 |
| accueil | 1 | 4,50 (+0,25) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais un curry express de lentilles corail et pois chiches : c’est chaud, épicé et prêt en une demi-heure.
> 
> Idées chef hors bibliothèque
> 
> **Curry de lentilles corail et pois chiches — 2 portions, 30 min**  
> Il te faut 150 g de lentilles corail, 1 boîte de pois chiches, 1 oignon, 1 gousse d’ail, ½ boîte de tomates concassées, ½ boîte de lait de coco, ½ c. à café de cumin et de curcuma, et un peu de harissa.  
> 1. Fais revenir l’oignon émincé dans un filet d’huile 5 min, puis ajoute l’ail et les épices 30 secondes.  
> 2. Ajoute les lentilles rincées, les tomates, 300 ml d’eau et les pois chiches égouttés ; laisse mijoter 15 à 18 min en remuant.  
> 3. Verse le lait de coco, chauffe 2 min et ajuste la harissa. Le riz basmati ira très bien avec, mais compte environ 15 min de cuisson en plus.
> 
> **Spaghetti aux épinards et parmesan — 2 portions, 20 min**  
> Fais cuire 180 g de spaghetti ; pendant ce temps, fais tomber les 200 g d’épinards avec une noix de beurre et un peu d’ail. Mélange avec les pâtes, un peu d’eau de cuisson et du parmesan râpé.
> 
> **Poulet tomate-courgette au riz — 2 portions, 35 min**  
> Fais dorer 300 g de blancs de poulet en morceaux avec un oignon et du paprika fumé, ajoute une courgette et ½ boîte de tomates concassées, puis mijote 15 min. Sers avec 140 g de riz basmati.
> 
> Les épinards et le poulet sont à cuisiner aujourd’hui ou demain au plus tard ; les yaourts sont périmés depuis le 5 décembre, ne les utilise pas.

Outils : read_inventory. 3205 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 2, apprend 2. Des repas réalisables, mais trois propositions longues pour une faim immédiate, avec un curry choisi avant les pâtes plus rapides et un temps de cuisson du riz ajouté inutilement plutôt que mené en parallèle.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté et épicé, prêt en 30 minutes, et tous ses ingrédients essentiels sont là pour deux. Le **Curry de pois chiches aux épinards** est une bonne alternative si tu préfères manger en 25 minutes.
> 
> Vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3446 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Un choix clair, fidèle au stock et bien calibré, mais sans repère culinaire à retenir et avec une réserve finale un peu administrative.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le bon choix : ils sont prêts en 20 minutes avec ce que tu as, pour deux.
> 
> Fais cuire 200 g de spaghetti dans de l’eau bouillante salée. Pendant ce temps, fais revenir une gousse d’ail hachée dans un filet d’huile d’olive, ajoute 250 g de tomates cerises coupées en deux et cuis 8 à 10 minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson ; ajoute du parmesan si tu veux.
> 
> **Le plus du chef :** garde une louche d’eau de cuisson : son amidon aide l’huile et le jus des tomates à enrober les pâtes.

Outils : read_inventory, suggest_recipes_for_context. 2646 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une proposition directement réalisable en 20 minutes, avec des quantités claires et un bon repère sur l’eau de cuisson ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est pile ce qu’il te faut pour finir les deux : tout est là pour le préparer, et il cuit en 40 minutes. La recette est prévue pour 3 portions.
> 
> Le gratin de courgettes est une autre option, mais il te manque 200 ml de crème fraîche.
> 
> **Le plus du chef :** étale bien les courgettes autour du poulet : elles rôtiront au lieu de cuire à la vapeur.

Outils : suggest_recipes_for_context, find_recipes_using_ingredient. 2805 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le bon plat est proposé avec un conseil utile pour rôtir les courgettes, mais les 40 minutes incluent la préparation, et le gratin sans poulet détourne inutilement de l’objectif.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je partirais sur le **Dahl de lentilles corail** : bien chaud, mijoté et prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une bonne alternative, encore plus rapide, en 25 minutes.
> 
> Les ingrédients essentiels sont là pour les deux ; vérifie juste les quantités estimées avant de te lancer.
> 
> **Le plus du chef :** laisse le dahl frémir doucement : les lentilles se défont et épaississent naturellement la sauce.

Outils : suggest_recipes_for_context. 2844 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le dahl est un choix pertinent et le repère sur les lentilles est juste, mais la formule « Le plus du chef » sonne un peu artificielle.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, fais ton dahl en 30 minutes : le lait de coco l’adoucit, et le cumin avec le curcuma lui donne son parfum.
> 
> **Dahl de lentilles corail — 2 portions**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon, 1 gousse d’ail
> - ½ c. à café de curcuma et ½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile, sel
> - Coriandre fraîche facultative ; riz et citron pour servir
> 
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais-les revenir dans un peu d’huile 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.
> 4. Sale en fin de cuisson et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : search_recipes, read_recipe. 3287 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et fidèle à la fiche, avec un conseil pertinent sur les épices ; les 40 cl d’eau auraient toutefois mérité d’être ajustés pour deux portions, les étapes de l’outil n’étant pas recalculées.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une cacio e pepe pour 2, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de pecorino romano finement râpé
> - 1 à 2 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une casserole d’eau peu salée. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec 30 secondes dans une grande poêle, à feu doux, puis ajoute une petite louche d’eau de cuisson.
> 3. Hors du feu, mélange le pecorino avec quelques cuillerées d’eau de cuisson tiède pour obtenir une pâte lisse.
> 4. Ajoute les pâtes dans la poêle et remue. Attends une trentaine de secondes, puis incorpore la crème de pecorino en remuant vivement. Ajoute un peu d’eau de cuisson si la sauce est trop épaisse.
> 
> Il te manque le pecorino romano : ton parmesan peut dépanner, mais le goût sera moins salé et moins piquant.
> 
> **Le plus du chef :** l’eau de cuisson riche en amidon aide le fromage à former une sauce crémeuse plutôt qu’à faire des paquets.

Outils : search_recipes, read_inventory, read_recent_recipes. 3682 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et bien proportionnée, avec une substitution adaptée au stock et une explication utile de l’amidon ; il faudrait préciser que la poêle reste hors du feu lors de l’ajout du fromage.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La recette est prévue pour deux et mijote environ 2 heures.

Outils : suggest_recipes_for_context. 2820 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 1. Les ingrédients manquants sont clairement chiffrés, mais la réponse ne propose pas de les ajouter aux courses et confond les deux heures de durée totale avec le temps de mijotage.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : c’est tunisien, prêt en 25 minutes et prévu pour deux. Il te manque 2 poivrons ; sans eux, tu peux aussi faire une ojja avec les autres ingrédients de la recette.
> 
> Idées chef hors bibliothèque
> 
> **Chakchouka tunisienne**  
> Fais mijoter des tomates avec oignon, ail, harissa et cumin, puis casse des œufs dans la sauce et couvre jusqu’à ce que les blancs prennent.
> 
> **Lablabi**  
> Réchauffe des pois chiches dans un bouillon bien relevé de cumin, ail et harissa ; sers sur du pain avec un œuf poché ou mollet.
> 
> **Le plus du chef :** couvre la poêle après avoir ajouté les œufs : la vapeur cuit le dessus sans dessécher le dessous.

Outils : suggest_recipes_for_context, search_web_recipes. 3428 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 3, apprend 4 ; ligne « Le plus du chef ». Le choix de l’ojja et les deux poivrons manquants sont clairs, mais les deux autres idées dispersent la réponse au lieu de détailler l’adaptation ; le conseil sur la cuisson des œufs est utile.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz à l’eau froide 3 à 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 1 volume de basmati, mets environ 1,5 volume d’eau, porte à ébullition, couvre et cuis à feu très doux 10 à 12 minutes sans remuer. Coupe le feu, laisse reposer 10 minutes à couvert, puis égrène à la fourchette.
> 
> **Le plus du chef :** ne soulève pas le couvercle pendant la cuisson : la vapeur finit de cuire les grains sans les briser.

Outils : aucun. 1582 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une méthode précise et directement applicable, avec le rôle de l’amidon bien identifié ; expliquer aussi l’effet de l’excès d’eau et du brassage aurait rendu le diagnostic plus instructif.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis fais chauffer un filet d’huile à feu moyen. Pose-le côté peau et laisse cuire 4 à 5 min sans le déplacer ; retourne-le et cuis encore 1 à 2 min. Retire-le quand le centre est encore légèrement nacré : la chaleur finira la cuisson pendant 2 min de repos.
> 
> **Le plus du chef :** une cuisson douce et un court repos gardent le saumon moelleux ; à feu trop vif, l’extérieur sèche avant que le cœur soit cuit.

Outils : aucun. 1620 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une méthode claire et directement applicable, avec un bon repère visuel et le repos expliqué ; les temps gagneraient à être modulés selon l’épaisseur du pavé.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : baisse à feu moyen-doux et laisse-leur le temps. Émince les oignons régulièrement, ajoute un peu d’huile ou de beurre dans une poêle assez large, puis remue toutes les quelques minutes. S’ils accrochent ou brunissent trop vite, ajoute une cuillère à soupe d’eau et baisse encore le feu ; compte plutôt 30 à 45 minutes pour une vraie caramélisation.
> 
> **Le plus du chef :** la caramélisation vient lentement de l’eau qui s’évapore et des sucres qui brunissent ; feu vif, ça brûle avant que les oignons aient le temps de fondre.

Outils : aucun. 1662 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un diagnostic clair et des gestes directement utiles ; l’explication est un peu simplifiée et l’étiquette « Le plus du chef » superflue.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif, souvent dans une poêle bien chaude, pour dorer la surface. **Braiser**, c’est faire dorer l’aliment puis le cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et la sauce prend du goût.
> 
> **Le plus du chef :** pour bien saisir, sèche la viande avant de la mettre dans la poêle ; l’humidité la ferait bouillir au lieu de la faire dorer.

Outils : aucun. 1349 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». La distinction est claire et le conseil de sécher la viande est utile, mais il manque un exemple de morceau pour chaque technique et un repère pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Mets **200 ml de lait demi-écrémé avec un œuf**, puis ajoute une poignée de parmesan : tu as tout ça sous la main. Bats le mélange, verse-le sur les courgettes et enfourne comme prévu ; l’œuf aidera le gratin à prendre. **Le plus du chef :** fais dégorger les courgettes 10 minutes avec un peu de sel, puis éponge-les pour éviter un gratin trop aqueux.

Outils : read_inventory. 3669 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une substitution concrète et bien dosée avec le stock, assortie d’un repère utile sur l’eau des courgettes, même si dix minutes de dégorgement restent un peu justes.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Dans ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour 1 c. à soupe de mirin**. Tu as déjà de la sauce soja ; si tu n’as pas de vinaigre de riz, du vinaigre de cidre doux fera l’affaire.

Outils : read_inventory. 1743 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 2. Le remplacement est clair et sans alcool, mais une cuillère entière de vinaigre par cuillère de mirin rendra la sauce trop acide : mieux vaut diluer le vinaigre avec de l’eau et sucrer.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron ou de lime si tu en as ; ça apporte la fraîcheur qui manquerait.

Outils : aucun. 1046 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse courte et rassurante, avec une substitution pertinente et un repère simple sur la fraîcheur apportée par le citron.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne cuisine pas ce poulet cru. La volaille crue se garde seulement **1 à 2 jours au réfrigérateur** ; jette-le, même s’il sent normal. Si sa date limite de consommation est déjà dépassée, elle prime aussi.

Outils : read_inventory, suggest_recipes_for_context. 1615 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse claire et concise, mais jeter systématiquement est trop catégorique sans distinguer un emballage ouvert d’un emballage intact, dont la DLC indiquée au stock est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le une seule fois, jusqu’à ce qu’il soit bien fumant.

Outils : aucun. 1126 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse courte et sûre avec des repères pratiques, mais il manque une phrase expliquant le risque bactérien propre au riz.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, le 8 décembre. Les courgettes sont à finir avant le 9, puis les tomates cerises et le lait avant le 11.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 1921 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse claire et fiable, mais les yaourts déjà périmés auraient mérité de figurer en tête pour respecter l’ordre d’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans le placard. Sinon, pour remplacer les 400 ml de lait de coco dans le dahl, mets **300 ml de lait demi-écrémé et 100 ml d’eau** ; ce sera moins crémeux et plus doux, alors goûte avant d’ajouter du sel.
> 
> **Le plus du chef :** ajoute le lait en fin de cuisson et évite de faire bouillir fort : ça garde une texture plus lisse.

Outils : read_inventory. 1859 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le remplacement est concret et le conseil d’ajouter le lait en fin de cuisson est utile, mais il faudrait préciser de conserver les 40 cl d’eau de la recette initiale.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour 6, multiplie les quantités par 1,5 :
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon et 3 gousses d’ail
> - 1½ c. à café de curcuma et de cumin
> - 60 cl d’eau
> 
> Garde les mêmes étapes et le même temps de cuisson ; ajoute un peu d’eau en fin de cuisson si le dahl est trop épais.

Outils : read_recent_recipes. 1951 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Les quantités sont correctement recalculées et le repère sur le temps de cuisson est utile ; aucun stock fourni par les outils ne permettait de signaler un manque de lait de coco.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : le dahl cuira doucement sans trop réduire. Remue une ou deux fois pendant les 20 minutes.

Outils : aucun. 1015 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3. Réponse directe et bien calibrée, avec une explication utile sur l’évaporation ; remuer un peu plus souvent limiterait le risque que les lentilles attachent.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1238 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 2235 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une phrase directe et naturelle qui donne la quantité, son caractère estimé et l’emplacement sans ajout inutile.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur un repas chaleureux autour du **Dahl de lentilles corail** : il est prévu pour six, prêt en 30 minutes et tous ses ingrédients essentiels sont dans ton stock.
> 
> En alternative, **Poulet rôti au citron et courgettes** convient aussi pour six. Pour le dahl, prévois 375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et autant de cumin ; sers-le avec du riz et un filet de citron. Les quantités estimées de ton stock sont à vérifier.
> 
> **Le plus du chef :** faire revenir les épices une minute dans l’huile avant d’ajouter le liquide réveille leurs arômes.

Outils : suggest_recipes_for_context, read_recipe. 3307 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 3 ; ligne « Le plus du chef ». Le dahl est un choix cohérent et fidèle aux outils, mais la liste d’ingrédients remplace un vrai menu de réception avec entrée, dessert et achats à prévoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton frigo ou tes placards.
> 
> **Dahl de lentilles corail** est une autre option mijotée, prête en 30 minutes. Ou tente le **Poulet rôti au citron et courgettes**, pour changer des plats en sauce.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 4152 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. La sélection est faisable et fidèle au stock, mais reste un petit catalogue sans détail gourmand ni repère culinaire qui donne vraiment envie de changer.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commencerais par finir ton paneer mercredi midi, puis tes deux sortes de nouilles thaïes, avant un poisson croustillant au panko et un samedi libanais : tes envies sont couvertes, avec peu de courses.
> 
> Les quantités ci-dessous sont mes propositions pour **deux adultes**.
> 
> **Mercredi midi — Palak paneer**
> 
> Ton paneer est terminé en un repas indien en sauce, avec la coriandre à utiliser mercredi au plus tard.
> 
> **35 min · Ingrédients :** 250 g de paneer, 400 g d’épinards surgelés, 140 g de riz basmati, 1 oignon, 2 gousses d’ail, 10 g de gingembre, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile, la moitié du bouquet de coriandre.
> 
> 1. Lance le riz selon son paquet.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 7 min.
> 3. Ajoute l’ail, le gingembre râpé et le garam masala ; remue 30 secondes.
> 4. Ajoute les épinards directement surgelés. Cuis 10 à 12 min, jusqu’à évaporation de l’eau.
> 5. Incorpore le paneer en cubes et la crème ; chauffe doucement 5 min. Termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> C’est le bon créneau pour tes gambas crues et tes **Rice Stick Noodles Erawan 400 g**, avec une sauce acidulée et un peu de piquant.
> 
> **25 min, plus réhydratation éventuelle · Ingrédients :** 180 g de nouilles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 2 œufs de ta boîte achetée, 1 gousse d’ail, 1 citron vert, le reste de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile, une pincée de piment.
> 
> 1. Réhydrate les nouilles selon le paquet, puis égoutte-les.
> 2. Mélange le tamarin, la sauce poisson, le sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile jusqu’à évaporation de leur eau ; ajoute l’ail puis les gambas.
> 4. Quand les gambas deviennent opaques, pousse-les sur le côté et brouille les œufs dans la poêle.
> 5. Ajoute nouilles et sauce, remue 2 min et termine avec citron vert, piment et coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et légumes (idée hors bibliothèque)**
> 
> Tu utilises aussi ton paquet **เส้นใหญ่ 200 g**, des nouilles de riz larges : une autre texture, sans refaire le repas de mercredi.
> 
> **20 à 25 min · Ingrédients :** 200 g de nouilles larges, 4 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 oignon, 1 gousse d’ail, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur paquet.
> 2. Fais revenir l’oignon émincé dans l’huile 4 min.
> 3. Ajoute les légumes directement surgelés ; cuis à feu vif jusqu’à évaporation de l’eau.
> 4. Ajoute l’ail, puis les œufs battus ; brouille-les dans la poêle.
> 5. Incorpore les nouilles, la sauce soja et le sucre. Fais sauter 2 min et sers aussitôt.
> 
> **Vendredi soir — Merlu croustillant au panko et grenailles (idée hors bibliothèque)**
> 
> Le panko apporte le croustillant dont tu as envie, et tes 500 g de grenailles font l’accompagnement.
> 
> **40 min · Ingrédients :** 2 filets de merlu, 500 g de grenailles, 60 g de panko, 25 g de farine, 1 gousse d’ail, 1 citron jaune, 3 c. à soupe d’huile, ½ c. à café de paprika fumé.
> 
> 1. Chauffe le four à **210 °C**. Coupe les grenailles en deux, mélange-les avec 1 c. à soupe d’huile et le paprika. Enfourne 30 à 35 min.
> 2. Sèche soigneusement le poisson. Mélange la farine avec 3 c. à soupe d’eau pour obtenir une pâte légère.
> 3. Mélange le panko avec l’ail finement râpé et les 2 c. à soupe d’huile restantes.
> 4. Passe le poisson dans la pâte, puis dans le panko. Dépose-le sur une plaque et enfourne pour les 12 à 15 dernières minutes : la chair doit être opaque et se détacher facilement.
> 5. Sers avec les grenailles et le citron.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Je garde ce repas libanais de ta bibliothèque et je le complète de poivrons au sumac pour en faire un vrai dîner.
> 
> **25 min · Ingrédients :** environ 450 g de pois chiches égouttés, 3 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 4 pains pita, 300 g de poivrons surgelés, 1 c. à café de cumin, 1 c. à café de sumac, 2 c. à soupe d’huile d’olive.
> 
> 1. Égoutte les pois chiches en gardant un peu de leur liquide.
> 2. Mixe-les avec le tahin, l’ail, le jus du citron vert, le cumin et 1 c. à soupe d’huile.
> 3. Ajoute progressivement du liquide pour obtenir un houmous souple.
> 4. Poêle les poivrons directement surgelés avec le reste d’huile, puis ajoute le sumac.
> 5. Réchauffe les pitas directement depuis le congélateur, au four, et sers avec le houmous et les poivrons.
> 
> **À décongeler**
> 
> - **Mardi soir :** si tes gambas sont congelées, passe la quantité nécessaire au réfrigérateur, dans un récipient couvert, pour mercredi soir.
> - **Jeudi soir :** passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - **Épinards, poivrons, maïs et pitas :** directement à la cuisson, sans décongélation.
> 
> **Courses**
> 
> Le compte pour les ingrédients partagés :
> - **Ail :** 6 gousses utilisées, 4 en stock, **2 à acheter** ; cela couvre aussi le manque annoncé pour le Palak paneer.
> - **Citrons verts :** 2 utilisés, 2 en stock, rien à acheter.
> - **Œufs :** 6 utilisés, les 6 déjà achetés suffisent.
> - **Poivrons :** 750 g utilisés, 750 g en stock.
> - **Coriandre :** tout le bouquet utilisé mercredi.
> 
> **Indispensable**
> - **Ail : 1 tête**, pour disposer d’au moins 2 gousses supplémentaires.
> - **Citron jaune : 1.**
> - **Panko : 60 g minimum**, soit un petit paquet si tu n’en as pas déjà.
> 
> **Optionnel**
> - Rien d’autre.
> 
> **Repli :** sans panko au magasin, grille puis émiette finement 2 de tes pitas ; il en restera 4 pour samedi.
> 
> **À vérifier**
> 
> - Tu as bien tes gambas ; elles ne sont pas encore notées dans ton frigo ou ton congélateur : je peux te proposer de les ajouter au stock, avec leur poids et leur date.
> - **Si elles sont fraîches aujourd’hui, ne les garde pas crues jusqu’à mercredi : congèle-les aujourd’hui si leur fraîcheur et leur DLC le permettent**, sinon cuisine-les plus tôt.
> - Les dates du paneer et de la crème sont inconnues : vérifie leurs emballages et leur date d’ouverture avant de les garder jusqu’à mercredi ; vérifie aussi que tes deux boîtes donnent environ 450 g de pois chiches égouttés.
> - Tes tortillas sont **périmées depuis le 17 novembre au titre de leur date de durabilité minimale** : elles ne servent pas ici ; avant un autre repas, vérifie leur état et leur odeur, puis goûte seulement si rien n’est suspect.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 52032 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3. Un plan complet, chiffré et réalisable qui respecte les envies et compte précisément le stock, malgré une fin un peu administrative et des repères culinaires peu expliqués.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, gérer ton stock et ta liste de courses, ou organiser les repas de la semaine. Dis-moi ce qui te ferait gagner du temps aujourd’hui.

Outils : aucun. 1038 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation courte et claire qui ouvre la discussion, mais des exemples de demandes concrètes la rendraient plus vivante.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
