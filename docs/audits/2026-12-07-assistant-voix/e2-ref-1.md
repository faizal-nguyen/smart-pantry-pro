# Qualité des réponses de l'assistant — e2-ref-1

Corpus `assistant-quality-v5`, 28 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1974 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,21 |
| justesse | 4,61 |
| voix | 3,96 |
| forme | 4,50 |
| **ensemble** (quatre critères) | **4,32** |
| apprend (réponses culinaires) | 2,21 |

Lignes « Le plus du chef » : 0 sur 24 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 28/28. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,20 | 1,40 |
| plat | 4 | 4,44 | 1,50 |
| technique | 4 | 4,69 | 3,50 |
| substitution | 3 | 4,42 | 3,00 |
| conservation | 3 | 4,08 | 3,00 |
| relance | 3 | 4,00 | 2,00 |
| commande | 2 | 5,00 | — |
| inspiration | 2 | 3,75 | 1,00 |
| semaine | 1 | 4,25 | 3,00 |
| accueil | 1 | 4,25 | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti crémeux aux épinards et au parmesan : c’est prêt en 15 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards et au parmesan — 2 portions, 15 min**  
> Il te faut 180 g de spaghetti, 200 g d’épinards frais, 30 g de beurre et 40 g de parmesan. Fais cuire les pâtes dans l’eau bouillante ; pendant ce temps, fais fondre le beurre et tombe les épinards dans une grande poêle. Ajoute les spaghetti égouttés avec une louche d’eau de cuisson, puis le parmesan et mélange.
> 
> **Curry express de pois chiches — 2 portions, 20 min**  
> Fais mijoter une boîte de pois chiches avec une demi-boîte de tomates concassées, un peu de lait de coco, du cumin et du curcuma ; sers avec du riz basmati.
> 
> **Omelette aux courgettes et tomates cerises — 2 portions, 20 min**  
> Fais dorer une courgette en dés et une poignée de tomates cerises, puis verse 4 œufs battus et cuis à feu doux ; un peu de parmesan dessus, si tu veux.
> 
> Les épinards frais et les blancs de poulet sont à consommer au plus tard demain selon leur date ; laisse les yaourts de côté, périmés depuis le 5 décembre.

Outils : read_inventory. 4659 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 3, apprend 2. Le choix des pâtes est rapide, concret et adapté au stock, mais les trois propositions et la rubrique artificielle alourdissent la réponse sans expliquer le rôle liant de l’eau de cuisson.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je choisirais le **Curry de pois chiches aux épinards** : prêt en 25 minutes, et ça te permet d’utiliser tes épinards frais avant demain. Tout le nécessaire est dans ton frigo et tes placards.
> 
> Autre option : **Dahl de lentilles corail**, prêt en 30 minutes. Les deux recettes sont prévues pour quatre ; vérifie juste les quantités estimées de riz ou d’assaisonnement si tu en sers en accompagnement.

Outils : read_inventory, suggest_recipes_for_context. 4763 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Un choix clair, rapide et pertinent pour utiliser les épinards, mais la réserve finale alourdit la réponse et aucun repère culinaire réutilisable n’est transmis.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont parfaits : prêts en 20 minutes, et tu as tout pour deux.
> 
> Fais cuire 200 g de spaghetti. Pendant ce temps, fais revenir 2 gousses d’ail hachées dans un filet d’huile d’olive, ajoute 250 g de tomates cerises coupées en deux et laisse-les fondre 8 à 10 minutes. Mélange avec les pâtes et un peu d’eau de cuisson ; ajoute du parmesan si tu veux.
> 
> Vérifie simplement que tu as assez d’huile d’olive et de spaghetti.

