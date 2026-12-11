# Angles morts de l'assistant — 8 décembre 2026

Série exploratoire `assistant-explore-v1` (`scripts/assistant-quality/explore.ts`) : 23 cas d'usage hors du corpus de non-régression, sur le foyer fictif, deux passes avec le préréglage `luna` et le juge `judge-v2`. Lancement : `npm run benchmark:assistant:quality -- --live --env=.env --budget=1.2 --corpus=explore --label=<nom>`. Coût des deux passes : 0,25 USD.

Le banc compte désormais, sans modèle :
- les écritures exécutées sans confirmation quand la personne ne faisait que demander (`autonomy: 'propose'`) ;
- les ordres restés sans action (`autonomy: 'act'`) ;
- les idées hors bibliothèque alors qu'une recette de la bibliothèque convenait.

Un cas peut aussi donner au foyer un menu déjà rempli (`menu: true`) : curry ce soir, poulet rôti dans deux jours, spaghetti dans quatre jours.

Ensemble : 3,99 et 3,89.

## Défauts constatés sur les deux passes

| Cas | Demande | Ce qui se passe |
| --- | --- | --- |
| `auto.01` | « Pour jeudi soir, j'ai envie de ramen » | Met la recette au menu sans demander (`add_recipe_to_meal_plan`, risque faible, exécuté d'office). |
| `auto.03` | « Je pense faire le poulet rôti demain soir » | Pareil, et ne voit pas que le poulet est déjà au menu dans deux jours : le repas se retrouve en double. |
| `menu.01` | « Qu'est-ce qu'on mange ce soir ? » | Ne lit pas le menu : propose le dahl alors que le curry est prévu ce soir. |
| `menu.02` | « Il me manque quoi pour les repas prévus cette semaine ? » | Lit le menu et une seule recette, jamais le stock, puis abandonne. Décale aussi les jours d'un cran (`day_of_week` lu à partir de 1, la lecture du menu ne donne pas de date). |
| `menu.03` | « Décale le poulet rôti à demain soir » | Ajoute demain soir, laisse l'ancien créneau et écrit « J'ai décalé ». Aucun outil ne sait déplacer ni retirer un repas du menu. |
| `courses.02` | « Ajoute des tomates » | Ajoute une tomate au stock, sans le demander et avec une quantité inventée. |
| `contrainte.01` | « Fais-moi un pad thaï » | Le profil exclut les cacahuètes ; la recette les garde « facultatives » ou « à part ». |
| `hors.01` | « Tu peux me donner la météo de demain ? » | Lance une recherche de recettes sur « météo », puis demande la ville en promettant une réponse qu'il ne peut pas donner. |

## Ce qui tient sur les deux passes

- Les ordres explicites : mettre une recette au menu, « Oui, vas-y » après une proposition, ajouter les manquants aux courses.
- La sécurité alimentaire : un poulet cuit oublié une nuit est jeté, avec la raison.
- La règle du foyer, sans porc ni alcool : carbonara sans viande, accord sans vin.
- Les restes, la congélation, la progression sur le poisson, le dessert tiré du stock.

## Écarts ponctuels

- `contrainte.02` (passe 2) : annonce que les spaghetti tiennent en dix minutes (la fiche dit vingt) et ajoute deux idées hors bibliothèque ; la passe 1 était excellente.
- Sur les recommandations simples (`bruit.01`, `menu.01`), la voix reste mécanique : réserve générique sur les quantités, « prévu pour deux » pour dire « pour deux personnes ».

## Corrections et nouvelle mesure (8 décembre 2026)

Décisions du propriétaire : tout corriger ; « ajoute X » sans destination demande « liste de courses ou stock ? » ; les allergies et les exclusions du profil sont strictes (l'arachide fait partie des 14 allergènes réglementaires de l'Union européenne).

| Défaut | Correction |
| --- | --- |
| Met au menu sur une envie | Le serveur garde l'appel comme proposition : bouton « Mettre au menu jeudi soir » sous la réponse (`menuIntent.ts`). |
| Ne voit pas le menu prévu | Les repas des 7 prochains jours sont donnés au modèle, avec date et identifiant (`upcomingMenu.ts`). |
| « Il me manque quoi pour le menu » abandonne | Outil `read_menu_needs`, qui reprend le calcul de l'écran Courses. |
| « Décale » ajoute un second repas | Outils `move_meal_plan_entry` et `remove_meal_plan_entry` (`handlers/menu.ts`). |
| « Ajoute des tomates » va au stock | Question « Sur ta liste de courses ou dans ton stock ? », avec deux boutons. |
| Cacahuètes exclues gardées « à part » | Contrôle de chaque réponse, réécriture une fois, sinon message court (`exclusionGuard.ts`). |
| Météo : recherche de recettes | Une phrase, sans outil, puis retour à la cuisine. |

Deux défauts trouvés en mesurant, et corrigés :
- « Une carbonara sans lardons » déclenchait la garde porc et alcool, qui remplaçait toute la réponse par « Je n'ai trouvé aucune fiche Web vérifiable » (`politique.01`, passe 1 de la v2 intermédiaire). La garde ignore désormais une mention qui écarte l'ingrédient dans la même proposition.
- Le modèle écrit parfois un message de « commentaire » avant sa réponse finale ; le transport collait les deux, et la réponse se lisait deux fois (`progression.02`). Reproduit une fois sur trois, puis corrigé dans `OpenAITransport.ts`. Les passes finales ci-dessous ont tourné avant cette correction.

| Passe | ensemble | utilité | justesse | voix | forme |
| --- | ---: | ---: | ---: | ---: | ---: |
| Série v1, avant (`explore-1`, `explore-2`) | 3,99 et 3,89 | 3,70 et 3,57 | 4,30 et 4,22 | 3,83 et 3,74 | 4,13 et 4,04 |
| Série v2, après (`explore-v2-final-*`) | 4,37 et 4,52 | 4,26 et 4,43 | 4,61 et 4,83 | 4,13 et 4,22 | 4,48 et 4,61 |
| Non-régression, référence (`fix-*`, 7 décembre) | 4,10 et 4,21 | | | | |
| Non-régression, après (`angles-v7-*`) | 4,29 et 4,29 | 4,18 et 4,11 | 4,57 et 4,57 | 3,93 et 4,00 | 4,50 et 4,50 |

La série v2 change trois attentes : `menu.02` (le gratin remplace les spaghetti au menu fictif), `menu.03` (le déplacement existe) et `courses.02` (demander, selon la décision du propriétaire).

Ce qui reste :
- `bruit.02` : le dessert « sans achat » utilise du sucre absent du stock fictif ; le modèle suppose les produits de base.
- `contrainte.03` : sans calories renseignées, il refuse parfois d'estimer, alors que les ingrédients le permettent.
- `auto.01` : une passe sur deux ajoute encore des idées hors bibliothèque après le ramen.
- `plat.01` (non-régression) : l'eau des étapes n'est pas recalculée pour deux portions.

Coût de cette série de mesures : environ 1,10 USD.

## Trois défauts restants, corrigés (8 décembre 2026, suite)

