# PRP V11-07 — Un chef dans la poche : il enseigne, fait progresser, planifie et achète bien

> Statut : Brouillon. Décisions D1 à D6 validées par l'utilisateur le 7 décembre 2026, ainsi que l'extraction de `propose_week_plan` hors de V11-04 ; les autres sont proposées. E1a, E1b, l'enregistrement des idées (D4) et E2 réalisés le 7 décembre 2026 (sections 5.1 à 5.3 et 6.1).
> Date : 2026-12-07.
> Priorité : P1 pour le plan de semaine rédigé par le chef (E1) et « le plus du chef » (E2) ; P2 pour la progression (E3, E4) et les prix tirés des tickets (E5) ; P3, exploratoire, pour les prix des autres enseignes (E6, E7).
> Dépendances : proposition de semaine et outils `propose_week_plan`, `apply_week_plan`, `add_week_missing` de [V11-04](PRP-V11-04-Assistant-Chef.md) E5, eux-mêmes fondés sur [V11-01](PRP-V11-01-Boucle-Menus-Courses.md) ; plafond de dépense de V11-04 E2 ; prix payés `purchase_prices` de V11-01 E5 ; configuration des modèles de [V10-03D](../V10/PRP-V10-03D-Agent-Modeles.md) ; politique mémoire de [V10-03C](../V10/PRP-V10-03C-Memoire-Fiable.md).
> Source : audit de l'assistant et mesures du 7 décembre 2026 ([rapports](../../docs/audits/2026-12-07-assistant-voix)), brief du propriétaire sur sa demande de menu de la semaine, échange du même jour.
> Estimation indicative : 6 à 8 semaines pour E0 à E5 pour une personne à temps plein ; E6 et E7 ne sont pas estimées avant leur décision d'ouverture.

## 1. Problème et résultat attendu

L'assistant répond juste et, depuis le 7 décembre, avec une voix (ensemble 3,93 → 4,34 sur 5 au banc de qualité). Il reste un assistant qui répond à une question. Le propriétaire veut un chef : quelqu'un qui apprend des choses, qui le fait passer au niveau supérieur, qui organise sa semaine et qui sait où acheter.

Mesure de départ sur la demande réelle de menu de la semaine, transposée sur un foyer fictif (cas `semaine.01`) :

- modèle actuel (`gpt-6-luna`) : 3/2/3/4. Cinq repas avec quantités, mais deux envies oubliées, les achats cochés non lus, aucun compte des ingrédients sur la semaine ;
- `gpt-6.1-sol` : la rédaction dépasse le délai de 20 s, la personne reçoit « 2 actions exécutées » ;
- la réponse de référence demande environ 2 500 tokens ; la sortie est plafonnée à 1 500.

Résultats attendus, chacun vérifiable :

1. « Fais-moi le menu de la semaine » produit un plan par créneau, fondé sur le stock, les achats cochés et les envies du message, avec décongélation, courses classées et restes enchaînés ; il s'applique au menu et aux courses par les commandes existantes, après confirmation.
2. Une réponse culinaire peut porter un « plus du chef » : une ligne qui apprend quelque chose, vraie et utile.
3. La personne voit sa progression (techniques pratiquées, cuisines explorées) et reçoit une proposition d'étape suivante fondée sur ce qu'elle a réellement cuisiné.
4. L'assistant sait dire où un produit a été payé le moins cher, à partir des seuls tickets de la personne, avec la date du prix.
5. La qualité se mesure au banc (`npm run benchmark:assistant:quality`) avant et après chaque étape.

## 2. Périmètre et limites

Inclus : couche de rédaction du plan de semaine et ses limites propres ; règle « le plus du chef » et son critère de banc ; référentiel des techniques et rattachement aux recettes ; niveau et étape suivante ; réponses de prix fondées sur `purchase_prices` ; cadrage et essai borné d'un agent de relevé de prix.

Exclus, traités ailleurs : calcul de la semaine, `update_menu`, `menu_add_missing` (V11-01) ; outils de planification, admission, flux d'étapes, plafond de dépense (V11-04) ; écritures de la liste (V11-05) ; notifications et foyer (V11-02) ; mesure d'usage (V11-06 D7).

Non-objectifs : dégrader la qualité des réponses selon l'abonnement ; faire écrire le menu ou les courses par le modèle (il ne transmet que des identifiants, comme en V11-04 D7) ; afficher un prix sans date ni source ; contourner une protection contre l'accès automatisé d'un site ; ouvrir la vente.

**Cadre produit.** [PRODUCT.md](../../PRODUCT.md), décision du 7 décembre 2026 : la boucle fiable passe avant la découverte et l'inspiration, et aucune ouverture publique n'est prévue avant 6 à 12 mois. Chaque étape de cette PRP sert une étape de la boucle (choisir, acheter, cuisiner) ; la monétisation est préparée, pas livrée.

## 3. État de départ

