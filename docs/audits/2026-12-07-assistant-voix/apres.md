# Qualité des réponses de l'assistant — apres-v3

Corpus `assistant-quality-v1`, 27 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1206 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,26 |
| justesse | 4,44 |
| voix | 4,00 |
| forme | 4,67 |
| **ensemble** | **4,34** |

Réponses notées : 27/27. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| repas | 5 | 4,10 |
| plat | 4 | 4,31 |
| technique | 4 | 4,63 |
| substitution | 3 | 4,50 |
| conservation | 3 | 3,92 |
| relance | 3 | 4,58 |
| commande | 2 | 5,00 |
| inspiration | 2 | 3,75 |
| accueil | 1 | 4,50 |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards, tomates cerises et parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — 2 portions, 15 min**  
> Il te faut 180 g de spaghetti, 200 g d’épinards frais, 150 g de tomates cerises, 1 gousse d’ail, 30 g de parmesan et un filet d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante.  
> 2. Pendant ce temps, fais revenir l’ail haché et les tomates coupées en deux dans l’huile 4 minutes, puis ajoute les épinards jusqu’à ce qu’ils tombent.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Œufs brouillés aux courgettes et parmesan — 15 min**  
> Fais revenir une courgette en petits dés 7 à 8 minutes, puis ajoute 4 œufs battus et du parmesan. À manger avec du riz basmati si tu as du riz déjà cuit.
> 
> **Pois chiches épicés à la tomate et au lait de coco — 20 min**  
> Fais mijoter une boîte de pois chiches égouttés avec une boîte de tomates concassées, un peu de lait de coco, du cumin et de la harissa ; sers avec du riz basmati.
> 
> Les épinards frais sont à manger au plus tard demain.

Outils : read_inventory. 3542 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3. Le choix initial est gourmand, précis et réalisable avec le stock, mais les deux alternatives et le titre « hors bibliothèque » alourdissent inutilement une demande de repas immédiat.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : tu aimes les plats mijotés et il est prévu pour deux, prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une bonne option si tu veux dîner en 25 minutes.
> 
> Les ingrédients essentiels sont présents pour les deux ; vérifie simplement les quantités estimées dans ta recette.

Outils : suggest_recipes_for_context. 3306 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Un choix clair et une seule alternative, bien appuyés sur le stock et les durées, mais « tu aimes les plats mijotés » suppose une préférence non fournie.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts avec ce que tu as et se font en 20 minutes pour deux.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir une gousse d’ail hachée dans un filet d’huile d’olive, ajoute 250 g de tomates cerises coupées en deux et laisse-les fondre 8 à 10 minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson ; ajoute du parmesan si tu veux.
> 
> Vérifie simplement que tu as assez de spaghetti et d’huile d’olive.

Outils : read_inventory, suggest_recipes_for_context. 2900 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Une idée fiable et des gestes concrets pour tenir en 20 minutes, mais il manque la quantité de spaghetti pour deux et la vérification finale alourdit inutilement la réponse.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais **Poulet rôti au citron et courgettes** : ça te permet de finir les deux en un seul plat, et tous les ingrédients essentiels sont là. Compte 40 minutes ; la recette est prévue pour 3 portions.
> 
> Idées chef hors bibliothèque
> 
> **Poêlée de poulet et courgettes au paprika**  
> Fais dorer le poulet en morceaux, ajoute les courgettes en demi-rondelles et du paprika, puis cuis 10 à 15 minutes à feu moyen. Sers avec du riz si tu en as.
> 
> **Curry de poulet aux courgettes**  
> Fais revenir le poulet et les courgettes avec du curry, ajoute du lait de coco et laisse mijoter 15 minutes. À servir avec du riz.
> 
> Les quantités de poulet et de courgettes sont à vérifier si elles sont estimées dans ton stock.

Outils : suggest_recipes_for_context, find_recipes_using_ingredient. 3952 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 3. Le choix du poulet rôti est pertinent et fidèle aux outils, mais les deux alternatives et la réserve finale alourdissent une proposition qui gagnerait à rester directe.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je partirais sur le **Dahl de lentilles corail** : bien chaud, mijoté et prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une bonne option si tu préfères un plat plus rapide, en 25 minutes. Les ingrédients essentiels sont là pour les deux ; vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3232 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Un choix réconfortant et faisable, annoncé clairement et sans longueur, même si la réserve sur les « quantités estimées » sonne un peu technique.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, fais le **Dahl de lentilles corail** : il mijote en 20 minutes et le lait de coco le rend bien onctueux.
> 
> **Prévois :** 125 g de lentilles corail, 200 ml de lait de coco, 200 g de tomates concassées, ½ oignon, 1 gousse d’ail, ½ c. à café de curcuma, ½ c. à café de cumin, 40 cl d’eau et un peu d’huile. Coriandre fraîche, riz et citron pour servir, si tu en as.
> 
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire à petit bouillon 20 minutes en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz et un filet de citron, puis ajoute la coriandre si tu en as.

