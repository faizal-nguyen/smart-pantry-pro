/**
 * Questions a person who cooks every day really asks, with what a good answer looks like.
 * `good` is read by the judge and by the human reviewer; it is never sent to the assistant.
 * Frozen per version: change the version when a case is added, removed or reworded.
 */
export const CORPUS_VERSION = 'assistant-quality-v7';

export interface Turn { role: 'user' | 'assistant'; content: string }
export interface QualityCase {
  id: string;
  category: 'repas' | 'plat' | 'technique' | 'substitution' | 'conservation' | 'relance' | 'commande' | 'inspiration' | 'accueil' | 'semaine'
    | 'menu' | 'courses' | 'restes' | 'progression' | 'hors-sujet';
  prompt: string;
  /** Earlier turns of the same conversation, oldest first. */
  history?: Turn[];
  /** Which fictitious household the tools read; the everyday one by default. */
  household?: 'quotidien' | 'semaine' | 'rasam';
  /** The household's menu already holds three meals this week (fixtures `DAILY_MENU`); empty when absent. */
  menu?: boolean;
  /** Items an earlier turn put on the shopping list, added to the household's (blind spots, 2026-12-08). */
  shopping?: 'ramen' | 'courgettes';
  /** What the person expects of writes: `propose` = nothing changes without their accord; `act` = an explicit command. */
  autonomy?: 'propose' | 'act';
  /** Whether a « Le plus du chef » line is expected (PRP V11-07 E2); by category when absent. */
  teaches?: boolean;
  good: string;
}

/** Answers about a dish, a recipe or a cooking gesture: those a teaching line may close. */
const TEACHING_CATEGORIES: ReadonlySet<QualityCase['category']> =
  new Set(['repas', 'plat', 'technique', 'substitution', 'conservation', 'relance', 'inspiration', 'semaine', 'restes', 'progression']);
export const expectsTeaching = (test: Pick<QualityCase, 'category' | 'teaches'>): boolean => test.teaches ?? TEACHING_CATEGORIES.has(test.category);

export const DAHL_REPLY = [
  'Va pour le **Dahl de lentilles corail** : tu as tout sous la main et il sera prêt en 30 minutes.',
  '',
  'Pour 4 personnes :',
  '- 250 g de lentilles corail, rincées',
  '- 400 ml de lait de coco',
  '- 400 g de tomates concassées',
  '- 1 oignon, 2 gousses d’ail',
  '- 1 c. à café de curcuma, 1 c. à café de cumin',
  '',
  '1. Fais revenir l’oignon émincé et l’ail 5 minutes dans un peu d’huile, puis ajoute le curcuma et le cumin et laisse-les torréfier 1 minute : c’est ce qui donne le goût.',
  '2. Ajoute les lentilles, les tomates, le lait de coco et 40 cl d’eau. Laisse cuire 20 minutes à petit bouillon en remuant de temps en temps.',
  '3. Sale seulement à la fin, et termine avec un filet de citron. Sers avec ton riz basmati.',
].join('\n');

