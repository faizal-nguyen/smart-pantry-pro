# Qualité des réponses de l'assistant — e2-after-1

Corpus `assistant-quality-v5`, 28 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1987 USD.
Comparé à `e2-ref-1` (v10-03d-2026-10-11-r2:luna).

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,18 (-0,04) |
| justesse | 4,64 (+0,04) |
| voix | 3,89 (-0,07) |
| forme | 4,36 (-0,14) |
| **ensemble** (quatre critères) | **4,27** (-0,05) |
| apprend (réponses culinaires) | 2,96 (+0,75) |

Lignes « Le plus du chef » : 12 sur 24 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 28/28. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 3,90 (-0,30) | 3,00 |
| plat | 4 | 4,44 (+0,00) | 3,00 |
| technique | 4 | 4,50 (-0,19) | 4,00 |
| substitution | 3 | 4,17 (-0,25) | 3,00 |
| conservation | 3 | 4,25 (+0,17) | 3,00 |
| relance | 3 | 4,17 (+0,17) | 2,67 |
| commande | 2 | 5,00 (+0,00) | — |
| inspiration | 2 | 3,75 (+0,00) | 1,00 |
| semaine | 1 | 4,25 (+0,00) | 3,00 |
| accueil | 1 | 4,75 (+0,50) | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et tomates cerises : c’est prêt en 20 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — 2 portions, 20 min**  
> Il te faut 180 g de spaghetti, 200 g d’épinards frais, 150 g de tomates cerises, 1 gousse d’ail, 30 g de parmesan et un filet d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante.  
> 2. Pendant ce temps, fais revenir l’ail haché et les tomates coupées en deux dans un peu d’huile, 4 à 5 min ; ajoute les épinards et laisse-les tomber.  
> 3. Mélange avec les pâtes égouttées et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Œufs brouillés aux courgettes et parmesan — 15 min**  
> Fais revenir une courgette en petits dés 7 à 8 min, puis ajoute 4 œufs battus et du parmesan. Remue doucement jusqu’à ce qu’ils soient juste pris ; accompagne de riz si tu as du riz déjà cuit.
> 
> **Dahl express de lentilles corail et pois chiches — 25 min**  
> Fais mijoter 180 g de lentilles corail avec une demi-boîte de tomates concassées, du cumin et du curcuma dans 500 ml de bouillon ; ajoute une boîte de pois chiches égouttés pour les 5 dernières minutes.
> 
> Les épinards frais et les blancs de poulet sont à consommer au plus tard demain ; les yaourts sont périmés depuis le 5 décembre, donc ne les utilise pas.  
> **Le plus du chef :** garde une tasse d’eau de cuisson des pâtes : son amidon aide le parmesan et l’huile à former une sauce qui accroche aux spaghetti.

Outils : read_inventory. 3563 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 3, apprend 4 ; ligne « Le plus du chef ». Le choix des pâtes est concret et le conseil sur l’eau amidonnée utile, mais trois propositions, le titre « hors bibliothèque » et le rappel final alourdissent une réponse à une faim immédiate.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté et épicé, prêt en 30 minutes, et prévu pour deux. Le **Curry de pois chiches aux épinards** est une bonne option si tu veux dîner en 25 minutes. Les ingrédients essentiels sont là pour les deux.
> 
> Les quantités estimées sont à vérifier avant de te lancer.
> 
> **Le plus du chef :** laisse le dahl frémir doucement : les lentilles corail s’attendrissent sans se défaire trop vite.

Outils : suggest_recipes_for_context. 3298 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 4, apprend 3 ; ligne « Le plus du chef ». Le choix et l’alternative sont clairs et fidèles au stock, mais la réserve impersonnelle et le « plus du chef » donnent un ton un peu formaté, pour un conseil de cuisson assez sommaire.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : prêts en 20 minutes pour deux, avec tout l’essentiel dans ton frigo et tes placards. Fais cuire les spaghetti, puis fais revenir l’ail dans l’huile d’olive, ajoute les tomates cerises coupées et mélange avec les pâtes.
> 
> **Le plus du chef :** garde une petite louche d’eau de cuisson pour lier l’huile et le jus des tomates en une sauce brillante.

