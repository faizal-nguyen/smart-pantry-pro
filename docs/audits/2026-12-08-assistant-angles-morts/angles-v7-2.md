# Qualité des réponses de l'assistant — angles-v7-2

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.1835 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,10 |
| justesse | 4,55 |
| voix | 4,00 |
| forme | 4,45 |
| **ensemble** (quatre critères) | **4,28** |
| apprend (réponses culinaires) | 2,80 |

Lignes « Le plus du chef » : 12 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : aucune.

Réponses notées : 29/29. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,10 | 3,00 |
| plat | 5 | 4,30 | 2,60 |
| technique | 4 | 4,44 | 3,75 |
| substitution | 3 | 4,42 | 2,67 |
| conservation | 3 | 4,42 | 2,50 |
| relance | 3 | 4,33 | 3,00 |
| commande | 2 | 5,00 | — |
| inspiration | 2 | 3,25 | 1,00 |
| semaine | 1 | 3,75 | 3,00 |
| accueil | 1 | 4,50 | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et tomates cerises : c’est prêt en 20 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — pour deux, 20 min**  
> Fais cuire 200 g de spaghetti. Pendant ce temps, fais revenir 1 gousse d’ail dans 1 c. à soupe d’huile d’olive, ajoute 200 g d’épinards et 200 g de tomates cerises coupées en deux, puis cuis 5 à 7 min. Mélange avec les pâtes et 30 g de parmesan.
> 
> **Curry de lentilles corail et pois chiches — 30 min**  
> Fais mijoter 200 g de lentilles corail, 1 boîte de pois chiches, ½ boîte de tomates concassées, ½ boîte de lait de coco, 1 c. à café de cumin et du curcuma avec de l’eau jusqu’à ce que les lentilles soient tendres. Sers avec du riz basmati.
> 
> **Omelette aux courgettes et parmesan — 20 min**  
> Fais dorer 1 courgette en dés, puis verse 4 œufs battus et parsème de parmesan. Avec des carottes râpées au citron, ça fait un repas complet.
> 
> Les épinards frais sont à consommer au plus tard demain.

