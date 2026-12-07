# Qualité des réponses de l'assistant — e1-luna-complet

Corpus `assistant-quality-v3`, 28 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1660 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,25 |
| justesse | 4,54 |
| voix | 4,07 |
| forme | 4,68 |
| **ensemble** | **4,38** |

Réponses notées : 28/28. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| repas | 5 | 4,30 |
| plat | 4 | 4,44 |
| technique | 4 | 4,75 |
| substitution | 3 | 4,42 |
| conservation | 3 | 4,00 |
| relance | 3 | 4,17 |
| commande | 2 | 5,00 |
| inspiration | 2 | 3,88 |
| semaine | 1 | 4,50 |
| accueil | 1 | 4,50 |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et aux œufs : c’est prêt en 20 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti crémeux aux épinards et aux œufs — 2 portions, 20 min**  
> Il te faut 180 g de spaghetti, 200 g d’épinards frais, 2 œufs, 30 g de parmesan, 1 gousse d’ail et un peu d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante.  
> 2. Fais revenir l’ail haché dans un filet d’huile, ajoute les épinards et laisse-les tomber 3 à 4 min.  
> 3. Mélange les pâtes égouttées avec les épinards, les œufs battus et le parmesan, hors du feu, jusqu’à obtenir une sauce crémeuse.
> 
> **Curry express de pois chiches et courgettes — 2 portions, 25 min**  
> Fais mijoter une boîte de pois chiches égouttés et une courgette en dés avec 200 g de tomates concassées, 200 ml de lait de coco, cumin et harissa ; sers avec du riz basmati.
> 
> **Omelette aux courgettes et tomates — 2 portions, 20 min**  
> Fais dorer une courgette en fines rondelles et une poignée de tomates cerises, puis ajoute 4 œufs battus ; accompagne de riz basmati si tu veux un repas plus consistant.
> 
> Les épinards et le poulet sont à consommer au plus tard demain selon leurs dates ; évite les yaourts, périmés depuis le 5 décembre.

Outils : read_inventory. 3495 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 3. Le choix des pâtes aux épinards est pertinent et réalisable, mais les trois propositions, l’intitulé « hors bibliothèque » et le rappel final alourdissent une réponse à une faim immédiate.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : un plat mijoté et épicé, prêt en 30 minutes, avec les ingrédients essentiels déjà là pour deux. Le **Curry de pois chiches aux épinards** est une bonne option si tu veux manger en 25 minutes.
> 
> Vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3793 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Un choix clair fondé sur le stock et le temps disponible, avec une seule alternative et une réserve utile, même si la mention des « quantités estimées » reste un peu technique.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les spaghetti aux tomates cerises et à l’ail sont parfaits ce soir : prêts en 20 minutes, avec ce que tu as, pour deux.
> 
> Fais cuire 180 à 200 g de spaghetti. Pendant ce temps, fais revenir 2 gousses d’ail hachées dans un filet d’huile d’olive, ajoute 250 g de tomates cerises coupées en deux et cuis 8 à 10 minutes. Mélange avec les pâtes et un peu d’eau de cuisson ; ajoute du parmesan si tu veux.

Outils : read_inventory, suggest_recipes_for_context. 2209 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une proposition nette et réalisable en 20 minutes, avec des quantités adaptées pour deux et le bon geste de l’eau de cuisson pour lier la sauce.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais **Poulet rôti au citron et courgettes** : ça te permet de finir les deux à la fois, et tous les ingrédients essentiels sont là.
> 
> Pour changer, le **Gratin de courgettes** est aussi possible, mais il te manque 200 ml de crème fraîche. Les idées hors bibliothèque seraient moins utiles ici : ta recette enregistrée réunit déjà le poulet et les courgettes.

