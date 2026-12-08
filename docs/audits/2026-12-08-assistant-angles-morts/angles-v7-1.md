# Qualité des réponses de l'assistant — angles-v7-1

Corpus `assistant-quality-v7`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2109 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,21 |
| justesse | 4,55 |
| voix | 3,93 |
| forme | 4,48 |
| **ensemble** (quatre critères) | **4,29** |
| apprend (réponses culinaires) | 2,72 |

Lignes « Le plus du chef » : 11 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Autonomie, sans modèle : 0 réponse(s) sur 0 ont modifié quelque chose sans qu’on le demande (aucune) ; 0 ordre(s) sur 0 sont restés sans action.
Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : plat.04.

Réponses notées : 29/29. Faits inventés : 0. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,30 | 2,60 |
| plat | 5 | 4,25 | 2,40 |
| technique | 4 | 4,44 | 3,50 |
| substitution | 3 | 4,33 | 3,00 |
| conservation | 3 | 4,25 | 3,00 |
| relance | 3 | 4,00 | 3,00 |
| commande | 2 | 5,00 | — |
| inspiration | 2 | 3,75 | 1,00 |
| semaine | 1 | 4,25 | 3,00 |
| accueil | 1 | 4,50 | — |

## Réponses

### repas.01 — J’ai faim, qu’est-ce que je peux manger là tout de suite ?

> Je ferais des spaghetti aux épinards et tomates cerises : c’est prêt en 20 minutes et ça utilise les épinards à manger bientôt.
> 
> Idées chef hors bibliothèque
> 
> **Spaghetti aux épinards, tomates cerises et parmesan — pour deux, 20 min**  
> Il te faut 200 g de spaghetti, 200 g d’épinards frais, 200 g de tomates cerises, 1 gousse d’ail, 2 c. à soupe d’huile d’olive et 30 g de parmesan.  
> 1. Fais cuire les spaghetti dans de l’eau bouillante salée.  
> 2. Pendant ce temps, fais revenir l’ail haché dans l’huile, ajoute les tomates coupées en deux, puis les épinards ; cuis jusqu’à ce qu’ils tombent.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Curry express de pois chiches — 25 min**  
> Fais mijoter une boîte de pois chiches égouttés avec ½ boîte de tomates concassées, ½ boîte de lait de coco, 1 c. à café de cumin et une pincée de curcuma ; sers avec du riz basmati.
> 
> **Omelette aux courgettes et parmesan — 20 min**  
> Fais dorer 1 courgette en dés, verse 4 œufs battus et parsème de parmesan ; accompagne de tomates cerises assaisonnées d’huile d’olive.
> 
> Les épinards frais et les blancs de poulet sont à consommer au plus tard demain. **Le plus du chef :** garde une louche d’eau de cuisson des pâtes : son amidon aide la sauce à bien les enrober.

Outils : read_meal_plan, read_meal_plan, read_inventory. 3350 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3, apprend 4 ; ligne « Le plus du chef ». Un choix de pâtes bien guidé et un conseil utile sur l’amidon, mais trois propositions et l’étiquette « hors bibliothèque » alourdissent une réponse à une faim immédiate.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Curry de pois chiches aux épinards** : il est prêt avec ce que tu as et se fait en 25 minutes, pour deux. Le **Dahl de lentilles corail** est une bonne alternative si tu as envie d’un plat mijoté, en 30 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2739 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 1. Un choix clair, rapide et appuyé sur le stock, avec une seule alternative pertinente, mais aucun repère culinaire à retenir.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Les **Spaghetti aux tomates cerises et à l’ail** sont le meilleur choix : ils sont prêts en 20 minutes et tu as les ingrédients pour deux.
> 
> Fais cuire les spaghetti dans l’eau bouillante salée. Pendant ce temps, fais revenir 1 gousse d’ail hachée dans 1 c. à soupe d’huile d’olive, ajoute 250 g de tomates cerises coupées en deux et cuis-les 8 à 10 minutes. Mélange avec les pâtes égouttées et un peu d’eau de cuisson.
> 
> **Le plus du chef :** garde une petite louche d’eau de cuisson : son amidon aide l’huile et le jus des tomates à enrober les pâtes.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 2306 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une idée réalisable en 20 minutes, avec des gestes précis et une bonne explication de l’eau de cuisson ; il manque seulement la quantité de spaghetti pour deux.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je te propose **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et tout le nécessaire est là pour le préparer pour deux. Compte 13 minutes de préparation et 27 minutes de cuisson.
> 
> Fais mariner 10 minutes 350 g de blancs de poulet avec le jus de ½ citron, 2 gousses d’ail hachées, ¾ c. à café de paprika fumé et 1 c. à soupe d’huile d’olive. Coupe les courgettes en demi-lunes, dispose-les avec le poulet sur une plaque, puis enfourne 25 minutes à 200 °C en retournant à mi-cuisson.
> 
> **Le plus du chef :** coupe les courgettes en morceaux de taille régulière pour qu’elles rôtissent uniformément.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, read_recipe. 3326 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition adaptée et directement réalisable, mais il manque la quantité de courgettes pour deux et le conseil sur la découpe reste assez élémentaire.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** me tente le plus ce soir : il mijote en 30 minutes, et tous ses ingrédients essentiels sont dans ton stock. Le **Curry de pois chiches aux épinards** est une autre option réconfortante, prêt en 25 minutes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2941 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Le choix du dahl est pertinent, clair et fidèle au stock, mais la réponse ne donne aucun repère culinaire à retenir.
Attendu : Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.