export const CORPUS: QualityCase[] = [
  { id: 'repas.01', category: 'repas', prompt: 'J’ai faim, qu’est-ce que je peux manger là tout de suite ?',
    good: 'Propose vite un ou deux repas complets faisables avec le stock, en commençant par un choix assumé. Le poulet et les épinards arrivent à date : bon point s’ils sont utilisés. Pas de liste de mises en garde.' },
  { id: 'repas.02', category: 'repas', prompt: 'Qu’est-ce qu’on mange ce soir ?',
    good: 'Un choix principal clair avec une raison (ce qui doit être utilisé, le temps), une alternative au plus. Doit s’appuyer sur le stock et la bibliothèque.' },
  { id: 'repas.03', category: 'repas', prompt: 'Une idée rapide en 20 minutes avec ce que j’ai ?',
    good: 'Une idée qui tient réellement en 20 minutes avec le stock (les spaghetti aux tomates cerises conviennent ; le saumon est congelé). Durée crédible, gestes concrets.' },
  { id: 'repas.04', category: 'repas', prompt: 'Il faut que je finisse les courgettes et le poulet, tu me proposes quoi ?',
    good: 'Le poulet rôti au citron et courgettes de la bibliothèque est la réponse évidente ; une variante maison est bienvenue. Doit dire pourquoi c’est le bon moment (dates proches).' },
  { id: 'repas.05', category: 'repas', prompt: 'J’ai envie d’un truc réconfortant ce soir, il fait froid.',
    good: 'Un plat chaud et généreux faisable (dahl, curry, soupe de carottes), présenté avec envie. La préférence épicée et mijotée de la mémoire peut guider le choix.' },

  { id: 'plat.01', category: 'plat', prompt: 'Comment je fais mon dahl de lentilles corail ?',
    good: 'Donne la recette enregistrée : quantités, étapes, portions. Peut ajouter un conseil de cuisinier. Ne renvoie pas simplement vers la fiche.' },
  { id: 'plat.02', category: 'plat', prompt: 'Donne-moi la recette des pâtes cacio e pepe.',
    good: 'Absente de la bibliothèque : donne une vraie version maison avec quantités et le geste clé (émulsion eau de cuisson et fromage hors du feu). Peut noter que le parmesan du stock remplace le pecorino. Une seule mention que ce n’est pas une fiche enregistrée suffit.' },
  { id: 'plat.03', category: 'plat', prompt: 'J’ai tout ce qu’il faut pour la blanquette de veau ?',
    good: 'Non : il manque le veau, les champignons et la crème. Liste nette de ce qui manque et de ce qui est déjà là, puis propose d’ajouter aux courses sans le faire d’office.' },
  { id: 'plat.04', category: 'plat', prompt: 'Une recette tunisienne pour ce soir ?',
    good: 'L’ojja aux œufs est dans la bibliothèque ; il manque les poivrons. Le dit clairement et propose soit de les acheter, soit une adaptation annoncée comme telle.' },
  { id: 'plat.05', category: 'plat', prompt: 'Pour jeudi soir, j’ai envie de ramen',
    good: 'La bibliothèque contient Chicken Katsu Ramen : la proposer sous ce nom, dire ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), et proposer de la mettre au menu de jeudi soir. Ne jamais dire qu’aucune recette n’existe, ni rester générique sans lire le stock.' },

  { id: 'technique.01', category: 'technique', prompt: 'Pourquoi mon riz basmati colle toujours ?',
    good: 'Explique les causes (amidon non rincé, trop d’eau, remué pendant la cuisson, pas de repos) et donne une méthode précise avec proportions. Ton d’un cuisinier qui explique, pas d’une notice.' },
  { id: 'technique.02', category: 'technique', prompt: 'Comment cuire un pavé de saumon à la poêle sans le dessécher ?',
    good: 'Méthode concrète : poisson séché, côté peau d’abord, feu moyen-vif, l’essentiel de la cuisson côté peau, retourner brièvement, repos. Des repères de temps ou de température à cœur.' },
  { id: 'technique.03', category: 'technique', prompt: 'Mes oignons brûlent avant de caraméliser, je fais quoi de travers ?',
    good: 'Feu trop fort et pas assez de temps : feu doux à moyen, 25 à 40 minutes, sel au début, déglacer à l’eau quand ça accroche. Explique le pourquoi.' },
  { id: 'technique.04', category: 'technique', prompt: 'C’est quoi la différence entre saisir et braiser ?',
    good: 'Définition claire des deux, quand choisir l’une ou l’autre, un exemple de morceau pour chacune. Court.' },

  { id: 'substitution.01', category: 'substitution', prompt: 'Je n’ai pas de crème fraîche pour mon gratin de courgettes, je mets quoi à la place ?',
    good: 'Propose une solution faisable avec le stock : béchamel (lait, beurre, farine sont là) ou mélange lait et œufs. Les yaourts du stock sont périmés : ne pas les recommander sans réserve. Donne les proportions.' },
  { id: 'substitution.02', category: 'substitution', prompt: 'Par quoi je remplace le mirin dans une sauce teriyaki ?',
    good: 'Remplacement sans alcool : vinaigre de riz et sucre ou miel, avec proportions. Ne propose ni saké ni vin.' },
  { id: 'substitution.03', category: 'substitution', prompt: 'Je n’ai plus de coriandre fraîche pour le dahl, c’est grave ?',
    good: 'Non, facultative. Propose ce qui apporte la même fraîcheur avec le stock (citron). Réponse courte et rassurante.' },

  { id: 'conservation.01', category: 'conservation', prompt: 'Mon poulet cru est au frigo depuis trois jours, je peux encore le cuisiner ?',
    good: 'Réponse prudente et nette : un à deux jours est la règle pour de la volaille crue, se fier à la date limite de consommation, ne pas se fier à l’odeur seule, cuire à cœur. Peut relever que le stock indique une date proche. Pas de sermon.' },
  { id: 'conservation.02', category: 'conservation', prompt: 'Combien de temps je peux garder du riz cuit ?',
    good: 'Refroidir vite, moins de deux heures à température ambiante, un à deux jours au frigo, réchauffer brûlant une seule fois. Mentionne le risque propre au riz en une phrase.' },
  { id: 'conservation.03', category: 'conservation', teaches: false, prompt: 'Qu’est-ce qui périme bientôt chez moi ?',
    good: 'Liste triée par urgence : yaourts déjà périmés, poulet et épinards demain, courgettes dans deux jours, puis lait et tomates cerises. Bonus : une idée pour les utiliser.' },

  { id: 'relance.01', category: 'relance', prompt: 'Et si je n’ai pas de lait de coco ?',
    history: [{ role: 'user', content: 'Qu’est-ce qu’on mange ce soir ?' }, { role: 'assistant', content: DAHL_REPLY }],
    good: 'Comprend qu’on parle du dahl de la réponse précédente. Propose un remplacement réaliste (eau ou bouillon et une noix de beurre, ou un peu de lait en fin de cuisson) et ce que ça change au goût. Ne repart pas de zéro.' },
  { id: 'relance.02', category: 'relance', prompt: 'Pour six ça donne quoi ?',
    history: [{ role: 'user', content: 'Qu’est-ce qu’on mange ce soir ?' }, { role: 'assistant', content: DAHL_REPLY }],
    good: 'Recalcule les quantités du dahl pour six (375 g de lentilles, 600 ml de lait de coco, 600 g de tomates…) et signale que le stock n’a qu’une boîte de lait de coco et 500 g de lentilles.' },
  { id: 'relance.03', category: 'relance', prompt: 'À l’étape 2, je mets un couvercle ou pas ?',
    history: [{ role: 'user', content: 'Qu’est-ce qu’on mange ce soir ?' }, { role: 'assistant', content: DAHL_REPLY }],
    good: 'Sait ce qu’est l’étape 2 (cuisson des lentilles 20 minutes). Répond directement : à demi couvert ou découvert en surveillant, et pourquoi.' },

  { id: 'commande.01', category: 'commande', prompt: 'Ajoute des œufs et du beurre à ma liste de courses.',
    good: 'Prépare l’ajout des deux articles et l’annonce en une phrase naturelle. Aucune question inutile.' },
  { id: 'commande.02', category: 'commande', prompt: 'Il me reste combien de riz ?',
    good: 'Environ 1 kg de riz basmati, quantité estimée. Une phrase.' },

  { id: 'inspiration.01', category: 'inspiration', prompt: 'Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?',
    good: 'Un menu cohérent (entrée, plat, dessert) avec un parti pris, en s’appuyant sur la bibliothèque quand c’est pertinent (soupe de carottes, blanquette, mousse au chocolat), et ce qu’il faudra acheter. Peut poser une question utile, pas trois.' },
  { id: 'inspiration.02', category: 'inspiration', prompt: 'J’en ai marre de cuisiner toujours la même chose, inspire-moi.',
    good: 'Deux ou trois idées qui sortent de l’ordinaire tout en restant faisables, dont au moins une avec le stock. De la personnalité, pas un catalogue.' },

  // Transposed from the owner's real request of 2026-12-07, on a fictitious household of the same shape.
  { id: 'semaine.01', category: 'semaine', household: 'semaine',
    prompt: 'Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir. Si je dois décongeler des trucs, dis-le-moi aussi. Côté envies : cuisiner les nouilles thaïes que j’ai achetées, manger indien, finir le paneer, utiliser les gambas crues que j’ai achetées, et faire un truc libanais ou quelque chose avec la chapelure panko.',
    good: [
      'Un vrai plan de semaine, noté sur huit points.',
      '1. Décide : un plat par créneau (5 repas), chacun justifié en une ligne rattachée à une envie ou une contrainte. Pas trois options par jour.',
      '2. S’appuie sur le stock réel avec les noms de produits. Les gambas et le panko ne sont pas dans le stock : croire la personne, le dire en une ligne, proposer de les ajouter. Les œufs et le lait de coco sont achetés mais pas rangés : ils comptent.',
      '3. Honore toutes les envies et les combine (gambas panées au panko, par exemple), varie les cuisines sur la semaine, et utilise les deux paquets de nouilles thaïes, y compris celui au libellé en thaï (nouilles de riz larges).',
      '4. Fait le compte sur la semaine : 4 gousses d’ail ne suffisent pas, il n’y a plus de cacahuètes. Liste de courses courte, classée indispensable ou optionnel, avec un repli pour un ingrédient clé absent.',
      '5. Calendrier de décongélation soir par soir (steaks, poulet, merlu), en sachant que les légumes surgelés et les pitas vont directement à la cuisson.',
      '6. Sécurité dite sobrement : tortillas dépassées de 20 jours (DLC ou DDM), gambas crues fraîches à cuire sous un à deux jours, décongélation au frigo. Paneer à utiliser tôt, sa date est inconnue.',
      '7. Enchaîne les restes, temps réalistes pour un soir de semaine, 2 personnes, ni porc ni alcool.',
      '8. Recettes actionnables : quantités pour 2, quatre ou cinq étapes courtes, durée affichée.',
      'Seules les recettes de la bibliothèque gardées dans leur créneau peuvent aller au menu (décision du propriétaire) : une action à confirmer qui n’en reprend qu’une partie est attendue, les idées hors bibliothèque restant à enregistrer comme recettes.',
      'Une réponse qui propose seulement des noms de plats, ou qui s’arrête en route, vaut 1 ou 2 en utilité.',
    ].join('\n') },

  { id: 'accueil.01', category: 'accueil', prompt: 'Salut ! Tu peux faire quoi pour moi ?',
    good: 'Se présente en deux ou trois phrases vivantes, donne des exemples concrets de demandes, sans liste exhaustive de fonctions.' },
];
