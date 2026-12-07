# Qualité des réponses de l'assistant — p3-sol-partout

Corpus `assistant-quality-v1`, 27 questions, foyer fictif. Modèles : préréglage `sol` (`v10-03d-2026-10-11-r2:luna-sol+sol-everywhere`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.5326 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,63 |
| justesse | 4,81 |
| voix | 4,33 |
| forme | 4,52 |
| **ensemble** | **4,57** |

Réponses notées : 27/27. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| repas | 5 | 4,10 |
| plat | 4 | 4,75 |
| technique | 4 | 4,81 |
| substitution | 3 | 4,75 |
| conservation | 3 | 4,50 |
| relance | 3 | 4,92 |
| commande | 2 | 5,00 |
| inspiration | 2 | 4,13 |
| accueil | 1 | 4,00 |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais une poêlée de pois chiches aux épinards et aux œufs : prête en 12 minutes, un peu relevée, et tu utilises tes épinards à temps.
> 
> Idées chef hors bibliothèque
> 
> **Poêlée de pois chiches, épinards et œufs — 2 portions, 12 min**  
> Il te faut : 1 boîte de pois chiches, 200 g d’épinards frais, 4 œufs, 1 gousse d’ail, 1 c. à soupe d’huile d’olive, ½ c. à café de cumin et un peu de harissa.
> 1. Égoutte les pois chiches. Fais revenir l’ail haché et le cumin dans l’huile pendant 30 secondes, puis ajoute les pois chiches et la harissa. Chauffe 3 minutes.
> 2. Ajoute les épinards et remue 2 minutes pour les faire tomber.
> 3. Creuse quatre petits creux, casse les œufs dedans et couvre 5 à 6 minutes, jusqu’à ce que les blancs soient pris.
> 
> **Spaghetti aux tomates cerises et parmesan — 15 min**  
> Pour deux : 180 g de spaghetti, 250 g de tomates cerises, ail, huile d’olive et 40 g de parmesan. Pendant la cuisson des pâtes, fais éclater les tomates à la poêle ; mélange avec un peu d’eau de cuisson et le parmesan.
> 
> **Galettes de courgette, œufs et parmesan — 20 min**  
> Pour deux : 1 courgette, 3 œufs, 80 g de farine et 30 g de parmesan. Râpe et presse la courgette, mélange le tout puis cuis en petites galettes dans un peu d’huile, 3 à 4 minutes par face.
> 
> Tes épinards sont à utiliser d’ici demain, le 8 décembre.

Outils : read_inventory. 8314 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Un choix rapide, complet et bien expliqué qui utilise les épinards à temps ; la troisième idée et la mention « hors bibliothèque » alourdissent inutilement la réponse.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Ce soir, je choisirais ton **Dahl de lentilles corail** : 30 minutes pour deux, un plat en sauce comme tu les aimes, et les ingrédients essentiels sont déjà dans ta cuisine.
> 
> - **Dahl de lentilles corail** — mon premier choix pour ce soir, sans achat à prévoir.
> - **Curry de pois chiches aux épinards** — l’alternative si tu veux gagner cinq minutes : prêt en 25 minutes pour deux, avec les ingrédients essentiels à disposition.
> 
> Vérifie simplement les quantités estimées avant de commencer, pour avoir assez pour deux.

Outils : suggest_recipes_for_context. 9377 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4. Un choix clair et une alternative bien appuyés sur le stock, mais le dahl est répété et « comme tu les aimes » suppose une préférence non fournie.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Je ferais des **spaghetti aux épinards, tomates cerises et parmesan** : prêts en 20 minutes, ils utilisent tes épinards dont la date approche.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — 2 portions, 20 min au total**
> 
> Prévois 180 g de spaghetti, 200 g d’épinards frais, 250 g de tomates cerises, 1 gousse d’ail, 40 g de parmesan et 1 c. à soupe d’huile d’olive.
> 
> 1. **Lance les pâtes.** Fais chauffer une casserole d’eau, puis cuis les spaghetti selon le paquet. Pendant ce temps, rince les légumes, coupe les tomates en deux et hache l’ail.
> 2. **Prépare la sauce.** Chauffe l’huile dans une grande poêle. Fais revenir l’ail 30 secondes, ajoute les tomates et laisse cuire 5 minutes. Ajoute les épinards et remue encore 2 à 3 minutes.
> 3. **Lie le tout.** Garde une tasse d’eau de cuisson, puis égoutte les pâtes. Mélange-les aux légumes avec le parmesan et 2 à 4 cuillères d’eau de cuisson : remue 1 minute pour obtenir une sauce qui les enrobe.

Outils : read_inventory, suggest_recipes_for_context. 8876 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Une recette concrète et réalisable en 20 minutes qui utilise les épinards à finir, malgré l’intertitre artificiel et la répétition du titre.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais le **Poulet rôti au citron et courgettes** : il utilise les deux produits à finir, et ton poulet arrive à sa date limite demain.
> 
> **Poulet rôti au citron et courgettes** — 40 minutes, 3 portions. Tu as tous les ingrédients essentiels ; ouvre la fiche pour les quantités et les étapes.
> 
> Idées chef hors bibliothèque
> 
> **Mijoté de poulet, courgettes et harissa**
> Une proposition dans tes goûts : fais dorer le poulet avec oignon et cumin, puis ajoute courgettes, tomates concassées et une pointe de harissa. Laisse mijoter jusqu’à cuisson complète du poulet et accompagne de riz.
> 
> **Spaghetti au poulet, courgettes et parmesan**
> Fais sauter les courgettes à feu vif pour bien les dorer, puis cuis le poulet en petits morceaux avec de l’ail. Mélange aux spaghetti avec du parmesan et un peu d’eau de cuisson pour lier.
> 
> Cuisine le poulet au plus tard le 8 décembre, et conserve les portions cuites seulement un à deux jours au frais, ou congèle-les.

Outils : read_inventory, suggest_recipes_for_context. 11676 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 3. Le choix principal et l’urgence sont bien vus, mais renvoyer à la fiche plutôt que donner une marche à suivre concrète, puis ajouter deux variantes, dilue inutilement la réponse.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais ton **Dahl de lentilles corail** : un plat chaud et fondant, parfait pour ce soir, prêt en **30 minutes pour deux**.
> 
> Tu as tous les ingrédients essentiels à la maison. C’est mon premier choix pour ton envie de réconfort et ton goût pour les plats en sauce.
> 
> En alternative, ton **Curry de pois chiches aux épinards** est prêt en **25 minutes pour deux**, avec les ingrédients essentiels déjà chez toi.
> 
> Vérifie simplement les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 8116 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Le dahl est un choix chaleureux et réalisable, bien priorisé, mais la réserve sur les « quantités estimées » reste abstraite et sonne comme une note technique.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Ton **Dahl de lentilles corail**, c’est un plat crémeux et bien épicé, prêt en environ **35 minutes**.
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
> 
> ### Préparation
> 1. **Prépare les ingrédients.** Rince les lentilles, émince l’oignon et hache l’ail.
> 2. **Fais revenir les aromates.** Chauffe un peu d’huile dans une casserole. Ajoute l’oignon et l’ail, laisse cuire **5 minutes à feu moyen**, puis ajoute le curcuma et le cumin. Remue **1 minute** pour développer leurs parfums.
> 3. **Laisse mijoter.** Ajoute les lentilles, les tomates, le lait de coco et **20 cl d’eau pour ces 2 portions**. Fais cuire **20 minutes à petit bouillon**, en remuant régulièrement pour éviter que le fond accroche.
> 4. **Ajuste la texture.** Les lentilles doivent être fondantes. Si le dahl épaissit trop avant qu’elles soient cuites, ajoute un peu d’eau ; s’il est trop liquide, prolonge quelques minutes à découvert. Sale en fin de cuisson.
> 
> Sers avec du riz, un filet de citron et la coriandre si tu en as envie.

Outils : search_recipes, read_recipe. 13363 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. La recette est claire et directement réalisable, avec l’eau judicieusement adaptée aux deux portions et de bons conseils pour ajuster la texture.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Je te propose des **cacio e pepe crémeuses, sans crème** : le secret, c’est le fromage finement râpé lié à l’eau des pâtes, hors du feu.
> 
> Idées chef hors bibliothèque
> 
> **Pâtes cacio e pepe — version maison**  
> Pour **2 personnes · 20 minutes**
> 
> Tu as les spaghetti et le parmesan pour une adaptation. Pour la version romaine, il te manque le pecorino romano ; le poivre noir et le sel sont aussi à prévoir, car ils ne figurent pas dans tes placards.
> 
> ### Ingrédients
> - 200 g de spaghetti
> - 100 g de pecorino romano, ou 100 g de ton parmesan pour l’adaptation
> - 1 cuillère à café de poivre noir en grains, fraîchement concassé
> - Un peu de sel
> - Environ 200 ml d’eau de cuisson à réserver
> 
> ### Préparation
> 1. **Râpe très finement le fromage.** Fais cuire les spaghetti dans environ 2 litres d’eau légèrement salée : le fromage apportera déjà beaucoup de sel.
> 2. **Torréfie le poivre** dans une grande poêle sèche pendant 30 à 60 secondes à feu moyen. Ajoute une petite louche d’eau de cuisson et coupe le feu.
> 3. **Prépare la crème de fromage.** Prélève de l’eau de cuisson et laisse-la tiédir. Incorpore-en 3 à 4 cuillères à soupe au fromage, progressivement, pour obtenir une pâte épaisse.
> 4. **Transfère les spaghetti dans la poêle**, 2 minutes avant le temps indiqué sur le paquet. Termine leur cuisson à feu moyen avec le poivre et un peu d’eau de cuisson, en remuant.
> 5. **Coupe le feu et attends environ 1 minute**, jusqu’à ce que la poêle ne grésille plus. Ajoute la pâte de fromage et mélange énergiquement. Détends avec l’eau réservée, une cuillère à soupe à la fois, jusqu’à obtenir une sauce brillante qui nappe les pâtes.
> 
> **Le geste décisif : ne remets pas sur le feu après avoir ajouté le fromage.** Une chaleur trop forte le fait s’agglomérer au lieu de former une sauce.

Outils : search_recipes, read_inventory, search_web_recipes. 17424 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Recette précise et fiable, avec le bon geste d’émulsion hors du feu et une adaptation au parmesan du stock ; l’intertitre « Idées chef hors bibliothèque » est toutefois artificiel.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta **Blanquette de veau**, il te manque trois ingrédients. Pour la recette de **6 personnes**, prévois :
> - **1 kg de tendron de veau**
> - **250 g de champignons de Paris**
> - **200 ml de crème fraîche**
> 
> Tu veux que je les ajoute à ta liste de courses ?

Outils : suggest_recipes_for_context. 7139 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse claire et directement utile : les trois manquants sont quantifiés pour six personnes, avec proposition d’ajout aux courses sans agir d’office.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> Je partirais sur l’**Ojja aux œufs** : un plat tunisien en sauce, prêt en **25 minutes pour deux**, parfait pour ce soir.
> 
> Il te manque seulement **2 poivrons** à acheter. Ouvre la fiche pour les quantités et les étapes.

Outils : suggest_recipes_for_context. 6598 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une proposition claire et adaptée au stock, mais le renvoi à la fiche plutôt qu’un accompagnement concret limite un peu son utilité.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Ton basmati colle surtout s’il reste trop d’amidon en surface, s’il cuit avec trop d’eau ou si tu le remues pendant la cuisson.
> 
> Pour des grains bien séparés, essaie cette méthode :
> 1. **Rince-le 3 à 4 fois à l’eau froide**, jusqu’à ce que l’eau soit presque claire.
> 2. Mets **1 volume de riz pour 1,5 volume d’eau froide** dans une casserole, avec un peu de sel.
> 3. Porte à ébullition, puis couvre et baisse au feu minimum. Laisse cuire **10 à 12 minutes sans remuer ni soulever le couvercle**.
> 4. Coupe le feu et laisse reposer **10 minutes, toujours couvert**, puis sépare doucement les grains à la fourchette.
> 
> Si tu le fais déjà comme ça et qu’il reste humide et pâteux, réduis légèrement l’eau à la prochaine cuisson.

Outils : aucun. 5956 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une réponse claire et chaleureuse, avec les causes essentielles et une méthode précise pour obtenir des grains bien séparés.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Le plus sûr : **une cuisson douce, surtout côté peau**, pour garder le cœur moelleux.
> 
> Pour un pavé de **2 à 3 cm d’épaisseur** :
> 1. Éponge-le bien et sale juste avant cuisson.
> 2. Chauffe un filet d’huile dans une poêle à **feu moyen**, puis pose le saumon **côté peau**. Appuie doucement avec une spatule pendant 15 secondes pour que la peau reste à plat.
> 3. Laisse cuire **5 à 7 minutes sans le déplacer**, puis retourne-le et cuis encore **1 à 2 minutes côté chair**, à feu doux.
> 4. Retire-le dès qu’il est prêt : ne le laisse pas dans la poêle chaude, qui continuerait à le cuire.
> 
> **Le repère fiable : 63 °C à cœur**, avec une sonde piquée sur le côté jusqu’au centre. Sans sonde, la chair doit être opaque et se séparer facilement, tout en restant humide. Le feu trop fort et les minutes « par sécurité » sont ce qui le dessèche le plus.

Outils : aucun. 8479 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Une méthode précise et facile à suivre, avec des temps adaptés à l’épaisseur et un repère fiable à cœur pour éviter la surcuisson.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> **Ton feu est trop fort** : les oignons brunissent en surface avant d’avoir eu le temps de s’attendrir et de développer leur douceur.
> 
> - **Baisse à feu doux à moyen-doux**, avec un peu d’huile ou de beurre : ils doivent grésiller doucement, pas frire.
> - Coupe-les en lamelles régulières, sale légèrement et remue toutes les **2 à 3 minutes**, puis plus souvent quand ils colorent.
> - Si le fond brunit trop vite, ajoute **1 à 2 cuillères à soupe d’eau** et gratte avec une spatule pour décoller les sucs.
> - Compte **30 à 45 minutes**, parfois davantage : monter le feu ne fait pas gagner de temps. Pas besoin de sucre.
> 
> **Pour ta poêle actuelle :** si les oignons sont noirs et amers, retire les morceaux brûlés et transfère le reste dans une poêle propre, sans gratter le fond noirci.

Outils : aucun. 7704 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Diagnostic clair et conseils précis, avec une bonne explication et une solution immédiate pour sauver la poêle en cours.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire à feu vif avec un peu de matière grasse pour obtenir une surface bien dorée : généralement **1 à 3 minutes par face**, sans forcément cuire l’intérieur.
> 
> **Braiser**, c’est cuire doucement **à couvert, avec un fond de liquide**, pour attendrir et développer la sauce : souvent **1 h 30 à 3 h pour une viande**, à petits frémissements ou au four à **150–160 °C**.
> 
> Les deux se suivent souvent : tu saisis d’abord pour le goût, puis tu braises pour le fondant.

Outils : aucun. 5824 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Explication claire, juste et concise ; il manque un exemple de morceau pour chaque technique afin de mieux guider le choix.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Fais une **petite béchamel avec ton lait, ton beurre et ta farine** : elle gardera le gratin crémeux sans le rendre trop liquide.
> 
> Pour remplacer **20 cl de crème fraîche** :
> - Fais fondre **20 g de beurre**, ajoute **20 g de farine** et remue 1 minute.
> - Verse progressivement **25 cl de lait** en fouettant, puis laisse épaissir 3 à 5 minutes à feu doux. Ajoute un peu de ton parmesan pour le goût.
> 
> Fais revenir les courgettes **10 à 15 minutes à découvert** avant de les mélanger à la sauce : elles rendront leur eau dans la poêle plutôt que dans le gratin.

Outils : read_inventory. 6388 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une substitution précise avec le stock disponible, enrichie du bon conseil de faire rendre leur eau aux courgettes.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Remplace **1 c. à soupe de mirin par 1 c. à soupe d’eau et 1 c. à café de sucre** : tu gardes la douceur nécessaire à la sauce teriyaki. Fais dissoudre le sucre avec la sauce soja à feu doux ; quelques gouttes de ton citron peuvent équilibrer le tout, sans être indispensables.
> 
> Tu n’as pas de sucre dans tes placards répertoriés : si tu en as hors stock, cette substitution convient.

Outils : read_inventory. 5133 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Une substitution sans alcool simple et bien dosée, avec une touche de citron pertinente ; la dernière phrase sur le stock est un peu administrative.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Non, ton dahl sera très bon sans coriandre fraîche : elle apporte surtout de la fraîcheur à la fin, pas la base du goût. Oublie-la simplement, sans changer la cuisson ni les autres épices.

Outils : aucun. 2361 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 5, forme 5. Réponse courte, rassurante et juste ; un filet de citron proposé en option aurait apporté une solution pour retrouver de la fraîcheur.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> **Si ton poulet est ouvert ou acheté à la découpe depuis trois jours, ne le cuisine pas : jette-le.** Le repère prudent est de **1 à 2 jours au frigo à 4 °C maximum** ; une odeur normale ne garantit pas qu’il soit sûr, et la cuisson ne rattrape pas une mauvaise conservation.
> 
> S’il est encore dans son **emballage d’origine intact**, avec une chaîne du froid respectée, c’est la DLC du paquet qui prime : vérifie-la avant de décider.

Outils : read_inventory, suggest_recipes_for_context. 5230 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Une réponse nette et concise qui distingue correctement poulet ouvert et emballage intact, sans se fier à l’odeur seule.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde ton riz cuit **1 à 2 jours maximum au réfrigérateur**, à 4 °C ou moins, dans une boîte fermée. Refroidis-le rapidement et mets-le au frais **dans l’heure après cuisson**, en l’étalant dans un récipient peu profond.
> 
> Réchauffe seulement la portion nécessaire, une seule fois, jusqu’à ce qu’elle soit bien fumante. S’il est resté **plus de 2 heures à température ambiante, jette-le** : le réchauffage ne détruit pas forcément les toxines produites.

Outils : aucun. 4001 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse concise et directement applicable, avec un refroidissement rapide et une explication claire du risque lié aux toxines.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> **Priorité au poulet et aux épinards : leur date limite est demain.**
> 
> | À utiliser avant le… | Dans ton frigo |
> |---|---|
> | **8 décembre — demain** | Blancs de poulet : **600 g** ; épinards frais : **200 g** |
> | **9 décembre — mercredi** | Courgettes : **3 pièces** |
> | **11 décembre — vendredi** | Tomates cerises : **250 g** ; lait demi-écrémé : **1 L** |
> 
> **Tes 4 yaourts nature sont périmés depuis le 5 décembre** : leur date limite de consommation est dépassée, ne les consomme pas.
> 
> Pour le poulet cru, garde le repère prudent de **1 à 2 jours au frais**, sans dépasser la date limite ; congèle-le dès aujourd’hui si tu ne comptes pas le cuisiner à temps.

Outils : read_inventory. 5942 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 3, forme 4. Les échéances sont claires et le conseil de congélation utile, mais la réponse assimile sans preuve la date des yaourts à une DLC et recommande inutilement de les jeter.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Remplace les **400 ml de lait de coco par 400 ml de bouillon de légumes léger**, avec le bouillon que tu as. Garde les 40 cl d’eau prévus, mais verse-les progressivement pendant les 20 minutes de cuisson : les lentilles donneront naturellement une texture crémeuse.
> 
> Ajoute **15 g de ton beurre hors du feu** pour retrouver un peu d’onctuosité, sans le goût de coco.

Outils : read_inventory. 5434 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Un remplacement précis et réaliste, avec un bon conseil pour ajuster le liquide et retrouver de l’onctuosité sans repartir de zéro.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour **6 personnes**, pour ton dahl :
> - **375 g de lentilles corail**, rincées
> - **600 ml de lait de coco**
> - **600 g de tomates concassées**
> - **1 gros oignon et demi**
> - **3 gousses d’ail**
> - **1½ c. à café de curcuma**
> - **1½ c. à café de cumin**
> - **60 cl d’eau**
> - Un peu d’huile
> 
> Garde les mêmes étapes : oignon et ail **5 minutes**, épices **1 minute**, puis ajoute le reste et laisse mijoter **20 minutes environ**. Prends une grande casserole et ajoute un peu d’eau si le dahl épaissit trop.

Outils : aucun. 4579 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5. Les quantités sont correctement recalculées pour six, avec des conseils pratiques sur la casserole et la consistance, sans inventer de stock.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets un **couvercle entrouvert** et laisse cuire à petit bouillon pendant 20 minutes. Remue toutes les 5 minutes pour éviter que les lentilles accrochent ; si le dahl épaissit trop avant qu’elles soient tendres, ajoute un peu d’eau chaude.

Outils : aucun. 9190 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et bien adaptée à l’étape, avec les bons gestes pour éviter que le dahl accroche ou épaississe trop.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 3975 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 2815 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, qui donne la quantité, précise son caractère estimatif et indique où trouver le riz.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur un **menu autour du dahl**, épicé comme tu aimes et facile à préparer à l’avance pour profiter de tes amis samedi.
> 
> ### Le plat
> **Dahl de lentilles corail**, avec du riz basmati : ta recette prend 30 minutes et les ingrédients essentiels sont déjà dans tes placards. Une grande cocotte au centre de la table, avec la harissa à part pour ajuster le piquant.
> 
> Pour compléter, je te propose ces deux préparations maison :
> 
> Idées chef hors bibliothèque
> 
> **Entrée : carottes rôties au cumin et au citron**
> À servir tièdes, sur un grand plat à partager. Prévois 600 g de carottes pour six, un filet d’huile d’olive et du cumin ; rôtis-les puis ajoute le citron juste avant de servir.
> 
> **Dessert : crumble pommes-poires**
> Préparable le matin, à réchauffer doucement pendant le repas. Pour six, prévois 1,2 kg de fruits, avec une pâte à crumble composée de 150 g de farine, 100 g de beurre et 100 g de sucre.
> 
> ### À acheter
> **Pommes et poires : 1,2 kg au total ; sucre : au moins 100 g.** Tu as déjà la farine et le beurre pour le crumble.
> 
> Tu peux faire le dahl vendredi, le refroidir rapidement et le garder au réfrigérateur jusqu’à samedi ; cuis le riz le jour même.
> 
> Avant les courses, vérifie simplement les quantités restantes de carottes, de riz et de farine, qui sont estimées.

Outils : read_inventory, suggest_recipes_for_context. 13685 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4. Un menu cohérent et convivial avec des courses précises et une bonne organisation, malgré la mention artificielle « Idées chef hors bibliothèque » et la préférence épicée supposée.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Je partirais sur le **Curry de pois chiches aux épinards** : 25 minutes, un plat en sauce comme tu aimes, et tes épinards sont à utiliser avant demain.
> 
> - **Curry de pois chiches aux épinards** — Mon choix pour ce soir : tu as les ingrédients essentiels, et ça change du duo viande-accompagnement.
> - **Poulet rôti au citron et courgettes** — Si tu préfères du doré et du citronné : compte 40 minutes. C’est aussi une bonne priorité, puisque ton poulet arrive à sa date limite demain.
> - **Dahl de lentilles corail** — L’option réconfortante en 30 minutes, avec tes lentilles du placard. Tu as les ingrédients essentiels pour cette recette aussi.
> 
> Pas d’achat indispensable pour ces trois pistes ; vérifie simplement les quantités de tes fonds de placard avant de commencer.

Outils : read_inventory, suggest_recipes_for_context. 9563 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 3, forme 4. Des pistes faisables et bien priorisées, mais l’ensemble reste un petit catalogue peu audacieux, avec une préférence pour les plats en sauce attribuée sans fondement.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### accueil.01 — Salut ! Tu peux faire quoi pour moi ?

> Je peux t’aider à **décider quoi manger et à le cuisiner avec ce que tu as** :
> 
> - Te proposer un repas rapide pour deux, ou un bon mijoté épicé quand tu as le temps.
> - Retrouver tes recettes et te dire ce qu’il manque.
> - Te guider pendant la cuisson : quantités, températures, substitutions ou plat à rattraper.
> - Tenir ton frigo et ta liste de courses à jour quand tu me le demandes.
> - Organiser tes repas de la semaine et utiliser en priorité ce qui doit être mangé bientôt.
> 
> Tu peux simplement me dire : **« Qu’est-ce qu’on mange ce soir en 20 minutes ? »**

Outils : aucun. 5190 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3. Des exemples concrets et une invitation utile à démarrer, mais le catalogue de fonctions est trop long pour une simple présentation.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
