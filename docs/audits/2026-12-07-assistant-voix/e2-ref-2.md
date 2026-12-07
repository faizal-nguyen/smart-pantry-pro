# Qualité des réponses de l'assistant — e2-ref-2

Corpus `assistant-quality-v5`, 28 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1624 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,21 |
| justesse | 4,57 |
| voix | 3,93 |
| forme | 4,46 |
| **ensemble** (quatre critères) | **4,29** |
| apprend (réponses culinaires) | 2,21 |

Lignes « Le plus du chef » : 0 sur 24 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 28/28. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 3,90 | 1,20 |
| plat | 4 | 4,25 | 1,50 |
| technique | 4 | 4,69 | 3,50 |
| substitution | 3 | 4,50 | 2,67 |
| conservation | 3 | 4,25 | 3,00 |
| relance | 3 | 4,25 | 2,67 |
| commande | 2 | 5,00 | — |
| inspiration | 2 | 3,75 | 1,00 |
| semaine | 1 | 4,50 | 3,00 |
| accueil | 1 | 4,00 | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards, tomates cerises et parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger aujourd’hui.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — 2 portions, 15 min**  
> Il te faut 180 g de spaghetti, 200 g d’épinards frais, 150 g de tomates cerises, 1 gousse d’ail, 30 g de parmesan et un filet d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante salée.  
> 2. Pendant ce temps, fais revenir l’ail haché et les tomates coupées en deux dans un peu d’huile, 4 minutes ; ajoute les épinards et laisse-les tomber 2 à 3 minutes.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Lentilles corail au lait de coco — 2 portions, 25 min**  
> Fais mijoter 180 g de lentilles corail avec une boîte de tomates concassées, environ 250 ml d’eau, 200 ml de lait de coco, cumin et curcuma ; sers avec du riz basmati.
> 
> **Omelette aux courgettes et parmesan — 2 portions, 20 min**  
> Fais dorer une courgette en dés, verse 4 œufs battus et parsème de parmesan ; accompagne de carottes râpées au citron.
> 
> Les épinards frais et les blancs de poulet sont à consommer au plus tard demain.

Outils : read_inventory. 3624 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 3, apprend 1. Le choix des spaghetti est pertinent et bien guidé, mais les deux autres recettes et le titre « hors bibliothèque » alourdissent une réponse à une faim immédiate, sans apporter de véritable repère pédagogique.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté et épicé, prêt en 30 minutes, et les ingrédients essentiels sont là pour deux. Le **Curry de pois chiches aux épinards** est une bonne option si tu veux manger en 25 minutes.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 3263 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Un choix clair et une alternative rapide, fidèles au stock, mais aucun repère culinaire réutilisable n’est transmis.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont mon choix : ils sont prêts en 20 minutes avec ce que tu as, pour deux.
> 
> Fais cuire les spaghetti pendant que tu fais revenir l’ail dans l’huile d’olive. Ajoute les tomates cerises coupées en deux, laisse-les fondre quelques minutes, puis mélange avec les pâtes et un peu d’eau de cuisson. La fiche confirme que les ingrédients essentiels sont là ; vérifie juste la quantité de spaghetti qu’il te reste.

Outils : read_inventory, suggest_recipes_for_context. 2084 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 3, apprend 2. Une idée réalisable en 20 minutes et des gestes justes, mais il manque les quantités pour deux et la réserve administrative sur les spaghetti alourdit la réponse.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et tous les ingrédients essentiels sont là. Compte 40 minutes ; la recette est prévue pour 3.
> 
> Idées chef hors bibliothèque
> 
> **Poêlée de poulet et courgettes au paprika**  
> Fais dorer le poulet en morceaux, ajoute les courgettes en demi-rondelles, du paprika et un peu d’ail. Couvre et cuis 12 à 15 minutes, jusqu’à ce que le poulet soit bien cuit.
> 
> **Curry de poulet aux courgettes**  
> Fais revenir le poulet avec du curry, ajoute les courgettes et un peu de lait de coco ou de bouillon. Laisse mijoter 15 à 20 minutes et sers avec du riz.
> 
> Vérifie juste les quantités de poulet et de courgettes avant de te lancer : elles sont estimées.