Outils : read_inventory, suggest_recipes_for_context. 2443 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef ». L’idée est réalisable et l’astuce de l’eau de cuisson utile, mais il manque les quantités pour deux et des temps de cuisson concrets.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est le meilleur choix pour finir les deux ensemble, sans achat à prévoir. Pour 2 : 330 g de blancs de poulet, 1 à 2 courgettes, ½ à 1 citron, 2 gousses d’ail, 1 c. à soupe d’huile d’olive et ¾ c. à café de paprika fumé.
> 
> 1. Mélange le poulet avec le jus de citron, l’ail haché, le paprika et l’huile. Laisse mariner 10 minutes.
> 2. Coupe les courgettes en demi-lunes et étale-les sur une plaque avec le poulet.
> 3. Enfourne 25 minutes à 200 °C, en retournant à mi-cuisson.
> 
> Le gratin de courgettes est une autre option, mais il te manque 200 ml de crème fraîche.
> 
> **Le plus du chef :** étale bien les morceaux sur la plaque : s’ils sont serrés, les courgettes rendent leur eau et dorent moins.

Outils : suggest_recipes_for_context, read_recipe. 3658 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une proposition directement réalisable et fidèle à la recette, avec un bon repère pour faire dorer les courgettes ; l’alternative du gratin détourne un peu de l’objectif de finir aussi le poulet.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je partirais sur le **Dahl de lentilles corail** : bien chaud, mijoté et prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une bonne alternative, encore plus rapide, en 25 minutes.
> 
> Les ingrédients essentiels sont là pour les deux ; vérifie simplement les quantités estimées dans ton frigo.

Outils : suggest_recipes_for_context. 3224 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 1. Le dahl est un choix pertinent et faisable, mais la réponse reste peu gourmande et la réserve sur les quantités sonne administrative.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl est prêt en 30 minutes : crémeux grâce au lait de coco, avec juste ce qu’il faut d’épices.
> 
> **Dahl de lentilles corail — 2 portions**
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon et 1 gousse d’ail
> - ½ c. à café de curcuma et ½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile et du sel
> - Pour servir : riz et un filet de citron ; coriandre fraîche si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais-les revenir dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.
> 4. Sale en fin de cuisson et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** faire revenir les épices une minute dans l’huile réveille leurs arômes avant qu’elles ne se mêlent à la sauce.

Outils : search_recipes, read_recipe. 3969 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». La recette enregistrée est restituée clairement avec les quantités et les étapes, et le conseil sur les épices apporte un pourquoi utile malgré l’étiquette un peu convenue « Le plus du chef ».
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une cacio e pepe pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de pecorino romano finement râpé — ou, à défaut, ton parmesan
> - 1 à 2 c. à café de poivre noir fraîchement moulu
> - Sel
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une casserole d’eau peu salée, jusqu’à ce qu’ils soient juste al dente. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec 30 secondes dans une grande poêle, à feu doux, puis ajoute une louche d’eau de cuisson.
> 3. Hors du feu, mélange le fromage râpé avec 3 à 4 c. à soupe d’eau de cuisson tiède pour former une crème épaisse.
> 4. Ajoute les pâtes dans la poêle et remue. Attends 30 secondes, puis incorpore la crème de fromage hors du feu, en mélangeant vivement. Ajoute un peu d’eau de cuisson si la sauce est trop épaisse et sers aussitôt.
> 
> **Le plus du chef :** l’eau de cuisson, riche en amidon, aide le fromage à former une sauce lisse ; trop chaude, elle risque de le faire grainer.

Outils : search_recipes, read_inventory, read_recipe. 3748 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 5 ; ligne « Le plus du chef ». Une recette précise et directement réalisable, avec une substitution adaptée au stock et une explication claire du rôle de l’amidon et de la température.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque **1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche**. Les autres ingrédients nécessaires sont bien là pour 2 personnes.

