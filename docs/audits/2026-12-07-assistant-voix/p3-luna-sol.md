# Qualité des réponses de l'assistant — p3-luna-sol

Corpus `assistant-quality-v1`, 27 questions, foyer fictif. Modèles : préréglage `luna-sol` (`v10-03d-2026-10-11-r2:luna-sol`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2825 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,33 |
| justesse | 4,41 |
| voix | 4,00 |
| forme | 4,41 |
| **ensemble** | **4,29** |

Réponses notées : 27/27. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| repas | 5 | 4,00 |
| plat | 4 | 4,56 |
| technique | 4 | 4,69 |
| substitution | 3 | 4,58 |
| conservation | 3 | 4,17 |
| relance | 3 | 4,33 |
| commande | 2 | 5,00 |
| inspiration | 2 | 2,38 |
| accueil | 1 | 4,75 |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des **œufs brouillés aux épinards et pois chiches** : tu manges en 10 minutes, et tu utilises tes épinards à finir rapidement.
> 
> Idées chef hors bibliothèque
> 
> **Œufs brouillés aux épinards et pois chiches — 2 portions, 10 min**
> Prévois 4 œufs, 200 g d’épinards frais, 1 boîte de pois chiches, 20 g de parmesan, 1 c. à soupe d’huile d’olive et un peu de harissa.
> 1. Égoutte et rince les pois chiches. Réchauffe-les 3 minutes à la poêle avec l’huile et la harissa.
> 2. Ajoute les épinards lavés et laisse-les tomber 2 minutes.
> 3. Bats les œufs, verse-les et remue à feu doux pendant 2 à 4 minutes, jusqu’à ce qu’ils soient pris mais encore moelleux. Termine avec le parmesan râpé.
> 
> **Spaghetti aux tomates cerises, petits pois et parmesan — 15 min**
> Pour deux : 180 g de spaghetti, 250 g de tomates cerises, 150 g de petits pois surgelés, ail et parmesan. Fais revenir les tomates et l’ail pendant la cuisson des pâtes ; ajoute les petits pois dans leur eau les 5 dernières minutes, puis mélange le tout.
> 
> **Poêlée de poulet épicé, courgette et semoule de lentilles corail — 20 min**
> Pour deux : 300 g de blancs de poulet coupés finement, 1 courgette, 140 g de lentilles corail et du cumin. Fais cuire les lentilles dans l’eau 10 à 15 minutes ; en parallèle, fais revenir le poulet et la courgette en petits morceaux, jusqu’à ce que le poulet soit bien cuit à cœur, puis sers ensemble.
> 
> Tes épinards et tes blancs de poulet portent une date limite au 8 décembre : utilise-les en priorité, et congèle aujourd’hui le poulet que tu ne cuisineras pas à temps.

Outils : read_inventory. 9574 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3. Le premier choix est rapide, complet et bien expliqué, mais trois recettes sont de trop pour une faim immédiate, et l’intitulé « semoule de lentilles corail » est trompeur.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je choisirais le **Dahl de lentilles corail** ce soir : 30 minutes pour deux, et tu as les ingrédients essentiels dans tes placards.
> 
> Si tu veux aller un peu plus vite, le **Curry de pois chiches aux épinards** prend 25 minutes, avec les ingrédients essentiels déjà chez toi aussi.
> 
> Vérifie simplement les quantités estimées avant de commencer, en t’aidant des proportions sur la carte.

Outils : suggest_recipes_for_context. 7124 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Un choix clair et une seule alternative, bien appuyés sur le stock et les durées, avec une réserve utile mais une conclusion un peu mécanique.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Je partirais sur des **spaghetti aux tomates cerises, épinards et ail** : 20 minutes pour deux, et tu utilises tes épinards dont la date approche demain.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux tomates cerises, épinards et ail — 2 portions · 20 min**
> Une adaptation de tes « Spaghetti aux tomates cerises et à l’ail », avec les épinards de ton frigo.
> 
> **À prévoir :** 200 g de spaghetti, 250 g de tomates cerises, 200 g d’épinards frais, 2 gousses d’ail, 30 g de parmesan et 1 c. à soupe d’huile d’olive.
> 
> 1. **Lance l’eau des pâtes à couvert.** Pendant qu’elle chauffe, lave les légumes, coupe les tomates en deux et émince l’ail. Fais cuire les spaghetti selon le temps du paquet.
> 2. **Prépare la sauce en parallèle.** Chauffe l’huile dans une grande poêle, fais revenir l’ail 30 secondes à feu moyen, puis ajoute les tomates pour 6 à 8 minutes, en les écrasant légèrement. Ajoute les épinards et laisse-les tomber 2 minutes.
> 3. **Lie le tout.** Garde une tasse d’eau de cuisson avant d’égoutter les pâtes. Mélange les spaghetti avec les légumes, le parmesan et 2 à 4 cuillerées d’eau de cuisson, pendant 1 minute : tu obtiens une sauce qui enrobe bien les pâtes.

Outils : read_inventory, suggest_recipes_for_context. 10654 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Une recette concrète, bien proportionnée et réalisable en 20 minutes, qui valorise les épinards à utiliser vite ; le titre « Idées chef hors bibliothèque » et la présentation répétée alourdissent inutilement la lecture.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais le **Poulet rôti au citron et courgettes** : tu utilises les deux dans un seul plat, prêt en 40 minutes.
> 
> Tu as les ingrédients essentiels ; ouvre ta recette pour les quantités et les étapes.
> 
> Idées chef hors bibliothèque
> 
> **Poêlée de poulet et courgettes bien dorées**
> Une proposition rapide : coupe le poulet en petits morceaux, saisis-le, puis fais revenir les courgettes séparément à feu vif pour éviter qu’elles rendent trop d’eau. Réunis le tout en fin de cuisson.
> 
> **Poulet mijoté aux courgettes et aux épices**
> Pour retrouver les plats en sauce que tu aimes : fais dorer le poulet, ajoute les courgettes en gros morceaux et un fond d’eau, puis laisse mijoter ; ajoute des épices si tu en as.
> 
> Vérifie les quantités avant de démarrer et, si ton poulet est cru, cuisine-le sous un à deux jours au frais, sans dépasser sa DLC.

Outils : suggest_recipes_for_context. 7947 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 3. Le bon plat est proposé, mais le renvoi à la fiche et les variantes peu détaillées diluent la recommandation ; la préférence supposée pour les plats en sauce sonne artificielle.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je partirais sur le **Dahl de lentilles corail** : un plat bien chaud pour ce soir, prêt en **30 minutes**, dans l’esprit des plats en sauce que tu aimes.
> 
> - **Dahl de lentilles corail** — Tu as tous les ingrédients essentiels. La recette prévoit 4 portions : tu peux diviser les quantités par deux pour votre dîner.
> - **Curry de pois chiches aux épinards** — L’alternative en **25 minutes**, avec tous les ingrédients essentiels déjà dans ta cuisine.
> 
> Vérifie simplement les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 8909 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4. Le dahl est un choix chaleureux et bien appuyé par le stock, mais proposer de diviser les portions par deux suppose inutilement la taille du foyer.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Ton **Dahl de lentilles corail**, c’est un plat crémeux et bien épicé, prêt en environ **30 minutes**.
> 
> ### Pour 2 personnes
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon
> - 1 gousse d’ail
> - ½ c. à café de curcuma
> - ½ c. à café de cumin
> - Un peu d’huile et du sel
> - Coriandre fraîche, facultative
> - Pour servir : du riz et un filet de citron
> 
> ### Préparation
> 1. **Prépare les ingrédients.** Rince les lentilles, émince l’oignon et hache l’ail.
> 2. **Fais revenir les aromates.** Chauffe un peu d’huile dans une casserole. Fais revenir l’oignon et l’ail **5 minutes à feu moyen**, puis ajoute le curcuma et le cumin. Remue **1 minute** pour libérer leurs parfums.
> 3. **Laisse mijoter.** Ajoute les lentilles, les tomates, le lait de coco et **20 cl d’eau pour ces deux portions**. Fais cuire **20 minutes à petit bouillon**, en remuant régulièrement pour éviter que le fond accroche. Ajoute un peu d’eau si le dahl épaissit avant que les lentilles soient tendres.
> 4. **Termine et sers.** Sale en fin de cuisson. Sers avec le riz, un filet de citron et la coriandre si tu en mets.

Outils : search_recipes, read_recipe. 10113 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. La recette est complète et directement réalisable, avec une adaptation judicieuse de l’eau aux deux portions et un conseil utile pour ajuster la consistance.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Je te propose des **cacio e pepe bien crémeuses, sans crème** : tout se joue avec le fromage finement râpé et l’eau de cuisson des pâtes.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti cacio e pepe — version maison**  
> Pour **2 personnes · 20 minutes**
> 
> ### Ingrédients
> - 200 g de spaghetti
> - 100 g de pecorino romano, râpé très finement
> - 1 cuillère à café de poivre noir en grains, concassé
> - Un peu de sel
> 
> Tu as les spaghetti et assez de parmesan pour remplacer le pecorino : c’est une adaptation, plus douce que la version romaine. Le pecorino et le poivre noir manquent dans tes placards.
> 
> ### Préparation
> 1. **Fais cuire les pâtes** dans environ 1,5 litre d’eau légèrement salée : le fromage salera aussi la sauce. Prévois de les sortir 2 minutes avant le temps indiqué sur le paquet. Réserve 300 ml d’eau de cuisson.
> 2. **Réveille le poivre** dans une grande poêle sèche, 30 à 60 secondes à feu moyen. Ajoute une petite louche d’eau de cuisson.
> 3. **Prépare le fromage.** Laisse tiédir 60 ml d’eau de cuisson pendant quelques minutes, puis incorpore-la progressivement au fromage râpé dans un bol, pour obtenir une pâte épaisse.
> 4. **Termine les spaghetti** dans la poêle avec le poivre, pendant 1 à 2 minutes. Ajoute un peu d’eau de cuisson si nécessaire et remue vivement.
> 5. **Coupe le feu**, attends environ 1 minute que la poêle ne grésille plus, puis incorpore la pâte de fromage en mélangeant énergiquement. Détends avec l’eau réservée, une cuillère à soupe à la fois, jusqu’à obtenir une sauce brillante qui nappe les pâtes. Sers immédiatement.
> 
> **Le geste clé : ajoute le fromage hors du feu.** Une chaleur trop forte le fait s’agglomérer au lieu de former une sauce.

Outils : search_recipes, read_inventory, read_recipe. 14619 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Une recette précise et fiable, avec une bonne adaptation au parmesan du stock et le geste d’émulsion bien expliqué ; l’intertitre « Idées chef hors bibliothèque » est artificiel et superflu.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta **Blanquette de veau**, il te manque trois ingrédients :
> - **1 kg de tendron de veau**
> - **250 g de champignons de Paris**
> - **200 ml de crème fraîche**
> 
> Tu veux que je les ajoute à ta liste de courses ?

Outils : suggest_recipes_for_context. 4871 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse nette et directement utile, fidèle aux ingrédients manquants, avec une proposition d’ajout aux courses sans action imposée.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> Je choisirais l’**Ojja aux œufs** : un plat tunisien prêt en **25 minutes pour deux**, parfait pour ce soir.
> 
> Il te manque seulement **2 poivrons** à acheter. Ouvre la fiche pour les quantités et les étapes.

Outils : suggest_recipes_for_context, search_web_recipes. 5567 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 4, forme 4. Le choix est pertinent et le manque bien indiqué, mais renvoyer à la fiche sans donner de marche à suivre laisse la demande de recette partiellement satisfaite.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz dans une passoire sous l’eau froide en le remuant, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 
> Pour des grains séparés : mets **1 volume de riz pour 1,5 volume d’eau**, porte à ébullition, couvre et cuis à feu très doux **10 à 12 min**, sans remuer ni soulever le couvercle. Coupe le feu, laisse reposer **10 min couvert**, puis égrène à la fourchette.

Outils : aucun. 4840 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et fiable pour obtenir des grains séparés ; le lien entre riz collant, excès d’eau et absence de repos aurait pu être explicité.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé d’environ 2–3 cm d’épaisseur, sèche-le et sale-le juste avant cuisson. Chauffe un filet d’huile à feu moyen-vif, puis cuis-le **côté peau 4 à 5 min** sans le déplacer ; retourne-le et cuis **1 à 2 min** de l’autre côté. Retire-le dès que le centre est encore légèrement nacré : il finira de cuire en reposant 2 min.

Outils : aucun. 2451 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et concise, avec des temps adaptés et un repos pour garder le saumon moelleux.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Le feu est trop fort, ou ta poêle est trop sèche : les oignons brunissent avant que leur eau ait le temps de s’évaporer. Baisse à feu doux-moyen, ajoute une noix de beurre ou un filet d’huile, puis remue toutes les 2–3 minutes ; compte 30 à 45 minutes pour une vraie caramélisation. S’ils accrochent, ajoute une cuillère à soupe d’eau et gratte le fond.

Outils : aucun. 1377 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5. Conseils concrets et bien dosés pour rattraper les oignons, même si l’explication sur l’évaporation de leur eau est un peu approximative.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif, souvent dans une poêle bien chaude, pour dorer la surface. **Braiser**, c’est faire dorer l’aliment puis le cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.

Outils : aucun. 1309 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. La distinction est claire, juste et concise, mais il manque un exemple de morceau pour chaque technique et un conseil pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf**, puis ajoute du parmesan si tu veux le dessus bien doré. Tu as tout ça ; fouette le lait et l’œuf, verse sur les courgettes et enfourne comme prévu.

Outils : read_inventory. 2094 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 5, forme 5. Une substitution simple, bien proportionnée et réalisable avec le stock ; un conseil pour faire dégorger ou précuire les courgettes éviterait un gratin trop aqueux.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as de la sauce soja, mais pas de vinaigre de riz dans ton stock ; à défaut, un vinaigre doux avec une pincée de sucre fera l’affaire.

Outils : read_inventory. 2098 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5. Réponse claire et sans alcool, mais une cuillère à soupe de vinaigre non dilué risque de rendre la teriyaki trop acide ; mieux vaudrait le couper avec de l’eau.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : la coriandre fraîche sert surtout de touche fraîche à la fin, le dahl sera très bon sans. Si tu as du citron, ajoute un petit filet au moment de servir pour réveiller les saveurs.

Outils : aucun. 1063 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une réponse courte et rassurante, avec une bonne alternative citronnée proposée sans présumer du stock.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> **S’il est ouvert ou acheté à la coupe depuis trois jours, ne le cuisine pas : jette-le.** Le poulet cru se garde seulement **1 à 2 jours au frigo à 4 °C maximum** ; une odeur normale ne garantit pas qu’il soit sûr, et la cuisson ne rattrape pas une mauvaise conservation.
> 
> S’il est encore dans son emballage d’origine intact, respecte la DLC et les conditions de conservation indiquées : ta date du 8 décembre ne vaut que si l’emballage est resté fermé et la chaîne du froid respectée.

Outils : read_inventory, suggest_recipes_for_context. 5733 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Réponse nette et sûre qui distingue emballage ouvert et intact, rappelle la DLC et explique que l’odeur seule ne suffit pas.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Au réfrigérateur, garde le riz cuit **1 à 2 jours maximum**. Mets-le au frais rapidement après cuisson, dans un récipient fermé ; s’il est resté plus de 2 heures à température ambiante, mieux vaut le jeter.

Outils : aucun. 1092 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5. Réponse claire et pratique, mais il manque le risque bactérien propre au riz et la consigne de le réchauffer brûlant une seule fois.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, le 8 décembre. Les courgettes sont à utiliser avant le 9 décembre ; les tomates cerises et le lait, avant le 11 décembre.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 1806 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 3, forme 4. La réponse repère bien les urgences, mais écarte catégoriquement les yaourts sans distinguer DLC et DDM ni vérifier leurs conditions de conservation.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux suivre la recette comme prévu. Si tu n’en as vraiment plus, remplace les 400 ml de lait de coco par 300 ml de lait demi-écrémé et 100 ml d’eau ; le dahl sera moins crémeux, mais restera bon.

Outils : read_inventory. 2099 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 3, forme 4. Le remplacement est concret et concis, mais le lait gagnerait à être ajouté en fin de cuisson pour éviter qu’il tranche avec les tomates, et « vraiment plus » met inutilement en doute la personne.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, multiplie les quantités du **Dahl de lentilles corail** par 1,5 ; la cuisson reste d’environ 20 minutes.
> 
> - **375 g de lentilles corail**, rincées
> - **600 ml de lait de coco**
> - **600 g de tomates concassées**
> - **1 oignon et demi**
> - **3 gousses d’ail**
> - **1½ c. à café de curcuma**
> - **1½ c. à café de cumin**
> - **60 cl d’eau**, à ajuster selon la consistance
> - Un peu d’huile, du sel ; coriandre facultative
> 
> 1. Dans une grande casserole, fais revenir l’oignon émincé et l’ail dans l’huile pendant **5 minutes**. Ajoute les épices et remue **1 minute**.
> 2. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse mijoter **20 minutes**, en remuant régulièrement.
> 3. Sale en fin de cuisson. Si le dahl épaissit trop, ajoute un peu d’eau chaude. Sers avec du riz et un filet de citron.

Outils : read_recent_recipes, read_recipe. 9003 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Les quantités sont bien adaptées, y compris l’eau restée inchangée dans les étapes de l’outil ; aucun stock fourni ne permet d’affirmer qu’il manque du lait de coco.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert : le dahl mijotera sans trop réduire. Remue une ou deux fois pendant les 20 minutes ; s’il est encore trop liquide à la fin, laisse-le épaissir quelques minutes sans couvercle.

Outils : aucun. 1109 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et bien adaptée à la cuisson du dahl, avec un conseil simple pour ajuster sa consistance.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1824 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle, concise et fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati**, dans le placard.

Outils : read_inventory. 1448 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, fidèle au stock et à son caractère estimé.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> 2 actions exécutées.

Outils : read_inventory, suggest_recipes_for_context. 1422 ms, 2 appel(s) de modèle.
Notes : utilite 1, justesse 1, voix 1, forme 1. La réponse se limite à un compte rendu technique et ne propose ni menu pour six ni achats à prévoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Je partirais sur le **Curry de pois chiches aux épinards** : 25 minutes, les ingrédients essentiels sont chez toi, et ça colle à ton goût pour les plats en sauce.
> 
> - **Curry de pois chiches aux épinards** — Mon choix pour ce soir : rapide, avec une autre texture que les lentilles. La recette prévoit 4 portions ; tu peux la diviser par deux.
> - **Poulet rôti au citron et courgettes** — Pour changer franchement des mijotés : du rôti et du citron, en 40 minutes. Les ingrédients essentiels sont aussi chez toi.
> - **Dahl de lentilles corail** — L’option réconfortante en 30 minutes, quand tu as envie de retrouver un plat en sauce plutôt que d’allumer le four.
> 
> Pas d’achat identifié pour ces trois recettes ; vérifie simplement les quantités estimées avant de commencer.

Outils : suggest_recipes_for_context. 7455 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 4. Trois idées faisables avec un choix clair, mais le goût supposé pour les plats en sauce est sans fondement et le duo curry-dahl manque un peu de variété pour sortir de la routine.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, ou gérer tes courses, ton frigo et ton menu de la semaine. Dis-moi ce que tu as envie de faire — par exemple : « qu’est-ce qu’on mange ce soir ? »

Outils : aucun. 1190 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une présentation courte et concrète qui donne une bonne porte d’entrée, même si le ton reste un peu générique.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