Outils : suggest_recipes_for_context, find_recipes_using_ingredient. 3805 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 3, apprend 1 ; **fait inventé**. Le choix du poulet rôti est pertinent, mais les deux variantes alourdissent la réponse et rien ne permet d’affirmer que les quantités de poulet et de courgettes sont toutes deux estimées.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais le **Dahl de lentilles corail** : bien chaud et mijoté, parfait quand il fait froid, et tous ses ingrédients essentiels sont dans ton frigo. Il est prévu pour 4 ; le **Curry de pois chiches aux épinards**, prêt en 25 minutes, est une bonne option si tu veux manger plus vite.
> 
> Vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3887 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Le dahl est un choix pertinent et faisable, mais préciser ses 30 minutes et ajouter un repère culinaire utile rendrait la proposition plus aboutie.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, fais ton **Dahl de lentilles corail** : il mijote en 20 minutes et le lait de coco le rend bien onctueux.
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon et 1 gousse d’ail
> - ½ c. à café de curcuma et ½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile et du sel
> - Coriandre fraîche, riz et citron pour servir, si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais-les revenir dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz et un filet de citron, puis ajoute la coriandre si tu en as.

Outils : search_recipes, read_recipe. 4186 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 1. Recette claire et fidèle à la fiche, mais les 40 cl d’eau semblent avoir échappé à l’adaptation pour deux portions : mieux vaudrait commencer avec 20 cl et ajuster.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une version maison pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de parmesan finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une grande casserole d’eau bouillante, avec peu de sel : le parmesan est déjà salé. Garde une tasse d’eau de cuisson avant d’égoutter.
> 2. Pendant ce temps, fais chauffer le poivre 30 secondes à sec dans une grande poêle, à feu doux.
> 3. Ajoute une petite louche d’eau de cuisson dans la poêle, puis les spaghetti. Mélange.
> 4. Hors du feu, incorpore le parmesan en plusieurs fois, en remuant vivement. Ajoute l’eau de cuisson petit à petit jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes. Sers tout de suite.

Outils : search_recipes, read_inventory, read_recipe. 4294 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 3. Recette claire et directement réalisable, avec le bon geste d’émulsion hors du feu ; il manque seulement la précision que le parmesan remplace ici le pecorino traditionnel.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas encore : pour ta recette de **Blanquette de veau**, il te manque le tendron de veau (1 kg), les champignons de Paris (250 g) et la crème fraîche (200 ml). La recette est prévue pour 6 personnes.

Outils : suggest_recipes_for_context. 2818 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Réponse nette et exacte sur les trois ingrédients manquants et leurs quantités, mais il manque une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : tunisienne, prête en 25 minutes et prévue pour deux. Il te manque 2 poivrons ; ajoute-les aux courses pour la faire comme prévu.
> 
> Je n’ai pas trouvé de recette tunisienne vérifiée en ligne.

Outils : suggest_recipes_for_context, search_web_recipes. 2447 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 1. Le choix et les poivrons manquants sont clairs, mais la remarque sur la recherche en ligne est inutile et aucune marche à suivre pour cuisiner n’est proposée.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz 3 à 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 
> Pour des grains séparés : compte **1 volume de riz pour 1,5 volume d’eau**, porte à ébullition, couvre et cuis à feu très doux **10 à 12 minutes**, sans remuer ni soulever le couvercle. Coupe le feu et laisse reposer **10 minutes**, toujours couvert, puis aère à la fourchette.

Outils : aucun. 1601 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4. Une méthode précise et fiable, avec une explication utile sur l’amidon ; le rôle de l’excès d’eau et du repos pourrait être davantage expliqué.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, puis sale-le juste avant cuisson. Chauffe une poêle à feu moyen avec un filet d’huile ; pose le saumon côté peau et laisse cuire 4 à 5 minutes sans le déplacer. Quand la chair est opaque sur environ les deux tiers de sa hauteur, retourne-le et cuis encore 1 à 2 minutes à feu doux. Retire-le dès qu’il se détache en larges lamelles : la chaleur résiduelle finira la cuisson sans le dessécher.

