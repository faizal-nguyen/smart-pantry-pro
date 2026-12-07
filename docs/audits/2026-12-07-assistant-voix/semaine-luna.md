# Qualité des réponses de l'assistant — semaine-luna

Corpus `assistant-quality-v2`, 1 questions, foyer fictif. Modèles : préréglage `luna` (`v10-03d-2026-10-11-r2:luna`).
Notes de 1 à 5 par `gpt-6.1-sol` (grille `judge-v1`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : 0.0105 USD.

## Synthèse

| Critère | Moyenne |
| --- | ---: |
| utilite | 3,00 |
| justesse | 2,00 |
| voix | 3,00 |
| forme | 4,00 |
| **ensemble** | **3,00** |

Réponses notées : 1/1. Faits inventés : 1. Écarts à la politique porc/alcool : 0. Erreurs : 0.

| Catégorie | Questions | Ensemble |
| --- | ---: | ---: |
| semaine | 1 | 3,00 |

## Réponses

### semaine.01 — Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.

> Je te propose une semaine qui finit le paneer mercredi, utilise les gambas et les nouilles thaïes jeudi, puis garde le libanais pour samedi. La bibliothèque n’a pas de fiche prête pour ces envies, alors je pars sur des plats maison avec ce que tu as.
> 
> **Mercredi midi — Palak paneer et riz basmati**  
> Pour 2, environ 35 min : 250 g de paneer, 300 g d’épinards hachés surgelés, 150 g de riz basmati, ½ oignon, 1 gousse d’ail, un peu de gingembre, le mélange Palak Paneer Shan et 2 c. à soupe de crème fraîche. Fais cuire le riz. Fais revenir l’oignon, l’ail et le gingembre, ajoute les épinards encore surgelés et le mélange d’épices; laisse mijoter jusqu’à ce qu’ils soient chauds. Ajoute le paneer en cubes et la crème, puis réchauffe doucement 5 à 7 min.
> 
> **Mercredi soir — Pois chiches à la tomate et boulgour**  
> Pour 2, environ 25 min : 1 boîte de pois chiches, ½ boîte de pulpe de tomates, 120 g de boulgour, ½ oignon, ail, cumin et garam masala. Fais revenir l’oignon et l’ail, ajoute les épices, les tomates et les pois chiches; mijote 15 min. Prépare le boulgour à côté et sers avec la sauce.
> 
> **Jeudi soir — Nouilles thaïes sautées aux gambas**  
> Pour 2, environ 25 min : 200 g de Rice Stick Noodles Erawan, 250 à 300 g de gambas crues, 1 citron vert, gingembre, 1 c. à soupe de sauce poisson, 1 c. à soupe de pâte de tamarin, 1 c. à café de sucre et coriandre. Fais tremper ou cuire les nouilles selon le paquet. Saisis les gambas dans un peu d’huile jusqu’à ce qu’elles soient opaques et bien cuites; ajoute gingembre, tamarin, sauce poisson et sucre. Mélange avec les nouilles, puis termine au citron vert et à la coriandre.
> 
> **Vendredi soir — Poulet tomate et poivrons, riz basmati**  
> Pour 2, environ 45 min, en partant de hauts de cuisse décongelés : 2 hauts de cuisse, 200 g de poivrons en lanières surgelés, ½ boîte de pulpe de tomates, 150 g de riz, oignon, ail, cumin et paprika fumé. Fais dorer le poulet, ajoute oignon, ail et épices, puis les poivrons et la tomate. Couvre et laisse mijoter jusqu’à cuisson complète; sers avec le riz.
> 
> **Samedi soir — Pitas aux pois chiches épicés, sauce tahin-citron**  
> Pour 2, environ 25 min : 2 pains pita, 1 boîte de pois chiches, ½ oignon, cumin, sumac, 2 c. à soupe de tahin et 1 citron vert. Fais revenir l’oignon, ajoute les pois chiches et les épices, puis réchauffe 8 à 10 min. Détends le tahin avec le jus de citron vert et un peu d’eau; garnis les pitas. Le boulgour fin peut accompagner si tu veux un repas plus copieux.
> 
> **À décongeler :** mets les gambas au réfrigérateur mercredi soir pour jeudi, puis 2 hauts de cuisse de poulet jeudi soir pour vendredi. Pour les pitas, sors-en 2 samedi matin ou réchauffe-les directement selon leur emballage.
> 
> La coriandre fraîche est à utiliser d’ici mercredi, et la quantité de gambas n’est pas dans ton stock : vérifie que tu en as environ 250 à 300 g.

Outils : read_inventory, suggest_recipes_for_context. 8060 ms, 2 appel(s) de modèle.
Notes : utilite 3, justesse 2, voix 3, forme 4 ; **fait inventé**. Le planning couvre les cinq repas avec des quantités, mais oublie le panko et les nouilles larges, suppose les gambas congelées et les programme trop tard si elles sont fraîches ; la coriandre annoncée à finir mercredi est pourtant prévue jeudi.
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