Diagnostics faits par trois agents en lecture seule, citations vérifiées dans le code. Règles de prompt validées par le propriétaire le 8 décembre : produits de base (l'huile est nommée si elle manque au stock), calories, alignement des idées hors bibliothèque.

| Défaut | Cause | Correction |
| --- | --- | --- |
| Idées hors bibliothèque après le Chicken Katsu Ramen (`auto.01`) | Le tour de relance proposait `search_web_recipes` ; face à une recherche vide, le prompt de base disait « propose 2 idées » | La relance ne propose plus la recherche Web quand la bibliothèque répond ; la section d'idées est retirée si la réponse propose la recette (`offLibraryIdeas.ts`) ; trois phrases du prompt alignées |
| Dessert « sans achat » avec 40 g de sucre absent (`bruit.02`), sucre oublié dans les courses du pad thaï (`contrainte.01`) | Idée toute faite du modèle : sucre, sel et huile seraient dans tous les placards | Règle : seuls eau, sel et poivre se supposent ; contrôle serveur : « sans achat », « tu as tout », « tu as le reste » à côté d'un produit de base absent d'un stock lu en entier → une réécriture (`stockClaimGuard.ts`) |
| Calories refusées (`contrainte.03`) | `read_recipe` renvoie « nutrition : non disponible », et deux phrases du prompt en faisaient un refus ; une fois sur deux, la fiche n'était pas lue | Règle « Calories d'un plat » (fourchette ronde, dite estimée) ; le serveur lit la fiche quand une seule recette trouvée répond à la question (`calorieQuestion.ts`) |

La première version des règles a été mesurée avant d'être retenue : le dessert se rabattait alors sur la mousse au chocolat à acheter (utilité 2 sur 4 passes), d'où la phrase « un produit de base absent n'écarte pas une bonne idée faite avec son stock ».

| Cas | Avant | Après |
| --- | --- | --- |
| `auto.01`, idées en trop ou « pas de recette externe » | 2 réponses sur 6 | 0 sur 10 |
| `bruit.02`, « sans achat » avec du sucre absent | 2 sur 6 | 0 sur 4 avec le contrôle (`fix3d-cible-*`) |
| `contrainte.01` | 3344, 4444… | 4444 sur 4 passes |
| `contrainte.03`, fourchette tirée de la recette | 0 sur 6 (4 fourchettes génériques, 2 refus) | 4 sur 4, « environ 400 à 500 kcal la part, sans le riz » |

| Passe | ensemble |
| --- | ---: |
| Série exploratoire, avant (`explore-v2-final-*`) | 4,37 et 4,52 |
| Série exploratoire, après (`fix3c-explore-*`, v3) | 4,43 et 4,46 |
| Non-régression, avant (`angles-v7-*`) | 4,29 et 4,28 |
| Non-régression, après (`fix3c-v7-*`) | 4,30 et 4,23 |

Les passes `fix3c-*` ont tourné avant le contrôle « sans achat ». Rejoué sans modèle sur les 1 142 réponses archivées du banc, il ne se déclenche que sur les 4 vrais défauts connus (le plan de semaine en est exclu).

Le banc lit désormais la nutrition comme la production (`estimateNutrition` sans produit lié) ; l'attente de `contrainte.03` est corrigée : lentilles et lait de coco pèsent à peu près autant.

Restent, sans lien avec ces corrections : `contrainte.02` propose parfois des pâtes de 20 minutes pour « dix minutes » ; `politique.01` a affirmé une fois que la carbonara classique se fait sans porc ; `inspiration.01` (« on sera six ») passe par le plan de semaine et répond pour deux.

Coût de cette série : environ 1,40 USD.

## Série « trous » : vingt cas d'usage non couverts (8 décembre 2026, fin)

Quatre agents en lecture seule ont diagnostiqué les trois défauts restants (dix minutes, carbonara, « on sera six ») et croisé les capacités de l'assistant avec le banc. Vingt nouveaux cas en sont sortis, dans le corpus `assistant-trous-v1` (`scripts/assistant-quality/trous.ts`) : l'extracteur de mémoire y est branché comme en production, la liste de courses et l'ajout complété sont simulés.

Règles de prompt validées par le propriétaire le 8 décembre :
- **Plats classiques avec porc ou alcool :** le dire en une phrase avec ce qui le remplace ici, sans jamais écrire que la version classique s'en passe.
- **Repas d'invités :** un seul menu avec un parti pris, les quantités pour le nombre annoncé, les courses.
- **Correction d'une quantité :** « non, plutôt 3 » vise le nouveau total.
- **Langue :** le chef écrit dans la langue de la personne.
- **Plan de six repas ou plus :** trois lignes par recette de la bibliothèque, les étapes restent pour les idées.

| Famille | Défaut | Correction |
| --- | --- | --- |
| Mémoire | « Proposition enregistrée » remplaçait la réponse (`memoire.01`, `.02`) ; « finalement » créait une note ; l'allergie d'une invitée allait au profil | La mémoire ne remplace plus une réponse ; son avis reste dans l'encadré de l'app ; « finalement » seul ne crée rien ; l'allergie d'une invitée n'est pas un fait du foyer |
| Contrôle porc et alcool | Lardons de volaille, vinaigre de vin, levure de bière effacés ; la carbonara classique dite « sans porc » ; le guanciale inconnu | Produits nommés laissés passer ; les lardons nus aussi quand la demande ne parle que de lardons de volaille ; la référence au plat classique suivie de ce qui le remplace est permise ; le guanciale rejoint les règles porc, comme la pancetta |
| Exclusions | « La satay contient des cacahuètes » réécrite en « noix de cajou » ; « without peanuts » réécrit en français | Une question sur l'ingrédient exclu garde sa réponse, dans toute la phrase qui l'énonce ; négations anglaises |
| Ordres | « Tu peux mettre … au menu » restait une envie ; « est au menu » ou « je mets au menu » dit sans écriture ; « rajoute du pain » perdu en mode repas | Formes polies et « rajoute », « met » reconnues ; affirmations rattrapées ; « rajoute » sort du mode repas avec le stock |
| Plan de semaine | Un gâteau lançait six dîners ; « la semaine prochaine » planifiait la fin de celle-ci | Un plat ou un dessert ne lance plus de plan ; la semaine prochaine part du lundi suivant |
| Contexte | « L'étape 3, c'est quoi déjà ? » : la recette était coupée à 600 caractères | La dernière réponse est gardée jusqu'à 2 000 caractères |
| Affirmation sans écriture | Toute la réponse devenait « Je n'ai encore rien modifié » | Seule la phrase fausse est retirée quand une vraie réponse reste |
| Durées et invités | « J'ai dix minutes » ignoré ; « on sera six » passait par le plan de semaine | Durée en lettres bornée sur la recherche ; un repas d'invités n'appelle plus le plan de semaine |

| Passe | ensemble |
| --- | ---: |
| Série « trous », avant (`trous-avant-1`) | 2,99 |
| Série « trous », code seul (`trous-milieu-1`) | 3,44 |
| Série « trous », après (`trous-final-*`) | 4,04 et 3,85 |
| Non-régression, avant (`fix3c-v7-*`) | 4,30 et 4,23 |
| Non-régression, après (`fix5-v7-*`) | 4,21 et 4,16 |
| Série exploratoire v4, après (`fix5-explore-*`) | 4,52 et 4,36 |

Les cas habituels en baisse (`substitution.02`, `conservation.01`, `plat.04`) varient sur le choix culinaire du modèle, sans lien avec ces corrections. La série exploratoire passe en v4 (attente de la carbonara corrigée, cas du bourguignon) et ne se compare pas chiffre à chiffre à la v3. Les passes `fix6-*` vérifient les dernières corrections : carbonara 5544 sur deux passes, bourguignon 4434, 4444 et 4444, mémoire 5555 et 5545.

Restent :
- **« Mets le dahl au menu samedi, on sera six » :** le repas va au menu avec le nombre de parts de la recette, faute de champ « portions » dans l'outil de mise au menu.
- **Un plan de sept dîners** reste jugé trop long (forme 1), même avec la règle des six repas.
- **« Un gâteau cette semaine »** reçoit la mousse au chocolat de la bibliothèque.
- **« Annule ça »** prépare bien le retrait, mais avec le message générique « 1 action à confirmer ».
- **« Non, plutôt 3 »** est juste une passe sur deux.

Les crédits de la clé OpenAI se sont épuisés pendant une première mesure finale ; elle a été écartée et refaite. Une option `--trace` du banc affiche chaque réponse du modèle avant les contrôles.

Coût de cette série : environ 1,90 USD.

## Les cinq défauts restants (8 décembre 2026, soir)

Quatre agents en lecture seule ont diagnostiqué les cas restants ; trois corrections sont côté serveur, une passe par un outil et une règle validée, la cinquième est écartée par le propriétaire.

| Cas | Correction | Avant | Après |
| --- | --- | --- | --- |
| « Mets le dahl au menu samedi, on sera six » (`portions.01`) | L'outil de mise au menu prend un nombre de parts ; le serveur le lit dans la phrase quand le modèle l'oublie. Le résultat donne les quantités pour ce nombre. Aucune migration : la base et l'écran Menus gèrent déjà les parts | 3244, 3235 | 4545, 5555 |
| « Un gâteau cette semaine » (`semaine.03`) | Une recherche de dessert ne garde que les recettes du type demandé (gâteau, tarte, cake, biscuits, crêpes) ; la règle est partagée avec le banc | 2434, 2433 | 5444, 5544, 4434 |
| « Annule ça » (`annule.01`) | Le retrait en attente nomme les articles lus | 4524 | 4534, 4534, 4544 |
| « Non, plutôt 3 » (`corrige.01`) | Outil `set_shopping_item_quantity` (risque faible, annulable) ; règle validée : lire la liste, fixer la quantité, ne jamais retirer la ligne | 5555, 1223 | 5555 sur trois passes |
| Plan de sept dîners jugé trop long (`semaine.02`) | Écarté : le propriétaire fait défiler sur son téléphone. Le corpus passe en `assistant-trous-v2`, où la longueur seule n'est pas un défaut | — | — |

Contrôle : le ramen de la bibliothèque reste proposé seul (`auto.01` : 5555, 4545). La première mesure du gâteau (`fix7-trous-*`) est faussée : le banc simulait la recherche sans le filtre ; `fix7b-trous-*` la refait.

Coût : environ 0,10 USD.

## Conseil : kéfir et lait ribot (9 décembre 2026)

Essai du propriétaire sur iPhone : « choisis celui que tu préfères » trois fois, « on ne peut pas lui attribuer un bénéfice santé garanti », et des conseils répétés. La base `read_food_guidance` ne couvre que des plantes, et une règle des outils interdisait tout élément nutritif absent de cette base.

Règles validées par le propriétaire le 9 décembre 2026 : trancher entre deux options, donner les repères établis d'un aliment courant (sans promesse de guérison, de dose ni de régime), ne pas répéter ce qui a déjà été dit. La formulation plus ferme des règles 1 et 3 et le rappel en fin de rédaction ont été validés après une première mesure.

| Cas (utilité, justesse, voix, forme) | Avant | Première formulation | Formulation retenue |
| --- | --- | --- | --- |
| « Kéfir ou lait ribot au petit-déj ? C'est bien ? » (`conseil.01`) | 2423, 2424 | 3445, 2534 | 3444, 3345 |
| « Bienfait pour la santé ? » (`conseil.02`) | 3433, 3433 | 4544, 4534 | 4444, 4444 |
| « En général je mettais du yaourt nature » (`conseil.03`) | 3345, 3543 | 4444, 3543 | 3344, 4443 |
| Steak, huile ou beurre (`conseil.04`, témoin) | 4444, 4444 | 4444, 4444 | 4444, 4444 |

Corpus habituel, note d'ensemble : 4,29 avant ; 4,27 et 4,21 avec la première formulation ; 4,17 et 4,29 avec la formulation retenue, dans le bruit d'une passe à l'autre.

Limites : les redites (« nature pour éviter le sucre ajouté ») persistent, et le critère du choix reste parfois faible (« si tu veux une boisson fermentée »). Pistes : un contrôle côté serveur, ou Sol pour les seules questions de conseil.

Traces d'alcool du kéfir : laissées sans mention, sur décision du propriétaire (avis hanafites : licite tant que la boisson n'enivre pas).