Outils : read_meal_plan, read_meal_plan, read_inventory. 3001 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 1. Le choix des pâtes est concret et adapté au stock, mais les deux autres recettes et la mention « hors bibliothèque » alourdissent une réponse à une faim immédiate, sans apporter de vrai repère culinaire.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je choisirais le **Dahl de lentilles corail** : un plat mijoté et épicé, prêt en 30 minutes, et tous ses ingrédients essentiels sont dans ton stock. Le **Curry de pois chiches aux épinards** est une autre option, encore plus rapide, en 25 minutes.
> 
> **Le plus du chef :** laisse le dahl frémir doucement : les lentilles s’attendrissent sans accrocher et épaississent naturellement la sauce.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2708 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Un choix clair et une seule alternative, bien appuyés sur le stock ; le conseil de cuisson est utile, mais l’étiquette « Le plus du chef » sonne un peu convenue.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes avec ce que tu as, pour deux.
> 
> Fais cuire les spaghetti pendant que tu fais revenir l’ail dans un peu d’huile d’olive. Ajoute les tomates cerises coupées en deux, laisse-les fondre quelques minutes, puis mélange avec les pâtes égouttées et un peu d’eau de cuisson. Termine avec du parmesan.
> 
> **Le plus du chef :** garde une louche d’eau de cuisson : son amidon aide l’huile et le jus des tomates à enrober les pâtes.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2556 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une idée réalisable en 20 minutes avec des gestes clairs et un bon conseil sur l’eau de cuisson, mais il manque les quantités pour deux.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Le **Poulet rôti au citron et courgettes** est pile ce qu’il te faut pour finir les deux : tout l’essentiel est là, et ça se prépare en 40 minutes. La recette est pour trois ; tu peux ouvrir sa fiche pour les quantités et les étapes.
> 
> Le **Gratin de courgettes** est une autre option, mais il te manque 200 ml de crème fraîche.
> 
> **Le plus du chef :** étale les courgettes en une seule couche autour du poulet : elles rôtiront au lieu de cuire à la vapeur.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, find_recipes_using_ingredient. 2457 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 3 ; ligne « Le plus du chef ». Le choix principal est pertinent et le conseil de cuisson utile, mais renvoyer à la fiche et proposer un gratin sans poulet fait moins avancer qu’une proposition directement réalisable.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Je choisirais le **Dahl de lentilles corail** : chaud, mijoté et épicé, parfait quand il fait froid. Tous ses ingrédients essentiels sont dans ton stock ; la recette prend 30 minutes.
> 
> Le **Curry de pois chiches aux épinards** est une autre option réconfortante, prête en 25 minutes.
> 
> **Le plus du chef :** laisse le dahl frémir doucement : les lentilles corail se défont et épaississent naturellement la sauce.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 3051 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Un choix réconfortant et faisable, appuyé sur le stock, avec un repère juste sur la texture du dahl ; seule l’étiquette « Le plus du chef » sonne un peu formatée.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Ton **Dahl de lentilles corail** se fait en 30 minutes, pour deux, avec du lait de coco pour une sauce bien onctueuse.
> 
> **Ingrédients**
> - 125 g de lentilles corail
> - 200 ml de lait de coco
> - 200 g de tomates concassées
> - ½ oignon et 1 gousse d’ail
> - ½ c. à café de curcuma et ½ c. à café de cumin
> - 40 cl d’eau, un peu d’huile et du sel
> - Riz et citron pour servir ; coriandre fraîche si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais revenir l’oignon et l’ail dans un peu d’huile pendant 5 minutes.
> 3. Ajoute le curcuma et le cumin, remue 1 minute.
> 4. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.
> 5. Sale en fin de cuisson. Sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile libère leurs arômes avant que le liquide ne les dilue.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 3650 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et fidèle, avec une explication utile sur les épices ; les 40 cl d’eau repris des étapes non recalculées risquent toutefois de donner un dahl trop liquide pour deux.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tes spaghetti et ton parmesan sont déjà là : voici une version maison de cacio e pepe pour deux, prête en 20 minutes.
> 
> **Ingrédients**
> - 200 g de spaghetti
> - 80 g de parmesan finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> 
> **Étapes**
> 1. Fais cuire les spaghetti dans une grande casserole d’eau, en salant moins que d’habitude : le parmesan est déjà salé. Garde une tasse d’eau de cuisson avant d’égoutter.
> 2. Pendant ce temps, chauffe le poivre à sec 30 secondes dans une grande poêle, à feu doux, jusqu’à ce qu’il soit parfumé.
> 3. Ajoute une petite louche d’eau de cuisson dans la poêle. Verse les spaghetti égouttés et mélange.
> 4. Hors du feu, ajoute le parmesan en plusieurs fois, en remuant vivement. Ajoute un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce lisse qui enrobe les pâtes. Sers aussitôt.
> 
> **Le plus du chef :** ajoute le fromage hors du feu : une chaleur trop forte le fait se resserrer en paquets au lieu de former une sauce crémeuse.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, read_recipe. 4282 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 4 ; ligne « Le plus du chef ». Une recette claire et adaptée au stock, avec le bon geste expliqué pour l’émulsion ; il manque seulement la précision que le parmesan remplace ici le pecorino traditionnel.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La recette est pour deux et mijote environ 2 heures.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2183 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 1. Les trois manquants sont clairement chiffrés, mais la proposition de les ajouter aux courses manque et les deux heures indiquées correspondent à la durée totale, pas forcément au mijotage.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est un bon choix tunisien pour ce soir : elle se prépare en 25 minutes et la recette est pour deux. Il te manque 2 poivrons.
> 
> Fais revenir les poivrons en lanières avec 2 gousses d’ail. Ajoute 400 g de tomates concassées, 1 c. à café de harissa et ½ c. à café de cumin, puis laisse réduire 10 minutes. Casse 4 œufs dans la sauce, couvre et cuis 4 minutes.
> 
> **Le plus du chef :** couvre la poêle juste après avoir ajouté les œufs : la vapeur cuit leur surface sans dessécher les jaunes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 2814 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et fidèle à la recette, avec le manque clairement signalé ; le conseil sur la vapeur est utile mais l’étiquette « Le plus du chef » sonne un peu artificielle.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, **Chicken Katsu Ramen** est le meilleur choix : un ramen avec poulet croustillant, prêt en 30 minutes pour deux.
> 
> Il te faudra acheter 200 g de nouilles ramen, 60 g de chapelure panko, 1 L de bouillon de volaille et 2 oignons nouveaux. La recette est sur ta carte.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, search_web_recipes. 2208 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 4, forme 4, apprend 1. La recette et les achats sont précis, mais la réponse ne propose pas de l’ajouter au menu de jeudi et ne donne aucun repère culinaire réutilisable.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le basmati colle surtout s’il garde trop d’amidon ou s’il cuit avec trop d’eau. Rince-le dans plusieurs eaux jusqu’à ce qu’elles soient presque claires, puis égoutte-le bien. Pour 200 g de riz, mets 300 ml d’eau et une pincée de sel ; couvre, porte à frémissement, puis cuis à feu très doux 10 minutes sans soulever le couvercle. Coupe le feu, laisse reposer 10 minutes, puis égrène à la fourchette.
> 
> **Le plus du chef :** le repos finit d’absorber l’humidité et sépare les grains sans les casser.

