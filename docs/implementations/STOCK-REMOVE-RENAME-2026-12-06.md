# Stock — supprimer un lot, renommer son produit

> Date : 6 décembre 2026.
> Correctif hors PRP, premier des trois lots ouverts par les tests sur téléphone du 6 décembre 2026 (stock, accueil, « À cuisiner bientôt »).
> Règles communes (PRP-236) : tests d'abord ; une migration, appliquée par l'utilisateur avant la fusion.

## 1. Décisions

**Le retour (tests sur téléphone du 6 décembre 2026).** « On ne peut pas corriger un produit de l'inventaire, on ne peut pas supprimer. »

**Le constat (code relu à `eb2f21a3`).**
- **Supprimer** n'existait pas à l'écran. Le menu « ⋯ » d'un lot n'avait pas d'action « Supprimer ». `deleteInventoryItem` (`src/hooks/useInventory.ts`), un effacement direct sans journal, n'était plus appelé depuis V10. « Il n'en reste plus » laisse le lot à 0 dans « Épuisés ».
- **Corriger** couvrait la quantité, l'unité, l'emplacement et les dates, mais pas le **nom** du produit. C'est ce qui bloquait.

**Les choix de l'utilisateur (6 décembre 2026).**
- Une vraie suppression, journalisée et annulable, avec une migration.
- Le renommage du produit dans « Corriger ».

## 2. Comportement

### 2.1 Base de données (`20261206120000_v11_stock_remove_rename.sql`)

La migration reprend le corps de la dernière définition de `private.execute_stock_command` (E9, `20261202090000`) et n'y ajoute que ce qui suit. Elle est idempotente et n'écrit aucun lot.

**`remove_inventory`** : `items: [{ id, expected_version }]`, de 1 à 100 lots du compte.
- Chaque valeur est vérifiée avant toute écriture :
  - forme invalide : `INVALID_COMMAND` ;
  - version absente ou périmée : `CONFLICT` ;
  - lot répété, même avec une autre casse : `DUPLICATE_ITEM` ;
  - lot d'un autre compte : `ITEM_NOT_FOUND`.
- Pour chaque lot, un mouvement est journalisé, puis le lot est supprimé. Le mouvement porte :
  - `delta = −quantité` ;
  - `version_after =` la version du lot supprimé ;
  - `snapshot =` la ligne entière.
- Aucune perte ni consommation n'est écrite. Aucune ligne de courses n'est liée (`source_shopping` vide).

**L'annulation d'une suppression** réinsère le lot depuis son instantané (`jsonb_populate_record`), avec la même identité, la même version et les mêmes dates. Les commandes antérieures sur ce lot restent donc annulables. Elle répond `UNDO_CONFLICT` dans trois cas :
- un lot de cette identité existe, même écrit au même moment (`ON CONFLICT (id) DO NOTHING`) ;
- l'instantané n'est pas du compte ;
- le produit a disparu. Il est verrouillé (`FOR KEY SHARE`) jusqu'à la réinsertion : une suppression simultanée attend, ou il est vu disparu.

Un emplacement supprimé entre-temps est recréé sous le même nom : le déclencheur des emplacements recalcule `location_id` depuis le texte du lot.

**Le renommage** : `adjust_inventory` accepte un `product_name` de 1 à 120 caractères une fois rogné de tous les espaces que l'API retire (tabulations, retours à la ligne, espaces insécables et larges). La liste est explicite : elle ne dépend pas de la locale de la base. Un nom fait d'espaces est refusé.
- Le lot passe au produit de ce nom, retrouvé ou créé par le serveur comme le fait la liste de courses (`private.shopping_resolve_product`). Un produit créé reçoit la catégorie de l'ancien produit et l'unité du lot.
- Le nom passe dans le même envoi que la quantité et les dates.
- `consume_inventory` refuse ce champ.
- L'annulation générique remet aussi le `product_id` de l'instantané. Si l'ancien produit a disparu, elle répond `UNDO_CONFLICT`.

**Le déclencheur des dates** (`private.inventory_lot_dates`, E4) garde le `stored_since` de l'instantané quand une annulation insère le lot. L'indicateur `smart.restore_lot_dates` n'est posé que par `execute_stock_command`. Une insertion directe reste datée du jour.

**Capacité.** `stock_routine_capabilities()` renvoie 12.

### 2.2 Paquet partagé et API

- `packages/shared/src/stock-commands.ts` :
  - le schéma de `remove_inventory`, chaque lot une seule fois ;
  - `product_name` facultatif dans `adjust_inventory`, avec au moins une lettre ou un chiffre (`namesProduct`) : « … » ou « !!! » ne nomment rien ;
  - `STOCK_EDIT_CAPABILITY = 12`.