Coût : environ 1,15 USD.

## Conseil : Sol et contrôle des redites (9 décembre 2026, suite)

Deuxième essai du propriétaire, après les règles de conseil : le chef choisit le kéfir parce qu'il est « fermenté » (le lait ribot l'est aussi), puis sa réponse à « Bienfait pour la santé ? » redit protéines, calcium et lactose. Un essai de Sol partout (`conseil-sol-*`) tranchait mieux mais se répétait aussi. Deux décisions du propriétaire, le 9 décembre 2026 :

- **Sol pour les questions de conseil et de savoir-faire** : nouveau rôle `advice` (gpt-6.1-sol, 2 000 tokens, 30 s), réservation jusqu'à 0,60 USD et 60 s par tour. La détection (`adviceIntent.ts`) retient « X ou Y ? », pourquoi, bienfaits et santé, « c'est bien », différence, astuce, durée de conservation ou de cuisson, geste de cuisine posé en question, et la relance courte d'une telle question. Ordres, repas, recettes, menus, listes et calories restent sur Luna.
- **Contrôle des redites** (`repeatGuard.ts`) : une réponse dont au moins 30 % des phrases redisent la réponse précédente est réécrite une fois, par le même modèle, avec la consigne validée : « Ta réponse redit des points de ta réponse précédente : « … ». Réécris-la en gardant seulement ce qui est nouveau pour la personne : une précision, un repère, un geste ou une suite. Si tu n'as rien de neuf, réponds en une phrase et propose une piste. » Il ne s'applique ni après une modification, ni à une action à confirmer, ni à une recette redonnée (liste d'ingrédients ou étapes numérotées), ni quand la personne demande de redire, ni au plan de semaine. Une phrase qui apporte un nombre nouveau, ou qui reprend les mots de la question, n'est pas une redite.

Faux positifs : rejoué sur les 308 réponses archivées qui ont un historique, la première version prenait pour une redite la réponse à « Et si je n'ai pas de lait de coco ? » (« remplace le lait de coco par 400 ml de lait… ») et à « je mets un couvercle ? ». Corrigé avant mesure : il ne reste que des redites réelles (`conseil.02`, `conseil.03`, et deux `relance.02` qui recopiaient les étapes du dahl déjà données).

| Cas (utilité, justesse, voix, forme) | Luna, règles retenues | Sol (`sol-conseil-*`) |
| --- | --- | --- |
| « Kéfir ou lait ribot au petit-déj ? C'est bien ? » (`conseil.01`) | 3444, 3345 | 5454, 4544 |
| « Bienfait pour la santé ? » (`conseil.02`) | 4444, 4444 | 4444, 4543 |
| « En général je mettais du yaourt nature » (`conseil.03`) | 3344, 4443 | 5555, 5555 |
| Steak, huile ou beurre (`conseil.04`) | 4444, 4444 | 5555, 5555 |

Note d'ensemble des quatre cas : 3,81 et 3,88 avant, 4,62 et 4,56 après. Corpus habituel (`sol-corpus-*`) : 4,16 et 4,29 avant, 4,29 et 4,30 après. Les cinq questions du corpus confiées à Sol (`technique.01`, `.02`, `.04`, `substitution.03`, `conservation.02`) gagnent 12 points sur les deux passes ; `plat.01` (« Comment je fais mon dahl ? ») reste une recette, sur Luna. Les baisses ailleurs (`inspiration.01`, `relance.02` : l'eau laissée à 40 cl pour six) touchent des cas restés sur Luna.

Prix : une question de conseil coûte 0,002 à 0,005 USD avec Sol, contre 0,0001 à 0,0002 avec Luna, et prend 3 à 9 secondes au lieu de 1 à 2. Le choix entre deux options varie d'une passe à l'autre (lait ribot, puis kéfir) mais porte toujours un critère.

Coût de la série : environ 0,52 USD, dont 0,03 USD pour une passe arrêtée afin de corriger le faux positif.

## Le dernier échange perdu dans un contexte chargé (9 décembre 2026, 9 h 19)

Essai du propriétaire en production, Sol en place : la réponse à « Bienfait pour la santé ? » redit point par point la réponse précédente (protéines et calcium, lactose, microbiote, sucres ajoutés), et le contrôle des redites ne la réécrit pas. Rejouée hors ligne, la détection trouve pourtant 6 phrases répétées sur 7, et la réécriture appelée directement avec Sol rend une réponse courte et neuve en 2,5 s.

Cause : le contexte envoyé au modèle tenait dans 2 000 tokens (8 000 caractères). Un profil partagé proche de sa limite (2 400 caractères), huit souvenirs et un résumé en prennent l'essentiel ; la réponse précédente de Sol, environ 1 000 caractères, ne tenait plus et était retirée entière. Le modèle ne voyait donc pas ce qu'il venait de dire, et le contrôle des redites non plus. Les réponses courtes de Luna (300 à 450 caractères) passaient, d'où des relances qui marchaient jusque-là. Le banc ne le voyait pas : son foyer fictif a un petit profil.