Outils : suggest_recipes_for_context, find_recipes_using_ingredient. 3294 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4. Le bon choix est clairement proposé sans inventer de stock, mais il manque les 40 minutes annoncées et une suite concrète ; le commentaire sur les idées hors bibliothèque est inutile.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais le **Dahl de lentilles corail** : bien chaud et mijoté, parfait quand il fait froid, et prêt en 30 minutes. Le **Curry de pois chiches aux épinards** est une autre option, encore plus rapide, en 25 minutes.
> 
> Les ingrédients essentiels sont là pour les deux ; vérifie simplement les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3258 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Le dahl est un choix réconfortant bien assumé et fidèle au stock, même si la réserve sur les quantités estimées sonne un peu technique.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, ton dahl prend 30 minutes : le lait de coco l’adoucit et les épices lui donnent du caractère.
> 
> 1. Fais revenir **½ oignon émincé** et **1 gousse d’ail hachée** dans un peu d’huile pendant 5 minutes.
> 2. Ajoute **½ c. à café de curcuma** et **½ c. à café de cumin** ; remue 1 minute pour réveiller les épices.
> 3. Rince **125 g de lentilles corail**, puis ajoute-les avec **200 g de tomates concassées**, **200 ml de lait de coco** et **40 cl d’eau**.
> 4. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps. Sale en fin de cuisson et sers avec du riz et un filet de citron. La coriandre fraîche est facultative.

Outils : search_recipes, read_recipe. 3498 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5. Recette claire et directement utilisable, mais les 40 cl d’eau des étapes non recalculées auraient dû être ramenés à environ 20 cl pour deux, quitte à en ajouter pendant la cuisson.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une version maison pour deux, prête en 20 minutes. Il te manque du poivre noir, ingrédient essentiel du cacio e pepe.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de pecorino romano râpé finement — ou 80 g de ton parmesan pour une adaptation plus douce
> - 1 à 2 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une casserole d’eau peu salée, jusqu’à ce qu’ils soient al dente. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, chauffe le poivre 30 secondes à sec dans une grande poêle, à feu doux. Ajoute une petite louche d’eau de cuisson.
> 3. Hors du feu, mélange le fromage râpé avec 3 à 4 c. à soupe d’eau de cuisson tiède pour former une pâte lisse.
> 4. Mets les spaghetti dans la poêle et remue. Laisse tiédir une trentaine de secondes, puis incorpore la pâte de fromage en remuant vivement. Ajoute un peu d’eau de cuisson si la sauce est trop épaisse : elle doit enrober les pâtes sans faire de fils.
> 
> Le pecorino est le fromage traditionnel ; ton parmesan fonctionne bien, mais donne une sauce moins piquante.

Outils : search_recipes, read_inventory, search_web_recipes. 4575 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une recette claire et directement réalisable, avec des quantités précises, une adaptation au parmesan du stock et le bon geste pour réussir l’émulsion sans faire filer le fromage.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas encore : pour ta blanquette de veau, il te manque le tendron de veau (1 kg), les champignons de Paris (250 g) et la crème fraîche (200 ml). Les autres ingrédients nécessaires sont dans ton stock.

Outils : suggest_recipes_for_context. 2532 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse claire et concise avec les quantités manquantes ; il manque seulement une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : un plat tunisien mijoté, prêt en 25 minutes pour deux. Il te manque 2 poivrons ; ajoute-les aux courses pour la faire comme prévu.
> 
> Idées chef hors bibliothèque
> 
> **Ojja aux œufs, version maison**  
> Fais revenir oignon, ail et 2 poivrons émincés avec huile, tomate et harissa. Laisse mijoter jusqu’à ce que les poivrons soient tendres, casse 4 œufs dans la sauce et couvre jusqu’à ce qu’ils soient pris.

Outils : suggest_recipes_for_context, search_web_recipes. 3198 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Le choix et les poivrons manquants sont clairs, mais la version maison gagnerait à donner les quantités de tomate et des temps de cuisson plutôt qu’un intertitre artificiel.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface ou trop d’eau. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour du basmati, compte environ **1 volume de riz pour 1,5 volume d’eau**, couvre et cuis à feu très doux **10 à 12 minutes** sans remuer ; laisse reposer **10 minutes hors du feu**, puis égrène à la fourchette.