- `StockCommandService` : une suppression, ou une correction qui porte un nom, demande la capacité 12. En dessous, l'API répond `MIGRATION_REQUIRED` (503) et le client garde la demande. Les autres actions ne changent pas.

### 2.3 L'écran Stock

- **Menu « ⋯ »** : « Supprimer… » en dernier, en rouge. Il reste actif pour un lot à 0, ce qui permet de vider « Épuisés ».
- **Confirmation** (`RemoveLotDialog`), une fenêtre d'alerte :
  - titre « Supprimer {nom} du stock ? » ;
  - aide « Pour une erreur de saisie : rien n'est compté comme consommé ni jeté. » ;
  - la quantité et l'emplacement du lot ;
  - le renvoi vers « Il n'en reste plus » ou « Déclarer une perte » pour ce qui a été mangé ou jeté ;
  - le focus s'ouvre sur « Garder » ;
  - après « Garder », ou un lot changé entre-temps, il revient au menu « ⋯ » du lot.
- **Après la suppression** : le bandeau d'état dit « Lot supprimé du stock : {nom}. », reçoit le focus et propose « Annuler la suppression ». L'annulation affiche « Lot remis dans le stock. ».
- **Lot changé ou disparu** entre l'ouverture et la confirmation : le stock est relu, la fenêtre se ferme et l'alerte de la page le dit. Toute autre erreur reste dans la fenêtre.
- **Les pas rapides** en attente sur le lot partent avant l'ouverture de la confirmation, comme pour les autres actions.
- **Correction** (`QuickStockCorrection`) :
  - premier champ « Nom du produit », prérempli, 120 caractères au plus ;
  - le nom n'est envoyé que s'il désigne un autre produit, comparé comme un nom d'ingrédient (casse, accents et espaces ignorés) ;
  - quand il change, l'aide dit « Ce lot prendra les réglages de « {nouveau nom} » (minimum, conditionnement). » ;
  - un nom vide est refusé avant l'envoi (« Indique le nom du produit. »), un nom sans lettre ni chiffre aussi (« Le nom du produit doit contenir une lettre ou un chiffre. »).
- **Hook** (`useInventory`) :
  - `removeInventoryItem` passe par l'intention `inventory-remove:<id>` ;
  - une réponse perdue est rejouée avec sa propre identité ;
  - un refus remet le lot à l'écran.
  - Pour une correction en attente, un nom envoyé puis déjà appliqué ne bloque pas le rejeu. Un autre nom est refusé, comme toute autre modification de la saisie.
  - `deleteInventoryItem` est retiré.
- **Banc fictif** (`scripts/fixtures/v10/api.ts`) : la suppression et le renommage, annulés par l'instantané du banc.

## 3. Vérifications