| Élément | État établi (7 décembre 2026) | Travail prévu |
| --- | --- | --- |
| Voix | [assistantVoice.ts](../../apps/api/src/services/assistant/assistantVoice.ts) ouvre le prompt et se rappelle avant chaque synthèse | Ajouter « le plus du chef » (E2) |
| Banc de qualité | 28 cas, 4 critères, deux foyers fictifs, préréglages `baseline`, `luna`, `luna-sol`, `sol` | Cinquième critère ; cas de progression et de prix |
| Modèles | `luna` partout : 0,05 à 0,08 centime et 3 s par réponse. `sol` partout : 4,57 contre 4,34 à 4,42, 1,6 centime et 7,5 s. Sol sur les seules recettes : aucun gain | Sol réservé au plan de semaine (D5) |
| Limites | 1 500 tokens de sortie (2 000 au plus), 20 s par appel (30 au plus), 45 s par demande, 0,15 USD par demande ([ModelConfig](../../apps/api/src/services/ai/ModelConfig.ts)) | Rôle `planning` avec ses propres bornes (D5) |
| Demande de repas avec le stock | Les outils sont restreints à `read_inventory` et `suggest_recipes_for_context` ; la liste de courses n'est pas lue | Le plan lit aussi les achats cochés non rangés |
| Semaine | V11-01 calcule une proposition sans état ; V11-04 E5 (non réalisée) l'expose à l'assistant | E1 s'appuie dessus |
| Journal de cuisine | [CookingJournalService](../../apps/api/src/services/cooking/CookingJournalService.ts), `cook_recipe`, `record_recipe_feedback` | Source de la progression (E3) |
| Prix | `purchase_prices` : prix payé, magasin, date, par produit, écrits par le rapprochement d'un ticket | Source de E5 |
| Abonnement | `userRateLimit` distingue gratuit et premium par des quotas horaires ; aucun droit de fonction | Droits de fonction (D2) |
| Localisation | `Permissions-Policy: geolocation=()` dans les règles de sécurité ; aucune position stockée | Décision D8 avant E6 |

## 4. Décisions