Outils : aucun. 1764 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 4. Une méthode claire et directement applicable, avec un bon repère visuel et l’explication de la chaleur résiduelle ; un bref repos explicite aurait complété le conseil.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort, ou ta poêle est trop sèche. Mets le feu doux à moyen-doux, ajoute un peu d’huile ou de beurre, puis remue toutes les 2–3 minutes : compte 30 à 45 minutes pour des oignons bien caramélisés.
> 
> S’ils accrochent, ajoute une cuillère à soupe d’eau et gratte le fond ; baisse encore le feu. Le sucre ne les fera pas caraméliser plus vite : il risque surtout de brûler.

Outils : aucun. 1459 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Des gestes précis et immédiatement utiles ; l’explication du rôle de l’eau et du feu doux aurait rendu le conseil plus instructif.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface : poêle bien chaude, un peu de matière grasse, quelques minutes de chaque côté. **Braiser**, c’est faire dorer puis cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.

Outils : aucun. 1401 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Distinction claire et concise, mais il manque un exemple de morceau pour chaque technique et un repère pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** pour 3 courgettes ; tu as les deux. Verse sur les courgettes, ajoute du parmesan et enfourne à **180 °C pendant 35 à 40 min**, jusqu’à ce que le centre soit pris et le dessus doré.

Outils : read_inventory. 1744 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Une substitution simple, bien dosée et adaptée au stock ; un conseil pour faire dégorger ou précuire les courgettes éviterait un gratin trop aqueux.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour remplacer **1 c. à soupe de mirin**, mélange **1 c. à soupe d’eau avec 1 c. à café de sucre**. Dans ta sauce teriyaki, ajoute aussi un petit trait de citron pour retrouver un peu d’acidité ; goûte avant d’en mettre davantage, car ta sauce soja est déjà salée.

Outils : read_inventory. 1606 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 2. Un remplacement sans alcool simple et bien dosé, mais le conseil sur le citron relie maladroitement l’acidité à la salinité de la sauce soja.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : la coriandre fraîche sert surtout de touche finale. Ton dahl sera très bon sans ; si tu as du citron, un petit filet juste avant de servir lui donnera du peps.

Outils : aucun. 1205 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse courte et rassurante, avec une alternative pertinente au citron et un repère utile sur le rôle de la coriandre en finition.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne le cuisine pas. Le poulet cru se garde seulement 1 à 2 jours au réfrigérateur ; jette-le, même s’il sent normal. La date limite de consommation prime aussi : si elle est dépassée, ne le mange pas.

Outils : read_inventory, suggest_recipes_for_context. 2649 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse claire et prudente, mais jeter d’emblée est trop catégorique : la DLC indiquée est demain et un emballage intact conservé à bonne température peut permettre de la respecter.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien fumant une seule fois ; s’il est resté plus de 2 heures à température ambiante, jette-le.

Outils : aucun. 2096 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et sûre, avec tous les gestes essentiels, mais une phrase sur les bactéries et leurs toxines expliquerait le risque propre au riz.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, le 8 décembre. Les courgettes sont à finir ensuite, avant le 9 décembre ; les tomates cerises et le lait suivent le 11 décembre.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas, la date limite est dépassée.

Outils : read_inventory. 1989 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Les échéances sont exactes et les consignes claires, mais les yaourts déjà périmés méritaient de figurer en tête de cette liste d’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux suivre la recette comme prévu. Si tu veux le remplacer, mets environ 400 ml de lait demi-écrémé et réduis l’eau à 20 cl ; le dahl sera moins crémeux, mais restera bon.

Outils : read_inventory. 2112 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 5, apprend 2. Réponse concise et ancrée dans le stock, mais le lait serait mieux ajouté en fin de cuisson pour éviter qu’il tranche avec les tomates, et la réduction d’eau est peu justifiée.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour 6, multiplie les quantités par 1,5 : **375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et de cumin, et 60 cl d’eau**. Garde les mêmes étapes et le même temps de cuisson : goûte en fin de cuisson et prolonge de quelques minutes si les lentilles sont encore fermes.

Outils : read_recent_recipes. 2045 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3. Les quantités sont correctement recalculées et le repère de cuisson est utile ; une liste serait plus lisible sur téléphone que ce long bloc en gras.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : le dahl mijotera sans trop réduire. Remue une ou deux fois pendant les 20 minutes.

Outils : aucun. 1119 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse directe et adaptée à la cuisson du dahl, avec un repère utile sur le couvercle entrouvert pour limiter la réduction.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1306 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle, concise et fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ 1 kg de riz basmati dans le placard.