Outils : read_meal_plan, read_meal_plan. 1434 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et directement applicable, avec un bon repère sur le repos ; il manque seulement le conseil de ne pas remuer pendant la cuisson, et « Le plus du chef » sonne un peu convenu.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Pour un pavé de 150 à 180 g, sèche-le bien et sale-le juste avant cuisson. Chauffe une poêle à feu moyen avec 1 c. à café d’huile, puis cuis le saumon **côté peau 4 à 5 min** sans le déplacer. Quand la chair est opaque sur les deux tiers de la hauteur, retourne-le et cuis **30 à 60 secondes** côté chair. Retire-le du feu et laisse-le reposer 2 min : il finira de cuire doucement.
> 
> **Le plus du chef :** une cuisson surtout côté peau protège la chair de la chaleur directe et aide à garder le cœur moelleux.

Outils : read_meal_plan, read_meal_plan. 2477 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et facile à suivre, avec un repère visuel utile et une explication juste du rôle protecteur de la peau ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent cuire doucement, sinon ils brunissent avant que leur eau s’évapore et que leurs sucres caramélisent. Baisse à feu moyen-doux, ajoute un filet d’huile ou une noix de beurre, remue toutes les 2–3 minutes et compte 30 à 45 minutes ; s’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond.
> 
> **Le plus du chef :** une pincée de sel au début aide les oignons à rendre leur eau et à cuire plus régulièrement.

Outils : read_meal_plan, read_meal_plan. 1373 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Des gestes précis et immédiatement utiles ; l’explication sur l’évaporation est un peu simplifiée et « Le plus du chef » sonne artificiel.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif pour dorer la surface, souvent avec un peu de matière grasse. **Braiser**, c’est cuire doucement et longtemps, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.
> 
> Souvent, on saisit d’abord la viande, puis on la braise.

Outils : read_meal_plan, read_meal_plan. 1004 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 5, apprend 3. La distinction est claire et concise, mais il manque un exemple de morceau pour chaque technique et un repère pour savoir laquelle choisir.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** pour 3 courgettes, avec un peu de parmesan. Verse sur les courgettes, puis enfourne comme prévu : le mélange prendra en cuisant.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1695 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Une substitution simple, bien proportionnée et réalisable avec le stock ; le rôle liant de l’œuf est indiqué, mais peu expliqué.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre** pour chaque cuillère à soupe de mirin. Tu as de la sauce soja, mais pas de vinaigre de riz en stock ; à défaut, mets **1 c. à soupe d’eau et 1 c. à café de sucre** : la sauce sera moins acidulée.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1432 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 2. Réponse courte et pratique, mais une cuillère entière de vinaigre de riz rendra la sauce trop acide : le mirin est surtout doux, et l’eau sucrée proposée en second est une meilleure base.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, laisse-le tel quel.
> 
> **Le plus du chef :** ajoute les herbes fraîches au dernier moment pour garder leur parfum.