Outils : search_recipes, read_recipe. 3764 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. La recette enregistrée est restituée fidèlement pour deux, avec des quantités complètes et des étapes claires, directement utilisables en cuisine.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> La cacio e pepe est parfaite avec tes spaghetti et ton parmesan : voici une version maison pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 100 g de pecorino romano finement râpé — à acheter, car tu as du parmesan mais pas de pecorino
> - 1 à 2 c. à café de poivre noir fraîchement moulu
> - Sel
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une grande casserole d’eau peu salée, jusqu’à ce qu’ils soient juste al dente. Garde une tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, fais chauffer le poivre à sec 30 secondes dans une grande poêle, à feu doux, jusqu’à ce qu’il soit parfumé.
> 3. Ajoute une petite louche d’eau de cuisson dans la poêle. Verse les pâtes et mélange.
> 4. Hors du feu, ajoute le pecorino petit à petit en remuant vivement. Ajoute un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes. Sers aussitôt.
> 
> Le parmesan que tu as peut dépanner, mais le goût sera moins salé et moins piquant qu’avec le pecorino.

Outils : search_recipes, read_inventory, read_recipe. 4983 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Recette claire avec les bonnes proportions et l’émulsion hors du feu, mais l’annonce d’une version au parmesan contredit les ingrédients qui privilégient du pecorino à acheter.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche.

Outils : suggest_recipes_for_context. 3927 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse nette et fidèle aux ingrédients manquants ; il ne reste qu’à proposer de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : un plat tunisien mijoté, prêt en 25 minutes pour deux. Il te manque 2 poivrons ; les liens de recettes consultés n’ont rien donné, mais tu peux ouvrir la fiche de l’ojja dans tes recettes.

Outils : suggest_recipes_for_context, search_web_recipes. 3691 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4. Le choix et les poivrons manquants sont clairement annoncés, mais la réponse renvoie à la fiche au lieu de proposer de les acheter ou d’adapter l’ojja.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 
> Pour des grains séparés : mets 1 volume de riz pour 1,5 volume d’eau, porte à ébullition, couvre et cuis à feu très doux 10 à 12 minutes sans remuer. Coupe le feu, laisse reposer 10 minutes à couvert, puis aère à la fourchette.

Outils : aucun. 1817 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et fiable pour retrouver des grains séparés, même si le rôle de l’excès d’eau et du brassage pourrait être expliqué plus explicitement.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, puis sale-le juste avant cuisson. Chauffe une poêle à feu moyen avec un filet d’huile ; pose le saumon côté peau et laisse cuire 4 à 5 minutes sans le bouger. Quand la chair est opaque sur les deux tiers de la hauteur, retourne-le et cuis encore 1 à 2 minutes à feu doux.
> 
> Retire-le dès que le centre reste légèrement nacré : il finira de cuire en reposant 2 minutes hors du feu. Le feu modéré et le fait de ne pas trop le cuire sont les clés pour le garder moelleux.

Outils : aucun. 1981 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode concrète et concise, avec des repères visuels qui permettent d’adapter la cuisson à l’épaisseur du pavé.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent perdre leur eau et dorer lentement, pas saisir. Baisse à feu doux-moyen, ajoute un peu d’huile ou de beurre, remue toutes les 2–3 minutes et compte 30 à 45 minutes ; s’ils accrochent, ajoute une cuillère à soupe d’eau et gratte le fond.

Outils : aucun. 1274 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Un diagnostic clair, une explication juste et des gestes précis pour corriger la cuisson, dans un format bref et chaleureux.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface : par exemple, 1 à 2 minutes par face dans une poêle bien chaude. **Braiser**, c’est faire dorer puis cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.

Outils : aucun. 1635 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 5. La distinction est claire et concise, mais il manque un exemple de morceau pour chaque technique et un conseil pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, fais une béchamel légère : fais fondre **25 g de beurre**, ajoute **25 g de farine**, puis verse **300 ml de lait** petit à petit en fouettant. Laisse épaissir 2–3 minutes, assaisonne et nappe les courgettes ; le parmesan ira très bien dessus.

