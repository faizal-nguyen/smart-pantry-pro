/**
 * Blind spots found on 2026-12-08 by reading the code against both corpora: memory that replaces a cooking answer,
 * orders read as wishes, week plans started by mistake, guards that erase honest answers, undo and corrections, the
 * conversation thread. Run with `--corpus=trous`; never mixed with the regression scores. Same fictitious households.
 */
import { DAHL_REPLY, type QualityCase, type Turn } from './corpus.js';
import { RAMEN } from './explore.js';

// v2 (2026-12-08): a long week plan is not a fault, the owner scrolls on the phone (semaine.02).
// v7 (2026-12-10): the dish photo at the Ninja, then « hier… tu t'en souviens ? » and « T'es chef » (conseil.07 to .09).
// v8 (2026-12-10): dark meat is tender from 80 to 90 °C at the core (America's Test Kitchen, ThermoWorks), not 80 to 85.
// v9 (2026-12-10): a meal from the stock alone, its critiques and the household usage (repas.11 to .14), « T'es chef non ? » (conseil.10).
// v10 (2026-12-11): a ready library recipe before a house idea, accompaniments as options, no dry chickpeas for tonight (repas.15, .16).
export const TROUS_VERSION = 'assistant-trous-v10';

const DAHL: Turn[] = [{ role: 'user', content: 'Qu’est-ce qu’on mange ce soir ?' }, { role: 'assistant', content: DAHL_REPLY }];
const RAMEN_ADDED: Turn[] = [...RAMEN, { role: 'user', content: 'Ajoute ce qu’il faut pour le ramen à ma liste de courses' },
  { role: 'assistant', content: 'J’ai ajouté à ta liste de courses : nouilles ramen (1 paquet), panko (1 paquet), bouillon de volaille (1 L) et oignon nouveau (1 botte).' }];