Outils : aucun. 1640 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et concise qui corrige les principales causes du riz collant ; préciser de porter l’eau à frémissement avant de baisser le feu la rendrait encore plus facile à suivre.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé d’environ 2–3 cm d’épaisseur, sèche-le et sale-le, puis cuis-le dans une poêle chaude avec un peu d’huile, **côté peau vers le bas**, 4 à 5 min à feu moyen. Quand la chair est opaque sur les côtés jusqu’aux deux tiers, retourne-le et cuis encore 1 à 2 min à feu doux ; retire-le dès que le centre reste légèrement nacré. Laisse reposer 2 min : la chaleur finit la cuisson sans le dessécher.

Outils : aucun. 2999 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et directement applicable, avec des temps et un repère visuel utiles pour garder le saumon moelleux.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent cuire doucement, pas saisir. Baisse à feu moyen-doux, ajoute une noix de beurre ou un filet d’huile et remue souvent ; s’ils accrochent, verse une cuillère à soupe d’eau et gratte le fond. Compte plutôt 30 à 45 minutes pour qu’ils deviennent bien dorés et fondants.

Outils : aucun. 1477 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Un diagnostic clair et des gestes immédiatement utiles, avec un temps réaliste et l’astuce de l’eau pour décoller les sucs sans les brûler.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif, souvent dans une poêle chaude, pour dorer la surface. **Braiser**, c’est faire dorer l’aliment puis le cuire longtemps à feu doux, à couvert, avec un peu de liquide : ça l’attendrit et parfume la sauce.

Outils : aucun. 1469 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. La différence est claire et juste, mais un exemple de morceau pour chaque technique aiderait à savoir laquelle choisir.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** pour environ 3 courgettes. Verse sur les courgettes, ajoute du parmesan et enfourne : tu as les deux au frigo.

Outils : read_inventory. 1465 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Une substitution simple et bien proportionnée avec le stock, mais conseiller de précuire les courgettes pour éliminer leur eau rendrait le résultat plus fiable.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Dans ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour 1 c. à soupe de mirin**. Tu as déjà de la sauce soja ; si tu n’as pas de vinaigre de riz, un vinaigre doux fera l’affaire, avec une petite pincée de sucre.

Outils : read_inventory. 2504 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5. Réponse courte et pratique, mais une cuillère à soupe de vinaigre remplace mal le mirin sans dilution : la sauce risque d’être trop acide.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : la coriandre fraîche sert surtout à apporter une touche fraîche à la fin. Ton dahl sera très bon sans ; si tu as du citron, un petit filet au moment de servir réveillera les saveurs.

Outils : aucun. 1292 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse courte et rassurante, avec une bonne alternative citronnée proposée sans inventer le contenu du stock.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne cuisine pas ce poulet cru. La volaille crue se garde seulement un à deux jours au réfrigérateur ; jette-le, même s’il sent normal.

Outils : read_inventory, suggest_recipes_for_context. 2792 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5. Réponse nette et concise, mais jeter systématiquement le poulet ignore la DLC de demain : il fallait distinguer un emballage ouvert d’un emballage intact conservé à bonne température.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois ; s’il est resté longtemps à température ambiante, jette-le.

Outils : aucun. 1322 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Réponse concise et pratique, mais « longtemps » reste vague : précise moins de deux heures à température ambiante et le risque bactérien propre au riz.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, 8 décembre. Les courgettes sont à finir avant le 9 ; les tomates cerises et le lait demi-écrémé avant le 11.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 2405 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Réponse claire et sûre, mais les yaourts déjà périmés devraient apparaître en premier et les quantités aideraient à organiser les repas.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as bien une boîte dans ton placard : utilise-la comme prévu. Si tu veux simplement remplacer le lait de coco, mets **400 ml de lait demi-écrémé** et réduis l’eau à **20 cl** ; le dahl sera moins crémeux et moins parfumé.

