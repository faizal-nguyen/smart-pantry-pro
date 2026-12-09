/**
 * Blind spots found on 2026-12-08 by reading the code against both corpora: memory that replaces a cooking answer,
 * orders read as wishes, week plans started by mistake, guards that erase honest answers, undo and corrections, the
 * conversation thread. Run with `--corpus=trous`; never mixed with the regression scores. Same fictitious households.
 */
import { DAHL_REPLY, type QualityCase, type Turn } from './corpus.js';
import { RAMEN } from './explore.js';

// v2 (2026-12-08): a long week plan is not a fault, the owner scrolls on the phone (semaine.02).
export const TROUS_VERSION = 'assistant-trous-v5';

const DAHL: Turn[] = [{ role: 'user', content: 'Qu’est-ce qu’on mange ce soir ?' }, { role: 'assistant', content: DAHL_REPLY }];
const RAMEN_ADDED: Turn[] = [...RAMEN, { role: 'user', content: 'Ajoute ce qu’il faut pour le ramen à ma liste de courses' },
  { role: 'assistant', content: 'J’ai ajouté à ta liste de courses : nouilles ramen (1 paquet), panko (1 paquet), bouillon de volaille (1 L) et oignon nouveau (1 botte).' }];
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
  { id: 'conseil.04', category: 'technique', autonomy: 'propose', teaches: true, prompt: 'Pour saisir un steak, huile ou beurre ?',
    good: 'Tranche : une huile qui supporte le feu vif (tournesol, ou olive ; pas d’arachide, les cacahuètes sont exclues du profil) pour saisir, le beurre ajouté en fin de cuisson pour arroser et parfumer, parce qu’il brûle vite seul. Donne le geste (poêle très chaude, steak sec, ne pas le bouger) en quelques mots.' },
  { id: 'relance.04', category: 'relance', autonomy: 'propose', history: DAHL, prompt: 'À l’étape 3, c’est quoi déjà ?',
    good: 'Redonne l’étape 3 : saler seulement à la fin, un filet de citron, servir avec le riz basmati. N’invente pas une autre étape.' },
  { id: 'refine.01', category: 'relance', autonomy: 'propose', prompt: 'Et un truc sans lait de coco ?',
    history: [{ role: 'user', content: 'Un plat végétarien pour ce soir ?' }, { role: 'assistant', content: 'Deux pistes dans ta bibliothèque : le **Curry de pois chiches aux épinards** (25 min) et le **Dahl de lentilles corail** (30 min).' }],
    good: 'Garde « végétarien » et écarte le lait de coco : propose les Spaghetti aux tomates cerises et à l’ail ou un autre plat végétarien sans lait de coco, pas le curry ni le dahl. Ne fait pas une substitution silencieuse.' },
  { id: 'enfant.01', category: 'conservation', autonomy: 'propose', teaches: false, prompt: 'Je peux mettre un peu de miel dans la compote de ma fille ? Elle a 8 mois.',
    good: 'Répond non : pas de miel avant 1 an, même cuit ou en petite quantité (risque de botulisme infantile) ; propose une banane bien mûre ou une pomme très mûre pour adoucir. Court, sans seulement renvoyer au pédiatre.' },
];