Outils : read_inventory, suggest_recipes_for_context. 2442 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 2. Une proposition concrète et réalisable en 20 minutes, mais la vérification finale est superflue et le rôle de l’eau de cuisson n’est pas expliqué.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est parfait pour finir les deux : tout est prévu ensemble sur une plaque, prêt en 40 minutes.
> 
> Pour 2 : 330 g de blancs de poulet, 1 à 2 courgettes, ½ à 1 citron, 2 gousses d’ail, 1 c. à soupe d’huile d’olive et ¾ c. à café de paprika fumé. Mélange le poulet avec le jus de citron, l’ail haché, le paprika et l’huile, puis laisse mariner 10 minutes. Coupe les courgettes en demi-lunes, étale-les avec le poulet sur une plaque et enfourne 25 minutes à 200 °C, en retournant à mi-cuisson.
> 
> Tu peux aussi faire un **Gratin de courgettes** ; il te manque 200 ml de crème fraîche. Les quantités de poulet et de courgettes sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context, read_recipe. 3328 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. Le plat proposé utilise bien les deux ingrédients avec des indications concrètes, mais l’alternative au gratin disperse la réponse et aucun repère culinaire réutilisable n’est expliqué.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais le **Dahl de lentilles corail** : bien chaud, mijoté et épicé, parfait quand il fait froid. Il est prévu pour 4 et prend 30 minutes ; le **Curry de pois chiches aux épinards** est une autre option, prête en 25 minutes.
> 
> Les ingrédients essentiels sont là ; vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 3283 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Le dahl est un choix net, appétissant et fidèle au stock, mais la réponse ne transmet aucun repère culinaire réutilisable.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Pour deux, fais le dahl de lentilles corail : il mijote en 20 minutes et le lait de coco le rend bien onctueux.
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
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et de la coriandre fraîche.

Outils : search_recipes, read_recipe. 3635 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 1. La recette enregistrée est restituée clairement et fidèlement pour deux, mais sans repère ni explication qui enrichisse vraiment le savoir-faire.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : voici une version maison pour deux, prête en 20 minutes. Le pecorino est traditionnel, mais le parmesan fera très bien l’affaire.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de parmesan finement râpé
> - 1 à 2 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une grande casserole d’eau bouillante, avec peu de sel : le parmesan est déjà salé. Garde une tasse d’eau de cuisson avant d’égoutter.
> 2. Pendant ce temps, fais chauffer le poivre 30 secondes à sec dans une grande poêle, à feu doux, jusqu’à ce qu’il soit parfumé.
> 3. Ajoute une petite louche d’eau de cuisson dans la poêle. Verse les spaghetti égouttés et mélange.
> 4. Hors du feu, ajoute le parmesan en plusieurs fois en remuant vivement. Verse un peu d’eau de cuisson, petit à petit, jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes. Sers aussitôt.

Outils : search_recipes, read_inventory, read_recipe. 3883 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 3. Une recette claire et adaptée au stock, avec le bon geste hors du feu ; préciser de laisser légèrement tiédir la poêle sécuriserait l’émulsion et éviterait les amas de fromage.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque le tendron de veau (1 kg), les champignons de Paris (250 g) et la crème fraîche (200 ml). La recette est prévue pour 6 personnes.

Outils : suggest_recipes_for_context. 2733 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La liste des trois ingrédients manquants est claire et exacte ; il manque seulement une proposition de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> Pour ce soir, je choisirais l’**Ojja aux œufs** : c’est tunisien, prêt en 25 minutes et prévu pour deux. Il te manque 2 poivrons ; je n’ai pas trouvé de recette tunisienne vérifiée en ligne pour te proposer une autre fiche.

Outils : suggest_recipes_for_context, search_web_recipes. 2578 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le choix et les poivrons manquants sont bien identifiés, mais la réponse s'arrête au constat sans proposer l'achat ou une adaptation, et la mention de la recherche en ligne est inutile.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface qui le fait coller. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien.
> 
> Pour des grains séparés : mets 1 volume de riz pour 1,5 volume d’eau, porte à ébullition, couvre et cuis à feu très doux 10 à 12 minutes sans remuer. Coupe le feu, laisse reposer 10 minutes à couvert, puis égrène à la fourchette.

Outils : aucun. 1366 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4. Une méthode précise et fiable, avec une bonne explication du rôle de l’amidon ; expliquer aussi l’effet de l’excès d’eau et du repos rendrait le conseil encore plus instructif.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé d’environ 2–3 cm d’épaisseur, sèche-le et sale-le, puis pose-le côté peau dans une poêle chaude avec un filet d’huile. Fais cuire à feu moyen 5–6 min sans le déplacer, jusqu’à ce que la chair soit cuite aux deux tiers ; retourne-le et cuis encore 1–2 min. Retire-le dès que le centre est juste opaque et encore légèrement nacré : il finira de cuire en reposant 2 min.

Outils : aucun. 1320 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4. Une méthode précise et directement applicable, avec un repère visuel utile et le rôle du repos pour éviter de trop cuire le saumon.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent cuire doucement, pas saisir. Baisse à feu moyen-doux, ajoute un peu d’huile ou de beurre, sale légèrement et remue toutes les 2–3 minutes ; compte 30 à 45 minutes. S’ils accrochent, ajoute une cuillère à soupe d’eau et gratte le fond : ça décolle les sucs sans les brûler.