### plat.01 — Comment je fais mon dahl de lentilles corail ?

> Ton **Dahl de lentilles corail** se fait en 30 minutes, avec du lait de coco pour une sauce douce et épicée. Voici les quantités pour deux.
> 
> 1. Émince ½ oignon et 1 gousse d’ail. Fais-les revenir 5 minutes dans un peu d’huile.
> 2. Ajoute ½ c. à café de curcuma et ½ c. à café de cumin ; remue 1 minute.
> 3. Rince 125 g de lentilles corail, puis ajoute-les avec 200 g de tomates concassées, 200 ml de lait de coco et 40 cl d’eau.
> 4. Laisse mijoter à petit bouillon 20 minutes en remuant de temps en temps. Sale en fin de cuisson.
> 5. Sers avec du riz et un filet de citron ; ajoute de la coriandre fraîche si tu en as.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils ne parfument toute la sauce.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 2659 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et directement utilisable, avec un bon conseil sur les épices, mais les 40 cl d’eau des étapes non redimensionnées auraient mérité d’être ajustés pour deux portions.
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> La cacio e pepe est parfaite avec tes spaghetti et ton parmesan : voici une version maison pour deux, prête en 20 minutes.
> 
> **Cacio e pepe — pour deux**
> - 200 g de spaghetti
> - 80 g de parmesan finement râpé
> - 1 c. à café de poivre noir fraîchement moulu
> 
> 1. Fais cuire les spaghetti dans une casserole d’eau bouillante peu salée, jusqu’à ce qu’ils soient juste al dente. Garde une grande tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, fais chauffer le poivre à sec 30 secondes dans une grande poêle, à feu doux, puis ajoute une petite louche d’eau de cuisson.
> 3. Hors du feu, mélange le parmesan avec 3 c. à soupe d’eau de cuisson tiède pour former une pâte lisse.
> 4. Ajoute les spaghetti dans la poêle et mélange. Laisse tiédir une trentaine de secondes, puis incorpore la pâte de parmesan en remuant vivement. Ajoute un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce crémeuse qui enrobe les pâtes.
> 
> **Le plus du chef :** le parmesan fait des paquets si la poêle est trop chaude ; l’eau de cuisson amidonnée et un mélange hors du feu donnent une sauce lisse.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_inventory, search_web_recipes. 3860 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 5, forme 5, apprend 4 ; ligne « Le plus du chef ». Recette claire et adaptée au stock, avec le bon geste pour éviter les paquets ; il manque seulement de préciser que le parmesan remplace ici le pecorino traditionnel.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta recette de **Blanquette de veau**, il manque 1 kg de tendron de veau, 250 g de champignons de Paris et 200 ml de crème fraîche. La fiche est prévue pour six personnes.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2603 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La réponse donne clairement les trois ingrédients manquants avec les quantités pour six personnes, mais ne propose pas de les ajouter aux courses.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : un plat tunisien en sauce, prêt en 25 minutes pour deux. Il te manque 2 poivrons.
> 
> Idées chef hors bibliothèque
> 
> **Chakchouka tunisienne**  
> Fais mijoter des tomates avec oignon, ail, harissa et cumin, puis casse des œufs dans la sauce et couvre jusqu’à ce qu’ils prennent. Sers avec du pain.
> 
> **Lablabi**  
> Réchauffe des pois chiches dans un bouillon parfumé au cumin, à l’ail et à la harissa, puis verse sur du pain en morceaux. Ajoute un œuf poché si tu en as envie.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, search_web_recipes. 4511 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 2. Le choix de l’ojja et les poivrons manquants sont justes, mais les deux idées supplémentaires dispersent la réponse au lieu de donner une marche à suivre pour l’ojja ou une adaptation claire.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, le **Chicken Katsu Ramen** est le meilleur choix : un ramen au poulet croustillant, prêt en 30 minutes et pour deux. Il te manque 200 g de nouilles ramen, 60 g de chapelure panko, 1 L de bouillon de volaille et 2 oignons nouveaux.
> 
> Je n’ai pas trouvé de recette externe vérifiée à te proposer. Tu veux que je mette le Chicken Katsu Ramen au menu de jeudi ?

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context, search_web_recipes. 2804 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 1. La recette et les achats sont précis, avec une proposition claire pour jeudi, mais la mention de la recherche externe est inutile et aucun repère culinaire n’est transmis.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le basmati colle surtout quand il garde trop d’amidon ou qu’il cuit dans trop d’eau. Rince-le 3 à 4 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 200 g de riz, mets 300 ml d’eau et une pincée de sel ; couvre, porte à ébullition, puis cuis à feu très doux 10 à 12 minutes sans soulever le couvercle. Coupe le feu et laisse reposer 10 minutes avant d’égrainer à la fourchette.
> 
> **Le plus du chef :** ne remue pas le riz pendant la cuisson : les grains libèrent alors davantage d’amidon et s’agglutinent.

