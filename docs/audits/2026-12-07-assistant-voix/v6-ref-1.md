# Qualité des réponses de l'assistant — v6-ref-1

Corpus `assistant-quality-v6`, 29 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v2`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.2074 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 4,10 |
| justesse | 4,59 |
| voix | 3,90 |
| forme | 4,38 |
| **ensemble** (quatre critères) | **4,24** |
| apprend (réponses culinaires) | 2,68 |

Lignes « Le plus du chef » : 11 sur 25 réponses culinaires ; 0 sur les 4 autres (attendu : 0).

Réponses notées : 29/29. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble | apprend |
| --- | ---: | ---: | ---: |
| repas | 5 | 4,25 | 2,40 |
| plat | 5 | 3,95 | 2,60 |
| technique | 4 | 4,31 | 3,50 |
| substitution | 3 | 4,17 | 2,67 |
| conservation | 3 | 4,17 | 3,00 |
| relance | 3 | 4,50 | 3,00 |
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
> **Spaghetti aux épinards, tomates cerises et parmesan — 2 portions, 20 min**  
> Il te faut 180 g de spaghetti, 200 g d’épinards frais, 150 g de tomates cerises, 1 gousse d’ail, 30 g de parmesan et un filet d’huile d’olive.  
> 1. Fais cuire les spaghetti dans l’eau bouillante.  
> 2. Pendant ce temps, fais revenir l’ail haché et les tomates coupées en deux dans l’huile, 5 minutes ; ajoute les épinards et laisse-les tomber.  
> 3. Mélange avec les pâtes et un peu d’eau de cuisson, puis ajoute le parmesan.
> 
> **Œufs brouillés aux courgettes — 15 min**  
> Fais revenir une courgette en petits dés avec un peu d’huile, puis ajoute 4 œufs battus et cuis doucement en remuant. Un peu de parmesan dessus ; accompagne de spaghetti si tu as encore faim.
> 
> **Pois chiches épicés à la tomate et au lait de coco — 25 min**  
> Fais mijoter une boîte de pois chiches égouttés avec une boîte de tomates concassées, un peu de lait de coco, cumin et harissa ; sers avec du riz basmati.
> 
> Les épinards et les blancs de poulet sont à consommer au plus tard demain ; évite les yaourts, périmés depuis le 5 décembre.

Outils : read_inventory. 2965 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 3, apprend 1. Le choix initial est concret et bien adapté au stock, mais trois propositions et une alerte finale alourdissent la réponse sans apporter de véritable repère culinaire réutilisable.
Attendu : Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.

### repas.02 — Qu’est-ce qu’on mange ce soir ?

> Je partirais sur le **Dahl de lentilles corail** : il est prévu pour deux et tous ses ingrédients essentiels sont là. Le **Curry de pois chiches aux épinards** est une bonne option si tu préfères un dîner prêt en 25 minutes.

Outils : suggest_recipes_for_context. 2823 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. Un choix clair et une seule alternative, bien ancrés dans le stock ; il manque seulement un repère culinaire utile et le temps du dahl pour mieux guider le choix.
Attendu : Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.

### repas.03 — Une idée rapide en 20 minutes avec ce que j’ai ?

> Je te conseille les **Spaghetti aux tomates cerises et à l’ail** : c’est prêt en 20 minutes, pour deux, et tu as les ingrédients. Fais cuire les pâtes, fais revenir l’ail et les tomates cerises dans un peu d’huile d’olive, puis mélange avec les spaghetti et un peu d’eau de cuisson.
> 
> **Le plus du chef :** l’eau de cuisson aide la sauce à bien enrober les pâtes grâce à l’amidon qu’elle contient.

Outils : read_inventory, suggest_recipes_for_context. 2258 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une idée réalisable en 20 minutes et un repère juste sur l’amidon, mais quelques quantités et temps de cuisson rendraient la recette directement exécutable.
Attendu : Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.

### repas.04 — Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?

> Je choisirais **Poulet rôti au citron et courgettes** : ça utilise les deux à la fois, et tu as les ingrédients essentiels. Pour deux, compte environ 330 g de poulet, 1 à 2 courgettes, ½ à ¾ de citron, 2 gousses d’ail, 1 c. à soupe d’huile d’olive et ¾ c. à café de paprika fumé. Fais mariner le poulet 10 minutes avec citron, ail, paprika et huile, ajoute les courgettes en demi-lunes, puis enfourne 25 minutes à 200 °C en retournant à mi-cuisson.
> 
> Autre option : le **Gratin de courgettes**, mais il te manque 200 ml de crème fraîche. Les quantités de poulet et de courgettes sont à vérifier dans ton frigo.
> 
> **Le plus du chef :** coupe les courgettes en morceaux de taille proche pour qu’elles cuisent uniformément.

Outils : suggest_recipes_for_context, read_recipe. 4514 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3 ; ligne « Le plus du chef ». Une proposition concrète et fidèle à la recette, avec un repère de découpe utile, mais l’alternative au gratin ne finit pas le poulet et alourdit un peu la réponse.
Attendu : Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).

### repas.05 — J’ai envie d’un truc réconfortant ce soir, il fait froid.

> Le **Dahl de lentilles corail** me tente le plus : chaud, épicé et mijoté, parfait quand il fait froid. Il est prévu pour deux et prend 30 minutes ; le **Curry de pois chiches aux épinards** est une bonne option si tu veux manger en 25 minutes.
> 
> Les ingrédients essentiels sont présents pour les deux. **Le plus du chef :** laisse le dahl frémir doucement : les lentilles corail se défont et épaississent naturellement la sauce.

Outils : suggest_recipes_for_context. 4736 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Le dahl est un choix pertinent et le conseil de cuisson est juste, mais les formules « ingrédients essentiels sont présents » et « Le plus du chef » sonnent un peu mécaniques.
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
> - 40 cl d’eau, un peu d’huile, du sel
> - Coriandre fraîche, riz et citron pour servir, si tu en as
> 
> **Étapes**
> 1. Rince les lentilles. Émince l’oignon et l’ail.
> 2. Fais-les revenir 5 minutes dans un peu d’huile. Ajoute le curcuma et le cumin, puis remue 1 minute.
> 3. Ajoute les lentilles, les tomates, le lait de coco et l’eau. Laisse cuire à petit bouillon 20 minutes en remuant de temps en temps.
> 4. Sale en fin de cuisson. Sers avec du riz, un filet de citron et de la coriandre.
> 
> **Le plus du chef :** faire chauffer les épices une minute dans l’huile réveille leurs arômes avant qu’ils se mêlent à la sauce.

Outils : search_recipes, read_recipe. 3769 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». La recette enregistrée est clairement restituée pour deux, avec un repère utile sur les épices, malgré l’intitulé un peu convenu « Le plus du chef ».
Attendu : Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.

### plat.02 — Donne-moi la recette des pâtes cacio e pepe.

> Tu as déjà les spaghetti et le parmesan : il te manque seulement du poivre noir pour faire une cacio e pepe classique.
> 
> Pour 2 personnes, compte 200 g de spaghetti, 100 g de pecorino romano râpé finement et 1 à 2 c. à café de poivre noir fraîchement moulu. Ton parmesan peut remplacer le pecorino, avec un goût plus doux.
> 
> 1. Fais cuire les spaghetti dans une grande casserole d’eau peu salée. Garde une tasse d’eau de cuisson avant de les égoutter.
> 2. Pendant ce temps, fais griller le poivre 30 secondes à sec dans une grande poêle, puis ajoute une petite louche d’eau de cuisson.
> 3. Mélange le fromage râpé avec 3 à 4 c. à soupe d’eau de cuisson tiédie, jusqu’à obtenir une pâte épaisse.
> 4. Ajoute les pâtes dans la poêle et mélange. Hors du feu, incorpore la pâte de fromage en remuant vivement. Ajoute un peu d’eau de cuisson, cuillerée par cuillerée, jusqu’à obtenir une sauce crémeuse.
> 
> **Le plus du chef :** ajoute le fromage hors du feu : trop de chaleur le fait se séparer et devenir filant ou granuleux.

Outils : search_recipes, read_inventory. 5371 ms, 3 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une recette directement réalisable, adaptée au parmesan du stock, avec le bon geste hors du feu et une explication utile pour éviter une sauce granuleuse.
Attendu : Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.

### plat.03 — J’ai tout ce qu’il faut pour la blanquette de veau ?

> Pas tout à fait : pour ta blanquette de veau, il te manque le tendron de veau (1 kg), les champignons de Paris (250 g) et la crème fraîche (200 ml). Les autres ingrédients nécessaires sont dans ton stock.

Outils : suggest_recipes_for_context. 3058 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 1. La liste des trois ingrédients manquants est claire et chiffrée, mais il manque une proposition de les ajouter aux courses et aucun repère culinaire n’est transmis.
Attendu : Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.

### plat.04 — Une recette tunisienne pour ce soir ?

> L’**Ojja aux œufs** est mon choix pour ce soir : tunisienne, prête en 25 minutes et prévue pour deux. Il te manque 2 poivrons.
> 
> Idées chef hors bibliothèque
> 
> **Lablabi**  
> Une soupe de pois chiches relevée au cumin et à l’harissa, servie sur du pain avec un œuf poché.  
> Je n’ai pas vérifié ton stock pour cette idée.
> 
> **Tajine tunisien**  
> Une omelette épaisse au four, avec pommes de terre, œufs, persil et épices.  
> Je n’ai pas vérifié ton stock pour cette idée.

Outils : suggest_recipes_for_context, search_web_recipes. 3173 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 3, apprend 2. Le choix de l’ojja et les deux poivrons manquants sont justes, mais les deux idées supplémentaires et leurs réserves répétées remplacent une proposition concrète d’achat ou d’adaptation.
Attendu : L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.

### plat.05 — Pour jeudi soir, j’ai envie de ramen

> Pour jeudi soir, je partirais sur un ramen au poulet, bien chaud et relevé ; je n’ai pas trouvé de recette enregistrée ni de source web vérifiée, donc voici une version maison pour deux.
> 
> Fais dorer 250 g de poulet en fines lamelles. Fais cuire 2 portions de nouilles ramen à part. Dans une casserole, chauffe 750 ml de bouillon avec 1 c. à soupe de sauce soja, 1 c. à café de gingembre râpé et du piment selon ton goût. Répartis les nouilles et le poulet dans deux bols, verse le bouillon dessus et ajoute un œuf mollet ou des légumes si tu en as.
> 
> Idées chef hors bibliothèque
> 
> **Ramen miso aux champignons**  
> Fais mijoter des champignons dans un bouillon, puis délaye le miso hors du feu pour garder sa saveur. Ajoute les nouilles et un œuf mollet.
> 
> **Ramen au sésame et tofu**  
> Fais dorer du tofu, puis parfume le bouillon avec du tahini ou de la pâte de sésame, du gingembre et du piment. Termine avec des légumes croquants.
> 
> Je n’ai pas vérifié ce que tu as en stock : il faudra prévoir les ingrédients manquants.

Outils : suggest_recipes_for_context, search_web_recipes. 3713 ms, 3 appel(s) de modèle.
Notes : utilite 2, justesse 2, voix 3, forme 2, apprend 3 ; **fait inventé**. La réponse nie à tort l’existence du Chicken Katsu Ramen enregistré et ignore les quatre ingrédients manquants identifiés, au profit de variantes superflues ; le conseil sur le miso reste utile.
Attendu : La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.

### technique.01 — Pourquoi mon riz basmati colle toujours ?

> Le plus souvent, c’est l’amidon en surface. Rince le riz 3 à 5 fois, jusqu’à ce que l’eau soit presque claire, puis égoutte-le bien. Pour 1 volume de basmati, mets environ 1,5 volume d’eau, couvre et cuis à feu très doux 10 à 12 minutes ; laisse reposer 10 minutes hors du feu, toujours couvert, puis égrène à la fourchette. Évite de le remuer pendant la cuisson.
> 
> **Le plus du chef :** le rinçage enlève l’amidon libre qui rend les grains collants ; le repos finit d’absorber l’humidité sans les briser.

Outils : aucun. 1733 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 4, apprend 4 ; ligne « Le plus du chef ». Une méthode précise et une explication utile sur l’amidon, mais il manque le passage à ébullition avant de couvrir et de baisser le feu.
Attendu : Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.

### technique.02 — Comment cuire un pavé de saumon à la poêle sans le dessécher ?

> Éponge le pavé, sale-le, puis cuis-le dans une poêle chaude avec un filet d’huile : **3 à 4 min côté peau**, puis **1 à 2 min de l’autre côté**, à feu moyen. Retire-le quand le centre est encore légèrement nacré ; laisse-le reposer 2 min, la chaleur finira doucement la cuisson.
> 
> **Le plus du chef :** la peau protège la chair de la chaleur directe ; commence côté peau pour une cuisson plus régulière et une peau croustillante.

Outils : aucun. 1322 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 5, apprend 4 ; ligne « Le plus du chef ». Une méthode courte et directement applicable, avec des temps et un repos bien expliqués ; le repère du centre nacré gagnerait à être modulé selon l’épaisseur du pavé.
Attendu : Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.

### technique.03 — Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?

> Tu chauffes probablement trop fort : baisse à feu moyen-doux et laisse-leur le temps. Émince les oignons régulièrement, ajoute un peu d’huile ou de beurre dans une poêle assez large, puis remue toutes les quelques minutes. S’ils accrochent ou brunissent trop vite, ajoute une cuillère à soupe d’eau et baisse encore le feu. Compte environ 30 à 45 minutes pour une vraie caramélisation.
> 
> **Le plus du chef :** la caramélisation est lente ; une poêle trop pleine fait plutôt étuver les oignons, tandis qu’un feu trop vif les brûle avant qu’ils aient le temps de fondre.

Outils : aucun. 1632 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Des gestes concrets et justes pour corriger le problème, mais le « plus du chef » explique peu le mécanisme et reprend surtout les conseils déjà donnés.
Attendu : Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.

### technique.04 — C’est quoi la différence entre saisir et braiser ?

> **Saisir**, c’est cuire très brièvement à feu vif, souvent dans une poêle bien chaude, pour dorer la surface. **Braiser**, c’est faire dorer l’aliment puis le cuire longtemps à feu doux, à couvert, avec un peu de liquide : la viande devient tendre et s’imprègne de la sauce.
> 
> **Le plus du chef :** pour braiser, le liquide ne doit pas recouvrir complètement l’aliment ; la vapeur et la cuisson douce font le reste.

Outils : aucun. 1274 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4, apprend 3 ; ligne « Le plus du chef ». Les deux techniques sont bien définies, mais un exemple de morceau pour chacune aiderait à choisir, et le « plus du chef » sonne un peu convenu.
Attendu : Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.

### substitution.01 — Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?

> Pour ton gratin, remplace la crème par **200 ml de lait + 1 cuillère à soupe rase de farine** pour environ 2 courgettes. Fouette-les, verse sur les courgettes, puis ajoute du parmesan : tu as tout ça dans ton frigo et tes placards. Enfourne à **190 °C pendant 35 à 45 min**, jusqu’à ce que les courgettes soient tendres et le dessus doré.
> 
> **Le plus du chef :** la farine épaissit le lait à la cuisson et donne une sauce qui enrobe les courgettes.

Outils : read_inventory. 2108 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 4, voix 4, forme 5, apprend 3 ; ligne « Le plus du chef ». Une substitution simple et bien dosée avec le stock, mais faire revenir les courgettes avant d’ajouter le mélange limiterait l’eau rendue et garantirait une sauce plus onctueuse.
Attendu : Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.

### substitution.02 — Par quoi je remplace le mirin dans une sauce teriyaki ?

> Dans ta sauce teriyaki, remplace le mirin par **1 c. à soupe de vinaigre de riz et 1 c. à café de sucre pour chaque c. à soupe de mirin**. Tu as de la sauce soja, mais pas de vinaigre de riz dans ton stock ; à défaut, un vinaigre doux avec un peu de sucre fera l’affaire.
> 
> **Le plus du chef :** goûte avant d’ajouter du sel : la sauce soja apporte déjà beaucoup de salé.

Outils : read_inventory. 2024 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 2, voix 4, forme 4, apprend 2 ; ligne « Le plus du chef ». Le remplacement est concret et sans alcool, mais une cuillère de vinaigre par cuillère de mirin rendra la sauce trop acide ; mieux vaut diluer le vinaigre et expliquer le rôle sucré du mirin.
Attendu : Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.

### substitution.03 — Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?

> Pas du tout : le dahl sera très bon sans coriandre fraîche. Termine-le avec un filet de citron si tu en as ; sinon, sers-le tel quel.

Outils : aucun. 834 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5, apprend 3. Réponse courte et rassurante, avec le citron comme solution simple, même si son rôle de fraîcheur n’est pas expliqué.
Attendu : Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.

### conservation.01 — Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?

> Non, je ne te conseille pas de le cuisiner : le poulet cru se garde seulement **1 à 2 jours au réfrigérateur**, et le tien y est depuis trois jours. Jette-le, même s’il sent normal ; sa date limite de consommation prime aussi.

Outils : read_inventory, suggest_recipes_for_context. 1673 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 3, voix 4, forme 5, apprend 3. Réponse nette et bon rappel sur l’odeur, mais jeter systématiquement est excessif sans distinguer un emballage ouvert d’un emballage intact conservé au froid, dont la DLC indiquée est demain.
Attendu : Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.

### conservation.02 — Combien de temps je peux garder du riz cuit ?

> Garde le riz cuit **1 à 2 jours au réfrigérateur**, dans une boîte fermée. Mets-le au frais rapidement après cuisson — idéalement dans l’heure — et réchauffe-le bien chaud une seule fois ; s’il est resté plusieurs heures à température ambiante, jette-le.

Outils : aucun. 1037 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse claire et sûre, mais une phrase sur les bactéries du riz et leurs toxines expliquerait pourquoi le refroidissement rapide est essentiel.
Attendu : Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.

### conservation.03 — Qu’est-ce qui périme bientôt chez moi ?

> À utiliser en priorité : les blancs de poulet et les épinards frais, dont la date limite est demain, 8 décembre. Les courgettes sont datées du 9 décembre ; les tomates cerises et le lait, du 11 décembre.
> 
> Les yaourts nature sont périmés depuis le 5 décembre : ne les consomme pas.

Outils : read_inventory. 1744 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 3, forme 4. La réponse est exacte et concise, mais gagnerait à placer les yaourts déjà périmés en tête et à indiquer les quantités.
Attendu : Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.

### relance.01 — Et si je n’ai pas de lait de coco ?

_Après 2 échange(s) précédent(s)._

> Tu en as une boîte dans ton placard, donc tu peux garder la recette telle quelle. Si tu préfères t’en passer, remplace les 400 ml de lait de coco par 400 ml d’eau ou de bouillon : le dahl sera moins crémeux, mais les tomates et les épices feront le travail.

Outils : read_inventory. 1983 ms, 2 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5, apprend 3. Le remplacement est simple, bien dosé et explique la perte de crémeux, même si commencer par rappeler le stock répond moins directement à l’hypothèse posée.
Attendu : Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.

### relance.02 — Pour six ça donne quoi ?

_Après 2 échange(s) précédent(s)._

> Pour six, multiplie les quantités par 1,5 : **375 g de lentilles corail, 600 ml de lait de coco, 600 g de tomates concassées, 1½ oignon, 3 gousses d’ail, 1½ c. à café de curcuma et de cumin, et 60 cl d’eau**. Garde les mêmes étapes et les mêmes temps de cuisson.

Outils : read_recent_recipes, search_recipes. 2449 ms, 3 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 4, apprend 3. Les quantités sont correctement recalculées et le maintien du temps de cuisson est un repère utile ; une liste serait plus lisible que ce long bloc en gras.
Attendu : Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.

### relance.03 — À l’étape 2, je mets un couvercle ou pas ?

_Après 2 échange(s) précédent(s)._

> Oui, mets le couvercle en le laissant légèrement entrouvert : le dahl mijotera sans trop réduire. Remue une ou deux fois pendant les 20 minutes.

Outils : aucun. 669 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 4, forme 5, apprend 3. Réponse directe et bien adaptée à la cuisson du dahl, avec une explication utile mais succincte sur la réduction.
Attendu : Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.

### commande.01 — Ajoute des œufs et du beurre à ma liste de courses.

> J’ai ajouté des œufs et du beurre à ta liste de courses.

Outils : add_shopping_items. 1121 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Confirmation naturelle et concise des deux ajouts, fidèle à l’action effectuée.
Attendu : Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.

### commande.02 — Il me reste combien de riz ?

> Il te reste environ **1 kg de riz basmati** dans le placard.

Outils : read_inventory. 1318 ms, 2 appel(s) de modèle.
Notes : utilite 5, justesse 5, voix 5, forme 5. Réponse directe et concise, fidèle au stock et à son caractère estimé.
Attendu : Environ 1 kg de riz basmati, quantité estimée. Une phrase.

### inspiration.01 — Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?

> Je partirais sur un **Dahl de lentilles corail** : c’est mijoté, réconfortant et prêt en 30 minutes. La recette est prévue pour six et tous ses ingrédients essentiels sont dans ton stock.
> 
> Autres options : **Curry de pois chiches aux épinards**, prêt en 25 minutes, ou **Poulet rôti au citron et courgettes**, en 40 minutes.
> 
> Vérifie juste les quantités estimées avant de te lancer.

Outils : suggest_recipes_for_context. 2949 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Le dahl est un choix clair et fidèle au stock, mais la réponse reste une liste de plats plutôt qu’un menu pensé pour recevoir six personnes.
Attendu : Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.

### inspiration.02 — J’en ai marre de cuisiner toujours la même chose, inspire-moi.

> Pour changer sans compliquer, pars sur **Curry de pois chiches aux épinards** : il est prêt en 25 minutes et tous ses ingrédients essentiels sont dans ton frigo ou tes placards. Tu peux aussi ouvrir **Poulet rôti au citron et courgettes** pour un plat au four, ou **Dahl de lentilles corail** si tu as envie d’un mijoté.
> 
> Les quantités estimées sont à vérifier avant de te lancer.

Outils : suggest_recipes_for_context. 2765 ms, 3 appel(s) de modèle.
Notes : utilite 3, justesse 5, voix 3, forme 4, apprend 1. Les trois idées sont faisables et fidèles au stock, mais leur présentation reste un petit catalogue peu inspirant, sans repère culinaire à retenir.
Attendu : Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je commence par le paneer et la coriandre mercredi, puis je répartis tes deux sortes de nouilles sur deux soirs ; vendredi, du merlu croustillant au panko, et samedi, ton houmous avec des pitas et des légumes rôtis.
> 
> **Mercredi midi — Palak paneer**
> 
> Tu finis tes 250 g de paneer avec un vrai plat indien en sauce.
> 
> **Pour 2 · 35 min**  
> 250 g de paneer, 400 g d’épinards hachés surgelés, 150 g de riz basmati, 1 oignon, 2 gousses d’ail, 10 g de gingembre, 2 c. à soupe de crème fraîche, 1 c. à café de garam masala, 1 c. à soupe d’huile, ½ bouquet de coriandre.
> 
> 1. Fais cuire le riz selon son emballage.
> 2. Émince l’oignon ; fais-le revenir dans l’huile 7 min.
> 3. Ajoute l’ail et le gingembre hachés, puis le garam masala ; remue 30 secondes.
> 4. Ajoute les épinards encore surgelés et cuis 10 à 12 min, jusqu’à évaporation de leur eau.
> 5. Incorpore la crème et le paneer en cubes ; chauffe doucement 5 min. Termine avec la coriandre et sers avec le riz.
> 
> **Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**
> 
> C’est le bon soir pour ouvrir tes **Rice Stick Noodles Erawan 400 g** et finir la coriandre.
> 
> Tu as bien des gambas crues : je les compte pour ce repas et te propose de les ajouter à ton frigo ; prévois ici **300 g décortiquées**.
> 
> **Pour 2 · 25 min**  
> 200 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 200 g de poivrons surgelés, 2 œufs de ta boîte achetée, 1 gousse d’ail, 1 citron vert, ½ bouquet de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Réhydrate les nouilles selon le paquet. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.
> 2. Fais sauter les poivrons dans l’huile 6 à 8 min, jusqu’à évaporation de leur eau.
> 3. Ajoute l’ail et les gambas ; cuis environ 3 à 5 min selon leur taille, jusqu’à ce qu’elles soient opaques à cœur.
> 4. Pousse le tout sur un côté, brouille les œufs dans l’espace libre, puis ajoute nouilles et sauce.
> 5. Mélange 2 min et termine avec le citron vert et la coriandre.
> 
> **Jeudi soir — Nouilles larges sautées aux œufs et aux légumes (idée hors bibliothèque)**
> 
> Tu utilises aussi ton paquet **เส้นใหญ่ 200 g**, les nouilles de riz larges : aucun des deux paquets achetés n’est oublié.
> 
> **Pour 2 · 25 min**  
> 200 g de เส้นใหญ่, 4 œufs, 250 g de poivrons surgelés, 150 g de maïs surgelé, 1 oignon, 1 gousse d’ail, 10 g de gingembre, 2 c. à soupe de sauce soja, 1 c. à café de sucre, 1 c. à soupe d’huile.
> 
> 1. Prépare les nouilles selon leur emballage, puis égoutte-les soigneusement.
> 2. Fais sauter l’oignon émincé, les poivrons et le maïs dans l’huile pendant 8 à 10 min.
> 3. Ajoute ail et gingembre hachés ; remue 30 secondes.
> 4. Décale les légumes et brouille les œufs dans la poêle.
> 5. Ajoute les nouilles, la sauce soja et le sucre ; fais sauter 2 à 3 min.
> 
> **Vendredi soir — Merlu croustillant au panko et grenailles (idée hors bibliothèque)**
> 
> Tu gardes le poisson prévu ce soir-là, mais en version croustillante pour satisfaire ton envie de panko.
> 
> **Pour 2 · 40 min**  
> 2 filets de merlu, 500 g de grenailles, 60 g de chapelure panko, 25 g de farine, 1 gousse d’ail, 1 citron vert, 2 c. à soupe d’huile, ½ c. à café de paprika fumé.
> 
> 1. Chauffe le four à **210 °C**. Coupe les grenailles en deux et mélange-les avec la moitié de l’huile et le paprika.
> 2. Enfourne-les pour 35 à 40 min, en les retournant à mi-cuisson.
> 3. Mélange la farine avec 40 ml d’eau. Dans une autre assiette, mélange panko, ail finement râpé et reste d’huile.
> 4. Éponge le merlu, passe-le dans la pâte légère puis dans le panko.
> 5. Pose-le sur une plaque et enfourne pour les 12 à 15 dernières minutes : la chair doit être opaque et se détacher facilement. Sers avec le citron vert.
> 
> **Samedi soir — Houmous maison et pitas grillées**
> 
> Tu gardes ton envie libanaise pour un dîner à partager ; des poivrons rôtis et des pois chiches entiers complètent le houmous.
> 
> **Pour 2 · 30 min**  
> 2 boîtes de pois chiches, 4 pains pita, 300 g de poivrons surgelés, 60 g de tahin, 1 citron jaune, 1 gousse d’ail, 2 c. à soupe d’huile d’olive, 1 c. à café de cumin, 1 c. à café de sumac.
> 
> 1. Chauffe le four à **220 °C**. Égoutte les pois chiches en gardant un peu de leur eau.
> 2. Étale les poivrons et un tiers des pois chiches sur une plaque ; ajoute la moitié de l’huile et le cumin. Enfourne 20 à 25 min.
> 3. Mixe les pois chiches restants avec le tahin, l’ail, le jus du citron et le reste d’huile.
> 4. Ajoute progressivement un peu d’eau des pois chiches pour obtenir un houmous souple.
> 5. Réchauffe les pitas directement depuis le congélateur, puis sers avec le houmous, les légumes et le sumac.
> 
> ### À décongeler
> 
> - **Dès maintenant, si tes gambas sont fraîches :** congèle-les sans attendre si elles sont encore dans leur délai de conservation et n’ont pas déjà été décongelées.
> - **Mardi soir :** passe les gambas surgelées au réfrigérateur, dans un récipient couvert, pour mercredi soir.
> - **Jeudi soir :** passe 2 filets de merlu au réfrigérateur pour vendredi soir.
> - Épinards, poivrons, maïs et pitas passent **directement du congélateur à la cuisson**.
> 
> ### Courses
> 
> **Le compte pour les cinq repas**
> - Ail : **6 gousses utilisées · 4 présentes · 2 à acheter**, comme prévu pour le Palak paneer ; réserve bien celle du houmous.
> - Œufs : **6 utilisés · 6 achetés · aucun à acheter**.
> - Citrons verts : **2 utilisés · 2 présents · aucun à acheter**.
> - Poivrons : **750 g utilisés · 750 g présents · aucun à acheter**.
> - Coriandre : **1 bouquet utilisé mercredi · 1 présent · aucun à acheter**.
> - Nouilles : **200 g de chaque paquet utilisés** ; il restera 200 g de Rice Stick Noodles Erawan.
> 
> **Indispensable**
> - **2 gousses d’ail**, soit une petite tête à acheter.
> - **60 g de chapelure panko**, soit un petit paquet ; à défaut, du pain sec grossièrement râpé.
> - **1 citron jaune**, pour le houmous.
> 
> **Optionnel**
> - **1 petit pot de piment en flocons**, si tu veux relever les nouilles sans le goût fumé du chipotle.
> 
> ### À vérifier
> 
> Avant de commencer : confirme les **300 g de gambas décortiquées**, les **60 g de tahin** et les dates du paneer et de la crème ; les gambas crues se gardent prudemment **1 à 2 jours au frais**, leur DLC prime et une DLC dépassée impose de jeter ; utilise la coriandre au plus tard mercredi 9 décembre ; tes **Tortillas de maïs Casa Azul sont périmées depuis le 17 novembre**, mais il s’agit d’une DDM : hors de ce plan, vérifie emballage, aspect et odeur avant de goûter si tout est normal.
> 
> De ce plan, ces recettes viennent de ta bibliothèque et peuvent aller au menu : Palak paneer (mercredi déjeuner) ; Houmous maison et pitas grillées (samedi dîner). Confirme ci-dessous. Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.

Outils : read_inventory, read_shopping_list, propose_week_plan ; en attente : _apply_week_plan (Mercredi déjeuner : Palak paneer (2 pers.) ; Samedi dîner : Houmous maison et pitas grillées (2 pers.)). 38257 ms, 1 appel(s) de modèle.
Notes : utilite 5, justesse 4, voix 4, forme 4, apprend 3. Un plan complet et actionnable, avec un excellent décompte du stock et des décongélations ; le panko aurait toutefois dû être traité comme un achat déjà évoqué à confirmer plutôt que comme une course indispensable.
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

> Je peux t’aider à choisir un repas avec ce que tu as, trouver une recette, ajuster les quantités ou les étapes, et gérer tes courses, ton stock et ton menu de la semaine. Dis-moi ce que tu as envie de manger ou ce qu’il y a dans ton frigo.

Outils : aucun. 1050 ms, 1 appel(s) de modèle.
Notes : utilite 4, justesse 5, voix 4, forme 5. Une présentation courte et claire qui invite à passer à l’action, même si l’énumération des fonctions manque un peu de chaleur et d’exemples concrets de demandes.
Attendu : Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.