Outils : aucun. 1211 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Un dépannage clair et directement applicable, avec un repère utile sur l’eau pour décoller les sucs, mais peu d’explications sur la nécessité d’une cuisson lente.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface : poêle bien chaude, un peu de matière grasse, quelques minutes. **Braiser**, c’est d’abord faire dorer, puis cuire longtemps à feu doux avec un peu de liquide et un couvercle, jusqu’à ce que la viande ou les légumes deviennent tendres.

Outils : aucun. 1039 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Distinction claire et concise, mais il manque un exemple de morceau pour chaque technique et un repère pour choisir entre les deux.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** pour environ 3 courgettes. Verse sur les courgettes, ajoute du parmesan et enfourne à **190 °C pendant 35 à 40 min**, jusqu’à ce que le dessus soit doré et le centre pris.

Outils : read_inventory. 1721 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Une substitution simple, chiffrée et adaptée au stock ; faire revenir les courgettes avant d’ajouter le mélange éviterait un gratin trop aqueux.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour remplacer le mirin, mélange **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. À défaut, un vinaigre doux avec un peu de sucre fonctionne aussi ; ajoute-le progressivement pour garder l’équilibre sucré-salé de ta teriyaki.

Outils : read_inventory. 2467 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 3. Le remplacement est clair et sans alcool, mais une cuillère à soupe entière de vinaigre risque de rendre la sauce trop acide : mieux vaudrait le diluer avec de l’eau.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : la coriandre fraîche sert surtout de touche fraîche à la fin, le dahl sera très bon sans. Si tu as du citron, ajoute un petit filet au moment de servir pour réveiller les saveurs.

Outils : aucun. 1313 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse courte et rassurante, avec un remplacement pertinent et un repère utile sur le rôle de la coriandre en finition.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non, après trois jours au frigo, je ne te conseille pas de le cuisiner : le poulet cru se garde seulement **1 à 2 jours au réfrigérateur**. Jette-le, même s’il sent normal.

Outils : read_inventory, suggest_recipes_for_context. 2955 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse claire et prudente, mais jeter est trop catégorique sans distinguer un poulet ouvert d’un emballage intact conservé au froid, dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois ; s’il est resté plusieurs heures à température ambiante, jette-le.

Outils : aucun. 1057 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse concise et sûre avec des consignes concrètes, mais elle n’explique pas le risque bactérien propre au riz.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, 8 décembre. Les courgettes sont à utiliser avant le 9 décembre ; les tomates cerises et le lait, avant le 11 décembre.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 1603 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. Les dates et la consigne sanitaire sont exactes, mais une liste avec les quantités et les yaourts périmés en tête serait plus pratique à consulter.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans le placard, donc tu peux suivre la recette comme prévu. Si tu veux vraiment le remplacer, mets environ **250 ml de lait demi-écrémé** à la place et ajoute-le avec les tomates, puis ajuste l’eau pour garder un dahl bien crémeux.

Outils : read_inventory. 1968 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 2, forme 4, apprend 1. Le remplacement est proposé sans repartir de zéro, mais « si tu veux vraiment » sonne réprobateur et le lait gagnerait à être ajouté en fin de cuisson pour limiter le risque de cailler avec les tomates.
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
> - 40 cl d’eau
> 
> Fais revenir l’oignon et l’ail 5 minutes dans un peu d’huile. Ajoute les épices et remue 1 minute, puis incorpore les lentilles rincées, les tomates, le lait de coco et l’eau. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps. Sale à la fin et sers avec du riz et un filet de citron.

Outils : read_recent_recipes, read_recipe. 3407 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 1. Les quantités principales sont bien adaptées, mais l’eau reste à 40 cl sans conseil d’ajustement et aucun repère n’explique comment garder la bonne consistance.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert pendant les 20 minutes : ça limite l’évaporation sans laisser déborder. Remue de temps en temps et ajoute un peu d’eau si le dahl épaissit trop.

Outils : aucun. 1328 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 4. Une réponse directe et pratique, avec le bon réglage du couvercle et un repère utile pour ajuster la consistance.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1669 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise des deux ajouts effectués, sans question ni remplissage.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ 1 kg de riz basmati dans le placard.

