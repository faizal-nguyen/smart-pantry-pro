# Qualité des réponses de l'assistant — p3-luna-2

Corpus `assistant-quality-v1`, 27 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1151 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,19 |
| justesse | 4,59 |
| voix | 4,19 |
| forme | 4,70 |
| **ensemble** | **4,42** |

Réponses notées : 27/27. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| repas | 5 | 4,20 |
| plat | 4 | 4,44 |
| technique | 4 | 4,75 |
| substitution | 3 | 4,75 |
| conservation | 3 | 4,08 |
| relance | 3 | 4,17 |
| commande | 2 | 5,00 |
| inspiration | 2 | 4,00 |
| accueil | 1 | 4,50 |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards, tomates cerises et parmesan : c’est prêt en 20 minutes et ça utilise les épinards à manger demain.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — 2 portions, 20 min**  
> Il te faut 200 g de spaghetti, 200 g d’épinards frais, 150 g de tomates cerises, 30 g de parmesan, 1 gousse d’ail et un filet d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante.  
> 2. Pendant ce temps, fais revenir l’ail haché et les tomates coupées en deux dans l’huile 5 minutes, puis ajoute les épinards jusqu’à ce qu’ils tombent.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Œufs brouillés aux courgettes et parmesan — 15 min**  
> Fais revenir une courgette en petits dés, ajoute 4 œufs battus et cuis doucement en remuant ; termine avec du parmesan. Avec des spaghetti ou du riz, ça fait un repas plus copieux.
> 
> **Pois chiches épicés à la tomate et au lait de coco — 25 min**  
> Fais mijoter une boîte de pois chiches avec une boîte de tomates concassées, un peu de lait de coco, cumin et harissa ; sers avec du riz basmati.
> 
> Les épinards frais sont à utiliser d’ici demain.

Outils : read_inventory. 4073 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3. Le choix des pâtes est concret, rapide et bien expliqué, mais les deux alternatives, la mention « hors bibliothèque » et le rappel final alourdissent inutilement la réponse.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté et épicé, parfait pour ce soir, et tous ses ingrédients essentiels sont là. Il se prépare en 30 minutes ; la recette est prévue pour 4, donc tu auras des restes.
> 
> Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes. Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 5573 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Un choix clair, rapide et fondé sur le stock, mais annoncer des restes pour une recette de quatre portions suppose de connaître le nombre de convives.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes avec ce que tu as, pour deux.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir l’ail haché dans un filet d’huile d’olive, ajoute les tomates cerises coupées en deux et laisse-les fondre 8 à 10 minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson ; ajoute du parmesan si tu veux.
> 
> La recette est prévue pour deux ; vérifie simplement que tu as assez de spaghetti et d’huile.

Outils : read_inventory, suggest_recipes_for_context. 2775 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Une idée réalisable en 20 minutes avec des gestes précis, mais il manque les quantités pour deux et la vérification finale du stock est superflue.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je ferais le **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et c’est prêt en 40 minutes.
> 
> Pour 2 : 330 g de blancs de poulet, 1 à 2 courgettes, ¾ de citron, 2 gousses d’ail, 1 c. à soupe d’huile d’olive et ¾ c. à café de paprika fumé. Mélange le poulet avec le jus de citron, l’ail haché, le paprika et l’huile, puis laisse mariner 10 minutes. Coupe les courgettes en demi-lunes, dispose-les avec le poulet sur une plaque et enfourne 25 minutes à 200 °C, en retournant à mi-cuisson.
> 
> La recette de **Gratin de courgettes** est une autre option, mais il te manque 200 ml de crème fraîche. Les quantités de poulet et de courgettes sont à vérifier avant de commencer.

Outils : suggest_recipes_for_context, read_recipe. 4404 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Une proposition claire et directement réalisable qui utilise les deux ingrédients ; l’alternative au gratin, sans poulet et nécessitant un achat, dilue inutilement ce bon conseil.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** me tente le plus ce soir : chaud, épicé et mijoté, parfait quand il fait froid. Il est prévu pour 4 et ses ingrédients essentiels sont dans ton frigo ; le **Curry de pois chiches aux épinards**, prêt en 25 minutes, est une bonne option si tu veux aller plus vite.
> 
> Vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3409 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Un choix chaleureux et pertinent, mais annoncer les 30 minutes du dahl serait plus utile que la réserve un peu technique sur les quantités estimées.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl de lentilles corail est prêt en 30 minutes : le lait de coco le rend bien crémeux et les épices lui donnent du caractère.
> 
> **Dahl de lentilles corail — 2 portions**
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon et 1 gousse d’ail
> - ½ c. à café de curcuma et ½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile, sel
> - Coriandre fraîche et citron, si tu en as
> - Riz pour servir
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais-les revenir dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et de la coriandre fraîche.