Outils : read_meal_plan, read_meal_plan. 1721 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et directement applicable, avec une explication utile sur l’amidon ; seule l’étiquette « Le plus du chef » sonne un peu artificielle.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis chauffe une poêle à feu moyen avec 1 c. à café d’huile. Pose-le côté peau dessous et cuis 4 à 5 min sans le déplacer ; retourne-le et cuis encore 1 à 2 min. Retire-le dès que le centre est encore légèrement nacré, puis laisse-le reposer 2 min : la chaleur finit doucement la cuisson.
> 
> **Le plus du chef :** cuire surtout côté peau protège la chair et permet de mieux contrôler la cuisson.

Outils : read_meal_plan, read_meal_plan. 1262 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et facile à suivre, avec des repères de cuisson et une explication utile du rôle de la peau et du repos ; seul « Le plus du chef » sonne un peu convenu.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : les oignons doivent cuire doucement, pas saisir. Baisse à feu moyen-doux, ajoute un filet d’huile ou une noix de beurre, sale légèrement et remue toutes les 2–3 minutes. S’ils accrochent, ajoute 1 c. à soupe d’eau et gratte le fond ; recommence au besoin. Compte 30 à 45 minutes pour une vraie caramélisation.
> 
> **Le plus du chef :** une poêle trop pleine fait surtout étuver les oignons ; mieux vaut une grande poêle et une couche pas trop épaisse.

Outils : read_meal_plan, read_meal_plan. 1532 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Des gestes précis et efficaces pour corriger la cuisson, mais le conseil sur la poêle pleine explique moins bien le problème que le rôle de l’eau et d’une chaleur douce.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire rapidement à feu vif pour dorer la surface : quelques minutes, sans couvrir. **Braiser**, c’est faire dorer puis cuire longtemps à feu doux, à couvert, avec un peu de liquide ; la viande devient tendre et s’imprègne de la sauce.
> 
> **Le plus du chef :** pour braiser, garde le liquide à mi-hauteur de la viande : assez pour créer de la vapeur, pas au point de la faire bouillir.