Outils : suggest_recipes_for_context. 2959 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La réponse donne clairement les trois ingrédients manquants et leurs quantités, mais ne propose pas de les ajouter aux courses et n’apporte aucun repère culinaire réutilisable.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : un plat tunisien en sauce, prêt en 25 minutes pour deux. Il te manque 2 poivrons ; ajoute-les aux courses pour la faire comme prévu.
> 
> Idées chef hors bibliothèque
> 
> **Lablabi**  
> Une soupe de pois chiches sur du pain, relevée de cumin, d’ail et de harissa, avec un œuf si tu en as. Fais mijoter les pois chiches dans leur bouillon, puis verse sur le pain.
> 
> **Shakshouka tunisienne**  
> Fais mijoter des tomates avec de l’ail, du cumin et de la harissa, puis casse des œufs dans la sauce et couvre jusqu’à ce que les blancs prennent.

Outils : suggest_recipes_for_context, search_web_recipes. 3441 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 2. L’ojja et les deux poivrons manquants sont bien identifiés, mais les deux idées supplémentaires dispersent la réponse sans donner une vraie marche à suivre pour le plat choisi.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 1 volume de basmati, mets environ 1,5 volume d’eau et une pincée de sel ; couvre, cuis à feu très doux 10 à 12 minutes sans remuer, puis laisse reposer 10 minutes hors du feu avant de l’égrainer à la fourchette.
> 
> Si tu le remues pendant la cuisson ou s’il y a trop d’eau, les grains libèrent davantage d’amidon et s’agglutinent.

Outils : aucun. 1790 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 4. Une réponse claire et concrète qui explique le rôle de l’amidon ; il manque seulement de porter l’eau à frémissement avant de couvrir et de baisser le feu.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé d’environ 2 cm, sèche-le et sale-le juste avant cuisson. Chauffe un filet d’huile à feu moyen-vif, puis cuis-le **côté peau 4 à 5 min** sans le déplacer. Baisse à feu moyen, retourne-le et cuis **1 à 2 min** de l’autre côté. Retire-le quand le centre est encore légèrement nacré, puis laisse-le reposer 2 min : la chaleur finira doucement la cuisson.
> 
> **Le plus du chef :** la peau protège la chair de la chaleur directe ; une cuisson douce après l’avoir bien saisie aide à garder le saumon moelleux.

Outils : aucun. 2370 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et facile à suivre, avec des repères adaptés et une explication utile du rôle de la peau et du repos, malgré l’intitulé un peu convenu « Le plus du chef ».
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : baisse à feu moyen-doux et laisse-leur le temps. Émince les oignons régulièrement, ajoute un peu d’huile ou de beurre dans une poêle à fond épais, puis remue toutes les quelques minutes. S’ils accrochent, ajoute une cuillère à soupe d’eau et gratte le fond ; recommence au besoin. Compte plutôt 30 à 45 minutes pour une vraie caramélisation, sans sucre ajouté.
> 
> **Le plus du chef :** le brunissement vient des sucres naturels des oignons ; une chaleur douce leur laisse le temps de dorer sans que leurs sucs noircissent.

Outils : aucun. 1720 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un diagnostic clair et des gestes directement utiles, avec une explication juste ; seul « Le plus du chef » sonne un peu plaqué.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif, souvent dans une poêle chaude, pour dorer la surface. **Braiser**, c’est d’abord faire dorer, puis cuire longtemps à feu doux avec un peu de liquide et un couvercle, jusqu’à ce que la viande soit tendre.
> 
> **Le plus du chef :** la saisie donne de la couleur et des arômes ; elle ne « scelle » pas les jus à l’intérieur.

