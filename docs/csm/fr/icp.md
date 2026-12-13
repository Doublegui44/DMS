# ICP et personas

[Sommaire](README.md) · **ICP et personas** · [Customer outcomes](outcomes.md) · [Plan d'accompagnement](success-plan.md)

Ce document décrit à qui le DMS s'adresse : le compte type (un groupe de concessions), puis les dix métiers qui l'utilisent chaque jour. Chaque fiche relie un métier à ce qu'il voit et fait dans le simulateur, pour que le CSM puisse le rejouer avec le compte démo indiqué.

Les libellés en **gras** sont ceux des écrans du DMS en français. Les tranches de taille et les hypothèses de marché sont à valider avec l'équipe commerciale : elles ne viennent pas de données clients.

## 1. ICP compte : le groupe de concessions multi-sites

### Le compte démo

Le simulateur joue un client type : **Groupe Atlantique Automobiles**, une seule entité juridique, trois sites (Nantes, Rennes, Angers) et deux marques sous contrat. Chaque site vend des voitures neuves (VN) et d'occasion (VO), a son atelier et son magasin pièces, et facture sur sa propre série. Six mois d'historique sont déjà en base.

### Profil type (hypothèses)

| Critère | Profil cible |
|---|---|
| Activité | Distributeur automobile : VN sous contrat constructeur, VO, après-vente (atelier), pièces de rechange |
| Structure | Groupe de 2 à 10 sites, une ou plusieurs marques, souvent une seule entité juridique avec une série de factures par site |
| Taille | Quelques dizaines à quelques centaines de salariés ; chaque site a ses chefs de service |
| Pays | France : TVA sur marge, livre de police, FEC, plan comptable général. Le DMS lit ces règles dans ses paramètres, pas dans le code |
| Organisation | Une direction de groupe, une comptabilité centrale, des équipes ventes, atelier et pièces par site |

### Déclencheurs d'achat

- **Croissance** : rachat d'un site ou d'une marque ; les outils du groupe ne suivent plus.
- **Fin de clôture** : la clôture mensuelle prend des jours, à coups d'exports et de tableurs ; personne ne sait si le stock compté égale le stock comptable.
- **Marge qui fuit** : remises accordées sans contrôle, VO qui vieillissent, garanties constructeur jamais réclamées, pièces dormantes.
- **Pilotage à l'aveugle** : la direction attend la fin du mois pour savoir combien chaque métier a gagné.
- **Contrôle et conformité** : FEC, déclaration de TVA, livre de police, audit.
- **Turnover** : chaque nouveau vendeur ou réceptionnaire met des semaines à être autonome.

### Comité d'achat et rôles dans le compte

| Rôle dans le compte | Qui | Ce qu'il attend | Persona |
|---|---|---|---|
| Sponsor économique | Directeur de concession ou de groupe | Marge par métier, stock maîtrisé, décisions plus rapides | [Directeur de concession](#21-directeur-de-concession) |
| Finance et conformité | Comptable, DAF | Clôture rapide, écritures fiables, TVA et FEC sans retraitement | [Comptable](#29-comptable) |
| Champions métier | Chef des ventes, chef d'atelier, chef magasin pièces | Leur métier piloté par des chiffres qu'ils croient | [Chef des ventes](#22-chef-des-ventes), [Chef d'atelier](#24-chef-datelier), [Chef magasin pièces](#27-chef-magasin-pièces) |
| Référent outil | Administrateur DMS (souvent rattaché à la finance ou à l'informatique) | Droits justes, paramètres tenus, nouveaux formés | [Administrateur](#210-administrateur) |
| Utilisateurs finaux | Vendeurs, réceptionnaires, techniciens, magasiniers | Moins de saisie, moins de ressaisie, des réponses tout de suite au client | [Vendeur](#23-vendeur), [Réceptionnaire](#25-réceptionnaire), [Technicien](#26-technicien), [Magasinier vendeur](#28-magasinier-vendeur) |

Le sponsor signe et la finance contrôle, mais ce sont les utilisateurs finaux qui font l'adoption, donc le renouvellement.

### Signaux de fit

| Bon fit | Fit faible |
|---|---|
| Plusieurs sites à consolider | Garage indépendant monosite sans VN ni stock |
| VN et VO, atelier et pièces sous le même toit | Une seule activité (par exemple VO pur ou atelier pur) |
| Envie de piloter la marge par métier | Pilotage limité à la trésorerie |
| Comptabilité tenue en interne, ou qui veut l'être | Comptabilité entièrement externalisée, sans échange de données |
| Volonté de faire évoluer les process (validations, clôture) | Attente d'un outil qui reproduise les tableurs à l'identique |

### Hypothèse de valeur par métier

| Métier | Ce que le DMS change |
|---|---|
| VN | Chaque remise passe par une validation selon son niveau ; une commande signée met à jour stock, reprise et prospect en une seule fois |
| VO | Le coût de revient d'un VO inclut sa préparation ; son ancienneté se voit tous les jours ; l'annonce web suit le stock sans ressaisie |
| Atelier | Le temps facturé est comparé au temps pointé ; chaque payeur reçoit sa facture ; chaque travail sous garantie part en demande au constructeur |
| Pièces | Les commandes partent avant la rupture ; le stock est valorisé au PMP ; les écarts sur factures fournisseurs se valident avant d'être comptabilisés |
| Comptabilité | Chaque opération passe ses écritures au moment où elle a lieu ; le stock comptable égale le stock physique ; la clôture est une checklist |

## 2. Les dix personas

Chaque fiche suit le même gabarit. Les droits viennent de la matrice par défaut (**Administration → Rôles et droits**), que chaque client peut modifier. Les comptes démo ont tous le mot de passe `demo1234` ; en mode démo, la page de connexion propose un accès en un clic, et **Changer d'utilisateur (démo)** passe d'un rôle à l'autre.

Les utilisateurs d'un site ne voient que leur site. Le directeur, le comptable et l'administrateur choisissent un site, ou tous les sites, dans la barre du haut.

### 2.1 Directeur de concession

| | |
|---|---|
| Rôle DMS | **Directeur de concession** (groupe, tous sites) |
| Compte démo | `dealer.principal@dms.test` |
| Formation | Parcours **Directeur de concession** : « Piloter le groupe » |
| Rattachement | Direction générale ; patron des chefs de service |

**Ce qu'il cherche.** Savoir chaque jour combien chaque métier gagne, où l'argent dort (VO âgés, stock pièces, créances) et quelles décisions l'attendent.

**Ce qu'il fait dans le DMS.**
- Voit tout, sur un site ou sur le groupe.
- Valide les remises au-delà de 10 % du prix catalogue (au-delà de 5 %, c'est le chef des ventes).
- A les droits complets sur les ventes et peut valider les ordres de réparation et les périodes comptables.

**KPI suivis** (**Tableau de bord**) : **Véhicules vendus**, **Marge brute par activité** (VN, VO, atelier, pièces), **Marge brute par mois**, **Ancienneté du stock**, **Productivité atelier**, **Rotation du stock pièces**, **Balance âgée clients**. Le détail est dans **Comptabilité → États** (**Résultat par activité**, **Valeur du stock**). Le tableau de bord et les états lisent les mêmes requêtes, donc leurs chiffres sont toujours identiques.

**Douleurs typiques.** Chiffres connus un mois trop tard ; chaque chef de service a sa version ; marge VO qui fond sans qu'on sache pourquoi.

**Moments de vérité.** Une remise à plus de 10 % à valider ; la revue mensuelle de marge ; une décision de rachat ou de baisse de prix sur un VO âgé.

**Questions de découverte.**
- Quel chiffre regardez-vous en premier le lundi matin, et d'où vient-il aujourd'hui ?
- Combien de temps après la fin du mois connaissez-vous la marge par métier ?
- Qui décide d'une remise exceptionnelle, et comment le savez-vous ?

**Objection fréquente.** « Mes chefs de service ont déjà leurs tableaux. » → Ces tableaux ne s'accordent pas avec la comptabilité ; ici, tableau de bord et compta lisent la même source.

**Signaux d'adoption.** Il ouvre le tableau de bord plusieurs fois par semaine ; les remises qui l'attendent sont traitées vite ; il cite les chiffres du DMS en comité.
**Signaux de risque.** Il redemande des exports Excel ; des **Remises à valider** s'accumulent.

**Comment l'accompagner.** Lui montrer un chiffre qu'il ne pouvait pas avoir avant (la marge brute par activité au jour le jour), puis construire la revue de valeur autour de ses trois priorités.

### 2.2 Chef des ventes

| | |
|---|---|
| Rôle DMS | **Chef des ventes** (un site) |
| Compte démo | `sales.manager.nantes@dms.test` (aussi `rennes`, `angers`) |
| Formation | **Vendeur**, puis **Chef des ventes** : « Protéger la marge », « Acheter une voiture d'occasion », « Commander à l'usine » |
| Rattachement | Directeur de concession ; encadre les vendeurs |

**Ce qu'il cherche.** Vendre plus sans brader : tenir la marge véhicule et la marge financement et services, faire tourner le stock VO et commander les bons VN.

**Ce qu'il fait dans le DMS.**
- Droits complets sur les ventes (y compris valider et supprimer) et sur les véhicules du site.
- Valide les remises au-delà de 5 %. Achète les VO (**Acheter un VO**), lance leur préparation, les met en vente et change leur prix (**Changer le prix**).
- Passe les commandes usine et suit le **Portail constructeur**.
- Lit le **Site web** et traite les demandes « Vendre ma voiture ».

**KPI suivis** : **Véhicules vendus**, **Marge brute par activité** et **Marge brute par mois** (VN et VO), **Ancienneté du stock** (alertes à 60, 90 et 120 jours). Compteurs : **Prospects ouverts**, **Offres en attente du client**, **Remises à valider**, **Commandes non livrées**, **Marge véhicule**, **Marge financement et services**, **VO > 90 jours**, **VN commandés / en transit**.

**Douleurs typiques.** Il découvre les remises après la signature ; des VO restent 120 jours en stock ; les leads du site web arrivent par mail et se perdent.

**Moments de vérité.** La validation d'une remise (avec la **Vue concession** de l'offre, qui montre la marge) ; l'achat d'un VO à la bonne cote ; la baisse de prix d'un VO âgé.

**Questions de découverte.**
- Combien de VO dépassent 90 jours aujourd'hui, et que vous coûtent-ils ?
- Comment suivez-vous la marge financement et services par vendeur ?
- Que devient une demande d'essai reçue sur votre site web ?

**Objection fréquente.** « La validation va ralentir mes vendeurs. » → Seules les remises au-delà du seuil attendent, et la demande apparaît tout de suite sur le **Pipeline** et le tableau de bord.

**Signaux d'adoption.** Les remises sont validées dans la journée ; les VO âgés sont repricés ; les leads web sont traités.
**Signaux de risque.** **Remises à valider** en attente depuis plusieurs jours ; bande « Critique » de l'ancienneté qui grossit ; offres qui expirent (validité 15 jours).

**Comment l'accompagner.** Commencer par le circuit de validation des remises (gain immédiat sur la marge), puis par l'ancienneté VO, revue chaque semaine.

### 2.3 Vendeur

| | |
|---|---|
| Rôle DMS | **Vendeur** (un site) |
| Compte démo | `salesperson1.nantes@dms.test`, `salesperson2.nantes@dms.test` (et autres sites) |
| Formation | **Vendeur** : « Un client sans rendez-vous », « Vendre une voiture neuve avec reprise », « Vendre une voiture d'occasion » |
| Rattachement | Chef des ventes |

**Ce qu'il cherche.** Transformer plus de prospects en ventes, sortir une offre juste en quelques minutes (reprise et financement compris) et toucher sa commission.

**Ce qu'il fait dans le DMS.**
- Crée et modifie les clients, les prospects (**Nouveau prospect**), les offres (**Nouvelle offre**), les commandes et les reprises.
- Consulte le stock VN et VO et le catalogue.
- Interroge la **Cote du marché** pour estimer une reprise.

**KPI suivis** : **Mes ventes** (ses propres véhicules vendus), **Ancienneté du stock** (pour pousser les bons véhicules). Sa commission par défaut : 10 % de la marge véhicule, plus 50 € par produit additionnel, plus 20 % de la commission de financement.

**Douleurs typiques.** Il ressaisit le client à chaque étape ; il calcule la reprise et le financement à la main ; il attend la réponse du chef sans savoir où en est sa demande.

**Moments de vérité.** L'offre construite devant le client ; **Enregistrer et demander la validation** ; **Le client signe le bon de commande** ; **Remettre le véhicule**.

**Questions de découverte.**
- Combien de temps vous faut-il pour sortir une offre avec reprise et financement ?
- Où notez-vous vos prospects, et que deviennent ceux qui ne signent pas tout de suite ?

**Objection fréquente.** « C'est encore de la saisie. » → Le client est saisi une seule fois et se retrouve dans l'offre, la commande, la facture et le livre de police ; la commission se calcule toute seule.

**Signaux d'adoption.** Chaque visite donne un prospect ; les offres sont faites dans le DMS, pas sur papier ; le pipeline reste à jour.
**Signaux de risque.** Peu de prospects ouverts par rapport aux ventes ; offres créées le jour même de la commande (le pipeline est rempli après coup).

**Comment l'accompagner.** Lui faire faire la mission « Vendre une voiture neuve avec reprise » : il voit en une fois que son travail alimente tout le reste.

### 2.4 Chef d'atelier

| | |
|---|---|
| Rôle DMS | **Chef d'atelier** (un site) |
| Compte démo | `service.manager.nantes@dms.test` |
| Formation | **Réceptionnaire** et **Technicien**, puis **Chef d'atelier** : « Qualité et productivité », « Préparer une voiture d'occasion », « Les demandes de garantie » |
| Rattachement | Directeur de concession ; encadre réceptionnaires et techniciens |

**Ce qu'il cherche.** Remplir l'atelier, facturer les heures produites, livrer à l'heure et bien fait, et se faire payer les garanties par le constructeur.

**Ce qu'il fait dans le DMS.**
- Droits complets sur l'atelier : planning, ordres de réparation, pointage, garantie, barème main-d'œuvre.
- Fait le **Contrôle qualité** avant restitution et prépare les VO sur un **OR interne**.
- Consulte le stock pièces et les factures.

**KPI suivis** : **Productivité atelier** (productivité = pointé ÷ disponible ; efficience = facturé ÷ pointé, par technicien), **Marge brute par activité** et **Marge brute par mois** (atelier, pièces). Compteurs : **OR en cours**, **Prêts à facturer**, **En attente d'accord client**, **Rendez-vous du jour**, **Facturé ce mois-ci**, **Efficience du mois**, **Demandes de garantie ouvertes**.

**Douleurs typiques.** Heures pointées jamais facturées ; OR terminés qui attendent la facture ; demandes de garantie oubliées ; préparations VO qui coûtent sans que le coût atteigne le stock VO.

**Moments de vérité.** Le contrôle qualité ; la revue de productivité par technicien ; une demande de garantie rejetée.

**Questions de découverte.**
- Connaissez-vous l'efficience de chaque technicien le mois dernier ?
- Combien d'OR terminés attendent leur facture en ce moment ?
- Comment le coût d'une préparation VO arrive-t-il dans le prix de revient du véhicule ?

**Objection fréquente.** « Mes techniciens ne pointeront pas. » → Le pointage se fait en deux clics (**Pointer** / **Dépointer**), et c'est lui qui montre l'écart entre temps vendu et temps passé.

**Signaux d'adoption.** Pointage quotidien de tous les techniciens ; **Prêts à facturer** qui reste bas ; garanties envoyées dans la semaine.
**Signaux de risque.** Productivité proche de zéro (personne ne pointe) ; **Prêts à facturer** qui grimpe ; **Demandes de garantie ouvertes** qui vieillissent.

**Comment l'accompagner.** Installer le pointage dès la première semaine (sans lui, aucun indicateur atelier n'a de sens), puis une revue mensuelle de **Productivité**.

### 2.5 Réceptionnaire

| | |
|---|---|
| Rôle DMS | **Réceptionnaire** (un site) |
| Compte démo | `service.advisor.nantes@dms.test` |
| Formation | **Réceptionnaire** : « Du coup de fil à l'ordre de réparation », « Facturer et restituer », « Une réparation sous garantie » |
| Rattachement | Chef d'atelier |

**Ce qu'il cherche.** Un client bien reçu et bien informé : un rendez-vous tenu, des travaux complémentaires acceptés et une facture juste pour chaque payeur.

**Ce qu'il fait dans le DMS.**
- Prend les rendez-vous dans le **Planning** (**Prendre un rendez-vous**) et réceptionne le véhicule (**Réceptionner** : kilométrage, dommages, demande du client).
- Ouvre l'ordre de réparation : main-d'œuvre du barème, pièces du stock, un payeur par travail (client, assurance, garantie, interne).
- Fait accepter les travaux complémentaires, facture (une facture par payeur), encaisse et restitue (**Restituer le véhicule**).
- Crée les demandes de garantie.

**KPI suivis** : **Productivité atelier** (vue site). Compteurs : **Rendez-vous du jour**, **OR en cours**, **Prêts à facturer**, **En attente d'accord client**.

**Douleurs typiques.** Planning sur papier ; travaux complémentaires faits sans accord du client ; une seule facture pour plusieurs payeurs ; client qui attend au comptoir.

**Moments de vérité.** La réception du véhicule ; l'appel au client pour un travail complémentaire ; la restitution.

**Questions de découverte.**
- Comment savez-vous qu'un client a accepté un travail complémentaire ?
- Que se passe-t-il quand un même passage est payé en partie par le client et en partie par l'assurance ?

**Objection fréquente.** « La réception va prendre plus de temps. » → Ce qui est saisi à la réception (dommages, kilométrage) évite les litiges à la restitution, et l'historique d'entretien du véhicule est là.

**Signaux d'adoption.** Chaque passage commence par un rendez-vous ; les travaux complémentaires passent par **Accepter** / **Refuser** ; pas d'OR facturé hors du DMS.
**Signaux de risque.** OR créés sans rendez-vous ; **En attente d'accord client** qui reste plein (le client n'est pas rappelé).

**Comment l'accompagner.** Les missions « Du coup de fil à l'ordre de réparation » puis « Facturer et restituer » couvrent tout son quotidien, en une heure.

### 2.6 Technicien

| | |
|---|---|
| Rôle DMS | **Technicien** (un site) |
| Compte démo | `technician1.nantes@dms.test`, `technician2.nantes@dms.test` |
| Formation | **Technicien** : « Votre ordre de réparation » |
| Rattachement | Chef d'atelier |

**Ce qu'il cherche.** Savoir quoi faire, avoir ses pièces, et que son travail soit reconnu.

**Ce qu'il fait dans le DMS.** Consulte et met à jour ses ordres de réparation ; **Pointer** / **Dépointer** sur chaque travail ; marque **Travail terminé** ; consulte le barème et le catalogue pièces.

**KPI suivis** : **Ma productivité** (son pointé comparé à son temps disponible, et le facturé comparé au pointé).

**Douleurs typiques.** Bons papier illisibles ; pièces pas prêtes ; impression d'être « fliqué » par le pointage.

**Moment de vérité.** Le premier mois où il voit sa propre efficience.

**Question de découverte.** Comment savez-vous aujourd'hui quel travail faire ensuite, et avec quelles pièces ?

**Objection fréquente.** « Le pointage sert à me surveiller. » → Il montre aussi quand le barème est trop court pour le travail réel : c'est un argument pour lui.

**Signaux d'adoption.** Un pointage par travail, chaque jour.
**Signaux de risque.** Pointages globaux en fin de journée ; travaux jamais marqués **Travail terminé**.

**Comment l'accompagner.** Une démonstration de dix minutes au poste, avec le chef d'atelier présent ; montrer **Ma productivité** dès la fin de la première semaine.

### 2.7 Chef magasin pièces

| | |
|---|---|
| Rôle DMS | **Chef magasin pièces** (un site) |
| Compte démo | `parts.manager.nantes@dms.test` |
| Formation | **Magasinier vendeur**, puis **Chef magasin pièces** : « Commander avant la rupture », « Le stock dormant » |
| Rattachement | Directeur de concession (ou chef après-vente) |

**Ce qu'il cherche.** Le bon stock : jamais de rupture sur ce qui tourne, pas d'argent immobilisé dans ce qui ne tourne pas, et des factures fournisseurs justes.

**Ce qu'il fait dans le DMS.**
- Droits complets sur les pièces : catalogue, stock par site et emplacement, achats, comptoir, inventaire.
- Commande à partir des **Propositions** (pièces sous le minimum, complétées jusqu'au maximum) et réceptionne (le PMP est recalculé).
- Rapproche les factures fournisseurs et valide les écarts au-delà de la tolérance (**Valider et comptabiliser**).
- Fait les transferts entre sites et les inventaires tournants.

**KPI suivis** : **Rotation du stock pièces** (rotations par an, jours de couverture), **Marge brute par activité** et **Marge brute par mois** (pièces). Compteurs : **Valeur du stock pièces**, **Articles sous le minimum**, **Commandes fournisseurs ouvertes**, **Factures en écart**, **Factures fournisseurs échues**, **Ventes comptoir (mois)**, **Marge comptoir (mois)**, **Articles dormants (12 mois)**.

**Douleurs typiques.** Ruptures qui bloquent l'atelier ; stock dormant que personne ne regarde ; factures fournisseurs payées sans contrôle du prix.

**Moments de vérité.** La commande du matin à partir des **Propositions** ; une facture en écart ; l'inventaire.

**Questions de découverte.**
- Combien de jours de stock avez-vous, et combien d'articles n'ont pas bougé depuis un an ?
- Qui vérifie qu'une facture fournisseur correspond à ce qui a été reçu, au bon prix ?

**Objection fréquente.** « Je connais mon stock par cœur. » → Les **Articles dormants (12 mois)** et les jours de couverture le chiffrent en euros, site par site.

**Signaux d'adoption.** Commandes faites depuis les **Propositions** ; **Factures en écart** traitées dans la semaine ; inventaires tournants réguliers.
**Signaux de risque.** **Articles sous le minimum** qui ne baissent pas ; commandes créées à la main hors propositions ; stock dormant qui augmente.

**Comment l'accompagner.** Paramétrer les mini/maxi des 20 % d'articles qui font l'essentiel des sorties, puis suivre la rotation chaque mois.

### 2.8 Magasinier vendeur

| | |
|---|---|
| Rôle DMS | **Magasinier vendeur** (un site) |
| Compte démo | `parts.advisor.nantes@dms.test` |
| Formation | **Magasinier vendeur** : « Un garage au comptoir » |
| Rattachement | Chef magasin pièces |

**Ce qu'il cherche.** Servir vite le garagiste, le particulier et l'atelier, au bon prix, avec la bonne référence.

**Ce qu'il fait dans le DMS.**
- **Nouvelle vente comptoir** : devis, réservation du stock à la confirmation, facture et encaissement.
- Crée les commandes fournisseurs et réceptionne la marchandise.
- Saisit les comptages d'inventaire ; consulte catalogue et stock.

**KPI suivis** : **Rotation du stock pièces** (vue site), **Ventes comptoir (mois)**.

**Douleurs typiques.** Références remplacées introuvables ; prix pro ou particulier calculés à la main ; pièce vendue alors qu'elle était promise à l'atelier.

**Moments de vérité.** Un garagiste au comptoir qui attend son prix ; une référence remplacée.

**Question de découverte.** Comment trouvez-vous le prix d'un client professionnel, et la référence qui remplace une pièce ?

**Objection fréquente.** « C'est plus rapide de noter sur un bloc. » → La remise par catégorie tarifaire et la référence de remplacement sont proposées toutes seules, et la pièce réservée ne peut plus partir ailleurs.

**Signaux d'adoption.** Toutes les ventes comptoir passent par le DMS ; peu d'écarts à l'inventaire.
**Signaux de risque.** Écarts d'inventaire répétés (sorties non saisies).

**Comment l'accompagner.** La mission « Un garage au comptoir », puis une heure au comptoir avec lui la première semaine.

### 2.9 Comptable

| | |
|---|---|
| Rôle DMS | **Comptable** (groupe, tous sites) |
| Compte démo | `accountant@dms.test` |
| Formation | **Comptable** : « Se faire payer », « Payer un fournisseur », « Corriger, jamais effacer », « La fin de mois » |
| Rattachement | Direction ou DAF |

**Ce qu'il cherche.** Des comptes justes sans ressaisie, une clôture rapide, la TVA et le FEC produits sans retraitement, et des créances qui rentrent.

**Ce qu'il fait dans le DMS.**
- Droits complets sur la comptabilité, sauf la suppression : écritures, factures et avoirs, règlements et lettrage, plan comptable, périodes, états.
- Consulte commandes, stocks, OR et garanties, et valide les inventaires pièces.
- Lit le **Journal d'activité**.

**KPI suivis** : **Marge brute par activité**, **Marge brute par mois**, **Balance âgée clients**, **Balance âgée fournisseurs**, **TVA** (à payer). États : **Résultat par activité**, **Déclaration de TVA**, **Valeur du stock** (stocks rapprochés des comptes 371, 372 et 373), **Balance**, **Export FEC**.

**Douleurs typiques.** Ressaisie des factures des autres services ; stock comptable différent du stock physique ; clôture de plusieurs jours ; corrections qui effacent la trace.

**Moments de vérité.** **Contrôles de clôture** puis **Clôturer la période** ; une correction par **Extourner** ou par un avoir ; la clôture de décembre, qui clôt aussi l'exercice.

**Questions de découverte.**
- Combien de jours après la fin du mois la période est-elle close ?
- Comment rapprochez-vous le stock VO et pièces de vos comptes 37 ?
- Quelle part de votre temps passe en ressaisie ?

**Objection fréquente.** « Je veux garder la main sur les écritures. » → Les écritures automatiques suivent des règles visibles, et rien ne s'efface : on corrige par extourne ou avoir, avec la trace.

**Signaux d'adoption.** Période close chaque mois ; lettrage à jour ; **Valeur du stock** sans écart.
**Signaux de risque.** Écritures OD manuelles nombreuses ; périodes rouvertes ; factures en brouillon qui bloquent la checklist.

**Comment l'accompagner.** Faire la première clôture avec lui en suivant les **Contrôles de clôture** ; c'est souvent là que le sponsor finance devient promoteur.

### 2.10 Administrateur

| | |
|---|---|
| Rôle DMS | **Administrateur** (groupe, tous droits) |
| Compte démo | `admin@dms.test` |
| Formation | Pas de parcours dédié : **Découvrir la concession**, puis les parcours des métiers qu'il soutient |
| Rattachement | Direction, finance ou informatique ; c'est souvent l'interlocuteur quotidien du CSM |

**Ce qu'il cherche.** Un outil qui tourne : les bons droits pour chacun, des paramètres justes, des nouveaux formés vite, et une réponse quand quelqu'un demande « qui a fait ça ? ».

**Ce qu'il fait dans le DMS.**
- Tous les droits. Gère **Rôles et droits** (matrice par rôle, modifiable) et consulte **Utilisateurs** et **Paramètres** (sites, taux horaires, taux de TVA, règles métier, séries de numérotation).
- Lit le **Journal d'activité**.
- Lance la **Simulation** pour faire avancer la démo ; suit la **Formation** des nouveaux.

**KPI suivis** : le même tableau de bord que le directeur ; pour lui, la santé de l'usage se lit dans le **Journal d'activité** (qui fait quoi, chaque jour).

**Douleurs typiques.** Droits trop larges ou trop étroits ; nouveaux bloqués faute de formation ; demandes d'audit sans trace.

**Moments de vérité.** L'arrivée d'un nouveau salarié ; une demande du commissaire aux comptes ; l'ouverture d'un nouveau site.

**Questions de découverte.**
- Combien de temps faut-il aujourd'hui pour qu'un nouveau vendeur soit autonome ?
- Qui décide qu'un rôle peut valider une remise ou une facture fournisseur en écart ?

**Objection fréquente.** « Je n'ai pas le temps de former tout le monde. » → La **Formation** fait faire à chaque nouveau les missions de son métier, sur les vraies données de démo, sans formateur.

**Signaux d'adoption.** Matrice de droits revue ; chaque nouveau a fini **Découvrir la concession** et son parcours.
**Signaux de risque.** Beaucoup d'utilisateurs avec le rôle Administrateur ; comptes partagés.

**Comment l'accompagner.** En faire le relais du CSM : point mensuel sur l'usage (Journal d'activité), la formation des nouveaux et les paramètres à faire évoluer.
