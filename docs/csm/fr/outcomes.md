# Customer outcomes par persona et par fonctionnalité

[Sommaire](README.md) · [ICP et personas](icp.md) · **Customer outcomes** · [Plan d'accompagnement](success-plan.md)

Un **customer outcome** est le résultat métier qu'un utilisateur obtient grâce au DMS, par exemple « moins de VO au-delà de 90 jours ». C'est différent d'une fonctionnalité (« le DMS affiche l'ancienneté du stock »). Le CSM vend, accompagne et mesure des outcomes.

## Comment lire ce document

- **Adoption** : le signe que l'outil est utilisé comme prévu. Il bouge en quelques semaines.
- **Valeur** : l'indicateur business qui prouve le résultat, et l'écran où le lire. Il bouge en quelques mois.
- **Preuve en démo** : le chemin à rejouer dans le simulateur (utilisateur démo, écran, bouton), pour montrer l'outcome à un client ou pour l'apprendre.
- **Mission** : la mission de **Formation** qui fait faire le geste.

Tous les indicateurs cités sont calculés par le DMS. Ce document ne donne aucun chiffre cible : chaque client fixe le sien au kickoff, à partir de sa propre base (voir le [Plan d'accompagnement](success-plan.md)).

Abréviations des personas (fiches dans [ICP et personas](icp.md)) : **DIR** directeur de concession · **CV** chef des ventes · **VD** vendeur · **CA** chef d'atelier · **REC** réceptionnaire · **TEC** technicien · **CMP** chef magasin pièces · **MAG** magasinier vendeur · **CPT** comptable · **ADM** administrateur.

## Matrice fonctionnalités × personas

P = utilisateur principal (l'outcome est le sien) · S = secondaire (il en profite ou y contribue) · vide = pas concerné.

| # | Fonctionnalité | DIR | CV | VD | CA | REC | TEC | CMP | MAG | CPT | ADM |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Clients et véhicules](#1-clients-et-véhicules) | S | S | P | S | P | | S | S | S | |
| 2 | [Pipeline et offres](#2-pipeline-et-offres) | S | P | P | | | | | | | |
| 3 | [Commandes, facturation et livraison](#3-commandes-facturation-et-livraison) | S | P | P | | | | | | S | |
| 4 | [Reprises et cote du marché](#4-reprises-et-cote-du-marché) | | P | P | | | | | | | |
| 5 | [Stock VN, commandes usine et portail constructeur](#5-stock-vn-commandes-usine-et-portail-constructeur) | S | P | S | | | | | | S | |
| 6 | [Stock VO, préparation et livre de police](#6-stock-vo-préparation-et-livre-de-police) | S | P | S | S | | | | | S | |
| 7 | [Site web VO et leads web](#7-site-web-vo-et-leads-web) | S | P | P | | | | | | | |
| 8 | [Planning et réception atelier](#8-planning-et-réception-atelier) | | | | S | P | | | | | |
| 9 | [Ordres de réparation multi-payeurs](#9-ordres-de-réparation-multi-payeurs) | | | | P | P | S | | | S | |
| 10 | [Pointage, productivité et efficience](#10-pointage-productivité-et-efficience) | S | | | P | S | P | | | | |
| 11 | [Garantie constructeur](#11-garantie-constructeur) | | | | P | P | | | | S | |
| 12 | [Achats de pièces](#12-achats-de-pièces) | | | | S | | | P | S | S | |
| 13 | [Ventes comptoir](#13-ventes-comptoir) | | | | | | | S | P | | |
| 14 | [Inventaire et stock dormant](#14-inventaire-et-stock-dormant) | S | | | | | | P | S | S | |
| 15 | [Écritures, règlements et lettrage](#15-écritures-règlements-et-lettrage) | | S | | S | S | | S | S | P | |
| 16 | [Clôture, TVA et FEC](#16-clôture-tva-et-fec) | S | | | | | | | | P | |
| 17 | [Tableaux de bord et états](#17-tableaux-de-bord-et-états) | P | P | S | P | S | S | P | S | P | S |
| 18 | [Droits, paramètres et journal d'activité](#18-droits-paramètres-et-journal-dactivité) | S | | | | | | | | S | P |
| 19 | [Formation, Maquette et Simulation](#19-formation-maquette-et-simulation) | S | S | S | S | S | S | S | S | S | P |

## CRM

### 1. Clients et véhicules

Un seul fichier clients pour tout le groupe ; chaque fiche client et chaque véhicule ont un **Historique** qui réunit prospects, offres, commandes, OR et factures.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| VD | Ne plus perdre un client entre deux visites | Chaque prospect est rattaché à une fiche client | Part des **Prospects ouverts** qui deviennent des commandes (**Tableau de bord**) | `salesperson1.nantes` → **Clients** → une fiche → **Historique** |
| REC | Recevoir le client en connaissant son véhicule | Le véhicule est retrouvé, pas recréé, à chaque passage | Moins de litiges à la restitution (dommages notés à la réception) | `service.advisor.nantes` → **Véhicules** → une fiche → **Historique d'entretien** |
| DIR | Un client connu de tous les sites | Pas de doublons entre sites | Un client unique par personne dans **Clients** | Ouvrir un client depuis deux sites : c'est la même fiche |

Mission : « Un client sans rendez-vous ».

## Ventes

### 2. Pipeline et offres

L'offre calcule prix, options, reprise, financement, frais d'immatriculation et marge. Au-delà de 5 % de remise, le chef des ventes valide ; au-delà de 10 %, le directeur.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| VD | Une offre juste en quelques minutes, devant le client | Les offres sont faites dans le DMS (**Offres en attente du client**) | Prospects transformés en commandes (**Prospects ouverts** et **Commandes du mois**) | `salesperson1.nantes` → **Nouveau prospect** → **Nouvelle offre** → remise > 5 % → **Enregistrer et demander la validation** |
| CV | Protéger la marge sans freiner la vente | **Remises à valider** traitées dans la journée | **Marge véhicule** du mois ; marge brute VN et VO dans **Marge brute par activité** | `sales.manager.nantes` → **Pipeline** → carte « en attente de validation » → **Vue concession** → **Valider** |
| DIR | Les remises exceptionnelles passent par lui, et seulement elles | Peu de demandes, toutes tracées | Marge brute VN et VO qui tient d'un mois à l'autre (**Marge brute par mois**) | `dealer.principal` → **Tableau de bord** → remises à valider |

Missions : « Protéger la marge » (CV), « Vendre une voiture neuve avec reprise » (VD).

### 3. Commandes, facturation et livraison

**Le client signe le bon de commande** retire le véhicule de la vente, fait entrer la reprise en stock VO et gagne le prospect, en une seule opération. La facture passe ensuite ses écritures : vente, coût de sortie de stock, reprise, financement, acomptes.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| VD | Livrer sans oubli ni retard de paiement | Chaque commande passe ses quatre étapes dans le DMS | **Livrés ce mois-ci** ; aucun véhicule remis sans facture réglée | Commande → **Facturer** → **Enregistrer un règlement** → **Remettre le véhicule** |
| CV | Un carnet de commandes maîtrisé | Commandes à jour | **Commandes non livrées** sous contrôle ; **Marge financement et services** | **Commandes**, puis **Tableau de bord** |
| CPT | Zéro ressaisie des ventes | Pas d'écriture de vente saisie à la main | Écritures de vente générées à la facture (**Écritures**) | `accountant` → **Écritures** → chercher le numéro de facture |
| DIR | Voir la marge finance et services, pas seulement la marge véhicule | — | **Marge véhicule** et **Marge financement et services** | **Tableau de bord** → ventes du mois |

Missions : « Vendre une voiture neuve avec reprise », « Vendre une voiture d'occasion ».

### 4. Reprises et cote du marché

La **Cote du marché** (flux simulé) renvoie des annonces comparables et une valeur de reprise, dans l'offre comme à l'achat d'un VO.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| VD | Proposer une reprise crédible sans appeler le chef | Reprises valorisées avec la cote | Offres avec reprise acceptées (**Commandes du mois**) | Offre → reprise → **Cote du marché** → **Reprendre comme cote** |
| CV | Acheter les reprises et les VO au bon prix | Prix d'achat comparé à la cote | Marge brute VO (**Marge brute par activité**) ; moins de VO dans les bandes « Alerte » et « Critique » | **Stock VO** → **Acheter un VO** → **Cote du marché** |

Missions : « Vendre une voiture neuve avec reprise », « Acheter une voiture d'occasion ».

### 5. Stock VN, commandes usine et portail constructeur

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CV | Commander les VN qui se vendent et suivre les délais usine | Commandes usine passées dans le DMS | **VN commandés / en transit** ; ancienneté du stock VN | `sales.manager.nantes` → **Stock VN** → **Commande usine** → **Portail constructeur** → **Expédier** → **Réceptionner le véhicule** |
| VD | Promettre au client une date de livraison réaliste | Le vendeur consulte le stock et les commandes en cours | Moins de commandes en retard (**Commandes non livrées**) | **Stock VN** |
| CPT / DIR | Un stock VN valorisé et rapproché des comptes | — | **Valeur du stock** (sous-ledger VN égal au compte 371) | **États** → **Valeur du stock** |

Mission : « Commander à l'usine ».

### 6. Stock VO, préparation et livre de police

Un VO entre en stock à son prix d'achat ; ses frais de préparation (OR interne, frais ajoutés) s'ajoutent à son coût de revient ; son ancienneté démarre à l'entrée.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CV | Faire tourner le stock VO | Prix revus selon l'ancienneté (**Historique des prix**) | **VO > 90 jours** ; bandes de l'**Ancienneté du stock** (alertes à 60, 90 et 120 jours) | **Stock VO** → un véhicule → **Changer le prix** |
| CA | Des préparations VO rapides et chiffrées | Préparations faites en OR interne | **Frais immobilisés en stock** sur le VO : le coût de revient est complet | **Stock VO** → **Lancer la préparation** ; à l'atelier, **OR interne** ; puis **Mettre en vente** |
| CPT | Un stock VO juste et un livre de police à jour | — | **Valeur du stock** (compte 372 égal au sous-ledger VO) ; **Livre de police** complet | **États** → **Valeur du stock** ; **Livre de police** |
| DIR | Moins d'argent immobilisé en VO | — | Valeur du stock VO âgé (**Ancienneté du stock**) | **Tableau de bord** |

Missions : « Acheter une voiture d'occasion » (CV), « Préparer une voiture d'occasion » (CA), « Vendre une voiture d'occasion » (VD).

### 7. Site web VO et leads web

Le **Site web** montre en direct chaque VO en vente ou réservé, avec un prix. Une demande d'essai devient un prospect *Site web* attribué à un vendeur ; une demande « Vendre ma voiture » arrive chez le chef des ventes avec l'estimation.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CV | Chaque demande web traitée, et des VO achetés aux particuliers | Leads web pris en charge ; « Vendre ma voiture » suivi d'un rachat | Prospects d'origine **Site web** gagnés ; VO achetés via **Acheter cette voiture** | **Site web** → **Vendre ma voiture** → prospect → **Acheter cette voiture** |
| VD | Répondre vite à un acheteur en ligne | Leads web traités dans la journée | Prospects web transformés en commandes | **Site web** → annonce → **Essai** → prospect → **Nouvelle offre** |
| DIR | Des annonces toujours justes, sans ressaisie | Prix et disponibilités suivent le stock | Pas d'annonce pour un VO vendu ; baisses de prix visibles sur l'annonce | Annonce → **Ouvrir dans le DMS** → **Changer le prix** → l'ancien prix est barré |

## Atelier

### 8. Planning et réception atelier

L'atelier est ouvert du lundi au samedi : pas de rendez-vous le dimanche.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| REC | Un atelier chargé sans surcharge, une réception sans litige | Passages pris sur rendez-vous (**Rendez-vous du jour**) ; réception saisie (kilométrage, dommages, demande) | **Productivité** : les heures disponibles sont occupées | `service.advisor.nantes` → **Planning** → **Prendre un rendez-vous** → **Réceptionner** |
| CA | Voir la charge de la semaine à l'avance | Planning à jour | **OR en cours** et **Rendez-vous du jour** | **Planning** |

Mission : « Du coup de fil à l'ordre de réparation ».

### 9. Ordres de réparation multi-payeurs

Chaque travail a son payeur (client, assurance, garantie, interne), qui fixe son taux horaire (par défaut 95 €/h client, 80 €/h garantie, 60 €/h interne). Un travail complémentaire attend l'accord du client avant que ses pièces sortent du stock.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| REC | Vendre plus de travaux complémentaires, tous acceptés par le client | Travaux complémentaires passés par **Accepter** / **Refuser** | **En attente d'accord client** qui se vide vite ; **Facturé ce mois-ci** | OR → **Ajouter un travail** (travaux complémentaires) → **Accepter** |
| CA | Facturer chaque OR terminé le jour même | — | **Prêts à facturer** bas ; marge atelier (**Marge brute par activité**) | OR → **Contrôle qualité** → **Facturer** |
| CPT | Une facture par payeur, chaque créance au bon débiteur | — | Créances clients, assureurs et constructeur dans **Balance âgée clients** | OR avec un travail client et un travail assurance → deux factures |
| TEC | Savoir quoi faire et avec quelles pièces | OR consulté au poste | Pièces sorties au PMP sur l'OR | `technician1.nantes` → **Ordres de réparation** |

Missions : « Facturer et restituer » (REC), « Qualité et productivité » (CA).

### 10. Pointage, productivité et efficience

Productivité = temps pointé ÷ temps disponible. Efficience = temps facturé ÷ temps pointé.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| TEC | Un travail reconnu, chiffres à l'appui | Un pointage par travail, chaque jour | **Ma productivité** | `technician1.nantes` → **Pointage** → **Pointer** → **Dépointer** → **Travail terminé** |
| CA | Vendre les heures produites | Tous les techniciens pointent | Productivité et efficience par technicien (**Productivité**) ; **Efficience du mois** | `service.manager.nantes` → **Productivité** |
| DIR | Comparer les ateliers des sites | — | **Productivité atelier** par site (**Tableau de bord**) | `dealer.principal` → sélecteur de site → **Tableau de bord** |

Missions : « Votre ordre de réparation » (TEC), « Qualité et productivité » (CA).

### 11. Garantie constructeur

Chaque travail sous garantie est facturé au constructeur au taux garantie et crée une demande de garantie (paiement à 45 jours par défaut).

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CA | Chaque travail sous garantie payé par le constructeur | Demandes envoyées dans la semaine | **Demandes de garantie ouvertes** qui ne vieillissent pas ; demandes au statut **Payée** | `service.manager.nantes` → **Garantie** → **Demandes de garantie** |
| REC | Ne plus oublier de facturer la garantie | Le payeur **Garantie** est choisi à l'ouverture du travail | Aucune intervention sous garantie facturée au client | OR → travail avec payeur **Garantie** → **Facturer** |
| CPT | Une créance constructeur suivie | — | Créance constructeur dans **Balance âgée clients** | **États** → **Balance âgée clients** |

Missions : « Une réparation sous garantie » (REC), « Les demandes de garantie » (CA).

## Pièces

### 12. Achats de pièces

Toutes les sorties et entrées passent au PMP. Une réception crée une facture à recevoir ; la facture fournisseur la solde, et un écart au-delà de la tolérance attend la validation du chef magasin.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CMP | Pas de rupture sur ce qui tourne, pas de surstock | Commandes faites depuis les **Propositions** | **Articles sous le minimum** ; **Rotation du stock pièces** (rotations par an, jours de couverture) | `parts.manager.nantes` → **Achats** → **Propositions** → **Envoyer la commande** → **Réceptionner** |
| CMP | Ne payer que ce qui a été reçu, au bon prix | Chaque facture fournisseur rapprochée de sa réception | **Factures en écart** traitées ; **Factures fournisseurs échues** | **Nouvelle facture fournisseur** → écart → **Valider et comptabiliser** |
| CA | Des pièces disponibles quand l'OR en a besoin | — | OR bloqués faute de pièce (à suivre avec le client) | **Stock** |
| CPT | Un stock pièces égal à la comptabilité | — | **Valeur du stock** (compte 373 égal au stock pièces) | **États** → **Valeur du stock** |

Mission : « Commander avant la rupture ».

### 13. Ventes comptoir

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| MAG | Servir vite un garagiste ou un particulier au bon prix | Toutes les ventes comptoir passent par le DMS | **Ventes comptoir (mois)** | `parts.advisor.nantes` → **Ventes comptoir** → **Nouvelle vente comptoir** |
| CMP | Une marge comptoir tenue par catégorie tarifaire | Remises appliquées par catégorie (public, professionnel) | **Marge comptoir (mois)** | **Tableau de bord** du chef magasin |

Mission : « Un garage au comptoir ».

### 14. Inventaire et stock dormant

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CMP | Libérer l'argent qui dort en stock | Revue mensuelle du **Stock dormant** | **Articles dormants (12 mois)** et leur valeur | `parts.manager.nantes` → **Stock** → **Stock dormant** |
| CMP / MAG | Un stock juste sans fermer le magasin | Inventaires tournants réguliers | Écarts d'inventaire en baisse | **Inventaire** → **Nouveau comptage** |
| CPT | Des écarts d'inventaire validés et comptabilisés | Comptages validés | **Valeur du stock** sans écart | **Inventaire** → feuille **Comptabilisé** |
| DIR | Moins de capital immobilisé en pièces | — | **Valeur du stock pièces** ; jours de couverture | **Tableau de bord** |

Mission : « Le stock dormant ».

## Comptabilité

### 15. Écritures, règlements et lettrage

Chaque opération (vente, facture atelier, réception de pièces, règlement) passe ses écritures dans la même transaction. Une écriture ne s'efface pas : on la corrige par **Extourner** ou par un avoir.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CPT | Zéro ressaisie | Peu d'écritures OD manuelles (**Nouvelle écriture (OD)**) | Temps de saisie libéré (à mesurer avec le client) ; écritures toutes reliées à leur pièce | `accountant` → **Écritures** |
| CPT | Des créances qui rentrent | Règlements affectés, comptes lettrés | **Balance âgée clients** : moins de retards | **Comptes clients et fournisseurs** → un compte → **Lettrer la sélection** |
| CV, CA, REC, CMP, MAG | Encaisser au bon moment | **Enregistrer un règlement** à la livraison ou au comptoir | Aucun véhicule ni OR remis sans règlement (particuliers : paiement à la livraison) | Commande ou OR → **Enregistrer un règlement** |
| CPT | Corriger sans perdre la trace | Corrections par extourne ou avoir | Aucune écriture supprimée ; **Journal d'activité** complet | Une écriture → **Extourner** |

Missions : « Se faire payer », « Payer un fournisseur », « Corriger, jamais effacer ».

### 16. Clôture, TVA et FEC

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| CPT | Une clôture mensuelle rapide et sûre | **Contrôles de clôture** suivis chaque mois | Délai entre la fin du mois et **Clôturée le** (**Périodes**) | `accountant` → **Périodes** → **Contrôles de clôture** → **Clôturer la période** |
| CPT | Une TVA déclarée sans retraitement | **Déclaration de TVA** produite depuis le DMS | **Écart avec les comptes de TVA** nul | **États** → **Déclaration de TVA** |
| CPT | Un contrôle fiscal serein | **Export FEC** produit depuis le DMS | FEC sans retraitement | **États** → **Export FEC** |
| DIR | Des chiffres définitifs plus tôt | — | Période close plus tôt ; la clôture de décembre clôt aussi l'exercice | **Périodes** |

Mission : « La fin de mois ».

## Pilotage

### 17. Tableaux de bord et états

Chaque rôle a son tableau de bord. Ses chiffres viennent des mêmes requêtes que les **États**, donc ils ne se contredisent jamais.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| DIR | Piloter le groupe au jour le jour | Revue hebdomadaire tenue sur les chiffres du DMS | **Marge brute par activité**, **Marge brute par mois** | `dealer.principal` → **Tableau de bord** ; **États** → **Résultat par activité** |
| CV, CA, CMP | Piloter son métier avec des chiffres que la compta confirme | Le chef de service commente ses propres widgets en réunion | Les widgets de son tableau de bord (voir [fiches](icp.md)) | Se connecter avec chaque compte chef |
| CPT | Un résultat par activité sans retraitement | — | **Résultat par activité** égal à la balance | **États** → **Résultat par activité** |
| VD, REC, TEC, MAG | Voir sa propre contribution | — | **Mes ventes**, **Ma productivité**, compteurs du service | **Tableau de bord** de chaque compte |

Mission : « Piloter le groupe ».

## Administration

### 18. Droits, paramètres et journal d'activité

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| ADM | Chacun a les droits de son métier, pas plus | Matrice revue à chaque arrivée et chaque départ | Peu de comptes Administrateur ; pas de comptes partagés (**Utilisateurs**) | `admin` → **Rôles et droits** |
| ADM / CPT | Répondre en minutes à « qui a fait quoi ? » | **Journal d'activité** consulté lors des contrôles | Chaque action datée et attribuée | **Journal d'activité** |
| DIR | Les validations au bon niveau | Seuils de validation connus des équipes | Remises validées par le bon rôle | **Paramètres** |

## Accompagnement

### 19. Formation, Maquette et Simulation

La **Formation** fait faire à chaque nouveau les missions de son métier sur les données de démo ; **Dans les coulisses** montre ce que chaque action a écrit (facture, écritures, mouvements de stock). La **Maquette** joue l'activité d'un site comme une maquette d'architecte. La **Simulation** fait passer des jours d'activité.

| Persona | Outcome client | Adoption | Valeur (où la lire) | Preuve en démo |
|---|---|---|---|---|
| ADM | Des nouveaux autonomes plus vite | Chaque nouveau finit **Découvrir la concession** et son parcours | Délai jusqu'à la première vente ou au premier OR fait seul (à mesurer avec le client) | **Formation** → **Commencer** |
| CV, CA, CMP | Former sans y passer ses journées | Les missions remplacent une partie de l'accompagnement au poste | Missions terminées par membre de l'équipe | **Formation** → un parcours → **Solliciter …** pour l'étape d'un collègue |
| DIR | Faire comprendre à chacun ce que son geste coûte ou rapporte | — | Moins d'erreurs de saisie et de corrections (**Extourner**, avoirs) | **Maquette** → **Direct** → **En coulisses** |
| Tous | Comprendre le vocabulaire du métier | — | — | **Formation** → **Glossaire** |

Le CSM s'en sert aussi pour lui-même : voir le [parcours d'apprentissage](README.md#parcours-dapprentissage-du-csm).