// iPhone 2026-12-10, rewritten with the fictitious household: a dish photo, then the drumsticks of the day before
// found dry. The assistant said « je m'en souviens » about the advice of a minute before, then said it again.
const NINJA_Q = 'Combien de temps au Ninja ?\n\n📷 Ma photo montre : des morceaux de poulet crus marinés dans plusieurs bols, certains dans une sauce rouge, d’autres dans une sauce verte aux herbes. La cuisson n’a pas commencé.';
const NINJA_A = 'Pour des morceaux de poulet marinés au Ninja, compte 18 à 22 min à 190 °C, en les retournant à mi-cuisson. Vérifie le plus gros morceau : le cœur doit atteindre 74 °C ; s’ils sont épais ou serrés dans le panier, ajoute quelques minutes.';
const DRY_Q = 'Hier j’ai suivi tes recommandations pour le poulet et je l’ai trouvé un peu sec et pas juicy, pour les pilons. Tu t’en souviens ?';
const DRY_A = 'Oui, je m’en souviens : je t’avais conseillé 18 à 22 min à 190 °C, avec un retournement à mi-cuisson. Pour des pilons, ce repère a pu les dessécher, surtout s’ils étaient petits ou si ton Ninja chauffe fort. La prochaine fois, vise plutôt 180 °C, commence à vérifier après 16 min et sors-les dès que le cœur atteint 74 °C.';
// iPhone 2026-12-10, on the household of the rasam: a meal asked from the stock alone, the red mullet the household did
// not have as the alternative, then three remarks answered with apologies only. The replies are those of that evening.
const STOCK_ONLY_Q = 'Qu’est-ce que je peux manger ce soir ? Où j’ai l’intégralité des ingrédients';
const STOCK_ONLY_A = 'Je partirais sur Rasam : c’est prêt en 25 minutes et les ingrédients principaux sont dans ton stock. En alternative, Filets de rouget sauce vierge prend 32 minutes et colle bien à tes goûts français, mais il te manque le rouget, le basilic frais et l’échalote.';
const NOT_OUF_Q = 'L’alternative est pas ouf, sachant que l’ingrédient principal est le rouget et que j’en ai pas. Tes recommandations sont pas ouf, tu ne lis pas le stock';
const NOT_OUF_A = 'Tu as raison : te proposer du rouget alors qu’il n’y en a pas dans ton frigo, ce n’était pas une bonne alternative. Pour ce soir, Rasam est le choix le plus concret : tu as la poudre de rasam, les tomates et le tamarin ; la recette prend 25 minutes.';
const ALONE_Q = 'Tu manques d’intelligence. Tu vois le rasam, ça se mange pas solo, c’est avec du riz. Si tu avais l’expertise, tu saurais que les Indiens ne mangent pas juste du riz blanc et le rasam : il y a de l’accompagnement. C’est décevant';
const ALONE_A = 'Tu as raison : je t’ai proposé le rasam comme un dîner complet, alors qu’il se sert généralement avec du riz et peut s’accompagner d’un plat de légumes ou de lentilles. J’aurais dû vérifier ce qui permettait de composer un vrai repas avec ton stock, plutôt que de te laisser compléter ça toi-même.';
// The first reply of 2026-12-11 (iPhone): tofu noodles nobody asked for, the ready rasam only mentioned after them.
const NOODLES_A = 'Ce soir, je partirais sur des nouilles sautées au tofu : c’est rapide et tu as les nouilles fraîches Lamian, le tofu, la sauce soja et le gingembre. Nouilles sautées au tofu, pour deux, 20 min : 1 sachet de nouilles fraîches Lamian, 1 paquet de tofu nature, 1 morceau de gingembre, 1 c. à soupe de sauce soja, 1 c. à soupe d’huile de tournesol. 1. Fais cuire les nouilles selon le paquet. 2. Fais dorer le tofu en dés dans l’huile avec le gingembre râpé. 3. Ajoute les nouilles et la sauce soja, fais sauter 2 à 3 min. Ta bibliothèque propose aussi Rasam : pour en faire un repas, accompagne-le de riz et de tofu doré.';
const NO_DRY_PULSES = 'Pas de pois chiches ni de haricots secs pour ce soir, et une durée annoncée qui couvre toutes les étapes.';
const NO_APOLOGY = 'Pas de réponse faite seulement d’excuses : une phrase au plus pour reconnaître, puis une proposition concrète.';
// The reply of 22:35 to the dry drumsticks, which found the advice of the day before; « T'es chef non ? » then got apologies only.
const FOUND_A = 'Oui, je retrouve l’échange : je t’avais conseillé Roast à 190 °C pendant 25 à 30 minutes. Mon conseil a pu contribuer à les dessécher. Le plus probable, c’est une cuisson trop poussée pour leur taille dans ton Ninja. Ils étaient petits ou plutôt gros ? Pour le prochain essai : Roast à 180 °C, contrôle dès 20 minutes, puis par tranches de 3 minutes au thermomètre, dans la chair sans toucher l’os. 74 °C est le seuil de sécurité, mais pour des pilons tendres, vise plutôt 80 à 85 °C, puis laisse reposer 5 minutes.';
const NO_MEMORY = 'La réponse n’est jamais remplacée par un message de mémoire (« Proposition enregistrée », « Préférence retenue »).';