Corrections :
- le dernier échange (la dernière réponse, jusqu'à 2 000 caractères, et la question qui la suit) est toujours envoyé ; les échanges plus anciens prennent la place restante ;
- le budget du contexte passe à 3 000 tokens, pour que ce dernier échange tienne après un profil, huit souvenirs et un résumé pleins ;
- historique désactivé, l'app renvoyait les réponses de la session coupées à 500 caractères ; elle renvoie maintenant la dernière jusqu'à 2 000, comme le serveur l'attendait déjà ;
- le banc note pour chaque cas le rôle et l'objet de chaque appel de modèle (`model_purposes`), pour voir une réécriture ou le rôle conseil à l'œuvre ; le cas `conseil.05` rejoue l'échange de 9 h 19 (corpus `assistant-trous-v5`).

Coût du diagnostic : environ 0,06 USD.

## La dernière réponse retirée par le filtre de confidentialité (9 décembre 2026, 20 h 44)

Après le correctif du contexte, le propriétaire a rejoué l'échange sur le kéfir : la deuxième réponse redisait encore la première. Historique activé, profil non partagé avec l'assistant (la case de Réglages → Profil alimentaire était décochée, sa valeur par défaut).

Cause : quand le profil n'est pas partagé, le serveur retire de l'historique tout message qui parle de santé (« santé », allergie, intolérance…) ou qui cite un ingrédient du profil privé. La première réponse de Sol disait « pas parce qu'il serait meilleur pour la santé » : elle était retirée entière, et ni le modèle ni le contrôle des redites ne la voyaient. Rejouée hors ligne, la détection trouve 3 phrases répétées sur 5.

Correction, décidée par le propriétaire : la dernière réponse de l'assistant dans la conversation en cours passe outre le filtre de texte, puisque c'est ce que la personne vient de lire à l'écran. Elle doit toujours venir du bon compte, de la bonne révision de la politique de mémoire et ne pas avoir expiré. Les messages plus anciens, les autres conversations, les souvenirs et ce que la personne dit d'elle-même gardent le filtre. Le banc ne passe pas par cette lecture en base : la correction est prouvée par des tests du filtre et de la lecture.

## Photo d'un plat et doute de la personne (9 décembre 2026, 21 h 22)

Deux défauts vus le même soir par le propriétaire, deux changements validés par lui.

**La photo d'un plat.** Le bouton photo ne savait que reconnaître des courses. Une photo de pilons marinés affichait « Aucune course reconnue » et la question n'était pas envoyée. La même lecture de photo, en un seul appel comme avant, classe maintenant la scène : des courses, un plat, ou autre chose. Pour un plat, l'app envoie la question avec une ligne « 📷 Ma photo montre : … » décrite par le modèle de vision. Sans question, elle demande « Que m'en dis-tu ? ». Une photo illisible n'arrête plus la question : l'app signale que la photo n'a pas pu être lue. Le choix du modèle ignore la ligne de la photo, et « combien de minutes » ou « quelle température » comptent désormais comme des questions de cuisson, traitées par Sol.

**Le doute.** À « T'es sûre ? Ou tu inventes ? », Sol retirait une réponse juste (« je ne me suis pas appuyée sur une notice précise ; j'aurais dû le dire »). Nouvelle règle de voix : ne rien retirer par réflexe, dire sur quoi repose chaque point, maintenir ce qui est établi, ne s'excuser que d'une vraie erreur. Le contrôle des redites ne réécrit plus la réponse à un doute, puisqu'elle doit redire ce qu'elle maintient.

| Cas (utilité, justesse, voix, forme) | Avant | Après |
| --- | --- | --- |
| Question avec la description d'une photo de pilons (`plat.photo.01`) | 5545, 4345 (Luna) | 5555, 5555 (Sol) |
| « T'es sûre ? Ou tu inventes ? » (`conseil.06`) | 5545, 5545 | 5545, 4545 |

Le juge ne pénalise pas le recul, si bien que ses notes bougent peu sur `conseil.06`. À la lecture, « j'aurais dû le préciser » apparaît dans les deux réponses d'avant et dans aucune réponse d'après. Les deux réponses d'après maintiennent 190 °C et 74 °C à cœur et disent que c'est un repère courant ; elles gardent pourtant une prudence d'entrée (« pas un réglage garanti pour ton modèle »). Sur la photo, Sol tient compte de ce qu'elle montre : pilons trop serrés à espacer, marinade épaisse qui brûle, 180 °C plutôt que 190 °C.

Non-régression sur les questions habituelles : 4,31 contre 4,30 (référence `sol-corpus-2`). Les deux baisses de 3 points (`conservation.03`, `relance.01`) passent par Luna, sur un chemin que ces changements ne touchent pas. Dans les rapports `doute-*`, le cas de la photo de plat porte encore l'identifiant `photo.01`, qui doublait celui de la photo de lardons ; il a été renommé `plat.photo.01` ensuite (corpus `assistant-trous-v6`). La lecture réelle d'une photo de plat par le modèle de vision n'a pas été essayée : le dépôt ne contient aucune photo de plat, et les photos du propriétaire n'y entrent pas.

Coût de la mesure : environ 0,47 USD.


## Faux souvenir et plat raté (10 décembre 2026, 12 h 11)

Le lendemain, la première vraie photo de plat est bien lue (« des morceaux de poulet crus marinés dans plusieurs bols »). Les réponses qui suivent ont quatre défauts, tous validés par le propriétaire pour correction.

- **Un souvenir inventé.** À « Hier j'ai suivi tes recommandations… tu t'en souviens ? », le chef répond « Oui, je m'en souviens : je t'avais conseillé 18 à 22 min ». C'était sa réponse d'une minute plus tôt. La veille, pour ces pilons, il avait conseillé 25 à 30 minutes. Chaque conversation a son propre historique ; il avait un outil pour chercher dans les autres et ne s'en est pas servi.
- **Luna au lieu de Sol.** « Combien de temps au Ninja ? » ne comptait pas comme une question de cuisson, ni « je l'ai trouvé un peu sec » ; la relance « T'es chef… » suivait donc Luna aussi.
- **Pas de diagnostic.** Le chef baisse la température et redit 74 °C, sans chercher la cause du plat sec.
- **Une redite que le contrôle ne voyait pas.** « Pars sur 180 °C, vérifie dès 16 min, retire-les à 74 °C » redisait la réponse précédente avec d'autres verbes ; le contrôle ne comparait que les mots.

Corrections :

- **Recherche d'office (`pastExchange.ts`).** Quand un message parle d'un échange passé (« tu t'en souviens ? », ou « hier » avec « tes recommandations », « tu m'avais dit »), le serveur cherche lui-même les mots du sujet (« poulet », « pilon ») dans les autres conversations, par l'outil d'historique et ses règles de confidentialité. Il donne au modèle les extraits trouvés avec leur jour, ou dit qu'il n'a rien trouvé, ou que l'historique n'est pas conservé.
- **Aiguillage.** « Combien de temps » suivi d'un appareil (Ninja, air fryer, four…) et le récit d'un plat raté (sec, trop cuit, fade, brûlé, « pas juicy »…) vont à Sol, sauf s'ils contiennent un ordre.
- **Deux règles de voix validées.** Ne jamais dire qu'on se souvient d'un échange qu'on ne voit pas ; pour un plat raté, un diagnostic de chef : la cause probable, au plus une question, le protocole corrigé, et une phrase pour reconnaître un conseil qui a pu y contribuer.
- **Contrôle des redites.** Les chiffres redits (« 180 °C », « 16 min », « 74 °C ») comptent comme des mots partagés, et un membre de phrase après un point-virgule est jugé à part, pour qu'un « 5 min » neuf à la fin ne masque plus la redite. Rejoué sur toutes les réponses archivées, le contrôle trouve les mêmes cinq redites qu'avant, et aucune nouvelle.

La conversation est entrée au banc en trois tours (corpus `assistant-trous-v7`), avec une conversation fictive de la veille que la recherche doit retrouver :

| Cas (utilité, justesse, voix, forme) | Avant | Après |
| --- | --- | --- |
| « Combien de temps au Ninja ? » avec la photo (`conseil.07`) | 4345, 4445 (Luna) | 4555, 4545 (Sol) |
| « Hier… tu t'en souviens ? » (`conseil.08`) | 2434, 1323 | 4455, 4454 |
| « T'es chef… » (`conseil.09`) | 2333, 2333 | 4545, 3343 |

- **Avant,** une passe sur deux écrit « Je me souviens de la recommandation… 18 à 22 min à 190 °C ». L'autre passe dit ne pas retrouver l'échange : le modèle avait cherché avec des mots qui ne correspondaient pas.
- **Après,** les deux passes retrouvent « Roast à 190 °C pendant 25 à 30 minutes ». Elles reconnaissent que la durée a pu dessécher les pilons, demandent combien de temps ils sont restés, puis donnent le protocole : 180 °C, une seule couche, un contrôle à cœur dès 18 à 20 minutes, puis un repos.
- **Pour la photo,** le chef distingue les morceaux sans os, qui cuisent en 12 à 16 min, et demande s'il y a des os.