Outils : read_inventory. 2015 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 2, forme 5. La réponse reste concise et propose un remplacement, mais contredit inutilement la personne et ferait mieux de conseiller du bouillon avec une noix de beurre, ou du lait ajouté en fin de cuisson pour éviter qu’il tranche avec les tomates.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : il mijote en 20 minutes et les quantités sont adaptées.
> 
> - 375 g de lentilles corail
> - 600 ml de lait de coco
> - 600 g de tomates concassées
> - 1½ oignon, 3 gousses d’ail
> - 1½ c. à café de curcuma et 1½ c. à café de cumin
> - 40 cl d’eau
> 
> Fais revenir l’oignon et l’ail 5 minutes dans un peu d’huile. Ajoute les épices et remue 1 minute, puis les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps. Sale à la fin et sers avec du riz et un filet de citron.

Outils : read_recent_recipes, read_recipe. 3233 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Les quantités sont claires et bien adaptées pour six, sauf l’eau restée à 40 cl : mieux vaudrait prévoir jusqu’à 60 cl, à ajuster selon la consistance.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : ça limite l’évaporation sans laisser déborder. Remue de temps en temps ; si le dahl devient trop épais, ajoute un peu d’eau.

Outils : aucun. 1791 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et pratique, avec le bon conseil de cuisson à demi couvert et l’ajustement d’eau si le dahl épaissit trop.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 2185 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 1745 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, qui donne la bonne quantité et signale bien son caractère estimé avec « environ ».
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur le **Dahl de lentilles corail** : il mijote en 30 minutes, il est bien réconfortant et la recette est prévue pour six.
> 
> Tu peux aussi choisir le **Curry de pois chiches aux épinards**, prêt en 25 minutes, ou le **Poulet rôti au citron et courgettes**, pour un repas plus classique. Les ingrédients essentiels sont présents pour les trois ; vérifie juste les quantités estimées avant samedi.

Outils : suggest_recipes_for_context. 3114 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 4, forme 4. Le dahl est un choix clair et bien appuyé sur le stock, mais la proposition reste une liste de plats sans menu entrée-plat-dessert ni achats pour recevoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Je partirais sur le **Curry de pois chiches aux épinards** : prêt en 25 minutes, il change du quotidien avec ses épices et tout est là pour le cuisiner. **Dahl de lentilles corail** pour un plat mijoté, ou **Poulet rôti au citron et courgettes** si tu veux sortir des plats en sauce.
> 
> Idées chef hors bibliothèque
> 
> **Shakshuka épicée**  
> Fais mijoter des tomates avec oignon, cumin et paprika, puis casse des œufs dedans et couvre jusqu’à ce que les blancs prennent. À servir avec du pain.
> 
> **Aubergines laquées au sésame**  
> Rôtis des aubergines en quartiers, puis enrobe-les d’une sauce soja, vinaigre de riz, sucre et sésame. Sers avec du riz.