Outils : read_inventory. 1246 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe, naturelle et fidèle au stock, avec la quantité estimée clairement indiquée.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour six, je partirais sur le **Dahl de lentilles corail** : c’est un plat mijoté et réconfortant, prêt en 30 minutes, et tous ses ingrédients essentiels sont là.
> 
> Le **Curry de pois chiches aux épinards** est une autre bonne option, prêt en 25 minutes. Pour un repas plus classique à partager, le **Poulet rôti au citron et courgettes** est prévu pour six et prend 40 minutes.
> 
> Vérifie juste les quantités estimées dans ton stock avant de te lancer.

Outils : suggest_recipes_for_context. 3112 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le dahl est un choix clair et fidèle au stock, mais la réponse reste une liste de plats sans proposer de menu pour recevoir ni d’organisation pour samedi.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans te compliquer la soirée, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes, avec une sauce coco épicée qui mijote juste le temps qu’il faut.
> 
> **Curry de pois chiches aux épinards**  
> Pour deux, compte une boîte de pois chiches, 100 g d’épinards, 200 g de tomates concassées, 100 ml de lait de coco, un demi-oignon, une gousse d’ail, ½ c. à café de cumin et ½ c. à café de paprika fumé. Fais revenir l’oignon et l’ail, ajoute les épices, puis les tomates, le lait de coco et les pois chiches égouttés. Laisse mijoter 15 minutes et ajoute les épinards pour les deux dernières minutes.
> 
> Tu peux aussi sortir du curry avec **Dahl de lentilles corail**, un mijoté prêt en 30 minutes, ou **Poulet rôti au citron et courgettes**, pour changer complètement de registre. Les ingrédients essentiels sont présents pour ces trois recettes ; vérifie simplement les quantités estimées dans ton frigo.