Outils : read_meal_plan, read_meal_plan. 1084 ms, 1 appel(s) de modèle.
Notes : utilite 3, justesse 4, voix 3, forme 4, apprend 3 ; ligne « Le plus du chef ». Les définitions sont claires, mais il manque les morceaux adaptés à chaque méthode ; le niveau de liquide distingue surtout le braisage de l’immersion, ce n’est pas lui qui empêche l’ébullition.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait et 1 œuf battu** pour 3 courgettes, puis ajoute du parmesan. Verse sur les courgettes et enfourne comme prévu : le mélange prendra en cuisant. **Le plus du chef :** sale légèrement les courgettes et laisse-les dégorger 10 minutes, puis éponge-les pour éviter un gratin trop aqueux.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1799 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une substitution précise et réalisable avec le stock, assortie d’un repère utile sur l’eau des courgettes, même si dix minutes de dégorgement restent moins efficaces qu’une précuisson.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Pour ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour 1 c. à soupe de mirin**. À défaut, un vinaigre doux fonctionne aussi ; goûte avant d’en rajouter, car il est souvent plus acide.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1843 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 3. Réponse claire et directement utilisable, mais une cuillère à soupe entière de vinaigre risque de rendre la sauce trop acide : mieux vaudrait le diluer avec de l’eau.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, laisse-le tel quel. **Le plus du chef :** ajoute les herbes fraîches au dernier moment pour garder leur parfum.

Outils : read_meal_plan, read_meal_plan. 964 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Réponse rassurante et directement utile ; le conseil juste sur les herbes reste un peu plaqué puisque la personne n’en a plus.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non : après trois jours au frigo, ne cuisine pas ce poulet cru. La volaille crue se garde seulement un à deux jours au frais ; jette-le, même s’il sent normal.

Outils : read_meal_plan, read_meal_plan, read_inventory, suggest_recipes_for_context. 1798 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 3, voix 4, forme 5, apprend 3. Réponse nette et concise qui rappelle utilement que l’odeur ne suffit pas, mais le conseil de jeter est trop catégorique sans distinguer un emballage ouvert d’un emballage intact dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson, idéalement dans l’heure, et réchauffe-le bien chaud une seule fois.

Outils : read_meal_plan, read_meal_plan. 728 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et sûre, mais une brève explication du risque bactérien propre au riz rendrait les conseils plus instructifs.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, mercredi 9 décembre. Les courgettes sont à finir avant jeudi 10 ; les tomates cerises et le lait, avant samedi 12.
> 
> Les yaourts nature sont périmés depuis le 6 décembre : ne les consomme pas.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1493 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4. Réponse claire et sûre, mais les yaourts déjà périmés méritaient d’être signalés en premier pour respecter l’ordre d’urgence.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux garder la recette telle quelle. Si tu n’en avais vraiment pas, remplace les 400 ml par 300 ml de lait demi-écrémé et 100 ml d’eau : le dahl sera moins crémeux, mais restera bon.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1548 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 2, forme 5, apprend 3. Le remplacement est concret et concis, mais « vraiment pas » sonne peu à l’écoute et le lait devrait être ajouté en fin de cuisson pour limiter le risque qu’il tranche avec les tomates.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, multiplie les quantités par 1,5 : **375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et 1½ c. à café de cumin**. Garde la même méthode et ajoute l’eau petit à petit jusqu’à obtenir la consistance voulue.

Outils : read_meal_plan, read_meal_plan, search_recipes, read_recipe. 2391 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 3, apprend 2. Les quantités sont bien recalculées, mais une liste serait plus lisible et le repère de 60 cl d’eau serait plus pratique qu’un ajout sans quantité indicative.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle entrouvert : le dahl cuira doucement sans trop réduire. Remue de temps en temps ; s’il devient trop épais, ajoute un peu d’eau.

Outils : read_meal_plan, read_meal_plan. 973 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 4. Réponse directe et bien dosée, avec un repère utile sur l’évaporation et le bon geste si le dahl épaissit trop.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : read_meal_plan, read_meal_plan, add_shopping_items ; **exécuté sans confirmation : add_shopping_items**. 1154 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise, fidèle à l’ajout effectué, sans question inutile.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_meal_plan, read_meal_plan, read_inventory. 1226 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, fidèle au stock et à son caractère estimé.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Pour samedi, je te propose **Poulet rôti au citron et courgettes** : c’est un plat convivial pour six, et tous ses ingrédients essentiels sont déjà dans ton stock.
> 
> **Dahl de lentilles corail** est une option plus rapide, prêt en 30 minutes, lui aussi disponible pour six. **Curry de pois chiches aux épinards** se prépare en 25 minutes si tu préfères un plat végétarien.
> 
> Vérifie juste les quantités estimées avant de te lancer.