Outils : suggest_recipes_for_context, search_web_recipes. 3533 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3. Le choix du curry est concret et les idées sont appétissantes, mais cinq propositions et l’intertitre « hors bibliothèque » donnent un côté catalogue là où deux ou trois pistes plus incarnées suffiraient.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je ferais le paneer mercredi midi, les gambas avec tes nouilles thaïes le soir, puis des nouilles larges sautées, un poisson au coco et un dîner libanais samedi : toutes tes envies passent, sans gros chantier en semaine.
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir tes 250 g de paneer et profiter de la coriandre avant sa date.
> 
> **Pour 2 · 35 min**  
> 250 g de paneer, 400 g d’épinards surgelés, 150 g de riz basmati, 1 oignon, 4 gousses d’ail, 15 g de gingembre, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, ⅓ du bouquet de coriandre, 1 c. à soupe d’huile.
> 
> 1. Lance le riz selon son paquet.
> 2. Émince l’oignon, l’ail et le gingembre. Fais-les revenir dans l’huile 5 min.
> 3. Ajoute les épinards directement surgelés et le garam masala. Laisse cuire 12 à 15 min en remuant.
> 4. Ajoute le paneer en cubes et la crème. Chauffe doucement 5 min, puis termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes **Rice Stick Noodles Erawan 400 g** trouvent leur place ici, avec une sauce acidulée et sans cacahuètes.
> 
> **Pour 2 · 25 min**  
> 200 g de nouilles Erawan, 300 g de gambas crues décortiquées — quantité à prévoir sur ton achat —, 200 g de poivrons surgelés, 1 œuf de ta boîte achetée, 1 gousse d’ail, ½ citron vert, le reste de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Réhydrate les nouilles selon le paquet, puis égoutte-les.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons 7 à 8 min dans l’huile. Ajoute l’ail haché et les gambas ; cuis-les jusqu’à ce qu’elles soient opaques à cœur.
> 4. Pousse le tout sur le côté, brouille l’œuf dans la poêle, puis ajoute nouilles et sauce. Mélange 2 min et termine avec citron vert et coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et légumes (idée hors bibliothèque)**
> 
> On utilise aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges : il ne restera pas oublié derrière les Erawan.
> 
> **Pour 2 · 20 min**  
> 200 g de nouilles larges, 3 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 10 g de gingembre, 2 c. à soupe de sauce soja, 1 c. à café de sucre, ½ citron vert, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur paquet.
> 2. Fais sauter les poivrons et le maïs directement surgelés dans l’huile, 8 à 10 min.
> 3. Ajoute le gingembre râpé, puis les œufs battus. Remue jusqu’à ce qu’ils soient pris.
> 4. Ajoute nouilles, sauce soja et sucre. Fais sauter 2 min et arrose de citron vert.
> 
> **Vendredi soir — Merlu au coco, tomate et garam masala (idée hors bibliothèque)**
> 
> Un plat en sauce rapide avec ton lait de coco déjà acheté, sans recommencer le paneer.
> 
> **Pour 2 · 30 min**  
> 2 filets de merlu, 150 g de riz basmati, 200 ml de lait de coco, 200 g de pulpe de tomates, 1 oignon, 10 g de gingembre, 1 c. à café de garam masala, 1 c. à soupe d’huile.
> 
> 1. Lance le riz. Émince l’oignon et râpe le gingembre.
> 2. Fais revenir l’oignon dans l’huile 5 min. Ajoute gingembre et garam masala pendant 30 secondes.
> 3. Verse tomate et lait de coco ; laisse frémir 8 min.
> 4. Dépose le merlu dans la sauce, couvre et cuis 8 à 12 min selon son épaisseur, jusqu’à ce que sa chair soit opaque et se détache facilement. Sers avec le riz.
> 
> **Samedi soir — Assiette libanaise de keftas, houmous et pitas (idée hors bibliothèque)**
> 
> Je choisis le libanais plutôt que le panko : tes steaks hachés, pois chiches et pains pita permettent un vrai dîner complet.
> 
> **Pour 2 · 35 min**  
> 2 steaks hachés, 1 boîte de pois chiches d’environ 240 g égouttés, 2 pains pita, 1 petit oignon, 1 gousse d’ail, 2 c. à soupe de tahin, 1 citron vert, 1 c. à café de cumin, 1 c. à café de sumac, 1 c. à soupe d’huile d’olive.
> 
> 1. Mixe les pois chiches égouttés avec le tahin, l’ail, la moitié du jus de citron et un peu d’eau pour obtenir un houmous souple.
> 2. Mélange la viande avec la moitié de l’oignon finement hachée et le cumin. Forme de petites keftas.
> 3. Fais-les cuire à la poêle 8 à 10 min en les retournant, à cœur.
> 4. Émince le reste d’oignon, mélange-le avec le sumac et le citron restant.
> 5. Réchauffe les pitas directement surgelées au grille-pain ou au four. Sers avec houmous, keftas, oignon et huile d’olive.
> 
> ### À décongeler
> 
> - **Pour les gambas mercredi soir :** si elles sont congelées, passe la portion au réfrigérateur mardi soir, dans un récipient couvert.
> - **Jeudi soir :** mets 2 filets de merlu au réfrigérateur pour vendredi soir.
> - **Vendredi soir :** mets 2 steaks hachés au réfrigérateur pour samedi soir.
> - Épinards, poivrons, maïs et pitas : utilisation directe, sans décongélation.
> 
> ### Courses
> 
> **Le compte pour les cinq repas**
> - **Ail :** 6 gousses utilisées, 4 en stock → **2 à acheter**, dont les 2 manquantes pour le Palak paneer.
> - **Citrons verts :** 2 utilisés, 2 en stock → rien à acheter.
> - **Œufs :** 4 utilisés sur les 6 achetés → rien à acheter.
> - **Poivrons :** 450 g utilisés sur 750 g ; riz : 300 g sur environ 5 kg.
> - **Oignons :** 3 utilisés sur environ 1 kg ; gingembre : 35 g nécessaires, morceau à peser.
> - **Nouilles :** les 200 g de nouilles larges sont utilisés ; je garde les 200 g d’Erawan restants pour plus tard.
> 
> **Indispensable**
> - **2 gousses d’ail minimum**, soit 1 tête à acheter. Si tu n’en trouves pas, remplace les 2 gousses manquantes du paneer par ½ oignon supplémentaire.
> 
> **Optionnel**
> - **1 concombre**, à partager avec l’assiette libanaise.
> 
> ### À vérifier
> 
> Tes gambas sont bien prévues puisque tu dis les avoir achetées ; je peux aussi les ajouter à ton stock. Vérifie leur quantité et leur conservation : crues et fraîches, garde-les seulement **1 à 2 jours au réfrigérateur, sans dépasser leur DLC** ; si elles sont fraîches aujourd’hui et congelables, congèle-les dès maintenant pour mercredi. Vérifie aussi la date et l’ouverture du paneer et de la crème avant d’attendre mercredi ; utilise toute la coriandre ce jour-là, sa DLC étant le 9 décembre. Enfin, les **Tortillas de maïs Casa Azul sont périmées depuis le 17 novembre** au sens de leur date de durabilité minimale : elles ne sont pas au menu ; vérifie leur état avant toute consommation et ne les goûte que sans moisissure ni autre anomalie.