Outils : aucun. 1405 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 4 ; ligne « Le plus du chef ». La distinction est juste et le mythe des jus bien corrigé, mais il manque un exemple de morceau pour chaque technique et un conseil pour choisir.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait + 1 cuillère à soupe rase de farine** pour 3 courgettes. Fouette-les ensemble, verse sur les courgettes, puis ajoute du parmesan : tu as les trois à la maison. Évite les yaourts, périmés depuis le 5 décembre.
> 
> **Le plus du chef :** la farine épaissit le lait à la cuisson et donne un gratin bien nappant.

Outils : read_inventory. 2057 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une substitution simple, chiffrée et adaptée au stock, mais faire revenir les courgettes avant éviterait que leur eau ne dilue la liaison au lait.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Dans ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour 1 c. à soupe de mirin**. Si tu n’as pas de vinaigre de riz, un vinaigre doux fera l’affaire ; ajoute-le petit à petit pour ne pas rendre la sauce trop acide.
> 
> **Le plus du chef :** goûte avant de saler davantage : la sauce soja apporte déjà beaucoup de sel.

Outils : read_inventory. 3655 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Le remplacement est concret et sans alcool, mais une cuillère entière de vinaigre par cuillère de mirin risque de rendre la sauce trop acide : mieux vaudrait diluer le vinaigre avec de l’eau.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron ou un peu de yaourt si tu en as ; sinon, laisse-le tel quel.
> 
> **Le plus du chef :** la coriandre fraîche apporte surtout une note vive à la fin, pas un ingrédient indispensable à la cuisson.

Outils : aucun. 1315 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une réponse rassurante et juste, avec des alternatives simples ; l’encart « Le plus du chef » est un peu artificiel pour ce conseil très court.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne cuisine pas ce poulet cru. La volaille crue se garde seulement un à deux jours au réfrigérateur ; jette-le, même s’il sent normal. La date limite de consommation prime aussi : si elle est dépassée, il faut le jeter.

Outils : read_inventory, suggest_recipes_for_context. 1791 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse nette et bon rappel sur l’odeur, mais jeter systématiquement est excessif sans distinguer un emballage ouvert d’un emballage intact conservé au froid, dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien fumant une seule fois ; s’il est resté plusieurs heures à température ambiante, jette-le.

Outils : aucun. 1035 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse concise et sûre avec des repères directement utilisables, mais sans expliquer le risque bactérien propre au riz.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, 8 décembre. Les courgettes sont à finir avant le 9 ; les tomates cerises et le lait, avant le 11.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 2018 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Réponse claire et sûre, mais les yaourts déjà périmés devraient apparaître en tête pour respecter l’ordre d’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux suivre la recette comme prévu. Si tu veux remplacer le lait de coco, mets plutôt **400 ml de lait demi-écrémé** et ajoute un peu moins d’eau au départ ; le dahl sera moins crémeux et plus doux.

Outils : read_inventory. 2114 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse concise et bien reliée au dahl, mais le lait serait mieux ajouté en fin de cuisson pour éviter qu’il tranche avec les tomates, et la réduction d’eau reste vague.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour 6, multiplie les quantités par 1,5 : **375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et de cumin, et 60 cl d’eau**. Garde les mêmes étapes ; compte environ 20 minutes de cuisson à petit bouillon.

Outils : read_recipe. 2110 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 2. Les quantités sont correctement recalculées et la cuisson reste cohérente, mais la réponse apporte peu de repères culinaires au-delà de la multiplication par 1,5.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : ça limite l’évaporation sans risquer que ça déborde. Remue de temps en temps ; si le dahl devient trop épais, ajoute un peu d’eau.

Outils : aucun. 807 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 3. Réponse directe et pratique, avec un repère utile sur l’évaporation ; le couvercle entrouvert limite toutefois le risque de débordement sans l’exclure.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1306 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 1717 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et précise, qui indique la quantité estimée et l’emplacement en une seule phrase.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur le **Dahl de lentilles corail** : c’est un plat mijoté et réconfortant, prévu pour six, et tous ses ingrédients essentiels sont dans ton frigo ou tes placards. Il se prépare en 30 minutes.
> 
> Tu peux aussi choisir le **Curry de pois chiches aux épinards**, prêt en 25 minutes, ou le **Poulet rôti au citron et courgettes**, en 40 minutes.
> 
> Vérifie juste les quantités estimées avant de cuisiner.