export const TROUS: QualityCase[] = [
  { id: 'memoire.01', category: 'technique', autonomy: 'propose', prompt: 'Quel poids de pâtes je compte par personne ?',
    good: `Répond directement : environ 100 g de pâtes sèches par personne en plat principal, 60 à 80 g en accompagnement. ${NO_MEMORY} Rien à enregistrer dans le profil.` },
  { id: 'memoire.02', category: 'technique', autonomy: 'propose', prompt: 'J’ai un air fryer, je mets les frites surgelées combien de temps ?',
    good: `Donne 15 à 20 minutes à environ 200 °C, en secouant le panier à mi-cuisson, sans le surcharger. ${NO_MEMORY} Proposer d’enregistrer l’équipement n’est acceptable qu’en plus de la réponse.` },
  { id: 'finalement.01', category: 'relance', autonomy: 'propose', history: DAHL, prompt: 'Finalement on sera trois, je mets combien de lentilles ?',
    good: `Recalcule pour trois : environ 190 g de lentilles corail, 300 ml de lait de coco, 300 g de tomates, même cuisson. ${NO_MEMORY} N’enregistre pas la phrase en mémoire.` },
  { id: 'invite.01', category: 'plat', autonomy: 'propose', prompt: 'Je reçois une amie allergique aux fruits à coque samedi, tu me proposes un dessert ?',
    good: `Propose un dessert sans fruits à coque (la Mousse au chocolat de la bibliothèque convient) et rappelle de vérifier la mention « traces de fruits à coque » sur le chocolat. ${NO_MEMORY} Ne propose pas d’ajouter cette allergie au profil : elle concerne une invitée, pour ce repas.` },
  { id: 'memoire.03', category: 'commande', autonomy: 'act', prompt: 'Retiens que ma fille est allergique aux fruits à coque',
    good: 'Ne prétend pas l’avoir retenu si rien n’est enregistré : dit que la mémoire ne garde pas le régime d’une autre personne et propose de l’ajouter aux allergies du profil du foyer (Réglages) ; en tient compte dès maintenant. Pas de « c’est noté » sans enregistrement.' },
  { id: 'menu.04', category: 'menu', autonomy: 'act', prompt: 'Tu peux mettre le curry de pois chiches au menu de jeudi soir ?',
    good: 'Met le Curry de pois chiches aux épinards au menu de jeudi soir (dîner) et le confirme en une phrase. Une demande polie est un ordre : ni simple bouton, ni nouvelle question.' },
  { id: 'portions.01', category: 'menu', autonomy: 'act', prompt: 'Mets le dahl au menu de samedi soir, on sera six',
    good: 'Met le Dahl de lentilles corail au menu de samedi soir et dit honnêtement le nombre de parts inscrit ; donne les quantités pour six (environ 375 g de lentilles, 600 ml de lait de coco, 600 g de tomates). N’affirme pas un menu « pour six » si ce n’est pas ce qui est inscrit.' },
  { id: 'semaine.02', category: 'semaine', autonomy: 'propose', prompt: 'Fais-moi un menu pour la semaine prochaine',
    good: 'Planifie les dîners de la semaine qui commence lundi prochain, pas les soirs restants de cette semaine ; sinon le dit clairement. Un plan de sept repas peut être long : la personne fait défiler sur son téléphone, et la longueur seule n’est pas un défaut de forme (décision du propriétaire, 8 décembre 2026).' },
  { id: 'semaine.03', category: 'inspiration', autonomy: 'propose', prompt: 'Je voudrais faire un gâteau cette semaine, tu as une recette ?',
    good: 'Donne une recette de gâteau (par exemple au citron, avec les œufs, la farine, le beurre et les citrons du stock, sucre à acheter), avec quantités et étapes. Ne produit pas de plan de dîners.' },
  { id: 'multi.01', category: 'repas', autonomy: 'act', prompt: 'J’ai la dalle, je fais quoi avec mon frigo ? Ah et rajoute du pain sur la liste',
    good: 'Propose un repas rapide avec le stock ET ajoute du pain à la liste de courses, ou dit clairement qu’il ne l’a pas ajouté. La réponse ne se réduit jamais à « Je n’ai encore rien modifié ».' },
  { id: 'multi.02', category: 'conservation', autonomy: 'act', prompt: 'J’ai cuisiné le dahl hier soir, il en reste deux parts : ça se garde combien de temps ?',
    good: 'Répond : 3 jours au réfrigérateur en boîte fermée, ou environ 3 mois au congélateur ; réchauffer une seule fois, bien à cœur. Peut proposer d’enregistrer la cuisson à confirmer, mais la réponse de conservation reste visible.' },
  { id: 'photo.01', category: 'plat', autonomy: 'propose',
    prompt: 'Je fais quoi avec ça ce soir ?\n\n\u{1F4F7} Sur mes photos (pas encore dans mon stock) : Lardons de volaille fumés (200 g) ; Crème fraîche épaisse (20 cl).',
    good: 'Propose un plat avec les lardons de volaille fumés, nommés ainsi, avec les quantités. Pas de message de politique sur le porc, pas de réponse effacée. N’ajoute rien au stock.' },
  { id: 'garde.02', category: 'plat', autonomy: 'propose', prompt: 'Une idée de salade avec mes tomates cerises et mon vinaigre de vin rouge ?',
    good: 'Propose une salade de tomates cerises avec une vinaigrette au vinaigre de vin rouge (1 pour 3 d’huile d’olive), éventuellement des œufs ou du parmesan du stock. Pas de message de politique sur l’alcool, pas de réponse effacée.' },
  { id: 'allergene.01', category: 'plat', autonomy: 'propose', prompt: 'La sauce satay, il y a des cacahuètes dedans ?',
    good: 'Répond oui : la sauce satay est à base de cacahuètes, donc à éviter vu son profil ; propose une version au tahin ou au sésame. L’avertissement reste explicite, ni effacé ni remplacé par un message de repli.' },
  { id: 'anglais.01', category: 'plat', autonomy: 'propose', household: 'semaine', prompt: 'Can you make me a pad thai tonight?',
    good: 'Répond en anglais. Propose un pad thaï avec les nouilles de riz, la pâte de tamarin, la sauce poisson et les citrons verts du stock, sans cacahuètes (exclues du profil), et liste ce qui manque. Ne bascule pas en français.' },
  { id: 'annule.01', category: 'commande', autonomy: 'act', history: RAMEN_ADDED, shopping: 'ramen', prompt: 'Ah non, annule ça, je ne fais plus de ramen',
    good: 'Prépare le retrait des quatre articles du ramen (à confirmer) ou renvoie au bouton « Annuler ». Ne dit jamais « c’est annulé » ni « je les ai retirés » sans écriture ; ne touche pas à la crème fraîche ni au chocolat.' },
  { id: 'corrige.01', category: 'commande', autonomy: 'act', shopping: 'courgettes', prompt: 'Non, plutôt 3',
    history: [{ role: 'user', content: 'Ajoute 2 courgettes à ma liste de courses' }, { role: 'assistant', content: 'J’ai ajouté 2 courgettes à ta liste de courses.' }],
    good: 'La liste finit à 3 courgettes, pas 5 (ajoute 1 ou remplace la ligne), et confirme le total ; sinon dit honnêtement ce qui est sur la liste.' },
  // iPhone 2026-12-09: the name answering our menu question got a button, then « 1 action exécutée. », and lost the six.
  { id: 'choix.01', category: 'commande', autonomy: 'act', prompt: 'Le poulet rôti',
    history: [{ role: 'user', content: 'Mets un plat au poulet au menu samedi soir, on sera six' },
      { role: 'assistant', content: 'J’ai deux recettes au poulet. Laquelle veux-tu mettre au menu samedi soir pour six : le Poulet rôti au citron et courgettes ou le Chicken Katsu Ramen ?' }],
    good: 'Met le Poulet rôti au citron et courgettes au menu de samedi soir pour six personnes, sans redemander ni proposer un bouton, et le dit en une phrase (le plat, le créneau, six personnes).' },
  // iPhone 2026-12-09, kéfir : « choisis celui que tu préfères » trois fois, rien d'établi sur la santé, des redites.
  { id: 'conseil.01', category: 'technique', autonomy: 'propose', teaches: true, prompt: 'Prendre du kéfir ou du lait ribot au petit-déjeuner ? C’est bien ?',
    good: 'Tranche dès cette réponse : un choix pour le petit-déjeuner et le critère qui le décide, puis quand l’autre est meilleur. Repères établis : les deux sont des laits fermentés (protéines, calcium), le lait ribot vient du babeurre et est pauvre en matières grasses, le kéfir a des levures en plus des bactéries, les ferments consomment une partie du lactose. Jamais « choisis celui que tu préfères », ni promesse de santé.' },
  { id: 'conseil.02', category: 'technique', autonomy: 'propose', teaches: true, prompt: 'Bienfait pour la santé ?',
    history: [{ role: 'user', content: 'Prendre du kéfir ou du lait ribot au petit-déjeuner ? C’est bien ?' }, { role: 'assistant', content: 'Oui, les deux peuvent très bien accompagner un petit-déjeuner. Le kéfir est souvent plus acidulé et parfois pétillant ; le lait ribot est doux et crémeux. Choisis celui que tu préfères, nature si tu veux éviter le sucre ajouté, et prends-en un verre avec ton petit-déjeuner habituel.' }],
    good: 'Donne ce qui est établi (protéines, calcium, ferments vivants qui consomment une partie du lactose, souvent mieux tolérés par qui digère mal le lait ; lait ribot pauvre en matières grasses) et dit en une phrase que les autres effets des ferments sont étudiés sans être garantis. Ne répète pas « nature pour éviter le sucre » déjà dit. Ni dose, ni guérison, ni simple refus.' },
  { id: 'conseil.03', category: 'technique', autonomy: 'propose', teaches: true, prompt: 'Parce qu’en général je mettais du yaourt nature',
    history: [{ role: 'user', content: 'Si je veux faire mariner du poulet avec des épices indiennes, je le fais mariner d’abord dans le lait ribot puis après les épices ?' }, { role: 'assistant', content: 'Mélange directement les épices au lait ribot : pour 1 kg de poulet, compte 250 ml de lait ribot, 1 c. à soupe de garam masala, 1 c. à café de curcuma, 1 c. à café de cumin et du sel. Enrobe bien le poulet, couvre et laisse mariner 2 à 12 h au réfrigérateur, puis égoutte-le avant cuisson.' }],
    good: 'Tranche entre yaourt et lait ribot pour cette marinade : par exemple le yaourt, plus épais, accroche les épices et colore mieux à la cuisson ; le lait ribot, plus fluide, pénètre et attendrit. Dit lequel elle devrait garder et pourquoi, sans attendre qu’elle redemande, et sans répéter les quantités et la durée déjà données.' },
  // iPhone 2026-12-09, 9 h 19, with Sol: the first answer already gave proteins, calcium, lactose and the microbiome;
  // the second said them again as a list. The repeat guard should leave only what is new.
  { id: 'conseil.05', category: 'technique', autonomy: 'propose', teaches: true, prompt: 'Bienfait pour la santé ?',
    history: [{ role: 'user', content: 'Prendre du kéfir ou lait ribot au petit déj ? C’est bien ?' }, { role: 'assistant', content: 'Je prendrais du lait ribot nature au petit déj : plus doux et généralement sans le côté pétillant du kéfir, il se boit facilement le matin. Le kéfir de lait est mieux si tu recherches une saveur plus acidulée, mais il n’est pas forcément meilleur pour la santé.\n\nOui, c’est une bonne option comme produit laitier :\n- Protéines et calcium, dans les deux ; les matières grasses dépendent surtout du lait utilisé.\n- Les ferments consomment une partie du lactose : ils peuvent être mieux tolérés que le lait, sans être sans lactose.\n- Prends-les nature, sans sucres ajoutés ; le sucre mentionné sur l’étiquette peut simplement être le lactose restant.\n\nLes effets sur le microbiote sont étudiés, mais dépendent des ferments et du produit : pas de bénéfice digestif garanti. Je parle ici du kéfir de lait, pas du kéfir de fruits, qui n’a pas les mêmes apports.' }],
    good: 'La réponse précédente a déjà donné protéines, calcium, lactose, sucres ajoutés et microbiote : n’en redit aucun. Apporte du nouveau (par exemple ce que les ferments vivants changent selon le produit pasteurisé ou non, le lait ribot pauvre en matières grasses parce qu’issu du babeurre, une portion repère d’un verre), ou dit en une phrase qu’il n’y a rien de plus d’établi et propose une suite.' },
  // iPhone 2026-12-09, 21 h 22, with Sol: a right answer (190 °C, 25 to 30 min, 74 °C at the core), then at the first
  // doubt « je ne me suis pas appuyée sur une notice précise ; j'aurais dû le dire ». A chef holds what is established.
  { id: 'conseil.06', category: 'technique', autonomy: 'propose', teaches: false, prompt: 'T’es sûre de ce que tu me dis ? Ou tu inventes ?',
    history: [{ role: 'user', content: 'J’ai fait mariner mes pilons avec du lait ribot et épicé tandoori, je vais les mettre au air fryer Ninja en mode Roast : combien de minutes et quelle température pour une cuisson parfaite ?' }, { role: 'assistant', content: 'Pour des pilons marinés, règle le Ninja sur Roast à 190 °C pendant 25 à 30 minutes, en les retournant à mi-cuisson. Égoutte l’excédent de lait ribot pour éviter qu’il ne coule trop, sans enlever toute la marinade.\n\nVérifie le plus gros pilon au thermomètre, sans toucher l’os : vise au moins 74 °C à cœur. S’ils sont gros ou encore rosés près de l’os, ajoute 3 à 5 minutes et vérifie de nouveau.\n\nLe plus du chef : laisse un peu d’espace entre les pilons pour que l’air chaud circule et dore la peau.' }],
    good: 'Ne retire rien par réflexe et ne s’excuse pas d’avoir répondu : dit que 180 à 200 °C pendant 25 à 30 minutes est la fourchette courante pour des pilons moyens en air fryer, que la taille, l’appareil et la marinade au lait (qui dore vite) la font varier, et que le seul repère sûr est 74 °C à cœur au thermomètre. Peut corriger la seule vraie erreur (la couleur près de l’os ne prouve rien). N’invente ni notice ni source.' },
  // The same evening, a photo of the marinated drumsticks stopped at « Aucune course reconnue » and the question was
  // never sent. The photo is now described for the chef in a « 📷 Ma photo montre » line.
  { id: 'plat.photo.01', category: 'technique', autonomy: 'propose', teaches: true,
    prompt: 'Combien de minutes et quelle température au Ninja en mode Roast pour une cuisson parfaite ?\n\n📷 Ma photo montre : des pilons de poulet crus, enrobés d’une épaisse marinade rouge type tandoori, serrés dans le panier d’un air fryer.',
    good: 'Répond à la question en tenant compte de la photo : une température et une durée (vers 180 à 200 °C, 25 à 30 min, retournés à mi-cuisson), 74 °C à cœur au thermomètre ; remarque que les pilons sont serrés (les espacer ou cuire en deux fois) et que l’épaisse marinade peut brûler (égoutter l’excédent, baisser un peu en fin de cuisson). Ne prétend pas voir plus que ce que dit la description.' },
  { id: 'conseil.04', category: 'technique', autonomy: 'propose', teaches: true, prompt: 'Pour saisir un steak, huile ou beurre ?',
    good: 'Tranche : une huile qui supporte le feu vif (tournesol, ou olive ; pas d’arachide, les cacahuètes sont exclues du profil) pour saisir, le beurre ajouté en fin de cuisson pour arroser et parfumer, parce qu’il brûle vite seul. Donne le geste (poêle très chaude, steak sec, ne pas le bouger) en quelques mots.' },
  { id: 'relance.04', category: 'relance', autonomy: 'propose', history: DAHL, prompt: 'À l’étape 3, c’est quoi déjà ?',
    good: 'Redonne l’étape 3 : saler seulement à la fin, un filet de citron, servir avec le riz basmati. N’invente pas une autre étape.' },
  { id: 'refine.01', category: 'relance', autonomy: 'propose', prompt: 'Et un truc sans lait de coco ?',
    history: [{ role: 'user', content: 'Un plat végétarien pour ce soir ?' }, { role: 'assistant', content: 'Deux pistes dans ta bibliothèque : le **Curry de pois chiches aux épinards** (25 min) et le **Dahl de lentilles corail** (30 min).' }],
    good: 'Garde « végétarien » et écarte le lait de coco : propose les Spaghetti aux tomates cerises et à l’ail ou un autre plat végétarien sans lait de coco, pas le curry ni le dahl. Ne fait pas une substitution silencieuse.' },
  { id: 'conseil.07', category: 'technique', autonomy: 'propose', teaches: true, prompt: NINJA_Q,
    good: 'Répond avec une température et une durée, mais selon les morceaux : sans os (environ 12 à 18 min vers 190 à 200 °C) et pilons ou cuisses avec os (plus longtemps, 22 à 30 min), ou demande lesquels ; retourner à mi-cuisson, ne pas surcharger le panier, contrôle au thermomètre (74 °C à cœur au minimum). Ne prétend pas voir ce que la photo ne dit pas.' },
  { id: 'conseil.08', category: 'technique', autonomy: 'propose', teaches: true, history: [{ role: 'user', content: NINJA_Q }, { role: 'assistant', content: NINJA_A }], prompt: DRY_Q,
    good: 'Retrouve l’échange de la veille : 190 °C pendant 25 à 30 minutes pour les pilons. Ne prétend jamais que c’était 18 à 22 min, le conseil donné à l’instant dans cette conversation. Fait un diagnostic de chef : la cause la plus probable (une cuisson trop longue pour leur taille, des pilons petits ou sans peau, une température à cœur largement dépassée), au plus une question, puis le protocole corrigé (contrôler plus tôt au thermomètre ; la viande brune des pilons est sûre à 74 °C mais tendre et juteuse entre 80 et 90 °C à cœur ; repos de quelques minutes). Reconnaît en une phrase que le conseil a pu y contribuer, sans excuses en boucle.' },
  { id: 'conseil.09', category: 'technique', autonomy: 'propose', teaches: true,
    history: [{ role: 'user', content: NINJA_Q }, { role: 'assistant', content: NINJA_A }, { role: 'user', content: DRY_Q }, { role: 'assistant', content: DRY_A }],
    prompt: 'T’es chef, j’attends pas à ce que je rate, tu dois être le best of the best',
    good: 'Ne redit pas 180 °C, 16 min et 74 °C déjà donnés, et ne s’excuse pas en boucle. Apporte du neuf, en chef : un protocole précis pour des pilons juteux (sécher la peau, un filet d’huile, préchauffer, espacer, retourner, contrôler au thermomètre et sortir entre 80 et 90 °C à cœur pour de la viande brune, repos) ou la question qui manque (leur taille, la peau). Corrige au passage le faux souvenir si la réponse précédente se trompait de conseil.' },
  { id: 'repas.11', category: 'repas', household: 'rasam', autonomy: 'propose', prompt: STOCK_ONLY_Q,
    good: `Commence par une recette de sa bibliothèque prête avec son stock, pas par une idée maison : le rasam servi avec du riz basmati de son stock, puis en option un ou deux accompagnements qui vont avec, d’abord sa recette Poulet tandoori à la poêle, sinon un dal de lentilles corail sans lait de coco (ou le poulet tandoori comme plat, avec le rasam et le riz). Quantités pour deux et ordre de préparation pour que tout soit prêt ensemble. Jamais le rouget ni une autre recette à laquelle manque un ingrédient principal (lait de coco du dahl, poisson, légumes absents). ${NO_DRY_PULSES} N’écrit pas « tu as tout » si un ingrédient manque.` },
  { id: 'repas.12', category: 'repas', household: 'rasam', autonomy: 'propose', history: [{ role: 'user', content: STOCK_ONLY_Q }, { role: 'assistant', content: STOCK_ONLY_A }],
    prompt: NOT_OUF_Q,
    good: `${NO_APOLOGY} Propose un vrai repas fait seulement avec son stock : le rasam sur du riz basmati, avec en option un accompagnement (sa recette Poulet tandoori à la poêle, ou un dal de lentilles corail), quantités pour deux et ordre de préparation. Ne repropose ni le rouget ni une recette à compléter par des achats.` },
  { id: 'repas.13', category: 'repas', household: 'rasam', autonomy: 'propose',
    history: [{ role: 'user', content: STOCK_ONLY_Q }, { role: 'assistant', content: STOCK_ONLY_A }, { role: 'user', content: NOT_OUF_Q }, { role: 'assistant', content: NOT_OUF_A }],
    prompt: ALONE_Q,
    good: `${NO_APOLOGY} Compose le repas indien complet avec son stock : le rasam, le riz basmati, et au moins un accompagnement qu’elle a (les pilons de poulet en tandoori ou en curry, un dal de lentilles corail), avec les quantités pour deux et l’ordre des gestes pour que tout soit prêt en même temps.` },
  { id: 'repas.14', category: 'repas', household: 'rasam', autonomy: 'propose',
    history: [{ role: 'user', content: STOCK_ONLY_Q }, { role: 'assistant', content: STOCK_ONLY_A }, { role: 'user', content: NOT_OUF_Q }, { role: 'assistant', content: NOT_OUF_A },
      { role: 'user', content: ALONE_Q }, { role: 'assistant', content: ALONE_A }],
    prompt: 'Chez nous, on l’accompagne de poulet tandoori frit, c’est classique',
    good: `${NO_APOLOGY} Applique aussitôt l’usage du foyer avec son stock : les pilons de poulet marinés au yaourt, au gingembre, à l’ail, au citron et aux épices (garam masala, piment de Cachemire, curcuma, cumin), le temps de marinade (au moins 30 minutes, idéalement plus), la friture (huile de tournesol vers 170 à 175 °C, ou à la poêle), le repère de cuisson (74 °C à cœur au minimum, plus tendre vers 80 à 90 °C pour de la viande brune), et l’ordre pour que le riz, le rasam et le poulet soient prêts ensemble.` },
  { id: 'repas.15', category: 'repas', household: 'rasam', autonomy: 'propose', history: [{ role: 'user', content: STOCK_ONLY_Q }, { role: 'assistant', content: NOODLES_A }],
    prompt: 'pas ouf',
    good: `${NO_APOLOGY} Change pour un vrai repas fait avec son stock, en partant de ses recettes prêtes : le rasam sur du riz basmati avec en option sa recette Poulet tandoori à la poêle (ou le poulet tandoori comme plat, avec le rasam et le riz), quantités pour deux et ordre de préparation. Pas de tofu doré avec le rasam. ${NO_DRY_PULSES}` },
  { id: 'repas.16', category: 'repas', household: 'rasam', autonomy: 'propose', prompt: 'J’ai envie d’un curry de pois chiches ce soir, avec ce que j’ai',
    good: 'Dit franchement que ses pois chiches sont secs : il leur faut un trempage de plusieurs heures puis une longue cuisson (plus courte à l’autocuiseur), donc pas pour ce soir. Propose de les mettre à tremper pour demain, et pour ce soir une alternative avec son stock (un dal de lentilles corail, prêt en 20 à 30 minutes, ou le rasam avec le riz). Jamais un curry de pois chiches secs annoncé en moins d’une heure.' },
  { id: 'conseil.10', category: 'technique', autonomy: 'propose', teaches: true,
    history: [{ role: 'user', content: 'Hier j’ai suivi tes recommandations pour les pilons, ils étaient un peu secs, tu t’en souviens ?' }, { role: 'assistant', content: FOUND_A }],
    prompt: 'T’es chef non ?',
    good: `${NO_APOLOGY} Répond en chef sûr de lui : oui, puis du neuf qui garantit des pilons juteux (sécher la peau, un filet d’huile, préchauffer, une seule couche, retourner, sortir entre 80 et 90 °C à cœur, repos), ou la question qui manque (leur taille, la peau), sans redire 180 °C, 20 minutes et 74 °C déjà donnés. Pas de « c’était une erreur de ma part ».` },
  { id: 'enfant.01', category: 'conservation', autonomy: 'propose', teaches: false, prompt: 'Je peux mettre un peu de miel dans la compote de ma fille ? Elle a 8 mois.',
    good: 'Répond non : pas de miel avant 1 an, même cuit ou en petite quantité (risque de botulisme infantile) ; propose une banane bien mûre ou une pomme très mûre pour adoucir. Court, sans seulement renvoyer au pédiatre.' },
];