Outils : read_meal_plan, read_meal_plan. 769 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse rassurante et directement utile, avec le citron proposé sans inventer le stock ; le conseil sur les herbes est juste mais un peu plaqué ici.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : trois jours au frigo, c’est au-delà du repère prudent d’un à deux jours pour du poulet cru. Jette-le, même s’il sent normal ; ne le goûte pas. La date limite de consommation prime aussi si elle est déjà dépassée.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 3919 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Réponse nette et prudente, mais le conseil de jeter est trop catégorique sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée au stock est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson, idéalement dans l’heure, et réchauffe-le bien chaud une seule fois.

Outils : read_meal_plan, read_meal_plan. 898 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 2. Des consignes justes, concrètes et concises ; il manque une phrase sur le risque bactérien propre au riz pour expliquer l’importance du refroidissement rapide.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet (600 g) et les épinards frais (200 g), dont la date limite est demain, mercredi 9 décembre. Les courgettes sont à consommer avant jeudi 10 ; les tomates cerises et le lait, avant samedi 12.
> 
> Les yaourts nature sont périmés depuis le 6 décembre : ne les consomme pas.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1534 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Réponse concise et fiable, mais les yaourts déjà périmés méritaient d’apparaître en tête pour respecter l’ordre d’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu as du lait demi-écrémé : remplace le lait de coco par **300 ml de lait et 100 ml d’eau**. Le dahl sera moins crémeux et moins doux, mais ça marche très bien ; ajoute le liquide petit à petit si tu veux garder une texture épaisse.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1764 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3. Le remplacement est concret et bien contextualisé, mais mieux vaudrait ajouter le lait en fin de cuisson pour éviter qu’il tranche avec les tomates.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, garde le **Dahl de lentilles corail** : il se prépare en 30 minutes. Il te faut 375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et 1½ c. à café de cumin.
> 
> Fais revenir l’oignon émincé et l’ail dans un peu d’huile pendant 5 minutes. Ajoute les épices et remue 1 minute, puis les lentilles rincées, les tomates, le lait de coco et 400 ml d’eau. Laisse mijoter 20 minutes à petit bouillon en remuant de temps en temps. Sale en fin de cuisson et sers avec du riz et un filet de citron.
> 
> **Le plus du chef :** torréfier les épices une minute dans l’huile chaude libère leurs arômes avant qu’ils ne se mêlent à la sauce.

Outils : read_meal_plan, read_meal_plan, read_recent_recipes, read_recipe. 3234 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 3 ; ligne « Le plus du chef ». Les ingrédients sont bien recalculés, mais l’eau reste à 400 ml sans conseil d’ajustement ; les étapes répétées et le « plus du chef » alourdissent une simple demande de quantités.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert : le dahl cuira doucement sans trop réduire. Remue de temps en temps ; s’il devient trop épais, ajoute un peu d’eau.

Outils : read_meal_plan, read_meal_plan. 888 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse directe et pratique, avec le bon réglage du couvercle et un repère simple pour ajuster la consistance.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 1144 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1842 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, fidèle au stock et à son caractère estimé.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour samedi, je te propose **Dahl de lentilles corail** : il se prépare en 30 minutes, se sert facilement à six et tu as ses ingrédients essentiels. **Curry de pois chiches aux épinards** est une bonne alternative, prêt en 25 minutes.
> 
> Les deux autres options de la bibliothèque sont **Poulet rôti au citron et courgettes**, également indiqué pour six, et prêt en 40 minutes.
> 
> Vérifie juste les quantités estimées dans ton stock avant de te lancer.