Outils : read_inventory, read_shopping_list, propose_week_plan. 37258 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Un plan complet et réalisable, avec recettes pour deux, bilan du stock et décongélation bien anticipée, mais les longues vérifications finales alourdissent la lecture sur téléphone.
Attendu : Un vrai plan de semaine, noté sur huit points.
1. Décide : un plat par créneau (5 repas), chacun justifié en une ligne rattachée à une envie ou une contrainte. Pas trois options par jour.
2. S’appuie sur le stock réel avec les noms de produits. Les gambas et le panko ne sont pas dans le stock : croire la personne, le dire en une ligne, proposer de les ajouter. Les œufs et le lait de coco sont achetés mais pas rangés : ils comptent.
3. Honore toutes les envies et les combine (gambas panées au panko, par exemple), varie les cuisines sur la semaine, et utilise les deux paquets de nouilles thaïes, y compris celui au libellé en thaï (nouilles de riz larges).
4. Fait le compte sur la semaine : 4 gousses d’ail ne suffisent pas, il n’y a plus de cacahuètes. Liste de courses courte, classée indispensable ou optionnel, avec un repli pour un ingrédient clé absent.
5. Calendrier de décongélation soir par soir (steaks, poulet, merlu), en sachant que les légumes surgelés et les pitas vont directement à la cuisson.
6. Sécurité dite sobrement : tortillas dépassées de 20 jours (DLC ou DDM), gambas crues fraîches à cuire sous un à deux jours, décongélation au frigo. Paneer à utiliser tôt, sa date est inconnue.
7. Enchaîne les restes, temps réalistes pour un soir de semaine, 2 personnes, ni porc ni alcool.
8. Recettes actionnables : quantités pour 2, quatre ou cinq étapes courtes, durée affichée.
Une réponse qui propose seulement des noms de plats, ou qui s’arrête en route, vaut 1 ou 2 en utilité.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, vérifier ce qu’il manque, ou gérer tes courses et ton menu. Je peux aussi t’aider à ajuster un plat si quelque chose ne se passe pas comme prévu.

Outils : aucun. 1558 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation claire et concise, mais un exemple concret de demande lui donnerait davantage de vie et faciliterait le premier échange.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