Outils : search_recipes, read_recipe. 4804 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Recette claire et fidèle à la fiche, mais les 40 cl d’eau des étapes non redimensionnées gagneraient à être réduits pour deux, quitte à en rajouter en cours de cuisson.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> La cacio e pepe est parfaite avec tes spaghetti et ton parmesan : le secret, c’est l’eau de cuisson pour obtenir une sauce crémeuse sans crème.
> 
> Pour 2 personnes — 20 minutes  
> - 200 g de spaghetti  
> - 80 g de pecorino romano finement râpé  
> - 1 à 2 c. à café de poivre noir fraîchement moulu  
> - Sel  
> 
> 1. Fais cuire les spaghetti dans une grande casserole d’eau peu salée. Garde une tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre 30 secondes dans une grande poêle à feu doux, puis ajoute une petite louche d’eau de cuisson.
> 3. Mets les pâtes dans la poêle et mélange. Hors du feu, ajoute le pecorino petit à petit en remuant vivement, avec un peu d’eau de cuisson jusqu’à obtenir une sauce lisse et nappante.
> 4. Sers tout de suite, avec un peu de poivre en plus.
> 
> Tu as des spaghetti et du parmesan, mais pas de pecorino ni de poivre dans ce que tu as sous la main : le parmesan fera une bonne adaptation, moins salée et moins piquante que la version classique.

Outils : search_recipes, read_inventory, read_recipe. 6325 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 5, forme 5. Recette claire avec le bon geste d’émulsion hors du feu, mais annoncer directement les 80 g de parmesan en remplacement du pecorino rendrait l’adaptation au stock plus cohérente.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta recette de **Blanquette de veau** (6 portions), il te manque le tendron de veau (1 kg), les champignons de Paris (250 g) et la crème fraîche (200 ml).

Outils : suggest_recipes_for_context. 3764 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. La réponse donne clairement les trois ingrédients manquants et leurs quantités, mais gagnerait à proposer de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est le meilleur choix pour ce soir : un plat tunisien en sauce, prêt en 25 minutes pour deux. Il te manque 2 poivrons à acheter.

Outils : suggest_recipes_for_context. 3346 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une proposition claire et concise, fidèle à la recette disponible, qui indique précisément les deux poivrons à acheter.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 
> Pour des grains séparés : mets 1 volume de riz pour 1,5 volume d’eau, porte à ébullition, couvre et cuis à feu très doux 10 à 12 minutes sans soulever le couvercle. Coupe le feu, laisse reposer 10 minutes, puis égrène à la fourchette.

Outils : aucun. 3234 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et fiable, très lisible, qui gagnerait seulement à expliquer que trop d’eau et le fait de remuer favorisent aussi un riz collant.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé de 2 à 3 cm d’épaisseur, sèche-le, sale-le, puis cuis-le dans une poêle chaude avec un filet d’huile : **4 à 5 min côté peau**, puis **1 à 2 min de l’autre côté**, à feu moyen. Retire-le quand le centre est encore légèrement nacré et laisse-le reposer 2 min : la chaleur finit la cuisson sans le dessécher.

Outils : aucun. 3248 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode concise et directement applicable, avec des temps adaptés à l’épaisseur et un bon repère visuel pour garder le saumon moelleux.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort ou tu les laisses manquer d’humidité. Mets-les à feu moyen-doux avec un peu d’huile ou de beurre, remue toutes les 2–3 minutes et ajoute une pincée de sel : compte 30 à 45 minutes pour qu’ils deviennent bien dorés. S’ils accrochent, baisse le feu et ajoute une cuillère à soupe d’eau pour décoller les sucs — pas besoin d’en mettre beaucoup, sinon ils vont plutôt bouillir.

Outils : aucun. 2425 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Un diagnostic clair et des gestes précis pour corriger le feu et l’humidité, avec un temps réaliste et sans remplissage.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface — par exemple, 1 à 2 minutes par face dans une poêle bien chaude. **Braiser**, c’est faire dorer puis cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.

Outils : aucun. 1392 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. La différence est expliquée clairement et brièvement, mais un exemple de morceau pour chaque technique aiderait à savoir laquelle choisir.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait, 1 œuf et 30 g de parmesan**. Bats-les ensemble, verse sur les courgettes et fais gratiner comme prévu : l’œuf aidera le mélange à prendre.