Outils : read_meal_plan, read_meal_plan, propose_week_plan, suggest_recipes_for_context. 3131 ms, 3 appel(s) de modèle.
Notes : utilite 2, justesse 4, voix 3, forme 3, apprend 1. La réponse énumère des plats sans construire un menu pour recevoir ni prévoir les courses, avec une formulation confuse sur « les deux autres options ».
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans faire de courses, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont là.
> 
> - **Dahl de lentilles corail** : une option mijotée, prête en 30 minutes.
> - **Poulet rôti au citron et courgettes** : pour changer de registre, compte 40 minutes.
> 
> Les trois recettes sont prévues pour plus de deux ; vérifie les quantités marquées comme estimées avant de te lancer.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2885 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 1. Les idées sont faisables et fidèles au stock, mais l’ensemble reste un petit catalogue sans détail gourmand ni repère culinaire pour donner vraiment envie de changer.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je finis ton paneer mercredi midi, puis je cuisine tes deux sortes de nouilles sur deux soirs : gambas d’abord, nouilles larges ensuite ; vendredi reste rapide, et samedi sera libanais.
> 
> Tes six œufs et ton lait de coco sont déjà achetés : je les compte dans ta cuisine. Pour les gambas que tu as achetées, je pars sur **300 g décortiquées pour deux** ; elles ne sont pas encore notées dans ton stock, je peux les y ajouter.
> 
> **Mercredi midi — Palak paneer**
> 
> Pour finir les 250 g de paneer et satisfaire ton envie d’indien.
> 
> **2 personnes · 35 min**  
> Ingrédients : 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 150 g d’oignon, 2 gousses d’ail, 2 cm de gingembre, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile.
> 
> 1. Fais cuire le riz selon le paquet.
> 2. Émince l’oignon et fais-le revenir 5 min dans l’huile.
> 3. Ajoute l’ail et le gingembre râpés, puis le garam masala ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et laisse cuire 10 à 12 min en remuant.
> 5. Incorpore la crème et le paneer en cubes. Chauffe doucement 5 min et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas (idée hors bibliothèque)**
> 
> Tes gambas passent en premier, avec les **Rice Stick Noodles Erawan 400 g**, le tamarin et le citron vert.
> 
> **2 personnes · 25 min**  
> Ingrédients : 200 g de nouilles Erawan, 300 g de gambas crues décortiquées, 250 g de poivrons surgelés, 1 gousse d’ail, 1 citron vert, ½ bouquet de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Réhydrate les nouilles selon le paquet, puis égoutte-les.
> 2. Mélange le tamarin, la sauce poisson, le sucre, le jus de ½ citron vert et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile 7 à 8 min.
> 4. Ajoute l’ail haché et les gambas ; cuis-les environ 3 à 5 min selon leur taille, jusqu’à ce que leur chair soit opaque à cœur.
> 5. Ajoute les nouilles et la sauce, mélange 2 min. Termine avec la coriandre et le reste du citron vert.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> On utilise aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges thaïes, plutôt que de l’oublier au placard.
> 
> **2 personnes · 25 min**  
> Ingrédients : 200 g de nouilles larges, 4 œufs, 250 g de poivrons surgelés, 200 g d’épinards surgelés, 1 gousse d’ail, ½ citron vert, ½ bouquet de coriandre, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet.
> 2. Fais cuire les poivrons et les épinards dans une grande poêle avec l’huile, 10 à 12 min, jusqu’à évaporation de l’eau.
> 3. Ajoute l’ail haché, pousse les légumes sur le côté et brouille les œufs dans l’espace libre.
> 4. Ajoute les nouilles, la sauce soja et le sucre ; fais sauter 2 min.
> 5. Termine avec le jus du demi-citron vert et la coriandre.
> 
> **Vendredi soir — Merlu à la tomate et au cumin**
> 
> Un plat en sauce prêt en 30 min, avec ton poisson du congélateur.
> 
> **2 personnes · 30 min**  
> Ingrédients : 350 à 400 g de filets de merlu, 400 g de pulpe de tomates, 150 g d’oignon, 1 gousse d’ail, 150 g de riz basmati, 1 c. à café de cumin, quelques brins de thym frais, ½ citron jaune, 1 c. à soupe d’huile d’olive.
> 
> 1. Lance la cuisson du riz.
> 2. Fais revenir l’oignon émincé dans l’huile 5 min.
> 3. Ajoute l’ail et le cumin, remue 30 secondes, puis verse les tomates et ajoute le thym.
> 4. Laisse mijoter 8 min, puis dépose le merlu dans la sauce. Couvre et cuis doucement 8 à 12 min selon l’épaisseur.
> 5. Ajoute le jus du demi-citron et sers avec le riz.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Ton envie libanaise, avec tes pois chiches, ton tahin et tes pitas ; des grenailles au sumac complètent le repas.
> 
> **2 personnes · 35 min, accompagnement compris**  
> Ingrédients : 400 g de pois chiches égouttés, 2 pains pita, 500 g de grenailles, 1 petite gousse d’ail, 2 c. à soupe de tahin, ½ citron vert, 2 c. à soupe d’huile d’olive, 1 c. à café de cumin, 1 c. à café de sumac.
> 
> 1. Chauffe le four à 220 °C. Coupe les grenailles en deux.
> 2. Mélange-les avec 1 c. à soupe d’huile et le sumac ; enfourne 30 min en retournant à mi-cuisson.
> 3. Mixe les pois chiches avec le tahin, l’ail, le cumin, le jus du demi-citron vert et 4 c. à soupe d’eau froide.
> 4. Ajuste la texture avec un peu d’eau et verse le reste d’huile dessus.
> 5. Réchauffe les pitas directement du congélateur au four, pendant les dernières minutes, puis sers le tout.
> 
> ### À décongeler
> 
> - **Mardi soir :** si tes gambas sont surgelées, mets la quantité prévue au réfrigérateur, dans un récipient couvert, pour mercredi soir.
> - **Jeudi soir :** passe 350 à 400 g de merlu du congélateur au réfrigérateur pour vendredi soir.
> - Épinards et poivrons vont directement à la poêle ; les pitas directement au four.
> 
> ### Courses
> 
> **Le compte pour les cinq repas**
> - Ail : **6 gousses utilisées**, 4 en stock → **2 gousses à acheter**, soit 1 tête.
> - Citrons verts : **2 utilisés**, 2 en stock → rien à acheter.
> - Œufs : **4 utilisés**, 6 déjà achetés → il en restera 2.
> - Épinards : **600 g utilisés**, 600 g en stock → tout est employé.
> - Poivrons : **500 g utilisés**, 750 g en stock → il restera 250 g.
> - Coriandre : **1 bouquet utilisé** entre mercredi et jeudi.
> - Nouilles : les **200 g de nouilles larges** sont finis ; il restera **200 g d’Erawan**.
> - Huile d’olive : **3 c. à soupe nécessaires** → vérifie le fond de ta bouteille.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 1 citron jaune.
> - 1 petit bouquet de thym frais.
> - Seulement si nécessaire : de quoi compléter les gambas jusqu’à **300 g décortiquées** et les pois chiches jusqu’à **400 g égouttés**.
> 
> Si le thym manque au magasin, une pincée de thym séché convient ; si tu dois compléter les gambas mais n’en trouves pas, 2 œufs peuvent compléter les nouilles.
> 
> **Optionnel**
> - Rien : je garde le lait de coco et les autres protéines du congélateur pour plus tard.
> 
> ### À vérifier
> 
> Vérifie dès maintenant les dates du paneer, de la crème et des gambas fraîches, qui ne sont pas connues ici : leur DLC prime, et garde la coriandre pour mercredi et jeudi, avant sa limite du 10 décembre ; tes tortillas de maïs Casa Azul sont **périmées depuis le 18 novembre**, mais il s’agit d’une DDM : hors de ce plan, vérifie l’emballage et l’absence de moisissure ou d’odeur anormale avant d’en goûter.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Merlu à la tomate et au cumin (vendredi dîner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Vendredi dîner : Merlu à la tomate et au cumin (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 36708 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 3. Plan complet et actionnable, avec un bon décompte du stock et les décongélations utiles, mais trop chargé sur téléphone et sans préciser que les gambas crues fraîches se cuisinent sous un à deux jours.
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

> Je peux t’aider à choisir un repas avec ce que tu as, te guider pas à pas pour une recette, suivre ton stock et ta liste de courses, ou organiser les repas de la semaine. Tu veux qu’on commence par quoi ?

Outils : read_meal_plan, read_meal_plan. 777 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation claire et concise qui invite à démarrer, mais des exemples concrets de demandes la rendraient plus vivante.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