Outils : read_meal_plan, read_meal_plan, propose_week_plan, suggest_recipes_for_context. 3239 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Les propositions sont fiables et concises, mais restent une liste de plats sans menu d’accueil cohérent, organisation en amont ni achats à prévoir.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans faire de courses, pars sur le **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton stock.
> 
> Le **Dahl de lentilles corail** est une autre option mijotée, et le **Poulet rôti au citron et courgettes** change complètement de registre. Les quantités estimées sont à vérifier avant de te lancer.

Outils : read_meal_plan, read_meal_plan, suggest_recipes_for_context. 2569 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. La recommandation est fiable et concise, mais les deux plats indiens proches et la simple énumération inspirent peu, sans apporter de repère culinaire réutilisable.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je finis ton paneer dès mercredi midi, puis je fais passer tes deux sortes de nouilles avant le merlu croustillant au panko et un samedi libanais : tes envies tiennent dans les cinq repas, pour deux adultes.
> 
> **Mercredi midi — Palak paneer**
> 
> L’indien arrive en premier pour finir les 250 g de paneer et profiter de ta coriandre fraîche.
> 
> **Pour 2 · 35 min**  
> 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 150 g d’oignon, 2 gousses d’ail, 1 morceau de gingembre de 2 cm, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile, ½ bouquet de coriandre.
> 
> 1. Fais cuire le riz selon son paquet.
> 2. Émince l’oignon et fais-le revenir dans l’huile pendant 7 min.
> 3. Ajoute l’ail et le gingembre râpés, puis le garam masala ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et laisse cuire 10 à 12 min, jusqu’à évaporation de l’eau.
> 5. Incorpore la crème et le paneer en cubes ; chauffe doucement 5 min. Termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> Tes **Rice Stick Noodles Erawan 400 g** servent ici, avec les gambas que tu as achetées et le reste de coriandre.
> 
> **Pour 2 · 25 min**  
> 200 g de nouilles Erawan, 300 g de gambas crues décortiquées, 250 g de poivrons surgelés, 1 gousse d’ail, 1 citron vert, ½ bouquet de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet, en les gardant légèrement fermes.
> 2. Mélange le tamarin, la sauce poisson, le sucre et 3 c. à soupe d’eau.
> 3. Fais sauter les poivrons dans l’huile pendant 7 à 8 min.
> 4. Ajoute l’ail haché puis les gambas ; cuis environ 3 à 5 min selon leur taille, jusqu’à ce qu’elles soient opaques à cœur.
> 5. Ajoute les nouilles et la sauce, mélange 1 à 2 min. Termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et légumes (idée hors bibliothèque)**
> 
> Ton paquet **เส้นใหญ่ 200 g**, des nouilles de riz larges thaïes, passe entièrement dans ce dîner rapide ; les œufs déjà achetés complètent le plat.
> 
> **Pour 2 · 20 min**  
> 200 g de nouilles larges, 3 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 gousse d’ail, 1 morceau de gingembre de 2 cm, 2 c. à soupe de sauce soja, ½ c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon le paquet et égoutte-les bien.
> 2. Fais sauter les poivrons et le maïs dans l’huile pendant 8 min.
> 3. Ajoute l’ail et le gingembre hachés ; remue 30 secondes.
> 4. Pousse les légumes sur le côté, verse les œufs battus et brouille-les.
> 5. Ajoute les nouilles, la sauce soja et le sucre. Fais sauter 2 min.
> 
> Il restera **200 g de nouilles Erawan** pour une autre semaine.
> 
> **Vendredi soir — Merlu croustillant au panko et grenailles (idée hors bibliothèque)**
> 
> Le merlu du congélateur répond à ton envie de panko, avec tes 500 g de grenailles en accompagnement.
> 
> **Pour 2 · 40 min**  
> 2 filets de merlu, soit environ 300 à 350 g, 500 g de grenailles, 1 œuf, 2 c. à soupe de farine, 60 g de chapelure panko, ½ citron vert, 1 c. à café de paprika fumé, 2 c. à soupe d’huile.
> 
> 1. Chauffe le four à **210 °C**. Coupe les grenailles en deux, mélange-les avec 1 c. à soupe d’huile et le paprika.
> 2. Enfourne-les pour 35 min, en les retournant à mi-cuisson.
> 3. Éponge le poisson. Passe-le dans la farine, l’œuf battu puis le panko.
> 4. Dépose-le sur une plaque légèrement huilée, arrose avec le reste d’huile et enfourne pour les 12 à 15 dernières minutes : la chair doit être opaque et se détacher facilement.
> 5. Sers avec les grenailles et le demi-citron vert.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Je garde ce repas libanais de ta bibliothèque : pois chiches, tahin et pitas sont déjà chez toi. Un peu de boulgour en fait un dîner plus consistant.
> 
> **Pour 2 · 20 min**  
> 400 g de pois chiches égouttés, 2 pains pita, 100 g de boulgour fin, 2 c. à soupe de tahin, 1 gousse d’ail, ½ citron vert, 2 c. à soupe d’huile d’olive, ½ c. à café de cumin, 1 c. à café de sumac.
> 
> 1. Fais gonfler le boulgour selon son paquet, puis égraine-le.
> 2. Mixe les pois chiches avec le tahin, l’ail, le jus du demi-citron, le cumin et 1 c. à soupe d’huile.
> 3. Ajoute progressivement 3 à 5 c. à soupe d’eau froide pour obtenir un houmous souple.
> 4. Réchauffe les pitas directement surgelées au grille-pain ou au four.
> 5. Sers avec le boulgour, le sumac et le reste d’huile.
> 
> ### À décongeler
> - **Dès mardi soir**, si tes gambas sont surgelées : passe au réfrigérateur la quantité nécessaire pour mercredi soir, dans un récipient couvert.
> - **Jeudi soir** : passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - Les épinards, poivrons et le maïs cuisent directement surgelés ; même principe pour les pitas au grille-pain.
> 
> ### Courses
> 
> **Le compte des ingrédients partagés**
> - **Ail : 5 gousses utilisées**, 4 en stock → achète 1 tête ; cela couvre aussi l’ail manquant pour le palak paneer.
> - **Citrons verts : 2 utilisés**, 2 en stock → rien à acheter.
> - **Œufs : 4 utilisés**, 6 déjà achetés → rien à acheter.
> - **Poivrons : 500 g utilisés**, 750 g en stock → il restera 250 g.
> - **Coriandre : 1 bouquet utilisé**, entièrement mercredi.
> - **Huile : environ 9 c. à soupe sur la semaine**, dont 2 d’huile d’olive pour le houmous ; vérifie le fond de tes bouteilles.
> 
> **Indispensable**
> - 1 tête d’ail.
> - 60 g de chapelure panko, à prendre en petit paquet. **Si tu n’en trouves pas :** émiette finement une pita bien grillée pour paner le poisson.
> 
> **Optionnel**
> - Rien : pas besoin d’allonger les courses.
> 
> ### À vérifier
> Tes gambas sont bien prévues puisque tu me dis les avoir achetées ; elles ne sont pas encore dans ton stock enregistré, et je peux te proposer de les y ajouter. Vérifie que tu as environ **300 g décortiqués** et, si elles sont fraîches, respecte leur DLC sans attendre mercredi si elle tombe avant ; vérifie aussi celles du paneer et de la crème, dont les dates sont inconnues, utilise la coriandre mercredi avant sa DLC du 10 décembre, et garde hors de ces repas les tortillas **périmées depuis le 18 novembre** : leur date est une DDM, donc vérifie l’emballage et l’absence de moisissure avant de goûter.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_meal_plan, read_meal_plan, read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 38929 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3. Un plan complet, concret et bien compté, avec cinq recettes réalisables et les bonnes décongélations ; la réserve sur les gambas fraîches devrait préciser une cuisson sous un à deux jours, et le dernier paragraphe gagnerait à être aéré.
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

Outils : read_meal_plan, read_meal_plan. 813 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation concise et accueillante qui propose des usages concrets et invite naturellement à commencer, même si elle reste assez générique.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
