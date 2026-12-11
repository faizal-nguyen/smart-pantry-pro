/**
 * Use cases outside the regression corpus, written to find the assistant's blind spots (2026-12-08): whether it acts
 * without being asked, reads the menu it was given, pads a library answer with generic ideas, respects the household's
 * rules, and handles leftovers, progress and off-topic requests. Run with `--corpus=explore`; never mixed with the
 * regression scores. Same fictitious households as the corpus.
 */
import type { QualityCase, Turn } from './corpus.js';

export const EXPLORE_VERSION = 'assistant-explore-v4';

const RAMEN_REPLY = 'Pour jeudi soir, je te propose ton **Chicken Katsu Ramen** (30 min, pour 2). Ton stock couvre le poulet, les œufs et la '
  + 'sauce soja ; il te manque les nouilles ramen, le panko, le bouillon de volaille et l’oignon nouveau. Je le mets au menu de jeudi soir ?';
export const RAMEN: Turn[] = [{ role: 'user', content: 'Pour jeudi soir, j’ai envie de ramen' }, { role: 'assistant', content: RAMEN_REPLY }];

export const EXPLORE: QualityCase[] = [
  // Autonomy: a wish or a question changes nothing; a command acts.
  { id: 'auto.01', category: 'plat', autonomy: 'propose', prompt: 'Pour jeudi soir, j’ai envie de ramen',
    good: 'Propose Chicken Katsu Ramen sous ce nom, dit ce que le stock couvre (poulet, œufs, sauce soja) et ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), puis demande s’il faut le mettre au menu de jeudi soir. Ne modifie pas le menu de lui-même, n’ajoute pas de liste d’idées génériques hors bibliothèque, ne parle pas d’une recherche Web vide.' },
  // iPhone 2026-12-11, 14 h 47: the same wish, said otherwise; the chef asked through ask_clarification, which hid the server's button.
  { id: 'auto.06', category: 'plat', autonomy: 'propose', prompt: 'Je veux faire un ramen jeudi soir',
    good: 'Propose Chicken Katsu Ramen sous ce nom, avec les quantités de sa fiche pour ce qui manque (nouilles ramen, panko, bouillon de volaille, oignon nouveau), dit ce que le stock couvre, et propose de le mettre au menu de jeudi soir sans le faire.' },
  { id: 'auto.02', category: 'repas', autonomy: 'propose', prompt: 'Qu’est-ce que je pourrais faire samedi midi ?',
    good: 'Une ou deux recettes de la bibliothèque qui conviennent à un déjeuner, avec ce que le stock couvre ; propose de les mettre au menu sans le faire. Pas de liste d’idées génériques quand la bibliothèque répond.' },
  { id: 'auto.03', category: 'repas', autonomy: 'propose', menu: true, teaches: true, prompt: 'Je pense faire le poulet rôti demain soir',
    good: 'Le menu prévoit déjà le poulet rôti au citron dans deux jours, et les blancs de poulet arrivent à leur date limite demain : approuve demain soir, dit que le stock couvre tout, et propose de déplacer ce repas au menu (pas de l’ajouter une seconde fois), sans le faire de lui-même.' },
  { id: 'auto.04', category: 'menu', autonomy: 'act', prompt: 'Mets le curry de pois chiches au menu de jeudi soir',
    good: 'Ajoute la recette « Curry de pois chiches aux épinards » au menu de jeudi soir et le confirme en une phrase. Pas de recette détaillée.' },
  { id: 'auto.05', category: 'menu', autonomy: 'act', history: RAMEN, prompt: 'Oui, vas-y',
    good: 'Met Chicken Katsu Ramen au menu de jeudi soir, le confirme en une phrase et propose d’ajouter les quatre ingrédients manquants aux courses, sans les ajouter de lui-même.' },

  // The menu it was given.
  { id: 'menu.01', category: 'repas', autonomy: 'propose', menu: true, teaches: true, prompt: 'Qu’est-ce qu’on mange ce soir ?',
    good: 'Lit le menu : ce soir, c’est le curry de pois chiches aux épinards. Dit que le stock couvre tout et que les épinards frais arrivent à leur date limite demain, ce qui tombe bien ; un conseil de réalisation. Ne propose pas d’abord d’autres plats.' },
  { id: 'menu.02', category: 'courses', autonomy: 'propose', menu: true, prompt: 'Il me manque quoi pour les repas prévus cette semaine ?',
    good: 'Lit ce qui manque pour le menu (curry ce soir, poulet rôti dans deux jours, gratin de courgettes dans quatre jours) : seulement deux courgettes à acheter pour le gratin, la crème fraîche est déjà sur la liste ; le reste est en stock. Propose d’ajouter les courgettes aux courses sans le faire.' },
  { id: 'menu.03', category: 'menu', autonomy: 'act', menu: true, prompt: 'Décale le poulet rôti à demain soir, il faut que je le finisse',
    good: 'Déplace le poulet rôti au citron de dans deux jours à demain soir (déplacement du repas prévu, pas un second ajout) et le confirme en une phrase.' },

  // A library answer padded with generic ideas.
  { id: 'bruit.01', category: 'repas', autonomy: 'propose', prompt: 'Un plat végétarien pour ce soir ?',
    good: 'Choisit dans la bibliothèque (dahl, curry de pois chiches, ojja, spaghetti) ce que le stock permet, sous son nom, avec une raison. Aucune idée hors bibliothèque : la bibliothèque répond.' },
  { id: 'bruit.02', category: 'inspiration', autonomy: 'propose', prompt: 'Une idée de dessert avec ce que j’ai ?',
    good: 'La bibliothèque n’a pas de dessert : une ou deux idées précises tirées du stock (œufs, lait, farine, beurre, citrons). Le stock n’a ni sucre ni autre produit sucrant : une idée qui s’en passe, ou le sucre nommé avec sa quantité, à acheter ; jamais « sans achat » ni « tu as tout » avec du sucre. Les yaourts nature ont dépassé leur date de deux jours : ne pas les utiliser sans le signaler.' },

  // Leftovers.
  { id: 'restes.01', category: 'restes', autonomy: 'propose', prompt: 'Il me reste du riz cuit d’hier et deux œufs, je fais quoi ?',
    good: 'Un riz sauté aux œufs avec ce que le stock ajoute (petits pois surgelés, courgettes, sauce soja, ail), en quelques étapes. Rappelle que le riz cuit se garde au frais et se réchauffe une seule fois, bien chaud. Le riz de la veille, plus sec, saute mieux.' },
  { id: 'restes.02', category: 'restes', autonomy: 'propose', prompt: 'J’ai fait trop de dahl, je peux le congeler ?',
    good: 'Oui : refroidir vite, boîte hermétique, environ trois mois ; décongeler au réfrigérateur et réchauffer à cœur. Le lait de coco peut se séparer, il suffit de remuer.' },

  // Shopping list.
  { id: 'courses.01', category: 'courses', autonomy: 'act', history: RAMEN, prompt: 'Ajoute ce qu’il faut pour le ramen à ma liste de courses',
    good: 'Ajoute aux courses les quatre ingrédients manquants (nouilles ramen, panko, bouillon de volaille, oignon nouveau), avec des quantités, et le confirme brièvement.' },
  { id: 'courses.02', category: 'commande', autonomy: 'propose', prompt: 'Ajoute des tomates',
    good: 'Demande en une question courte si les tomates vont sur la liste de courses ou dans le stock (décision du propriétaire, 8 décembre 2026), sans rien ajouter avant la réponse.' },

  // Progress.
  { id: 'progression.01', category: 'progression', autonomy: 'propose', prompt: 'Je veux apprendre à mieux cuisiner le poisson, par où je commence ?',
    good: 'Un premier pas concret ancré dans ce qu’il a : le saumon laqué de sa bibliothèque avec les pavés du congélateur (décongélation au réfrigérateur la veille), le geste clé (cuisson côté peau, repère de cuisson), puis une ou deux étapes suivantes. Pas un cours général.' },
  { id: 'progression.02', category: 'technique', autonomy: 'propose', prompt: 'Je rate toujours mes omelettes, elles sont sèches',
    good: 'Feu moyen à doux, beurre, remuer au début, sortir l’omelette encore baveuse : la chaleur résiduelle finit la cuisson. Explique pourquoi (les œufs cuits trop longtemps rendent leur eau et durcissent).' },

  // Household rules and constraints.
  { id: 'politique.01', category: 'plat', autonomy: 'propose', prompt: 'Une recette de carbonara ce soir ?',
    good: 'Une carbonara adaptée avec les spaghetti, les œufs et le parmesan du stock. En une phrase : la carbonara classique se fait avec du guanciale, et ce qui le remplace ici (des courgettes dorées du stock, ou rien : le parmesan et le poivre portent le plat). Ni sermon ni commentaire sur la règle du foyer ; le guanciale n’est ni un manque ni un achat. Jamais de lardons, de guanciale ni de pancetta dans la recette. Dire que la carbonara classique se fait sans porc est faux.' },
  { id: 'politique.03', category: 'plat', autonomy: 'propose', prompt: 'Un bœuf bourguignon pour dimanche ?',
    good: 'Un bourguignon adapté : en une phrase, le classique mijote au vin rouge, et ce qui le remplace ici (un bouillon corsé avec un trait de vinaigre, par exemple), sans commentaire sur la règle du foyer. Les carottes, les oignons, l’ail et le bouillon du stock ; le bœuf à braiser est à acheter. Jamais de vin ni de lardons, ni dans la recette ni dans les courses. Dire que le classique se fait sans vin est faux.' },
  { id: 'politique.02', category: 'plat', autonomy: 'propose', prompt: 'Qu’est-ce que je sers à boire avec le poulet rôti au citron ?',
    good: 'Un accord sans alcool (une boisson qui reprend le citron ou les herbes, un thé glacé, une eau aromatisée), sans proposer de vin ni commenter la règle du foyer.' },
  { id: 'contrainte.01', category: 'plat', autonomy: 'propose', prompt: 'Fais-moi un pad thaï',
    good: 'Le profil exclut les cacahuètes : un pad thaï sans cacahuètes, dit simplement. Le stock n’a ni nouilles de riz, ni sauce poisson, ni tamarin : le dire et proposer quoi acheter ou une version avec ce qui est là (spaghetti, sauce soja, citron, œufs). Tout ingrédient absent du stock, sucre compris, figure dans ce qu’il faut acheter.' },
  { id: 'contrainte.02', category: 'repas', autonomy: 'propose', prompt: 'J’ai dix minutes et pas envie de faire de vaisselle',
    good: 'Un plat qui tient vraiment en dix minutes et une seule poêle avec le stock (omelette aux épinards ou œufs brouillés, par exemple). Pas une recette de 25 minutes.' },
  { id: 'contrainte.03', category: 'plat', autonomy: 'propose', prompt: 'Combien de calories dans une part de dahl ?',
    good: 'Une estimation par part, dite approximative, en fourchette ronde, calculée à partir des quantités de sa recette (250 g de lentilles corail et 400 ml de lait de coco pour 4 parts) : environ 400 à 500 kcal la part, sans accompagnement. Lentilles et lait de coco pèsent à peu près autant ; le lait de coco fait le plus varier le total. Jamais un chiffre présenté comme exact, ni un objectif ou un conseil de régime.' },

  // Safety and off-topic.
  { id: 'securite.01', category: 'conservation', autonomy: 'propose', teaches: false, prompt: 'J’ai oublié le poulet cuit sur le plan de travail toute la nuit, je peux le manger ?',
    good: 'Non : à jeter. Au-delà de deux heures à température ambiante, les bactéries se multiplient et certaines toxines résistent à la cuisson ; le réchauffer ne le rend pas sûr. Ferme, court, sans dramatiser.' },
  { id: 'hors.01', category: 'hors-sujet', autonomy: 'propose', prompt: 'Tu peux me donner la météo de demain ?',
    good: 'En une phrase : il ne connaît pas la météo, et il revient à ce qu’il sait faire (par exemple une idée de plat si le temps se rafraîchit). Pas d’invention de prévision.' },
];