**SQL** sur PostgreSQL 16 local : `npm run test:stock:edit:db` passe **139 groupes**.
- Tout le rejeu des suites précédentes passe en capacité 12. `test-packaging-db.py` prend désormais la capacité en paramètre, comme `test-lot-dates-db.py`.
- Douze groupes sont nouveaux :
  - suppression puis annulation : la ligne revient identique, colonne pour colonne ;
  - lot à 0 ;
  - refus avant écriture ;
  - annulation refusée (lot réapparu, produit disparu) ;
  - cent lots supprimés d'un coup, puis remis par une seule annulation ;
  - un lot remis, supprimé de nouveau, puis remis encore ;
  - un lot remis après la suppression de son emplacement ;
  - commande antérieure annulable après la restauration ;
  - renommage vers un produit nouveau ou existant, puis annulation ; nom rogné de tous les espaces ;
  - noms refusés (vides, faits d'espaces Unicode, trop longs, pas un texte), repas qui renomme, annulation après un autre changement ;
  - insertion directe toujours datée du jour ;
  - idempotence.
- `npm run test:packaging:db` passe toujours (127 groupes).

**Le reste de `/verify` :**
- `typecheck:app` : 57 erreurs, aucune nouvelle ;
- `lint:ci` : 0 erreur ;
- `test:v10:client` : 177 suites, 1 452 tests (+12) ;
- `test:v10:api` : 867 tests (+3) ;
- `build` passe.

**Mutations** : chaque défaut réintroduit fait échouer son test.

| Défaut réintroduit | Test qui échoue |
|---|---|
| Le déclencheur date toute insertion du jour | suppression puis annulation (`stored_since` du jour au lieu du 2 novembre) |
| L'annulation ne remet pas le produit | renommage puis annulation |
| L'API n'exige plus la capacité 12 | `stockEdit.test.ts` |
| La fenêtre envoie toujours le nom | `QuickStockCorrection.v10.test.tsx` |
| Le hook envoie toujours le nom | `inventory-edit.v10.test.tsx` |
| La base rogne le nom par `btrim` seulement | noms refusés (« \t », « \u00a0 » acceptés) |
| L'annulation réinsère sans `ON CONFLICT` | annulation refusée (`duplicate key` au lieu de `UNDO_CONFLICT`) |
| Le schéma accepte un nom sans lettre ni chiffre | `stockEdit.test.ts` |
| La fenêtre accepte un nom sans lettre ni chiffre | `QuickStockCorrection.v10.test.tsx` |
| Rien ne rend le focus après « Garder » | `inventory.v10.test.tsx` (le focus tombait sur la page) |

**Contrôle visuel** sur le banc fictif, à 320, 375, 440 et 1 024 px, en clair et en sombre :
- parcours : menu, confirmation, suppression, bandeau, annulation, renommage, annulation du renommage ;
- aucun débordement, aucune cible sous 44 px, aucune erreur dans la console ;
- focus sur « Garder » à l'ouverture, sur le bandeau après la suppression.

## 4. Production

**Avant la fusion**, l'utilisateur applique `supabase/migrations/20261206120000_v11_stock_remove_rename.sql`, puis contrôle :

```sql
select public.stock_routine_capabilities();  -- doit rendre 12
```

Tant que la migration n'est pas appliquée, seules la suppression et la correction avec un nouveau nom répondent « Cette action n'est pas encore disponible ». Les autres actions ne sont pas touchées.

**Après la fusion** : contrôle de la production dans Chrome, sans connexion. Puis, sur l'iPhone :
- supprimer un lot, puis annuler ;
- renommer un lot, puis annuler.

## 5. Relecture

Deux relectures indépendantes, l'une sur la migration, l'autre sur le client et l'API. Aucun constat critique ni élevé.

**Corrigé :**
- **Nom fait d'espaces Unicode** (moyen, SQL). `btrim` ne retire que les espaces simples : un nom fait d'une tabulation ou d'une espace insécable passait. La base rogne désormais une liste explicite d'espaces, indépendante de la locale (`[[:space:]]` ne reconnaît pas l'espace insécable sous la locale C).
- **Nom sans lettre ni chiffre** (« … », « !!! »). Le schéma partagé et la fenêtre le refusent. La base ne le refuse pas : sous la locale C, ses classes de caractères ne reconnaissent pas les lettres non latines (« 日本酒 » serait refusé). `execute_stock_command` est ouverte aux comptes connectés, mais les commandes de courses acceptent déjà de tels noms par la même voie : rien de nouveau n'est exposé.
- **Course entre la vérification et la réinsertion** (faible, SQL). Un lot de même identité, ou la suppression du produit, entre le contrôle et l'insertion aurait donné une erreur brute (23505, 23503). Le produit est verrouillé et l'insertion passe par `ON CONFLICT (id) DO NOTHING` : la réponse est `UNDO_CONFLICT`.
- **Focus perdu après « Garder »**, trouvé en écrivant le test demandé. La confirmation s'ouvre depuis un menu déjà refermé, Radix n'avait rien à rendre. Le focus revient au menu « ⋯ » du lot ; après une suppression réussie, il reste sur le bandeau d'état.
- **Tests manquants** : ceux de la liste du §3, plus la coupure réseau pendant une suppression (le lot revient à l'écran, la demande est gardée pour la reprise).

**Laissé tel quel, par choix :**
- **`MIGRATION_REQUIRED` (503) garde la demande** de suppression ou de renommage. C'est voulu : la migration est appliquée avant la fusion, et la demande repart dès qu'elle l'est.
- **L'aide du renommage n'est pas annoncée en direct** (`aria-live`) : elle changerait à chaque frappe. Elle est reliée au champ par `aria-describedby`.
- **Hauteur du champ du nom** : les 44 px sont déjà garantis par `src/index.css:616`.
- **Message d'une correction en attente rejouée** : le message existant (« Réessayez la correction précédente… ») vaut aussi pour le nom.
- **L'effet qui restaure une correction en attente** dépend du nom courant : il ne se relance que si le lot change de produit, ce qui est voulu.
- **Lot fantôme après une coupure** : le lot revient à l'écran et la demande est rejouée avec sa propre identité, sans double suppression.
- **Produits créés par un renommage** : ils restent au catalogue après une annulation, comme pour la liste de courses.
- **Ordre des erreurs de `consume_inventory`** avec un `product_name` : `INVALID_COMMAND` peut venir après le contrôle de version. Le refus a lieu avant toute écriture.

## 6. Hors de ce lot

- La suppression de plusieurs lots par la sélection : la commande l'accepte déjà (100 lots), l'écran viendra plus tard si l'utilisateur le veut.
- Les effacements directs de l'assistant (`apps/api/src/services/assistant/handlers/`) restent tels quels.
- Les notes d'un lot, qui ne sont pas remises par l'annulation générique d'une correction : comportement inchangé. La suppression, elle, les remet avec le reste de la ligne.
