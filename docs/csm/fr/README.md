# Playbook CSM du DMS

*[English version](../en/README.md)*

Ce playbook s'adresse au CSM qui arrive sur le DMS. Il répond à trois questions : **pour qui** est l'outil, **ce que chaque utilisateur veut obtenir**, et **comment l'accompagner jusqu'à la valeur**. Il s'appuie sur le simulateur : chaque persona a un compte démo, chaque outcome a une preuve à rejouer.

## Contenu

| Document | Question à laquelle il répond |
|---|---|
| [ICP et personas](icp.md) | Quel client viser, qui décide, et qui sont les dix métiers qui utilisent le DMS ? |
| [Customer outcomes](outcomes.md) | Quel résultat chaque métier obtient avec chaque fonctionnalité, et comment le mesurer dans le DMS ? |
| [Plan d'accompagnement](success-plan.md) | Comment choisir les outcomes au kickoff, suivre l'adoption à 30, 60 et 90 jours, et mener la revue de valeur ? |

## Mode d'emploi

| Moment | Ce qu'on ouvre |
|---|---|
| Avant un premier rendez-vous | La fiche persona de l'interlocuteur : ses objectifs, ses KPI, ses questions de découverte |
| Pendant la découverte | Les douleurs et les objections de la fiche ; la « preuve en démo » de l'outcome qui le touche |
| Au kickoff | Le tableau « déclencheur → outcomes », puis le plan de succès |
| Chaque semaine | Le tableau de santé |
| Chaque trimestre | Le modèle de revue de valeur |

## Parcours d'apprentissage du CSM

Le simulateur est un groupe de concessions complet, avec six mois d'historique. On l'apprend comme un nouvel employé, en faisant.

**Jour 1 : la démo.** Installer l'application de bureau ou lancer l'app en local (voir le [README](../../../README.md#run-locally)), puis suivre le [script de démo](../../../README.md#demo-script-about-30-minutes) (30 minutes environ). Il traverse une vente avec reprise, un passage atelier, les pièces, une semaine simulée et la clôture du mois.

**Jour 2 : la formation.** Ouvrir **Formation**, créer son profil (**Commencer votre formation**), finir **Découvrir la concession**, puis faire au moins une mission par métier :

| Persona | Parcours | Missions |
|---|---|---|
| Vendeur | **Vendeur** | « Un client sans rendez-vous », « Vendre une voiture neuve avec reprise », « Vendre une voiture d'occasion » |
| Chef des ventes | **Chef des ventes** | « Protéger la marge », « Acheter une voiture d'occasion », « Commander à l'usine » |
| Réceptionnaire | **Réceptionnaire après-vente** | « Du coup de fil à l'ordre de réparation », « Facturer et restituer », « Une réparation sous garantie » |
| Technicien | **Technicien** | « Votre ordre de réparation » |
| Chef d'atelier | **Chef d'atelier** | « Qualité et productivité », « Préparer une voiture d'occasion », « Les demandes de garantie » |
| Magasinier vendeur | **Magasinier vendeur** | « Un garage au comptoir » |
| Chef magasin pièces | **Chef magasin pièces** | « Commander avant la rupture », « Le stock dormant » |
| Comptable | **Comptable** | « Se faire payer », « Payer un fournisseur », « Corriger, jamais effacer », « La fin de mois » |
| Directeur de concession | **Directeur de concession** | « Piloter le groupe » |

À chaque étape, **Dans les coulisses** montre ce que l'action a écrit : facture, écritures, mouvements de stock. C'est le cœur du discours de valeur : une action, toutes ses conséquences, dans la même transaction. Le **Glossaire** explique le vocabulaire du métier (VN, VO, OR, PMP, TVA sur marge…).

**Jour 3 : voir le site vivre.** Ouvrir **Maquette** et **Rejouer une journée**, puis, avec `admin@dms.test`, lancer une **Simulation** de 7 jours en gardant la **Maquette** ouverte en **Direct**. Revenir ensuite aux tableaux de bord de chaque persona : les chiffres ont bougé.

**Jours 4 et 5 : s'approprier les outcomes.** Lire les [fiches persona](icp.md), puis rejouer la « preuve en démo » de chaque case P de la [matrice](outcomes.md#matrice-fonctionnalités--personas). Préparer un pitch de deux minutes par persona : sa douleur, son outcome, la preuve.

> Une simulation fait avancer la date de gestion de toute la base. Sur une base partagée, prévenir les stagiaires en cours de formation ; l'application de bureau donne à chacun sa propre copie, et **Demo → Reset demo…** la remet à zéro.

## Maintenir ces documents

- Les libellés en **gras** sont ceux de l'app : `messages/fr.json`, et `messages/training/fr.json` pour la formation. Quand un écran ou un bouton change de nom, mettre à jour ce playbook comme le script de démo du README.
- Les droits de chaque persona viennent de `src/modules/admin/domain/role-matrix.ts`, ses widgets de `src/modules/reports/domain/dashboards.ts`, ses missions de `src/modules/training/domain/tracks/`.
- Le français est la version source ; la [version anglaise](../en/README.md) garde les mêmes sections, dans le même ordre.