| # | Décision | Statut | Motif | Étape |
| --- | --- | --- | --- | --- |
| D1 | Deux axes séparés. **Progression** (apprenti, chef, chef étoilé) : le niveau de la personne, gratuit. **Abonnement** : le travail coûteux que l'assistant fait pour elle (plan de semaine, agent d'achat, programmes) | Validée le 7 décembre 2026 | Une réponse ordinaire coûte 0,05 centime, un plan de semaine 3 à 5 ; brider les réponses gratuites abîme la première impression | E0, E4 |
| D2 | Tant que le propriétaire est le seul utilisateur, son compte a tous les droits. Les droits de fonction existent dès E0, tous accordés | Validée le 7 décembre 2026 | Tester l'ensemble sans construire la vente | E0 |
| D3 | Plan de semaine en deux couches : le serveur calcule et détient la proposition, le chef la rédige et la justifie | Validée le 7 décembre 2026 | Un texte libre ne se range ni dans le menu ni dans les courses ; une proposition seule n'explique rien | E1 |
| D4 | Le chef peut ajouter au plan des plats hors bibliothèque (une envie sans fiche) ; ils sont marqués comme idées et ne s'appliquent au menu qu'après enregistrement comme recette | Validée le 7 décembre 2026 | La demande réelle mêlait fiches et envies ; le contrat de V11-04 interdit au modèle de recopier une recette dans une écriture | E1 |
| D5 | Nouveau rôle `planning` : `gpt-6.1-sol`, sortie jusqu'à 4 000 tokens, 60 s par appel, 90 s et 0,40 USD de réservation par demande. Les bornes des autres rôles ne changent pas | Validée le 7 décembre 2026 ; révise le non-objectif « ne pas relever les limites » de V11-04 pour ce seul rôle | Mesuré : la référence ne tient ni dans 1 500 tokens ni dans 20 s | E0, E1 |
| D6 | « Le plus du chef » : au plus une ligne par réponse, facultative, avec l'intitulé « Le plus du chef ». Elle donne le pourquoi d'un geste, un repère réutilisable ou un fait de cuisine établi (origine non disputée d'un plat) ; ni date, ni nom propre, ni légende d'origine. L'histoire détaillée d'un plat viendra d'un référentiel éditorial sourcé | Validée le 7 décembre 2026 (faits établis admis, intitulé visible) | Le modèle est fiable sur la technique (4,6 à 4,8) ; une anecdote historique inventée ne se vérifie pas | E2 |
| D7 | Progression calculée sans modèle à partir du journal de cuisine et d'un référentiel de techniques rattaché aux recettes | Proposée | Vérifiable, sans coût, cohérent avec « rien n'est affirmé sans données » | E3 |
| D8 | Aucune position n'est demandée avant E6. Les magasins de la personne sont ceux de ses tickets | Proposée | Les tickets suffisent pour E5 ; la géolocalisation est aujourd'hui interdite par l'en-tête de sécurité | E5, E6 |
| D9 | Relevé de prix sur les sites d'enseignes : essai réservé au compte du propriétaire, à la demande, sur la liste de la semaine, dans sa propre session de navigation ; résultats datés, non partagés entre comptes ; arrêt dès qu'un site refuse l'accès automatisé. Toute extension à d'autres comptes demande un avis juridique | Proposée | Conditions d'utilisation et droit des bases de données ; coût et lenteur d'un navigateur piloté | E7 |

## 5. Plan de semaine (E1)

Parcours : la personne demande sa semaine en nommant ses créneaux et ses envies. Le serveur lit le stock, les achats cochés non rangés et le menu existant, puis appelle la proposition de V11-01. Le rôle `planning` reçoit la proposition, le stock et le message, et rédige.

Contenu exigé de la réponse, repris des critères du propriétaire :

1. Un plat par créneau, justifié en une ligne rattachée à une envie ou à une contrainte.
2. Les noms et quantités du stock réel. Un produit annoncé dans le message mais absent du stock est cru, signalé en une ligne, avec la proposition de l'ajouter. Un achat coché non rangé compte.
3. Toutes les envies honorées, combinées quand c'est possible, variété répartie sur la semaine.
4. Le compte des ingrédients sur toute la semaine, d'où une liste de courses courte, classée indispensable ou optionnel, avec un repli pour un ingrédient clé absent.
5. Un calendrier de décongélation soir par soir.
6. La sécurité alimentaire dite sobrement.
7. Les restes enchaînés, des durées réalistes, le profil respecté.
8. Des recettes actionnables : quantités, quatre ou cinq étapes, durée.

Le compte des ingrédients (point 4) et le calendrier de décongélation (point 5) sont calculés par le serveur quand les plats viennent de la bibliothèque ; le modèle ne les estime que pour les idées hors bibliothèque, et le dit.

Application : les boutons « Appliquer au menu » et « Ajouter les manques aux courses » passent par `apply_week_plan` et `add_week_missing`, avec confirmation. Une idée hors bibliothèque propose « Ajouter à mes recettes » avant de pouvoir entrer au menu (D4).

Attente : étapes en direct (« Je lis ton stock », « Je compose ta semaine »), selon V11-04 D2 et D12. Sans le flux d'étapes de V11-04 E1, l'écran d'attente annonce une durée pouvant atteindre une minute.

### 5.1 Réalisé : E1a (7 décembre 2026)

- Rôle `planning` et limites propres, déclarées par la demande (`ModelInvocation.usePlanningLimits`) ; les autres rôles gardent leurs bornes, ce que vérifie `freezeConfig`.
- Reconnaissance sans modèle d'une demande de plusieurs repas et de ses créneaux (`weekPlan/weekPlanRequest.ts`) ; un jour déjà passé désigne celui de la semaine suivante.
- Outil de lecture `propose_week_plan` : la proposition V11-01 par semaine, sans les créneaux déjà prévus ou passés.
- Mode de l'agent : le serveur lit le stock, les courses cochées et la proposition, puis un seul appel du rôle `planning` rédige selon `weekPlan/weekPlanPrompt.ts`.
- Banc, cas `semaine.01`, corpus `assistant-quality-v3` : 3/2/3/4 avant ; 5/5/5/4, 5/4/4/4 et 5/5/4/4 sur trois passes ; un appel de modèle, 2 à 4 centimes, environ 40 s. Le reste du banc ne bouge pas (4,38 contre 4,34 et 4,42). Rapports dans [docs/audits/2026-12-07-assistant-voix](../../docs/audits/2026-12-07-assistant-voix).

### 5.2 Réalisé : E1b (7 décembre 2026)

- Après la rédaction, le serveur lit les titres du plan (« **Mercredi midi — Palak paneer** ») et retient les recettes de la bibliothèque que le chef a gardées dans leur propre créneau (`weekPlan/weekPlanApply.ts`). Une idée hors bibliothèque, ou une recette déplacée vers un autre créneau, n'est pas retenue.
- Pour chaque semaine concernée, il prépare une action à confirmer, `_apply_week_plan` : un outil interne qui n'est jamais proposé au modèle. Ses arguments viennent de la proposition détenue par le serveur, qui les enregistre dans le journal d'actions. Le modèle ne transmet rien, ce qui va plus loin que V11-04 D7.
- La confirmation exécute un seul `update_menu`, borné à la proposition : il est refusé si la proposition a expiré, si le profil a changé ou si un créneau a été pris entre-temps. Il s'annule par `undo_stock`. La confirmation dure autant que la proposition (30 minutes au plus) ; aucune action n'est proposée pour une proposition qui expire dans moins d'une minute.
- Aucune migration : le journal d'actions existant conserve ce que la confirmation exécutera.
- Le prompt demande au chef de garder sous leur nom exact les recettes de la bibliothèque qui conviennent ; seules ces recettes vont au menu d'un geste. Règle validée par le propriétaire le 7 décembre 2026.
- Banc, corpus `assistant-quality-v4` (la consigne de `semaine.01` intègre D4) : 5/5/4/4 sur deux passes. Une action est proposée, avec trois recettes de la bibliothèque sur cinq créneaux.
- Non fait : ajouter les manques de la semaine aux courses depuis l'assistant. L'écran Courses, vue semaine (V11-01 E3b), le fait déjà à partir du menu enregistré.

### 5.3 Réalisé : une idée du plan devient une recette (D4, 7 décembre 2026)

- Chaque idée hors bibliothèque d'un plan de semaine porte un bouton « Ajouter à mes recettes ». Les recettes de la bibliothèque n'en ont pas, puisqu'elles vont déjà au menu par `_apply_week_plan`.
- Le dialogue s'ouvre pré-rempli depuis le texte du chef : titre, portions, durée, ingrédients avec quantité et unité, étapes. La lecture (`planHeadings`, `parseIdeaBlock`) est dans `packages/shared/src/week-plan-text.ts`, et le serveur s'en sert aussi pour `keptLibraryMeals`. Rien n'est enregistré sans que la personne ait relu.
- Une case « Mettre aussi au menu de mercredi soir », cochée par défaut, apparaît quand le créneau est connu : le serveur enregistre les créneaux du plan avec le message (`metadata.week_plan_slots`).
- La route `POST /assistant/save-chef-idea` passe par la commande `save_recipe` : une seule transaction, une seule fois par `command_id`, ingrédients reliés aux produits, nettoyage porc/alcool conservé. Avec un créneau, un `update_menu` dont l'identifiant est dérivé de la commande le remplit s'il est encore vide ; sinon la recette reste enregistrée et la réponse le dit (`menu: 'slot_taken'`).
- Corrigé au passage : le dialogue existant (PRP-239) appelait `/api/api/assistant/save-chef-idea` et recevait une 404.

## 6. Le plus du chef (E2)

Une règle ajoutée à `assistantVoice.ts` : quand la réponse porte sur un plat ou un geste, terminer si c'est utile par une ligne qui apprend quelque chose (pourquoi on torréfie les épices, ce que change le repos d'une viande). Jamais sur une commande ni une lecture de stock.