Outils : read_inventory. 4507 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une substitution simple et bien dosée avec les ingrédients du stock, assortie d’un geste clair et d’une explication utile sur le rôle de l’œuf.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour 1 c. à soupe de mirin**. Tu as de la sauce soja, mais pas de vinaigre de riz dans ton stock : à défaut, un peu de jus de citron peut dépanner, en plus petite quantité, mais le goût sera moins proche.

Outils : read_inventory. 2690 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Réponse courte et concrète, mais le vinaigre gagnerait à être dilué pour ne pas rendre la sauce trop acide, et le dépannage au citron manque de proportions.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, laisse comme ça.

Outils : aucun. 921 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse courte et rassurante, avec une bonne alternative pour apporter de la fraîcheur sans présumer du stock.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non, je ne te conseille pas de le cuisiner : le poulet cru se garde seulement **1 à 2 jours au réfrigérateur**. Après trois jours, jette-le, même s’il sent normal.

Outils : read_inventory, suggest_recipes_for_context. 3177 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Réponse nette et concise, mais jeter systématiquement est trop catégorique sans vérifier si l’emballage est intact et la DLC encore valable, ici indiquée pour demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois ; s’il est resté plusieurs heures à température ambiante, jette-le.

Outils : aucun. 2160 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5. Réponse claire et directement applicable, mais il manque une brève mention du risque bactérien propre au riz et une limite explicite de deux heures à température ambiante.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, le 8 décembre. Les courgettes sont datées du 9 décembre ; les tomates cerises et le lait demi-écrémé, du 11 décembre.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 1755 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4. Les dates sont bien reprises, mais les yaourts déjà périmés devraient apparaître en premier et leur interdiction catégorique est excessive sans distinguer DLC et DDM.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans le placard ! Pour ce dahl, utilise les **400 ml de lait de coco** prévus et garde le reste de la recette pareil.

Outils : read_inventory. 2812 ms, 2 appel(s) de modèle.
Notes : utilite 2, justesse 4, voix 3, forme 4. Le rappel du stock est exact, mais la réponse élude la demande de remplacement du lait de coco dans le dahl.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour **6 personnes**, multiplie les quantités par 1,5 :
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 60 cl d’eau
> 
> Garde les mêmes étapes et les mêmes temps de cuisson ; goûte à la fin et ajuste les épices si besoin.

Outils : aucun. 1397 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Les quantités sont correctement recalculées pour six et les consignes restent claires et concises ; aucun stock vérifiable ne permet ici de signaler un manque.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : ça limite l’évaporation sans risquer que ça déborde. Remue de temps en temps et ajoute un peu d’eau si le dahl épaissit trop.

Outils : aucun. 943 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5. Réponse directe et pratique, même si un couvercle entrouvert limite le risque de débordement sans l’éliminer.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1728 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle, concise et fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 1147 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe, concise et fidèle au stock, avec « environ » pour signaler la quantité estimée.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur le **Dahl de lentilles corail** : il mijote en 30 minutes, plaît bien quand on aime les plats en sauce et il est prévu pour six.
> 
> Le **Curry de pois chiches aux épinards** est une autre option, prêt en 25 minutes. Pour un repas plus classique, le **Poulet rôti au citron et courgettes** est aussi prévu pour six.
> 
> Les ingrédients essentiels sont présents pour ces trois recettes ; vérifie simplement les quantités estimées avant samedi.

Outils : suggest_recipes_for_context. 3447 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 4, forme 4. Le choix du dahl est clair et fidèle au stock, mais la réponse reste une liste de plats plutôt qu’un vrai menu de réception avec entrée, dessert et achats à prévoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont là.
> 
> Le **Dahl de lentilles corail** te fera un plat mijoté différent, prêt en 30 minutes. Ou choisis le **Poulet rôti au citron et courgettes** si tu as envie d’un dîner au four.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 5438 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Trois idées faisables et une recommandation claire, mais deux plats assez proches et peu de détails gourmands pour vraiment donner envie de changer.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, retrouver une recette de ta bibliothèque, ou gérer tes courses, ton stock et ton menu de la semaine. Par exemple : « Qu’est-ce qu’on mange ce soir ? » ou « Ajoute des œufs à ma liste ».

Outils : aucun. 1432 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation courte et concrète, avec deux exemples faciles à reprendre, même si l’énumération des fonctions manque un peu de chaleur.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