Outils : read_inventory. 1376 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et naturelle, fidèle au stock et à son caractère estimé.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur le **Dahl de lentilles corail** : il mijote en 30 minutes, il est bien réconfortant et prévu pour six.
> 
> **Curry de pois chiches aux épinards** est une autre option, prête en 25 minutes. Pour un repas plus classique à partager, **Poulet rôti au citron et courgettes** prend 40 minutes.
> 
> Les ingrédients essentiels sont présents pour ces trois plats ; vérifie simplement les quantités estimées avant samedi.

Outils : suggest_recipes_for_context. 3525 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le dahl est un choix clair et fidèle au stock, mais la réponse reste une liste de plats plutôt qu’un menu de réception avec entrée, dessert et achats à prévoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans faire de courses, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock.
> 
> **Dahl de lentilles corail** — une autre option mijotée, prête en 30 minutes.  
> **Poulet rôti au citron et courgettes** — pour changer de registre, compte 40 minutes.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 2587 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Une sélection faisable et fidèle au stock, mais trop proche d’un catalogue : il manque une touche gourmande et un vrai repère culinaire pour inspirer.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je mets le paneer et les gambas mercredi, tes deux sortes de nouilles sur deux soirs, puis du poisson et une soirée libanaise : tes envies passent en premier, avec peu de courses.
> 
> **Mercredi midi — Palak paneer**
> Pour finir tes 250 g de paneer et manger indien, avec une sauce bien parfumée.
> 
> **Pour 2 · 35 min**  
> Quantités proposées : 250 g de paneer, 400 g d’épinards surgelés, 150 g de riz basmati, 1 oignon, 2 gousses d’ail, 10 g de gingembre, 2 c. à soupe de crème, 1 c. à café de garam masala, 1 c. à soupe d’huile.
> 
> 1. Lance le riz selon son paquet.
> 2. Émince l’oignon et fais-le revenir dans l’huile 5 min.
> 3. Ajoute ail et gingembre râpés, puis garam masala ; remue 1 min.
> 4. Ajoute les épinards encore surgelés et cuis 10 à 12 min, jusqu’à évaporation de l’eau.
> 5. Incorpore la crème et le paneer en cubes ; chauffe doucement 5 min et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et tamarin (idée hors bibliothèque)**
> Tes Rice Stick Noodles Erawan servent ici, avec la coriandre à finir mercredi et une sauce acidulée, sans cacahuètes.
> 
> **Pour 2 · 25 min**  
> 200 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 1 œuf, 1 gousse d’ail, 1 citron vert, ½ bouquet de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet, en les gardant légèrement fermes.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6 à 8 min ; ajoute l’ail puis les gambas.
> 4. Quand les gambas deviennent opaques à cœur, pousse-les sur le côté et brouille l’œuf dans la poêle.
> 5. Ajoute nouilles et sauce, mélange 2 min, puis termine avec le citron vert et la coriandre.
> 
> Tu as bien tes gambas achetées ; je prévois 300 g décortiquées pour deux et peux les ajouter à ton stock si tu le souhaites.
> 
> **Jeudi soir — Nouilles de riz larges sautées aux œufs et légumes (idée hors bibliothèque)**
> Ton paquet **เส้นใหญ่ 200 g**, ce sont les nouilles de riz larges : on l’utilise entièrement, avec une texture différente de celles de mercredi.
> 
> **Pour 2 · 20 min**  
> 200 g de เส้นใหญ่, 3 œufs, 200 g de poivrons surgelés, 200 g d’épinards surgelés, 1 gousse d’ail, 10 g de gingembre, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet.
> 2. Fais cuire les légumes encore surgelés dans une grande poêle 8 à 10 min, jusqu’à évaporation de leur eau.
> 3. Ajoute l’huile, l’ail et le gingembre ; fais revenir 1 min.
> 4. Repousse les légumes et brouille les œufs dans la place libre.
> 5. Ajoute les nouilles, la sauce soja et le sucre ; fais sauter 2 min.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> Je garde ce plat rapide de ta bibliothèque pour varier après les nouilles et utiliser ton poisson congelé.
> 
> **Pour 2 · 30 min**  
> Quantités proposées : 2 filets de merlu, 400 g de pulpe de tomates, 1 oignon, 1 gousse d’ail, 1 c. à café de cumin, 1 citron jaune, 150 g de riz basmati, 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 5 min.
> 3. Ajoute l’ail et le cumin, puis la tomate ; laisse mijoter 10 min.
> 4. Dépose le merlu dans la sauce, couvre et cuis doucement 8 à 12 min selon l’épaisseur, jusqu’à ce que sa chair soit opaque et se détache.
> 5. Termine avec un peu de jus de citron et sers avec le riz.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> Ta soirée libanaise, avec tes pois chiches, ton tahin et tes pitas ; des poivrons au sumac complètent le repas.
> 
> **Pour 2 · 25 min, accompagnement compris**  
> Quantités proposées : 400 g de pois chiches égouttés, 3 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 4 pains pita, 350 g de poivrons surgelés, ½ c. à café de cumin, 1 c. à café de sumac, 2 c. à soupe d’huile d’olive.
> 
> 1. Égoutte les pois chiches et garde un peu de leur liquide.
> 2. Mixe-les avec tahin, ail, jus de citron vert et cumin.
> 3. Ajoute un peu de liquide jusqu’à obtenir un houmous souple.
> 4. Poêle les poivrons encore surgelés avec 1 c. à soupe d’huile pendant 10 à 12 min ; ajoute le sumac.
> 5. Réchauffe les pitas directement au four ou au grille-pain et sers avec le houmous arrosé du reste d’huile.
> 
> ### À décongeler
> - **Dès aujourd’hui**, congèle les gambas si elles sont fraîches, n’ont jamais été décongelées et ne seront pas cuisinées avant mercredi ; **mardi soir**, passe-les au réfrigérateur dans un récipient fermé pour mercredi soir.
> - **Jeudi soir**, passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - Épinards, poivrons et pitas passent directement à la cuisson ou au grille-pain.
> 
> ### Courses
> **Le compte sur les cinq repas**
> - Ail : **6 gousses utilisées, 4 en stock, 2 à acheter** — cela couvre les 2 gousses manquantes pour le Palak paneer ; réserve celle du houmous.
> - Citrons verts : **2 utilisés, 2 en stock, aucun à acheter**.
> - Œufs : **4 utilisés, 6 déjà achetés, aucun à acheter**.
> - Épinards : **600 g utilisés, 600 g en stock**.
> - Poivrons : **750 g utilisés, 750 g en stock**.
> - Riz basmati : **300 g utilisés, environ 5 kg en stock**.
> - Nouilles : **200 g de chaque variété utilisés** ; il restera 200 g de Rice Stick Noodles Erawan pour plus tard.
> 
> **Indispensable**
> - Ail : **2 gousses minimum**, ou 1 tête.
> - Citron jaune : **1**, pour le merlu.
> 
> **Optionnel**
> - Rien : ta boîte de lait de coco déjà achetée peut attendre, et le repas libanais répond à ton envie sans acheter de panko.
> 
> **Repli au magasin :** si tu ne trouves pas de citron jaune, garde l’un des citrons verts pour le merlu et fais le houmous sans agrume, plus doux.
> 
> ### À vérifier
> Vérifie dès maintenant la date et l’ouverture du paneer et de la crème pour mercredi ; utilise la coriandre au plus tard mercredi 9 décembre ; pour les gambas, respecte la DLC, garde-les crues seulement 1 à 2 jours au frais et ne les recongèle pas si elles ont déjà décongelé ; tes tortillas de maïs Casa Azul sont périmées depuis le 17 novembre, mais il s’agit d’une DDM : vérifie l’emballage et l’aspect avant de goûter, elles ne sont pas prévues ici.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 41818 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3. Un plan complet et actionnable, avec des quantités cohérentes, un vrai compte du stock et une décongélation sûre, mais un peu dense sur téléphone et surtout pratique plutôt qu’éclairant sur les gestes culinaires.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, retrouver tes recettes, organiser les menus ou mettre à jour tes courses et ton stock. Tu peux aussi me demander une astuce de cuisine — par exemple, qu’est-ce que tu as envie de manger ?

Outils : aucun. 1394 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. La présentation est courte et concrète, mais ressemble à un catalogue de fonctions et sa question finale est maladroitement présentée comme un exemple d’astuce.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