Mesure : cinquième critère au banc, `apprend`, noté seulement sur les catégories culinaires. Seuil de sortie fixé en E0 après une passe de référence.

### 6.1 Réalisé : E2 (7 décembre 2026)

- La règle est dans `ASSISTANT_VOICE`, pour atteindre aussi les réponses de technique rédigées au premier appel. Texte validé avec le plan : une ligne facultative « **Le plus du chef :** », le pourquoi d'un geste, un repère ou un fait de cuisine établi ; ni date, ni nom propre, ni légende d'origine ; jamais après une commande, une lecture de stock, une liste de courses ou une question de date. `CHEF_PLUS_REMINDER` la rappelle à la synthèse du chef, et le plan de semaine en porte au plus une.
- Banc : juge `judge-v2`, corpus `assistant-quality-v5`. Le critère `apprend` est noté sur les 24 réponses culinaires et reste hors de l'« ensemble » à quatre critères, qui demeure comparable aux rapports précédents. Les lignes sont aussi comptées sans modèle.

| Passe | ensemble | justesse | forme | apprend | lignes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Référence 1 et 2 | 4,32 et 4,29 | 4,61 et 4,57 | 4,50 et 4,46 | 2,21 et 2,21 | 0 et 0 |
| Règle validée 1 et 2 | 4,27 et 4,29 | 4,64 et 4,39 | 4,36 et 4,54 | 2,96 et 2,92 | 12 et 13 sur 24 |
| Variante plus insistante 1 et 2 | 4,13 et 4,10 | 4,43 et 4,32 | 4,25 et 4,25 | 3,21 et 3,08 | 19 et 19 sur 24 |

- Aucune ligne sur les commandes, l'accueil ni la question de date, dans aucune passe. Aucun fait inventé dans les passes de la règle validée.
- Seuils : la règle validée gagne 0,7 point d'`apprend` sans dégrader l'ensemble, la justesse ni la forme au-delà du bruit. Elle n'atteint pas le seuil absolu de 3,5 que fixait le plan. Le juge donne 4 à un pourquoi exact et rarement 5 ; une réponse sans ligne vaut 1 à 3.
- La variante plus insistante (« le plus souvent », « jamais une consigne de plus ») monte à 3,1 ou 3,2, mais fait perdre environ 0,2 à la justesse, à la forme et à la voix, au-delà du bruit ; la forme baisse surtout sur des réponses déjà jugées longues. Elle n'est pas retenue.
- Limite connue : sans mémoire d'une conversation à l'autre, la même ligne peut revenir pour le même plat (« les lentilles corail se défont en cuisant… »).
- Rapports `e2-ref-*`, `e2-after-*` et `e2-v2-*` dans [docs/audits/2026-12-07-assistant-voix](../../docs/audits/2026-12-07-assistant-voix).

### 6.2 Premier essai en production (7 et 8 décembre 2026)