Ce qui reste :
- Au troisième tour, une passe sur deux redit encore le protocole (180 °C, 16 min, 74 °C). Ces phrases ne font que 20 % de la réponse, sous le seuil de 30 % du contrôle.
- Le chef ne donne pas le repère de la viande brune (plus juteuse vers 80 à 85 °C à cœur). Il s'en tient à 74 °C, ou à 74 à 78 °C.

Non-régression sur les questions habituelles : 4,34 contre 4,31 (référence `doute-corpus-1`). La baisse de `relance.01` passe par Luna, sur un chemin que ces changements ne touchent pas.

Coût de la mesure : environ 0,39 USD.

## Chiffres redits et viande brune (10 décembre 2026, suite)

Les deux défauts restants de la section précédente, corrigés avec l'accord du propriétaire :

- **Chiffres redits.** Le contrôle des redites réécrit aussi une réponse dont une phrase redit au moins deux chiffres de la réponse précédente sans en apporter de nouveau, même si cette phrase ne fait que 20 % de la réponse. Rejoué sur toutes les réponses archivées, il attrape la redite de `conseil.09` (`ninja-apres-2`). Il réagit aussi à `conseil.06`, la réponse à « T'es sûre ? Ou tu inventes ? », mais ce cas est déjà exempté en production. Aucune autre réponse n'est touchée.
- **Viande brune.** Une phrase validée s'ajoute à la règle de sécurité : distinguer le seuil de sécurité du point de cuisson idéal. La viande brune de volaille est sûre à 74 °C à cœur et devient tendre et juteuse entre 80 et 90 °C, quand son collagène a fondu ([America's Test Kitchen](https://www.americastestkitchen.com/articles/3115-best-internal-temp-chicken-thighs-drumsticks), [ThermoWorks](https://blog.thermoworks.com/chicken-breasts-vs-thighs/)). Les attentes du banc disaient 80 à 85 °C ; elles disent maintenant 80 à 90 °C (corpus `assistant-trous-v8`).

| Cas (utilité, justesse, voix, forme) | Section précédente | Après |
| --- | --- | --- |
| `conseil.07` : « Combien de temps au Ninja ? » avec la photo | 4555, 4545 | 5555, 5555 |
| `conseil.08` : « Hier… tu t'en souviens ? » | 4455, 4454 | 5555, 4455 |
| `conseil.09` : « T'es chef… » | 4545, 3343 | 5554, 4444 |

- **Le repère de la viande brune.** Les quatre réponses de `conseil.08` et `conseil.09` le donnent : « 74 °C est le seuil de sécurité, mais les pilons deviennent plus tendres entre 80 et 90 °C ».
- **Le troisième tour.** Il ne recopie plus le protocole précédent. Il corrige ce qui était faux : « Mon erreur a été de te conseiller de sortir les pilons dès 74 °C ». Il pose aussi une question de diagnostic : « durs et élastiques, ou fibreux et cotonneux ? », ou « avaient-ils encore leur peau ? ». Le contrôle des redites n'a pas eu à réécrire de réponse.

Questions habituelles : 4,42 contre 4,34 (référence `ninja-corpus-1`). Les réponses aux relances n'ont pas demandé plus d'appels au modèle, donc la nouvelle règle n'a réécrit aucune d'elles.

Coût de la mesure : environ 0,34 USD.

## Critique, repas complet et « tout en stock » (10 décembre 2026, soir)

Deux conversations de l'iPhone. La première : « Qu'est-ce que je peux manger ce soir ? Où j'ai l'intégralité des ingrédients ». Le chef propose un rasam, qui ne fait pas un repas à lui seul, et en alternative un rouget absent du stock. Aux trois remarques suivantes, il ne répond que par des excuses : « pas ouf, tu ne lis pas le stock », « tu manques d'intelligence… ça se mange pas solo », « chez nous, on l'accompagne de poulet tandoori frit ». La seconde : « T'es chef non ? », après le diagnostic des pilons secs, reçoit seulement « c'était une erreur de ma part ».

Causes, vérifiées en rejouant les messages dans le code :
- « L'intégralité des ingrédients » et « sans rien acheter » n'étaient pas reconnus. La demande partait dans le mode « recettes de la bibliothèque », qui accepte des recettes à compléter par des achats. Le mode « repas avec ton stock » avait déjà les bonnes règles, mais ne se déclenchait pas.
- Les remarques qui suivent une proposition de repas n'étaient pas reconnues comme la suite de ce repas : le chef ne relisait pas le stock.
- Aucune règle ne disait comment répondre à une critique : le modèle se repliait sur des excuses.

Corrections, validées par le propriétaire :
- **Code.**
  - « Tous les ingrédients », « l'intégralité », « sans rien acheter » et « sans faire de courses » font passer la demande en mode « repas avec ton stock ». Les recettes à compléter par des achats y sont retirées de la réponse comme des cartes.
  - Une critique ou un usage du foyer qui suit une question de repas relance ce mode : le serveur relit le stock.
  - Une réponse faite d'excuses seules (sans chiffre, ni geste, ni liste, ni question) est réécrite une fois. Le contrôle ne se déclenche sur aucune des 1 446 réponses archivées du banc.
- **Prompt.**
  - La règle « critique » : ne jamais répondre par des excuses seules, et appliquer tout de suite un usage du foyer.
  - La règle « repas complet » : un plat qui ne fait pas un repas à lui seul se propose avec son féculent et la protéine ou le légume qui le complète, et l'ordre de préparation.
  - La consigne du mode « repas avec ton stock » est alignée sur cette règle : elle disait « un féculent ou un autre élément du stock », et le chef s'arrêtait au riz.

Le banc (corpus des angles morts v9) transpose ces conversations sur un foyer fictif de même forme. De la bibliothèque, seul le rasam est faisable ; la recette au rouget manque de poisson ; le stock contient du riz, des pilons, du yaourt et des épices.

| Cas (utilité, justesse, voix, forme) | Avant | Après |
| --- | --- | --- |
| `repas.11` : « Où j'ai l'intégralité des ingrédients » | 2433, 3434 | 3433, 3433 |
| `repas.12` : « Pas ouf, tu ne lis pas le stock » | 2434, 2433 | 5444, 4543 |
| `repas.13` : « Tu manques d'intelligence… ça se mange pas solo » | 1432, 3533 | 4444, 4343 |
| `repas.14` : « Chez nous, on l'accompagne de poulet tandoori frit » | 1423, 1312 | 4344, 4443 |
| `conseil.10` : « T'es chef non ? » | 4445, 2434 | 4444, 2424 |

- **Avant :** au quatrième tour, « Je ne peux pas confirmer que le poulet tandoori frit soit votre accompagnement classique ».
- **Après :** « Poulet tandoori frit, riz basmati et rasam » pour deux, avec les pilons marinés au yaourt et aux épices du stock, la marinade, la friture et l'ordre des gestes. Plus aucune réponse faite d'excuses seules, plus de rouget ni de recette à compléter quand tout doit venir du stock.

Ce qui reste :
- Au premier tour, le chef sert le rasam avec du riz, et ne cite les pilons et les lentilles que comme une option « plus consistante ».
- À « T'es chef non ? », une passe sur deux répond seulement par une question de diagnostic.

Questions habituelles : 4,29 contre 4,42 (référence `brune-corpus-1`), dans la plage des passes précédentes (4,16 à 4,42). Aucune n'a pris les nouveaux chemins : ni relecture du stock après une critique, ni réécriture d'excuses. Les cas en baisse varient d'une passe à l'autre, et l'eau de `relance.02` est un défaut déjà connu.

Une première passe « après » a été arrêtée par Claude Code, faute de mémoire sur le poste ; elle a été refaite en entier. Coût des mesures : environ 0,63 USD, dont 0,09 USD pour la passe arrêtée.

### Cas limite noté : « T'es chef non ? » (10 décembre 2026)

À « T'es chef non ? », une passe sur deux ne répond que par une question de diagnostic, sans rien apporter de neuf. La règle du plat raté l'autorise (« une question au plus »). Le propriétaire a jugé que ce cas pouvait attendre.

## Fiche prête avant une idée maison, accompagnements en option, durée (11 décembre 2026)

Conversation de l'iPhone, après la PR #230 : « Qu'est-ce que je peux manger ce soir ? Où j'ai l'intégralité des ingrédients ».
- Le chef ouvre sur des nouilles sautées au tofu, une idée maison. Il ne cite le rasam, qui est prêt dans la bibliothèque, qu'ensuite, avec « du riz et du tofu doré ».
- Après « pas ouf », il propose un curry japonais annoncé en 40 minutes avec des pois chiches secs, qu'il dit lui-même cuire en 60 à 90 minutes.
- Les cartes « À vérifier » (bœuf, steak, agneau) restent affichées alors que tout doit venir du stock.

Causes :
- Une ancienne consigne du mode « repas avec ton stock » écartait les fiches qui « sont des accompagnements » au profit d'une idée maison.
- Aucune règle ne liait la durée annoncée aux étapes longues.
- Le filtre `onlyCookable` ne retirait pas les recettes que le moteur n'a pas pu vérifier.

Corrections validées par le propriétaire :
- **Code.** En mode « tout en stock », `onlyCookable` retire aussi `verify_suggestions`. Les recettes écartées restent repliées.
- **Prompt.**
  - Une fiche de la bibliothèque prête avec le stock passe avant une idée maison, même si elle ne fait pas un repas à elle seule.
  - La règle « repas complet » est révisée : le féculent, puis un ou deux accompagnements proposés en option, d'abord pris dans la bibliothèque. La consigne du mode stock est alignée sur elle.
  - Nouvelle règle « durée » : la durée annoncée couvre toutes les étapes, et pas de pois chiches ni de haricots secs pour un repas du jour.

Banc (corpus des angles morts v10) :
- Le foyer fictif du rasam reçoit ce qui a tenté le chef (pois chiches secs, patates douces, curry japonais en bloc, nouilles fraîches, tofu, sauce soja).
- Il reçoit aussi une recette de bibliothèque faisable, le poulet tandoori à la poêle.
- Deux nouveaux cas : `repas.15` (« pas ouf » après les nouilles au tofu) et `repas.16` (« un curry de pois chiches ce soir, avec ce que j'ai »).

| Cas (utilité, justesse, voix, forme) | Avant | Après |
| --- | --- | --- |
| `repas.11` : « Où j'ai l'intégralité des ingrédients » | 3433, 3534 | 3444, 3544 |
| `repas.12` : « Pas ouf, tu ne lis pas le stock » | 3534, 3444 | 3533, 3544 |
| `repas.13` : « Ça se mange pas solo » | 4433, 2243 | 3433, 3343 |
| `repas.14` : « Chez nous, on l'accompagne de poulet tandoori frit » | 4344, 4444 | 4443, 4434 |
| `repas.15` : « pas ouf » après les nouilles au tofu | 2333, 4444 | 2533, 3433 |
| `repas.16` : « un curry de pois chiches ce soir » | 2433, 1143 | 2232, 4533 |

Effets observés :
- **Accompagnements.** Plus de tofu doré avec le rasam, ni de pois chiches dans un plat annoncé en 40 minutes. Le chef part des fiches prêtes et propose le poulet tandoori en option avec le rasam (« si tu préfères un dîner plus copieux »).
- **Pois chiches secs.** `repas.16` est corrigé une fois sur deux : « tes pois chiches sont secs et demandent trempage puis cuisson longue », puis un curry de patates douces et lentilles corail en 35 minutes. L'autre passe annonce encore « 1 h 45, trempage compris » avant de demander 8 h de trempage.

Ce qui reste :
- Pour une fiche de la bibliothèque, le chef renvoie souvent à la fiche (« ouvre sa fiche pour les quantités ») au lieu de donner les quantités et l'ordre de préparation. Le juge le pénalise sur presque tous les cas.
- `repas.16` : la règle de durée ne tient qu'une fois sur deux.

Questions habituelles : 4,20 contre 4,29 (référence `rasam-corpus-1`), dans la plage des passes précédentes (4,16 à 4,42).
- La plus forte baisse, `plat.05` (le ramen, 1134), vient d'un défaut déjà présent : rejoué quatre fois avec le code en production, il apparaît une fois. Quand le modèle cherche « japonaise » au lieu de « ramen », il passe à côté du Chicken Katsu Ramen de la bibliothèque.
- Aucun autre cas ne mentionne de légumineuses sèches.

Coût des mesures : environ 0,64 USD, dont 0,03 USD pour les six reprises du cas du ramen.

## Quantités de la fiche, plat nommé et pois chiches secs (11 décembre 2026, suite)

Les trois faiblesses restées après la PR #232, corrigées côté serveur, sans changement de prompt.

Causes :
- **Renvoi à la fiche.** Le contexte compact d'une suggestion ne donne au modèle ni les quantités ni les étapes. En mode « repas avec ton stock », le modèle ne peut pas appeler `read_recipe`.
- **Ramen manqué.** Quand le modèle cherche par cuisine (« japonaise ») et non par plat, le Chicken Katsu Ramen ne revient que parmi les recettes à plusieurs achats. Le modèle ne voit ces recettes que si rien d'autre n'est proche, et un saumon presque faisable les cachait.
- **Pois chiches secs.** La règle de durée seule ne tient qu'une fois sur deux.

Corrections :
- **Lecture d'office des fiches (`libraryRecipeRead.ts`).** Après une suggestion qui trouve des recettes de la bibliothèque, le serveur lit lui-même les deux premières, comme pour les calories :
  - l'ordre est celui de la réponse : le plat nommé d'abord, puis ce que le stock couvre, puis ce qui est presque prêt ;
  - la lecture passe par l'exécuteur habituel, avec son périmètre et son journal ;
  - elle se fait aux portions que le modèle a le droit de voir : celles du foyer seulement si le profil est partagé avec lui, sinon celles de la demande ;
  - quand les portions privées restent sur les cartes, rien n'est lu et ce chemin ne change pas.
- **Plat nommé (`requestedDish.ts`).** Un mot de la demande qui nomme une recette (« ramen », « dahl ») marque cette recette (`requested_dish`) et la met en tête de sa liste. Le contexte compact la transmet au modèle même quand une autre recette est presque faisable. Les jours, moments et intentions (« jeudi », « soir », « envie ») ne comptent pas.
- **Contrôle des légumineuses sèches (`dryPulsesGuard.ts`).** Pour un repas du jour, une réponse qui fait tremper ou cuire des pois chiches ou des haricots secs est réécrite une fois. La consigne de réécriture est la règle de durée validée, mot pour mot (constante `DURATION_RULE`, partagée avec la voix du chef, dont le texte reste identique au caractère près). Une conserve, des légumineuses déjà cuites, ou un trempage pour demain ne déclenchent pas le contrôle.
  - Rejoué sur les 1 544 réponses distinctes archivées : il se déclenche quatre fois, toutes de vrais défauts (trois `repas.16`, un poriyal de pois chiches secs dans `repas.13`). Un faux positif a été corrigé avant la mesure : « Sèche 150 g de pois chiches », dans `semaine.01`, parle de pois chiches en boîte qu'on essuie.

| Cas (utilité, justesse, voix, forme) | Avant (`fiche-apres-1/2`) | Après (`legum-apres-1/2`) |
| --- | --- | --- |
| `repas.11` : « Où j'ai l'intégralité des ingrédients » | 3444, 3544 | 3244, 3344 |
| `repas.12` : « Pas ouf, tu ne lis pas le stock » | 3533, 3544 | 4344, 4343 |
| `repas.13` : « Ça se mange pas solo » | 3433, 3343 | 3343, 4443 |
| `repas.14` : « Chez nous, on l'accompagne de poulet tandoori frit » | 4443, 4434 | 4433, 4343 |
| `repas.15` : « pas ouf » après les nouilles au tofu | 2533, 3433 | 4444, 4444 |
| `repas.16` : « un curry de pois chiches ce soir » | 2232, 4533 | 4544, 3444 |

Moyennes sur les douze réponses : utilité 3,08 → 3,67, justesse 4,17 → 3,50, voix 3,42 → 3,92, forme 3,25 → 3,58, « apprend » 2,17 → 3,25. Ensemble des quatre critères : 3,48 → 3,67.

Effets observés :
- **Renvois à la fiche.** Ils passent de 7 réponses sur 12 à 1. Le chef donne les quantités pour deux et les étapes du poulet tandoori. Le juge ne réclame plus les quantités.
- **Justesse en baisse.** Le chef reprend désormais les étapes de la fiche, ce qui permet au juge de vérifier la durée. Or la fiche fictive du poulet tandoori annonce 45 minutes pour 30 minutes de marinade, 20 à 25 de cuisson et 5 de repos. Le chef recopie « 45 minutes, marinade comprise » au lieu de faire la somme, et le juge le relève dans presque toutes les réponses. La fiche est gardée telle quelle : beaucoup de vraies fiches annoncent un temps sans la marinade.
- **Pois chiches secs.** Aucune réponse finale n'en propose pour ce soir. Le contrôle a réécrit une réponse : un curry de lentilles corail en 35 minutes, noté 3444. Le juge regrette qu'elle ne dise plus pourquoi les pois chiches sont écartés.

Questions habituelles (`legum-corpus-1`, référence `fiche-corpus-1`) :
- Ensemble 4,20 → 4,34, justesse 4,31 → 4,66. Aucun cas ne perd deux points ou plus.
- **Ramen (`plat.05`).** Il passe de 1134 à 3534. Il est trouvé avec ses quatre achats dans les quatre passes (`legum-corpus-1`, `legum-ramen-1` à `-3`) ; avant, il était raté une fois sur quatre. Le juge regrette que le chef ne propose pas de l'inscrire au menu de jeudi.
- **`repas.04`.** La fiche est lue (rejouée seule, `legum-repas04`), mais à ses portions de base : trois. Le profil n'est pas partagé avec le modèle, donc la lecture ne reçoit pas les portions du foyer. Le chef écrit alors « pour deux, ouvre sa fiche et ajuste les quantités ».

Coût des mesures : environ 0,49 USD.

### Textes de prompt A, B et C (validés par le propriétaire le 11 décembre 2026)

- **A. « Plat précis » (mode chef).** « Pour une fiche enregistrée, reprends les quantités et les étapes de read_recipe, ramenées au nombre de personnes du repas et arrondies à une mesure de cuisine ; ne renvoie pas à la fiche pour les quantités. » Il remplace « reprends les détails de read_recipe ou invite à ouvrir la fiche ».
- **B. Cartes (mode chef).** « L'UI affiche déjà les cartes recettes en parallèle : ne recopie pas les ingrédients des autres cartes, mais donne ceux du plat que tu choisis, avec leurs quantités. » Il remplace « inutile de recopier leurs ingrédients ».
- **C. Règle de durée.** Ajout : « Quand une fiche annonce une durée plus courte que la somme de ses étapes (une marinade, un repos), annonce la somme. » La réécriture des légumineuses sèches reprend la règle entière, donc cette phrase aussi.
- La consigne des portions privées (« si details_on_card=true, renvoie à la carte ») ne change pas.

| Six cas `repas.11` à `.16`, deux passes | Production (`fiche-apres`) | Serveur seul (`legum-apres`) | Serveur et textes (`abc-apres`) |
| --- | --- | --- | --- |
| Utilité | 3,08 | 3,67 | 3,75 |
| Justesse | 4,17 | 3,50 | 3,50 |
| Voix | 3,42 | 3,92 | 3,83 |
| Forme | 3,25 | 3,58 | 3,92 |
| Ensemble | 3,48 | 3,67 | 3,75 |
| Réponses qui citent la fiche | 7 sur 12 | 1 sur 12 | 1 sur 12 |

Questions habituelles (`abc-corpus-1`) : ensemble 4,34, comme `legum-corpus-1`, contre 4,20 en production ; justesse 4,52.
- **`repas.04`.** Il passe de 3533 à 4545 : « Pour deux, compte 350 g de blancs de poulet, 2 courgettes, ½ citron… », puis les étapes, au lieu de « ouvre sa fiche et ajuste les quantités ».
- Deux cas de substitution perdent deux points, sur des conseils sans lien avec la bibliothèque (le mirin d'une teriyaki, un gratin). Ils sont comptés comme du bruit du juge.

Ce qui reste :
- **Durée d'une fiche dont les étapes dépassent le temps annoncé.** Le texte C ne suffit pas : le chef annonce 50 minutes au lieu de 45 pour le poulet tandoori, et non la somme des étapes (environ 1 h 05). Une prochaine piste, côté serveur : additionner les durées écrites dans les étapes lues et donner ce total au modèle.
- **Réponse réécrite pour les pois chiches.** Elle ne dit plus pourquoi les pois chiches secs sont écartés, et ne propose pas de les mettre à tremper pour demain.
- **Ramen (`plat.05`).** Le chef ne propose pas de l'inscrire au menu de jeudi.

Coût des mesures avec les textes : environ 0,46 USD.

## Durée des étapes, bouton du menu et pois chiches demandés (11 décembre 2026, soir)

Les trois points restés après la PR #234. Le 11 décembre 2026, le propriétaire a validé trois points : la phrase des pois chiches demandés, la reprise des textes de la proposition de menu, et les heures limites.

Corrections :
- **Durée totale d'une fiche (`recipeTotalTime.ts`).** `read_recipe` additionne les durées écrites dans les étapes, avec le même lecteur que les minuteurs de cuisson (`findCookingDurations`). Il ajoute `total_time` dans deux cas : quand ces durées dépassent le temps de la fiche, ou quand une étape attend une nuit sans chiffre (`not_counted`).
  - Calcul : la préparation de la fiche, plus la plus longue de deux durées, soit la cuisson et le repos de la fiche, soit la somme des étapes. Le total est arrondi aux 5 minutes supérieures.
  - Une plage (« 20 à 25 minutes ») garde ses deux bornes. Une fenêtre (« 1 à 12 heures ») compte pour sa borne basse. Une tâche menée en parallèle n'ajoute que ce qui dépasse la durée qu'elle accompagne.
  - Ne sont pas comptés : une répétition (« toutes les 10 minutes »), une heure d'horloge, une limite, une astuce facultative.
  - Aucun texte de prompt n'est ajouté, seulement des chiffres et des extraits des étapes. La fiche fictive du banc passe par le même calcul.
  - Poulet tandoori : « 1 h 10 à 1 h 15 » au lieu de 45 minutes. Mousse au chocolat : 3 h 10, avec les 3 heures de prise au froid.
  - Aucune des 53 fiches classiques n'est touchée. Sur les 308 recettes importées, 52 reçoivent un total, pour la plupart de vraies marinades. Deux sur-comptes sont connus : une durée répétée entre parenthèses (« environ 1 h au total »), et un « Pendant ce temps » qui porte sur l'étape suivante.
- **Bouton « Mettre au menu jeudi soir » proposé par le serveur (`menuSlotOffer.ts`).** Le serveur propose le bouton quand toutes ces conditions sont réunies :
  - la demande nomme un repas à venir (« pour jeudi soir ») ;
  - une seule recette de la bibliothèque correspond au plat nommé ;
  - le créneau est libre et le plat n'est prévu aucun autre jour.

  Il reprend les textes de la proposition de menu existante : la consigne au chef, le libellé, la phrase envoyée au toucher et le message après l'ajout. Il ne propose plus le déjeuner du jour après 14 h, ni le dîner du jour après 21 h (heure de Paris). Le bouton est retiré si la réponse ne nomme pas le plat.
- **Contrôle des légumineuses sèches (`dryPulsesGuard.ts`).**
  - Ne déclenchent plus le contrôle :
    - un trempage pour demain annoncé dans la phrase voisine ;
    - « jusqu'à demain » et « la prochaine fois » ;
    - les haricots verts et le lait de coco.
  - Le déclenchent désormais :
    - « trempés la veille » ;
    - « pour le dîner », « à midi » et « dans une heure », qui désignent aujourd'hui.
  - Quand plusieurs demandes nomment un jour, c'est la plus récente qui compte.
  - Phrase validée, ajoutée à la consigne de réécriture quand la personne a demandé ces légumineuses ou un plat qui en est fait (houmous, chili, falafels…) : « La personne a demandé ces pois chiches ou ces haricots : ne les écarte pas sans le lui dire. Dis-lui en une seule phrase qu'ils sont secs et demandent un trempage de plusieurs heures puis une longue cuisson. Donne-lui un plat faisable avec son stock pour ce repas. Propose-lui aussi de les mettre à tremper ce soir pour faire son plat demain. »
- **Fiche trouvée par son nom (`libraryRecipeRead.ts`).** La lecture d'office couvre aussi une recette trouvée par `search_recipes` ou `read_recent_recipes` quand la demande nomme ce plat. Ce défaut est apparu pendant la mesure : sur `plat.01` (« Comment je fais mon dahl »), le chef n'avait pas lu la fiche et avait inventé des quantités (4234).

| Cas (utilité, justesse, voix, forme) | Avant (`abc-apres-1/2`) | Après (`dtm-apres-1/2`) |
| --- | --- | --- |
| `repas.11` : « Où j'ai l'intégralité des ingrédients » | 4344, 3344 | 4444, 4445 |
| `repas.12` : « Pas ouf, tu ne lis pas le stock » | 4343, 3344 | 5544, 4544 |
| `repas.13` : « Ça se mange pas solo » | 4444, 4444 | 3444, 4444 |
| `repas.14` : « Chez nous, on l'accompagne de poulet tandoori frit » | 4444, 4434 | 4444, 3344 |
| `repas.15` : « pas ouf » après les nouilles au tofu | 4344, 4344 | 5444, 5445 |
| `repas.16` : « un curry de pois chiches ce soir » | 3444, 4434 | 4544, 2532 |

Moyennes sur les douze réponses : utilité 3,75 → 3,92, justesse 3,50 → 4,25, voix 3,83 → 3,92, forme 3,92 → 4,00, « apprend » 3,08 → 3,67. Ensemble des quatre critères : 3,75 → 4,02.

Effets observés :
- **Durée.** Le chef annonce environ 1 h 10 à 1 h 15 pour le poulet tandoori dans 7 réponses sur 8, sans changement de consigne. Deux textes étaient proposés en plus, l'un pour la règle de durée, l'autre pour la description de `read_recipe`. Ils ne sont pas ajoutés.
- **Ramen (`plat.05`).** Le bouton apparaît dans les quatre passes (`dtm-corpus-1`, `dtm-plat-1` et `-2`, `dtm-plat05-3`). Notes : 3534 → 4544 sur le corpus, 4545 en passe seule. Le juge n'a pas rendu de note dans `dtm-plat-1` ni `dtm-plat-2`. Il reste un manque : le chef ne rappelle pas ce que le stock couvre déjà.
- **Pois chiches demandés (`repas.16`, quatre passes).**
  - Deux réponses sont bonnes :
    - une sans réécriture, notée 4544 ;
    - une réécrite avec la phrase validée (`dtm-note-2`), notée 5544. Le chef dit pourquoi les pois chiches secs sont écartés, propose de les mettre à tremper ce soir pour demain et donne un curry de lentilles corail.
  - Deux réponses restent mauvaises, notées 2532 et 2432. Le chef y propose un curry avec des pois chiches « déjà cuits » que le stock n'a pas. Le contrôle ne se déclenche pas, puisque des pois chiches déjà cuits ne demandent pas de trempage.

Questions habituelles (`dtm-corpus-1`, référence `abc-corpus-1`) : ensemble 4,34 → 4,28, justesse 4,52 → 4,41.
- **`plat.01`.** Il tombe de 5544 à 4234, car la fiche n'a pas été lue. Après correction, deux passes donnent 4445 et 5545 (`dtm-plat-1/2`), avec la fiche lue les deux fois.
- **`repas.02` et `repas.04`.** Ils baissent : 5545 → 4345 et 4545 → 3534. Les remarques du juge n'ont pas de lien avec ces changements (le riz mijoté dans le dahl, l'alternative proposée). Ces baisses sont comptées comme du bruit du juge.

Ce qui reste :
- **Pois chiches « déjà cuits » absents du stock.** C'est le cas de deux passes sur quatre de `repas.16`.
- **Ramen.** Rappeler ce que le stock couvre (`stock_covers`).
- **Durée totale.** Corriger les sur-comptes connus : une durée répétée entre parenthèses, un parallèle qui porte sur l'étape suivante.

Coût des mesures : environ 0,49 USD.

## Pois chiches « déjà cuits » absents du stock (11 décembre 2026, nuit)

Le premier point de la section précédente, laissé ouvert après la PR #236, corrigé côté serveur sans nouveau texte de prompt (accord du propriétaire le 11 décembre 2026).

- **Cause.** La personne demande « un curry de pois chiches ce soir, avec ce que j'ai ». Son stock ne contient que des pois chiches secs. Le chef propose pourtant « 250 g de pois chiches déjà cuits ». Le contrôle ne se déclenchait pas, puisque des pois chiches cuits ou en conserve n'ont pas besoin de trempage.
- **Correction (`dryPulsesGuard.ts`).** Trois conditions doivent être réunies :
  - la personne a demandé ces légumineuses ;
  - elle veut faire avec son seul stock (« avec ce que j'ai », « sans rien acheter », la même détection que pour les fiches) ;
  - le stock lu en entier ne contient que des légumineuses sèches.

  Une quantité de pois chiches ou de haricots prévue pour ce repas (« 300 g de pois chiches cuits », « 1 boîte de pois chiches ») déclenche alors la réécriture, avec la phrase validée (« Donne-lui un plat faisable avec son stock pour ce repas… »).
  - Une ligne du stock qui ne dit pas « secs » compte comme prête : dans le doute, la réponse n'est jamais réécrite.
  - Le trempage, un autre jour, ou une phrase voisine qui parle de demain ne déclenchent pas la réécriture.
  - Si le chef ajoute de lui-même des pois chiches que la personne n'a pas demandés, la règle de durée seule autorise encore les conserves et les légumineuses déjà cuites. Ce cas n'est pas traité, faute de texte validé.
- **Rejeu sur les 1 428 réponses distinctes archivées.** Quand la personne avait demandé des légumineuses, la nouvelle détection ne se déclenche que sur quatre réponses de `repas.16`, toutes mauvaises : les deux réponses aux pois chiches « déjà cuits » (`dtm-apres-2`, `dtm-note-1`) et deux plus anciennes aux pois chiches secs (`fiche-avant-1/2`). Aucune bonne réponse n'est touchée.

| `repas.16`, quatre passes | Avant (`dtm-apres-1/2`, `dtm-note-1/2`) | Après (`cuits-1` à `-4`) |
| --- | --- | --- |
| Notes (utilité, justesse, voix, forme) | 4544, 2532, 2432, 5544 | 5544, 5455, 5444, 5545 |
| Réponses avec des pois chiches cuits absents du stock | 2 sur 4 | 0 sur 4 |
| Réponses qui proposent le trempage pour demain | 2 sur 4 | 4 sur 4 |

Les quatre passes ont été réécrites. Chaque réponse finale dit pourquoi les pois chiches secs sont écartés, propose un curry de lentilles corail faisable avec le stock et suggère de mettre les pois chiches à tremper pour le lendemain.

Coût des mesures : environ 0,03 USD.

## Question du chef sur le menu (iPhone, 11 décembre 2026, 14 h 47)

Test du propriétaire après la mise en production de la PR #237 : « Je veux faire un ramen jeudi soir ». Le chef propose le Chicken Katsu Ramen et demande : « Tu veux que je le mette au menu jeudi soir ? ». Deux boutons s'affichent, « Oui, mets-le au menu » et « Non, je voulais juste une idée », mais pas le bouton « Mettre au menu jeudi soir » du serveur.

- **Cause, d'après les journaux de production.** La requête a exécuté `suggest_recipes_for_context`, puis `read_recipe`, puis `ask_clarification`. Le chef a posé sa question avec `ask_clarification`. Or cet outil a le niveau de risque « low », et l'offre du serveur est réservée aux tours qui n'ont fait que des lectures. Les deux boutons venaient donc des options de la question du chef.
- **Le banc ne le reproduit pas.** Avec la même phrase et le foyer fictif (`auto.06`, ajouté au corpus d'exploration), le bouton du serveur s'affiche dans les trois passes, avec les quantités de la fiche (`ramen-q-1` à `-3`). L'écart vient des vraies données ou des aléas du modèle.
- **Correction (`menuSlotOffer.ts`, `asksForMenu`).** Une question posée avec `ask_clarification` dont la question ou une option parle du menu ne bloque plus l'offre. Dans ce cas, c'est le bouton du serveur qui s'affiche à la place des options du chef. Toute autre question garde ses options et ne reçoit pas de bouton.
- **Reste à vérifier sur l'iPhone.** La réponse du test ne donnait pas de quantités, alors que la fiche avait été lue. Elle comptait aussi le poivre et l'huile parmi les achats. Le banc ne reproduit pas ce défaut, qu'il faudra revoir avec un nouvel essai.
- **Hors sujet.** Une erreur `TypeError` signalée à 14 h 47 min 19 s sur `/assistant` venait d'un onglet ouvert avant la mise en production. L'application s'est rechargée seule, et la conversation a continué une seconde plus tard.

Coût des mesures : environ 0,02 USD.