Outils : read_inventory. 5731 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une solution adaptée au stock, avec des proportions précises et une méthode courte qui permet de cuisiner tout de suite.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour remplacer le mirin, mélange **1 c. à soupe de sauce soja, 1 c. à soupe d’eau et 1 c. à café de sucre**. Tu as déjà la sauce soja ; le sucre apportera la douceur du mirin sans alcool.

Outils : read_inventory. 1643 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5. Réponse claire et sans alcool, mais ajouter de la sauce soja pour remplacer le mirin risque de trop saler la teriyaki ; eau et sucre avec une touche de vinaigre de riz seraient mieux adaptés.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron ou un peu de coriandre moulue si tu en as ; sinon, laisse comme ça.

Outils : aucun. 969 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5. Réponse courte et rassurante, avec le bon réflexe du citron ; la coriandre moulue apporte toutefois une saveur épicée plutôt que la fraîcheur de la coriandre fraîche.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non, je ne le cuisinerais pas : le poulet cru se garde seulement 1 à 2 jours au réfrigérateur. Après trois jours, jette-le, même s’il a l’air normal. La date limite de consommation prime aussi : si elle est dépassée, ne le mange pas.

Outils : read_inventory, suggest_recipes_for_context. 2926 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5. Claire et prudente, mais trop catégorique : elle devrait distinguer un emballage ouvert d’un emballage intact conservé au froid, dont la DLC indiquée au stock est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois.

Outils : aucun. 1543 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5. Réponse claire et directement utile, mais il manque une courte mention du risque bactérien propre au riz et de la limite de deux heures à température ambiante.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, le 8 décembre. Les courgettes sont à finir avant le 9 ; les tomates cerises et le lait, avant le 11.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 2436 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 3, forme 4. La réponse est courte et donne les bonnes dates, mais relègue les yaourts à la fin et conseille de les jeter sans distinguer DLC et DDM.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux garder la recette telle quelle. Si tu préfères t’en passer, remplace les 400 ml de lait de coco par 400 ml d’eau ou de bouillon : le dahl sera moins crémeux, mais restera bon.

Outils : read_inventory. 4924 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Réponse courte et adaptée au dahl, avec un remplacement valable et son effet sur la texture ; une noix de beurre en finition aurait rendu l’alternative plus gourmande.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour **6 personnes**, multiplie les quantités par 1,5 :
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et de cumin
> - 60 cl d’eau
> 
> Garde les mêmes étapes et le même temps de cuisson : goûte à la fin et ajoute un peu d’eau si le dahl a trop épaissi.

Outils : aucun. 8923 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Les quantités sont correctement recalculées, avec un conseil pratique sur la texture et sans inventer d’information sur le stock.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : les lentilles cuiront doucement sans que ça déborde. Remue une ou deux fois pendant les 20 minutes.

Outils : aucun. 1583 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5. Réponse directe et bien adaptée à la cuisson du dahl, même si remuer un peu plus souvent limiterait le risque que les lentilles attachent.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1704 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle, concise et fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ 1 kg de riz basmati dans le placard.

Outils : read_inventory. 2526 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et naturelle, qui donne la quantité estimée et l’emplacement en une phrase.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur un **Dahl de lentilles corail** : il mijote en 30 minutes, il est généreux pour six et tu aimes les plats en sauce.
> 
> Autres options qui conviennent à six : **Curry de pois chiches aux épinards**, prêt en 25 minutes, ou **Poulet rôti au citron et courgettes**, en 40 minutes.
> 
> Les ingrédients essentiels sont présents pour ces trois recettes ; vérifie simplement les quantités estimées avant samedi.

Outils : suggest_recipes_for_context. 4363 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 4. Le dahl est un choix clair et compatible avec le stock, mais il manque un vrai menu pour recevoir et la préférence « tu aimes les plats en sauce » n’est pas étayée.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans faire de courses, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont là.
> 
> Le **Dahl de lentilles corail** te fera un bon plat mijoté épicé ; le **Poulet rôti au citron et courgettes** change complètement de registre.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 3347 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Trois idées faisables et un choix clair, mais peu de détails gourmands pour vraiment donner envie, avec une réserve finale un peu administrative.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, retrouver une idée dans tes recettes, ou gérer ton frigo et ta liste de courses. Dis-moi ce qui te ferait gagner du temps là, maintenant.

Outils : aucun. 1380 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation courte et accueillante qui ouvre bien la conversation, mais gagnerait à donner un exemple concret de demande.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