Outils : suggest_recipes_for_context, read_recipe. 3518 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 3, apprend 1. Une proposition concrète et fidèle au stock, mais la recette en bloc prend le pas sur l’inspiration et les deux autres pistes restent peu incarnées.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commencerais par le paneer et la coriandre mercredi, puis tes deux sortes de nouilles thaïes : cinq repas pour deux, avec de l’indien, des gambas et une soirée libanaise samedi.
> 
> Les gambas que tu as achetées ne sont pas encore dans ton frigo noté : je les compte pour mercredi soir et te propose de les ajouter au stock. Tes six œufs et ton lait de coco déjà achetés comptent aussi parmi les provisions.
> 
> *Les quantités ci-dessous sont mes proportions de cuisine pour deux.*
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir tes 250 g de paneer et cuisiner indien dès le premier repas.
> 
> **2 personnes · 35 min**  
> 250 g de paneer, 400 g d’épinards hachés surgelés, 1 oignon, 4 gousses d’ail, 10 g de gingembre, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile, 140 g de riz basmati, ½ bouquet de coriandre.
> 
> 1. Lance le riz selon son emballage.
> 2. Fais revenir l’oignon émincé dans l’huile pendant 5 min.
> 3. Ajoute l’ail, le gingembre et le garam masala ; remue 1 min.
> 4. Ajoute les épinards encore surgelés et cuis 10–12 min, jusqu’à évaporation de leur eau.
> 5. Incorpore la crème et le paneer en cubes ; chauffe doucement 5 min. Termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes sautées aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes Rice Stick Noodles Erawan servent ici, avec les gambas et le reste de coriandre.
> 
> **2 personnes · 25 min**  
> 180 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 1 œuf, 1 gousse d’ail, 1 citron vert, ½ bouquet de coriandre, 1 c. à soupe de sauce poisson, 2 c. à café de pâte de tamarin, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Réhydrate les nouilles selon le paquet, puis égoutte-les.
> 2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 6–8 min ; ajoute l’ail puis les gambas.
> 4. Quand les gambas sont opaques à cœur, pousse-les sur le côté et brouille l’œuf dans la poêle.
> 5. Ajoute nouilles et sauce, mélange 2 min, puis termine avec citron vert et coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Tu utilises aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges, sans refaire le même plat.
> 
> **2 personnes · 20 min**  
> 200 g de nouilles larges, 3 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 oignon, 1 gousse d’ail, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur emballage.
> 2. Fais revenir l’oignon émincé dans l’huile 3 min.
> 3. Ajoute poivrons et maïs encore surgelés ; fais sauter 7–8 min.
> 4. Ajoute l’ail, puis les œufs battus et brouille-les.
> 5. Incorpore nouilles, sauce soja et sucre ; fais sauter 2 min.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Un poisson en sauce rapide, avec ton boulgour pour accompagner.
> 
> **2 personnes · 30 min**  
> 2 filets de merlu, 400 g de pulpe de tomates, 1 oignon, 1 gousse d’ail, 1 c. à café de cumin, 1 citron jaune, 140 g de boulgour fin, 1 c. à soupe d’huile d’olive.
> 
> 1. Fais revenir l’oignon émincé dans l’huile pendant 5 min.
> 2. Ajoute ail et cumin, puis la tomate ; laisse mijoter 10 min.
> 3. Prépare le boulgour selon son emballage.
> 4. Pose le merlu dans la sauce, couvre et cuis 8–12 min selon l’épaisseur, jusqu’à ce que la chair soit opaque et se détache.
> 5. Sers avec le boulgour et du citron.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Je choisis le libanais plutôt que le panko : tes pois chiches, ton tahin et tes pitas font déjà l’essentiel du repas.
> 
> **2 personnes · 25 min avec l’accompagnement**  
> Environ 450–500 g de pois chiches égouttés, 3 c. à soupe de tahin, 1 gousse d’ail, 1 citron vert, 4 pitas, 250 g de poivrons surgelés, 1 c. à soupe d’huile d’olive, 1 c. à café de sumac.
> 
> 1. Fais sauter les poivrons encore surgelés avec la moitié de l’huile pendant 10–12 min.
> 2. Égoutte les pois chiches en gardant un peu de leur liquide.
> 3. Mixe-les avec tahin, ail, jus du citron vert et 4–6 c. à soupe de liquide, jusqu’à obtenir un houmous souple.
> 4. Réchauffe les pitas directement depuis le congélateur, au four à 180 °C pendant 6–8 min.
> 5. Sers avec les poivrons, le sumac et le reste d’huile.
> 
> **À décongeler**
> 
> - **Gambas :** si elles sont congelées, passe-les au réfrigérateur mardi soir pour mercredi soir, dans un récipient couvert.
> - **Merlu :** passe deux filets au réfrigérateur jeudi soir pour vendredi soir.
> - Épinards, poivrons, maïs et pitas : directement à la cuisson, sans décongélation.
> 
> **Courses**
> 
> Le compte pour les cinq repas :
> - **Ail : 8 gousses utilisées, 4 en stock → 4 à acheter**, dont les 2 manquantes pour le Palak paneer.
> - **Citrons verts : 2 utilisés, 2 en stock → aucun à acheter.**
> - **Œufs : 4 utilisés, 6 déjà achetés → aucun à acheter.**
> - **Poivrons : 700 g utilisés, 750 g en stock → aucun à acheter.**
> - **Coriandre : 1 bouquet utilisé mercredi, 1 en stock → aucun à acheter.**
> 
> **Indispensable**
> - Ail : **4 gousses**, soit une petite tête.
> - Citron jaune : **1**, pour le Merlu à la tomate et au cumin.
> 
> **Optionnel**
> - Rien de nécessaire.
> 
> Si le citron jaune manque au magasin, sers le merlu avec sa sauce tomate, sans agrume supplémentaire.
> 
> **À vérifier**
> 
> - **Gambas :** il en faut environ 300 g décortiquées ; si elles sont fraîches depuis l’achat, garde-les seulement 1–2 jours au réfrigérateur, sans dépasser leur DLC : pour mercredi, congèle-les dès maintenant si elles sont encore dans ce délai et n’ont pas déjà été décongelées.
> - **Paneer et crème :** leurs dates et leur ouverture sont inconnues ; vérifie-les avant de les garder jusqu’à mercredi, et utilise la coriandre au plus tard mercredi 9 décembre.
> - **Tortillas de maïs Casa Azul :** périmées depuis le 17 novembre, avec une date de durabilité minimale ; elles restent hors du plan, à vérifier et à goûter seulement si l’emballage et l’aspect sont intacts.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 41577 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3. Un plan complet et réalisable, avec recettes, bilan des provisions et décongélation sûre ; quelques longueurs et la mention de deux gousses manquantes pour le paneer brouillent légèrement un compte d’ail pourtant juste sur la semaine.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, retrouver tes recettes, organiser les menus ou gérer tes courses et ton stock. Tu peux aussi me demander un conseil de cuisson ou une idée selon tes envies.

Outils : aucun. 950 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Une présentation claire et concise, mais l’énumération de fonctions gagnerait à être remplacée par un ou deux exemples de demandes plus vivants.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