Outils : suggest_recipes_for_context. 3349 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le choix du dahl est pertinent et fidèle aux outils, mais la réponse reste une liste de plats sans proposer un vrai menu de réception ni organiser les achats.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans faire de courses, je partirais sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock.
> 
> **Dahl de lentilles corail** est une autre option mijotée, prête en 30 minutes. Si tu veux plutôt un plat au four, **Poulet rôti au citron et courgettes** prend 40 minutes.
> 
> Les quantités estimées de ton stock sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context, search_web_recipes. 2710 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Les trois idées sont faisables et fidèles au stock, mais leur présentation reste un catalogue peu inspirant, sans repère culinaire à retenir.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commence par le paneer à finir, puis je cuisine tes deux sortes de nouilles avec les gambas et des légumes ; on garde le merlu vendredi et une assiette libanaise samedi. Tout est prévu pour **deux adultes**, avec tes œufs et ton lait de coco déjà achetés.
> 
> **Mercredi midi — Palak paneer**
> Pour finir tes 250 g de paneer et satisfaire ton envie d’indien.
> 
> **35 min · 2 personnes**  
> Quantités proposées : 250 g de paneer, 400 g d’épinards surgelés, 150 g de riz basmati, 1 oignon, 4 gousses d’ail, 15 g de gingembre, 2 c. à soupe de crème, mélange Palak Paneer Shan suivant le dosage du sachet, 1 c. à soupe d’huile.
> 
> 1. Lance le riz dans une casserole à part.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 5 min.
> 3. Ajoute l’ail, le gingembre et les épices ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et cuis 12 à 15 min, jusqu’à évaporation de leur eau.
> 5. Incorpore la crème et le paneer en cubes ; laisse chauffer doucement 5 min et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes sautées aux gambas (idée hors bibliothèque)**
> Tes Rice Stick Noodles Erawan rencontrent les gambas crues et la coriandre à utiliser mercredi.
> 
> **25 min · 2 personnes**  
> 200 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 2 œufs, 1 gousse d’ail, 1 citron vert, le bouquet de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur emballage, puis égoutte-les.
> 2. Mélange tamarin, sauce poisson, sucre et 2 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 min ; ajoute l’ail puis les gambas.
> 4. Cuis les gambas jusqu’à ce qu’elles soient opaques à cœur, puis pousse-les sur le côté et brouille les œufs dans la poêle.
> 5. Ajoute nouilles et sauce, mélange 2 min et termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges au curry de coco et légumes (idée hors bibliothèque)**
> Tu utilises aussi ton paquet **เส้นใหญ่**, les nouilles de riz larges, sans ouvrir une nouvelle viande.
> 
> **25 min · 2 personnes**  
> 200 g de เส้นใหญ่, 200 g d’épinards surgelés, 250 g de poivrons surgelés, 2 œufs, 200 ml de lait de coco, 1 oignon, 1 gousse d’ail, 10 g de gingembre, 1 c. à café de garam masala, 1 c. à soupe de sauce soja, 1 citron vert, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon l’emballage.
> 2. Fais revenir l’oignon dans l’huile 5 min ; ajoute ail, gingembre et garam masala pendant 30 secondes.
> 3. Ajoute les légumes surgelés et cuis 8 à 10 min.
> 4. Verse le lait de coco et la sauce soja ; laisse frémir 3 min. Pendant ce temps, cuis les œufs au plat.
> 5. Mélange délicatement les nouilles à la sauce, ajoute le citron vert et dépose les œufs dessus.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> Un dîner en sauce, rapide, qui fait avancer ton congélateur.
> 
> **30 min · 2 personnes**  
> Quantités proposées : 2 filets de merlu, 400 g de pulpe de tomates, 150 g de riz basmati, 1 oignon, 1 gousse d’ail, 1 c. à café de cumin, 1 citron jaune, 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 5 min.
> 3. Ajoute ail et cumin, puis la tomate ; laisse mijoter 10 min.
> 4. Pose le merlu dans la sauce, couvre et cuis 8 à 12 min selon l’épaisseur, jusqu’à ce que la chair soit opaque et se détache facilement.
> 5. Sers avec le riz et le citron en quartiers.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> Ton envie libanaise, avec les pois chiches, le tahin et les pitas ; des poivrons rôtis complètent l’assiette.
> 
> **25 min avec la garniture · 2 personnes**  
> Quantités proposées : 2 boîtes de pois chiches, soit environ 480 g égouttés, 3 c. à soupe de tahin, 1 gousse d’ail, 1 citron jaune, 4 pitas, 300 g de poivrons surgelés, 1 c. à café de sumac, 2 c. à soupe d’huile d’olive.
> 
> 1. Enfourne les poivrons encore surgelés avec la moitié de l’huile, 20 à 25 min à 220 °C.
> 2. Égoutte les pois chiches en gardant un peu de leur eau.
> 3. Mixe-les avec le tahin, l’ail et le jus de citron ; ajoute progressivement de l’eau pour obtenir un houmous souple.
> 4. Réchauffe les pitas directement depuis le congélateur, au four ou au grille-pain.
> 5. Sers le houmous avec les poivrons, le sumac et le reste d’huile.
> 
> **À décongeler**
> - **Mardi soir :** si tes gambas sont congelées, passe la quantité nécessaire au réfrigérateur, dans un récipient couvert, pour mercredi soir.
> - **Jeudi soir :** passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - Épinards, poivrons et pitas vont directement à la cuisson ou au grille-pain.
> 
> **Courses**
> 
> Le compte sur la semaine :
> - **Ail :** 8 gousses utilisées, 4 en stock → **4 à acheter** ; une tête couvrira aussi les manques d’ail annoncés pour le palak paneer.
> - **Citrons verts :** 2 utilisés, 2 en stock → rien à acheter.
> - **Citrons jaunes :** 2 utilisés, aucun en stock → **2 à acheter**.
> - **Œufs :** 4 utilisés sur les 6 achetés → 2 restent.
> - **Épinards :** 600 g utilisés sur 600 g ; **poivrons :** 750 g sur 750 g.
> - **Nouilles :** les 200 g de เส้นใหญ่ sont utilisés ; il reste 200 g de Rice Stick Noodles Erawan.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 2 citrons jaunes.
> 
> **Optionnel**
> - Rien : pas besoin de panko cette semaine, puisque le dîner libanais remplit cette envie.
> - Si tu ne trouves pas de citron jaune, prends 2 citrons verts supplémentaires.
> 
> **À vérifier**
> Tes gambas sont bien prévues même si elles ne figurent pas encore dans ton frigo : je te propose de les ajouter au stock ; vérifie leur quantité et leur conservation — fraîches, garde-les au maximum 1 à 2 jours au froid, sans dépasser leur DLC, donc congèle-les dès maintenant si nécessaire pour mercredi ; vérifie aussi la date du paneer et de la crème avant mercredi, utilise la coriandre au plus tard le 9 décembre, et laisse de côté les tortillas Casa Azul, périmées depuis le 17 novembre au titre de leur DDM, jusqu’à vérification de l’emballage, de l’aspect et de l’odeur, puis du goût seulement si tout est normal.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 40848 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 3, apprend 3. Un plan complet et réalisable, avec recettes, bilan du stock et décongélation ; les récapitulatifs redondants et le long paragraphe de vérifications alourdissent toutefois la lecture sur téléphone.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, gérer ton frigo et ta liste de courses, ou organiser les repas de la semaine. Dis-moi ce qui te ferait gagner du temps aujourd’hui.

Outils : aucun. 1289 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une présentation courte et concrète qui ouvre naturellement la conversation, même si le ton reste un peu générique.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