- Le plan de semaine a fonctionné du premier coup : quatre recettes de la bibliothèque, une confirmation. La carte « Mettre le plan au menu » affichait toutefois ses arguments en JSON ; corrigé à part (PR #193).
- « Pour jeudi soir, j'ai envie de ramen » recevait « aucune recette enregistrée » au-dessus d'une carte Chicken Katsu Ramen. Le moteur range dans `recent_suggestions` les recettes qui répondent mais demandent plus de trois achats ; l'écran les montre, le modèle ne les recevait pas. Elles lui sont désormais transmises (deux au plus) quand rien n'est faisable ou presque, et le prompt chef les fait proposer sous leur nom. Banc, cas `plat.05` (corpus v6) : 2/2/3/2 et 2/2/4/3 avant, justesse 5 sur les deux passes après, ensemble dans le bruit (4,10 et 4,21 contre 4,24 et 4,18).
- Règle des unités de cuisine, validée par le propriétaire le 7 décembre 2026 : petites quantités en gousses, brins, cuillères ou ½ citron, le reste en grammes ronds. Banc, `semaine.01` (corpus v7, besoins en grammes à virgule comme la vraie proposition) : sans la règle, « 5 g d'ail » quatre fois, « 17,5 g de jus », « 1 g de thym » ; avec, aucune petite quantité en grammes ni décimale. Notes inchangées.
- À trancher : sur « Pour jeudi soir, j'ai envie de… », le chef met parfois la recette au menu de lui-même. `add_recipe_to_meal_plan` est classé à faible risque, donc exécuté sans confirmation et annulable : c'est le comportement existant.
- Rapports `ramen-repro-2`, `v6-ref-*`, `fix-*` et `unites-*` dans [docs/audits/2026-12-07-assistant-voix](../../docs/audits/2026-12-07-assistant-voix).

### 6.3 Réalisé : angles morts (8 décembre 2026)

Une série exploratoire de 23 cas d'usage (`--corpus=explore`), hors du corpus de non-régression, a trouvé les angles morts ; décisions du propriétaire du 8 décembre 2026 : tout corriger, et « ajoute X » sans destination demande « liste de courses ou stock ? ».

- **Une envie ne modifie plus le menu.** « J'ai envie de ramen pour jeudi » ou « je pense faire le poulet demain » devient un bouton « Mettre au menu jeudi soir » ou « Déplacer au menu demain soir », qui exécute l'appel exact sans nouvel appel de modèle. Un ordre explicite (« mets… au menu », « décale… », « retire… ») ou un « oui » à notre question écrit tout de suite. Ceci tranche le point laissé ouvert en 6.2.
- **Le menu des 7 prochains jours est donné au modèle** à chaque demande, avec la date et l'identifiant de chaque repas ; la lecture du menu donne aussi la date et le jour.
- **Trois outils :** `move_meal_plan_entry` (faible risque, annulable, échange avec le repas du créneau cible), `remove_meal_plan_entry` (à confirmer, annulable), `read_menu_needs` (le calcul de l'écran Courses).
- **Allergies et ingrédients exclus du profil** vérifiés dans chaque réponse : une mention, même facultative ou « à part », est réécrite une fois sans eux, sinon remplacée par un court message. Exclusions et allergies sont strictes ; les ingrédients évités restent des préférences.
- **La garde porc et alcool** laissait passer l'usage mais bloquait la négation : « une carbonara sans lardons » effaçait toute la réponse. Elle ignore désormais « sans X », « remplace X par… » dans la même proposition.
- **Réponse en double :** le modèle écrit parfois un message de « commentaire » avant sa réponse finale, et le transport les collait. Seule la réponse finale est gardée quand le modèle la marque.
- **Règles de prompt validées :** une envie propose et demande ; « ajoute X » sans destination demande ; une question hors sujet reçoit une phrase, sans outil ; pas d'idées hors bibliothèque quand une recette de la bibliothèque répond, ni de réserve générique sur les quantités ; le repas prévu passe en premier pour « ce soir ».

| Passe (préréglage `luna`, juge `judge-v2`) | ensemble |
| --- | ---: |
| Série exploratoire v1, avant | 3,99 et 3,89 |
| Série exploratoire v2, après | 4,37 et 4,52 |
| Corpus de non-régression, référence (`fix-*`, v6) | 4,10 et 4,21 |
| Corpus de non-régression, après (`angles-v7-*`) | 4,29 et 4,29 |

Rapports et synthèse dans [docs/audits/2026-12-08-assistant-angles-morts](../../docs/audits/2026-12-08-assistant-angles-morts).

### 6.4 Réalisé : produits de base, calories, recette de la bibliothèque (8 décembre 2026)

Décisions du propriétaire du 8 décembre 2026 :
- **Produits de base :** seuls l'eau, le sel et le poivre se supposent. Le sucre, l'huile, le beurre, la farine, le vinaigre et le miel absents du stock sont nommés avec leur quantité ; « sans achat » ou « tu as tout » seulement si le stock couvre la recette. Un contrôle serveur demande une réécriture quand la réponse l'affirme à côté d'un produit de base absent.
- **Calories d'un plat :** une fourchette ronde par part, calculée à partir des quantités de la recette et dite estimée. Revient, pour la conversation seulement, sur la règle de PRP-227 (« pas d'estimation par le modèle ») ; les chiffres affichés par l'application restent déterministes, et « léger » ou « protéiné » reste réservé aux données mesurées. Le serveur lit la fiche quand une seule recette trouvée répond à la question.
- **Idées hors bibliothèque :** seulement quand aucune recette de la bibliothèque ne répond. Le tour de relance ne propose plus la recherche Web dans ce cas, et la section d'idées est retirée si la réponse propose la recette.

Mesures dans la synthèse de l'audit : ensemble inchangé au bruit près (série exploratoire 4,43 et 4,46, non-régression 4,30 et 4,23) ; les quatre cas visés passent.

### 6.5 Réalisé : vingt angles morts (8 décembre 2026)

Décisions du propriétaire du 8 décembre 2026, toutes des règles de prompt :
- **Plats classiques avec porc ou alcool :** le chef dit en une phrase que la version classique en contient et ce qui le remplace ici (« la carbonara classique se fait avec du guanciale ; ici, des courgettes le remplacent »). Le contrôle porc et alcool laisse passer cette référence, et le guanciale rejoint ses règles.
- **Repas d'invités :** un seul menu avec un parti pris, les quantités pour le nombre annoncé, puis les courses ; un repas d'invités ne passe plus par le plan de semaine.
- **Correction d'une quantité :** « non, plutôt 3 » vise le nouveau total.
- **Langue :** le chef écrit toute la réponse dans la langue de la personne.
- **Plan de six repas ou plus :** une recette de la bibliothèque tient en trois lignes, et les étapes restent pour les idées hors bibliothèque.

Côté serveur :
- la mémoire ne remplace plus une réponse, et l'allergie d'une invitée ne va pas au profil ;
- les ordres polis (« tu peux mettre … au menu ») sont exécutés ;
- un dessert ne lance plus de plan de semaine ;
- la dernière réponse est gardée jusqu'à 2 000 caractères ;
- une affirmation sans écriture ne retire que sa phrase.

Mesures : la série « trous » (20 cas) passe de 2,99 à 4,04 et 3,85 ; la non-régression reste dans le bruit (4,21 et 4,16 contre 4,30 et 4,23). Détails, cas restants et rapports dans [docs/audits/2026-12-08-assistant-angles-morts](../../docs/audits/2026-12-08-assistant-angles-morts).

### 6.6 Réalisé : cinq défauts restants (8 décembre 2026, soir)

- **Parts au menu :** « on sera six » inscrit le repas pour six, quantités adaptées dans le résultat ; sans migration.
- **Type de plat :** une mousse ne répond plus à « un gâteau » ; le chef propose un gâteau fait avec le stock.
- **Retrait nommé :** « Annule ça » dit quels articles seront retirés.
- **Correction de quantité :** outil `set_shopping_item_quantity` ; règle validée le 8 décembre 2026 : lire la liste, fixer la quantité de la ligne, ne jamais la retirer pour corriger.
- **Décision :** un plan de semaine long n'est pas un défaut, le propriétaire fait défiler sur son téléphone ; la forme compacte proposée est écartée.

Mesures dans [docs/audits/2026-12-08-assistant-angles-morts](../../docs/audits/2026-12-08-assistant-angles-morts).

### 6.7 Réalisé : questions de conseil (9 décembre 2026)

- **Trancher :** entre deux produits ou deux façons de faire, le chef donne son choix, le critère et quand l'autre est meilleur ; jamais « choisis celui que tu préfères ».
- **Repères établis :** protéines, calcium, matières grasses, sucres ajoutés, fibres, ce que la fabrication change ; ce qui est seulement étudié en une phrase ; ni guérison, ni dose, ni régime. La règle des outils n'interdit plus les éléments nutritifs absents de `read_food_guidance`.
- **Pas de redite :** ni conseil, ni quantité, ni durée déjà donnés.
- Validé par le propriétaire le 9 décembre 2026, formulation ferme comprise. Mesures dans [docs/audits/2026-12-08-assistant-angles-morts](../../docs/audits/2026-12-08-assistant-angles-morts).

### 6.8 Réalisé : Sol pour les conseils, contrôle des redites (9 décembre 2026)

- **Rôle `advice` :** les questions de conseil et de savoir-faire (« X ou Y ? », pourquoi, bienfaits, « c'est bien », différence, astuce, conservation, geste) sont rédigées par gpt-6.1-sol, 2 000 tokens et 30 s, avec une réservation de 0,60 USD et 60 s par tour. Le reste garde Luna.
- **Contrôle des redites :** une réponse qui redit la précédente est réécrite une fois avec la consigne validée ; jamais après une modification, une recette redonnée ou une demande de redire.
- Décisions du propriétaire du 9 décembre 2026 (3 à 10 s et quelques centimes acceptés par question). Mesure : questions de conseil de 3,8 à 4,6 sur 5, corpus habituel inchangé (4,29 et 4,30) ; détail dans [docs/audits/2026-12-08-assistant-angles-morts](../../docs/audits/2026-12-08-assistant-angles-morts).

- **Correctif du 9 décembre 2026 :** le dernier échange est toujours envoyé au modèle, et le budget du contexte passe à 3 000 tokens. Un profil et des souvenirs chargés faisaient tomber la réponse précédente de Sol, si bien que ni le modèle ni le contrôle des redites ne la voyaient.

- **Décision du 9 décembre 2026 (soir) :** la dernière réponse de l'assistant passe outre le filtre de confidentialité de l'historique, puisque c'est ce que la personne vient de lire. Une réponse qui disait « santé » était retirée quand le profil n'était pas partagé, et le chef se répétait.
- **Décisions du 9 décembre 2026 (21 h 22) :** une photo de plat est décrite pour le chef au lieu d'afficher « Aucune course reconnue », et la question n'est plus jamais bloquée. Quand la personne doute, le chef maintient ce qui est établi et ne s'excuse que d'une vraie erreur.
- **Décisions du 10 décembre 2026 :** quand un message parle d'un échange passé, le serveur cherche lui-même dans les autres conversations et le chef ne dit jamais se souvenir de ce qu'il ne voit pas. Un plat raté reçoit un diagnostic de chef, traité par Sol, comme « combien de temps au Ninja ». Le contrôle des redites compte les chiffres redits. Mesure dans [docs/audits/2026-12-08-assistant-angles-morts](../../docs/audits/2026-12-08-assistant-angles-morts/README.md).
- **Décisions du 10 décembre 2026 (suite) :** une phrase qui redit deux chiffres de la réponse précédente suffit à la faire réécrire. Le chef distingue le seuil de sécurité du point de cuisson idéal : la viande brune de volaille est sûre à 74 °C et tendre entre 80 et 90 °C. Les fiches de cuisson sourcées (D6) restent la suite prévue pour les autres viandes et poissons.
- **Décisions du 10 décembre 2026 (soir) :** une critique ne reçoit jamais d'excuses seules : une phrase au plus pour reconnaître, puis la proposition corrigée ; un usage du foyer (« chez nous, on l'accompagne de… ») s'applique tout de suite. Un plat qui ne fait pas un repas à lui seul se propose avec son féculent et la protéine ou le légume qui le complète. « L'intégralité des ingrédients » ou « sans rien acheter » ne laisse proposer que ce que le stock couvre. Une réponse faite d'excuses seules est réécrite une fois. Mesures : `docs/audits/2026-12-08-assistant-angles-morts/README.md`, section « Critique, repas complet et « tout en stock » ».
- **Décisions du 11 décembre 2026 :** en mode « repas avec ton stock », une fiche de la bibliothèque prête passe avant une idée maison, même si elle ne fait pas un repas à elle seule (rasam, dal, soupe). Un tel plat se sert avec son féculent, puis un ou deux accompagnements sont proposés en option, d'abord pris dans la bibliothèque. La durée annoncée couvre toutes les étapes, et un repas du jour n'utilise ni pois chiches ni haricots secs, sauf en conserve ou déjà cuits. Les cartes « À vérifier » ne s'affichent plus quand tout doit venir du stock. « T'es chef non ? » suivi d'une simple question de diagnostic reste un cas limite accepté. Mesures : `docs/audits/2026-12-08-assistant-angles-morts/README.md`, section « Fiche prête avant une idée maison ».
- **Suite du 11 décembre 2026 (accord du propriétaire) :**
  - le serveur lit lui-même les deux premières fiches qu'une suggestion trouve, aux seules portions que le modèle peut voir ;
  - une recette que la demande nomme (« ramen ») passe en tête et atteint le modèle ;
  - une réponse qui propose des pois chiches ou des haricots secs pour un repas du jour est réécrite sous la règle de durée.
  - trois textes de prompt validés : une fiche enregistrée est donnée avec ses quantités ramenées au nombre de personnes, sans renvoi à la fiche ; le plat choisi garde ses ingrédients et leurs quantités malgré les cartes ; la durée annoncée est la somme des étapes quand la fiche annonce moins.
  Détail et mesures : [compte rendu d'audit](../../docs/audits/2026-12-08-assistant-angles-morts/README.md#quantités-de-la-fiche-plat-nommé-et-pois-chiches-secs-11-décembre-2026-suite).
- **Suite du 11 décembre 2026, soir (accord du propriétaire) :**
  - `read_recipe` donne la durée totale d'une fiche dont les étapes dépassent le temps annoncé. Exemple : le poulet tandoori passe de 45 minutes à « 1 h 10 à 1 h 15 ».
  - Le serveur propose le bouton « Mettre au menu jeudi soir » quand la demande nomme un repas à venir libre. Il ne le fait jamais pour le déjeuner du jour après 14 h, ni pour le dîner du jour après 21 h.
  - Quand la personne a demandé les pois chiches secs, la réécriture dit pourquoi ils sont écartés et propose de les mettre à tremper pour demain. C'est une phrase validée.
  - Le serveur lit aussi la fiche d'un plat trouvé par son nom.
  - Quand la personne a demandé des pois chiches avec son seul stock, et que ce stock n'en contient que des secs, une réponse qui compte sur des pois chiches cuits ou en conserve est réécrite avec la même phrase validée. Résultat sur `repas.16` : quatre bonnes réponses sur quatre ([compte rendu](../../docs/audits/2026-12-08-assistant-angles-morts/README.md#pois-chiches-déjà-cuits-absents-du-stock-11-décembre-2026-nuit)).

  Détail et mesures : [compte rendu d'audit](../../docs/audits/2026-12-08-assistant-angles-morts/README.md#durée-des-étapes-bouton-du-menu-et-pois-chiches-demandés-11-décembre-2026-soir).
- **Correctif du 11 décembre 2026 (test sur l'iPhone, 14 h 47) :** quand le chef demande lui-même, avec `ask_clarification`, s'il doit mettre un plat au menu, le bouton « Mettre au menu jeudi soir » du serveur s'affiche quand même, à la place des options du chef. Détail : [compte rendu d'audit](../../docs/audits/2026-12-08-assistant-angles-morts/README.md#question-du-chef-sur-le-menu-iphone-11-décembre-2026-14-h-47).
- **À faire avant toute ouverture à d'autres personnes (accord du propriétaire, 9 décembre 2026) :** la case « Autoriser l'assistant à recevoir les contraintes et objectifs… » reste décochée par défaut, puisque les allergies sont des données de santé et qu'une case précochée ne vaut pas consentement. Mais elle est cachée tout en bas de Réglages → Profil alimentaire. Elle doit être remplacée par une question claire, posée au bon moment (en renseignant allergies ou goûts, ou au premier échange avec l'assistant), avec un bouton « Autoriser ».

Référentiel culturel (optionnel, après E2) : fiches courtes et sourcées par plat ou cuisine, sur le modèle de [FOOD-GUIDANCE](../../docs/FOOD-GUIDANCE-2026-11-10.md), lues par un outil de lecture.

## 7. Progression (E3, E4)

- **Référentiel de techniques** (E3) : une trentaine de techniques (saisir, braiser, émulsionner, frire, pâte levée, tadka…), chacune avec un niveau. Rattachement aux recettes par les étapes enregistrées, proposé par un modèle une fois par recette et corrigeable.
- **Niveau** (E3) : calculé à la lecture à partir des cuissons confirmées du journal ; jamais stocké comme un fait déclaré. Trois paliers : apprenti, chef, chef étoilé, avec des seuils fixés en E0.
- **Étape suivante** (E4) : l'assistant propose une recette de la bibliothèque qui introduit une technique nouvelle et faisable avec le stock. Un outil de lecture `read_cooking_progress` l'expose au modèle.
- **Programmes** (E4, droit d'abonnement) : suite de quatre à six recettes autour d'un thème (cuisine indienne du quotidien, fritures maîtrisées).

## 8. Acheter bien (E5 à E7)

| Étape | Contenu | Données | Condition d'ouverture |
| --- | --- | --- | --- |
| E5 | « Où ai-je payé ce produit le moins cher ? », total estimé de la liste par magasin habituel | `purchase_prices` de la personne seule | Assez de tickets rapprochés ; à constater en E0 |
| E6 | Panier réparti entre les magasins habituels ; magasins proches pour un ingrédient rare | Position consentie, source de lieux, Open Prices si la couverture est utile | Décision D8 ; couverture mesurée sur la liste réelle |
| E7 | Relevé de prix sur les sites d'enseignes par un agent navigateur | Pages lues à la demande | Décision D9 ; essai borné, compte du propriétaire |

Règles communes : un prix affiché porte sa date, son magasin et sa source ; un prix de plus de 60 jours est annoncé comme ancien ; l'assistant ne déclare pas un magasin « le moins cher » sur un seul produit.

E7, risques à instruire avant tout code : conditions d'utilisation des enseignes, protection de leurs bases de données, protections contre l'accès automatisé, prix dépendant du magasin choisi et d'une session, durée (plusieurs minutes pour une liste) et coût d'un navigateur piloté.

## 9. Découpage de réalisation

| Étape | Contenu | Dépend de | Sortie vérifiable |
| --- | --- | --- | --- |
| E0 | Droits de fonction (tous accordés au propriétaire), rôle `planning` et ses bornes, seuils du banc, constat des tickets disponibles | — | Tests de configuration ; passe de référence du banc |
| E1 | Plan de semaine en deux couches | V11-04 E5 (ou son extrait : `propose_week_plan`) | `semaine.01` au moins 4 sur chaque critère, deux passes ; application au menu confirmée et annulable |
| E2 | Le plus du chef, critère `apprend` | — | Critère au-dessus du seuil sans baisse de `justesse` ni de `forme` |
| E3 | Référentiel de techniques, niveau | Journal de cuisine | Niveau reproductible à partir d'un journal fictif |
| E4 | Étape suivante, programmes | E3 | Cas de banc « que cuisiner pour progresser » |
| E5 | Prix tirés des tickets | Tickets rapprochés | Réponses datées et exactes sur un jeu de tickets fictifs |
| E6 | Panier réparti, magasins proches | D8 | À définir à l'ouverture |
| E7 | Essai de relevé de prix | D9 | Rapport d'essai : couverture, durée, coût, refus rencontrés |

E1 et E2 sont indépendantes. E1 précède le reste de V11-04 : `propose_week_plan` en est extrait (validé le 7 décembre 2026). E1 se livre en deux temps : E1a, la rédaction du plan ; E1b, son application au menu et aux courses.

## 10. Vérification et risques

- Chaque étape qui touche un prompt ou un modèle passe le banc de qualité avant et après, deux passes au moins : l'écart entre deux passes identiques atteint 0,1 sur l'ensemble et 0,2 sur un critère.
- Le juge du banc est un modèle. Les rapports impriment chaque réponse ; la relecture du propriétaire reste la validation.
- Coût : le rôle `planning` entre dans le plafond de dépense de V11-04 E2. Sans ce plafond, il reste réservé au compte du propriétaire.
- Durée : la fonction qui porte l'API doit tenir 60 s ; à confirmer sur l'hébergement en E0, comme le demande V11-04 pour le flux.
- Données : le banc reste fictif. La demande réelle du 7 décembre n'est pas dans le dépôt ; son cas est transposé.

## 11. Questions ouvertes

1. Seuils des trois paliers de progression, et ce que voit un apprenti qui ne cuisine que des plats simples.
2. Le plan de semaine remplace-t-il ou complète-t-il l'écran Menus quand il est appliqué ?
3. Valeur du plafond par demande pour `planning` et nombre de plans par semaine dans l'offre gratuite future.
4. E7 : agent dans le navigateur de la personne, ou service côté serveur ; la seconde forme ne s'ouvre pas sans avis juridique.
