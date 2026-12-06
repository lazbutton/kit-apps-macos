/**
 * Catalogue — Fenêtre et commandes : les exemples de ces composants, dans leurs états (voir Catalogue.tsx, qui les
 * range parmi les autres). Une section ajoutée à SECTIONS_FENETRE apparaît dans le catalogue.
 */
import { useState } from "react";
import { typo } from "@commun/format";
import { Bouton, BoutonIcone } from "../../composants/Boutons";
import { ElementBarre, GroupeBarre, InfoEntete, ListeBarre, Selecteur } from "../../composants/Disposition";
import { Encadre } from "../../composants/Encadre";
import { EnTeteFiche, ListeInfos } from "../../composants/Fiche";
import { FilAriane, type SegmentAriane } from "../../composants/FilAriane";
import type { NomIcone } from "../../composants/Icone";
import { Badge, Etiquette } from "../../composants/Indicateurs";
import { ouvrirMenu } from "../../composants/menu";
import { NomFichier } from "../../composants/NomFichier";
import { Palette, type Commande } from "../../composants/Palette";
import { Section } from "../../composants/Section";
import { AideClavier } from "../../composants/Touche";
import { basculerPalette, largeurs } from "../../etat/coeur";
import { useMagasin } from "../../etat/magasin";
import { toast } from "../../etat/toasts";
import type { SectionCatalogue } from "../../hote";

function EnTete() {
  return (
    <>
      <div className="rangee">
        <Selecteur icone="curseurs" libelle="Interview" titre="Ce qui s'applique (mode, projet, préréglage…)" onClick={() => {}} />
        <InfoEntete icone="dossier" titre="Une précision discrète, qui mène à son réglage">
          Fichiers produits dans «&nbsp;Traités&nbsp;»
        </InfoEntete>
      </div>
      <div className="etroit">
        <NomFichier nom="ITW 3 - l'émission du 26 novembre_RADIO.wav" />
        <NomFichier nom="ITW 3 - l'émission du 26 novembre_RADIO.mp3" />
      </div>
    </>
  );
}

const CHEMIN: SegmentAriane[] = [
  { libelle: "Bibliothèque", icone: "dossier" },
  { libelle: "Musique" },
  { libelle: "Albums" },
  { libelle: "The Beatles" },
  { libelle: "1969" },
  { libelle: "Abbey Road (édition remastérisée)" },
];

function Ariane() {
  const [profondeur, setProfondeur] = useState(CHEMIN.length);
  const segments = CHEMIN.slice(0, profondeur);
  const aller = (i: number) => {
    setProfondeur(i + 1);
    toast(`Ouvert : « ${CHEMIN[i].libelle} ».`);
  };
  return (
    <>
      <div className="entete-exemple">
        <FilAriane segments={segments} onAller={aller} />
      </div>
      <h3>Étroit&nbsp;: le milieu se replie dans «&nbsp;…&nbsp;» (un menu)</h3>
      <div className="entete-exemple etroite">
        <FilAriane segments={segments} onAller={aller} />
      </div>
      <h3>En lecture seule, deux niveaux</h3>
      <div className="entete-exemple etroite">
        <FilAriane segments={[{ libelle: "Réglages", icone: "reglages" }, { libelle: typo("Préréglage « Interview radio »") }]} />
      </div>
      {profondeur < CHEMIN.length && (
        <div className="rangee">
          <Bouton petit variante="fantome" icone="relancer" onClick={() => setProfondeur(CHEMIN.length)}>
            Revenir à «&nbsp;Abbey Road&nbsp;»
          </Bouton>
        </div>
      )}
    </>
  );
}

function Barre() {
  const [actif, setActif] = useState("notes");
  const elements: { id: string; icone: NomIcone; libelle: string; note?: number }[] = [
    { id: "notes", icone: "fichier", libelle: "Toutes les notes", note: 42 },
    { id: "archives", icone: "archive", libelle: "Archives", note: 7 },
    { id: "corbeille", icone: "corbeille", libelle: "Corbeille" },
  ];
  const menu = (libelle: string) => () =>
    void ouvrirMenu([
      { id: "ouvrir", libelle: typo(`Ouvrir « ${libelle} »`) },
      { id: "renommer", libelle: "Renommer…" },
      { id: "supprimer", libelle: "Supprimer…" },
    ]).then((choix) => choix && toast(`${choix === "ouvrir" ? "Ouvert" : choix === "renommer" ? "Renommer" : "Supprimer"} : « ${libelle} ».`));
  return (
    <>
      <div className="encart etroit barre-exemple">
        <GroupeBarre titre="Bibliothèque" action={<BoutonIcone icone="plus" titre="Nouveau dossier" petite />}>
          <ListeBarre etiquette="Bibliothèque" choix>
            {elements.map((e) => (
              <ElementBarre
                key={e.id}
                icone={e.icone}
                libelle={e.libelle}
                note={e.note}
                actif={actif === e.id}
                onClick={() => setActif(e.id)}
                onDoubleClick={() => toast(`Ouvert dans une fenêtre : « ${e.libelle} ».`)}
                onMenu={menu(e.libelle)}
                actions={<BoutonIcone icone="points" titre="Ouvrir, renommer, supprimer…" petite onClick={menu(e.libelle)} />}
              />
            ))}
          </ListeBarre>
        </GroupeBarre>
        <GroupeBarre titre="Raccourcis">
          <ListeBarre>
            <ElementBarre icone="horloge" libelle="Récents" onClick={() => toast("Récents.")} />
            <ElementBarre
              icone="dossier"
              libelle="Dossier surveillé"
              onClick={() => toast("Dossier surveillé.")}
              onMenu={menu("Dossier surveillé")}
              actions={<BoutonIcone icone="stop" titre="Arrêter la surveillance" petite onClick={() => toast("Surveillance arrêtée.")} />}
            />
          </ListeBarre>
        </GroupeBarre>
        <GroupeBarre titre="Synchronisation">
          <ListeBarre>
            <ElementBarre icone="attention" alerte libelle="Serveur injoignable" titre="Nouvel essai dans 30 s" />
          </ListeBarre>
        </GroupeBarre>
        <GroupeBarre titre="Étiquettes">
          <ListeBarre vide="Aucune étiquette." />
        </GroupeBarre>
      </div>
      <div className="rangee">
        <AideClavier
          aides={[
            { touches: ["↑", "↓"], libelle: "parcourir" },
            { touches: ["↩"], libelle: "choisir, puis ouvrir" },
            { touches: ["⇧", "F10"], libelle: "menu" },
            { touches: ["→"], libelle: "actions d'un bouton" },
          ]}
        />
      </div>
    </>
  );
}

function Redimensionnement() {
  const choisies = useMagasin(largeurs);
  const decrire = (l: number | null) => (l === null ? "largeur du design system" : `${Math.round(l)} px, choisie à la main`);
  return (
    <>
      <ListeInfos
        infos={[
          { libelle: "Barre latérale", valeur: decrire(choisies.barre) },
          { libelle: "Inspecteur", valeur: decrire(choisies.inspecteur) },
        ]}
      />
      <div className="rangee">
        <AideClavier
          aides={[
            { touches: ["←", "→"], libelle: "8 px" },
            { touches: ["⇧", "←"], libelle: "32 px" },
            { touches: ["↖", "↘"], libelle: "bornes" },
            { touches: ["↩"], libelle: "par défaut" },
          ]}
        />
      </div>
      <div className="rangee">
        <Bouton petit icone="relancer" disabled={choisies.barre === null && choisies.inspecteur === null} onClick={() => largeurs.ecrire({ barre: null, inspecteur: null })}>
          Revenir aux largeurs par défaut
        </Bouton>
      </div>
    </>
  );
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Fiche() {
  const [titre, setTitre] = useState("Compte rendu du 26 novembre");
  const [echec, setEchec] = useState(false);
  return (
    <>
      <div className="encart">
        <EnTeteFiche
          titre={titre}
          renommer={{
            titre: "Renommer le document",
            verifier: (nom) => (nom.includes("/") ? "Le nom ne peut pas contenir « / »." : null),
            onValider: (nom) => {
              setTitre(nom);
              toast(`Renommé en « ${nom} ».`, "ok");
              return true;
            },
            aide: "Le fichier est renommé dans le Finder.",
          }}
          badge={<Badge ton="ok" icone="ok" titre="Publié" />}
          etiquettes={<Etiquette variante="accent">Nouveau</Etiquette>}
          ligne={
            <>
              <span>Publié</span>
              <span>10:42</span>
              <span>3 min de lecture</span>
            </>
          }
          actions={
            <>
              <Bouton petit icone="montrer">
                Afficher dans le Finder
              </Bouton>
              <Bouton petit variante="fantome" icone="copier">
                Copier
              </Bouton>
            </>
          }
        >
          <Encadre ton="ok" titre="Publié et vérifié" />
        </EnTeteFiche>
        <Section cle="catalogue.fiche" titre="Informations">
          <ListeInfos
            infos={[
              { libelle: "Fichier", valeur: "/Users/moi/Notes/compte-rendu.md", mono: true },
              { libelle: "Taille", valeur: "12 Ko" },
              { libelle: "Modifié", valeur: "aujourd'hui à 10:42" },
            ]}
          />
        </Section>
        <Section cle="catalogue.fiche.journal" titre="Journal" compte={2} ouverte={false}>
          <pre className="journal">{"10:42:03  enregistré\n10:42:05  publié"}</pre>
        </Section>
      </div>

      <h3>Renommage qui échoue, journal ouvert d'office en cas d'erreur</h3>
      <div className="encart">
        <EnTeteFiche
          titre="Sauvegarde de mars.zip"
          renommer={{
            titre: "Renommer l'archive",
            onValider: async () => {
              await attendre(400);
              throw new Error("Le disque est en lecture seule.");
            },
            aide: "Essayez : l'enregistrement échoue, la saisie reste ouverte.",
          }}
          badge={echec ? <Badge ton="erreur" icone="erreur" titre="Erreur" /> : <Badge ton="ok" icone="ok" titre="Prêt" />}
          ligne={
            <>
              <span>{echec ? "Erreur" : "Prêt"}</span>
              <span>Disque «&nbsp;Archives&nbsp;»</span>
            </>
          }
          actions={
            <Bouton petit icone={echec ? "relancer" : "attention"} onClick={() => setEchec(!echec)}>
              {echec ? "Rétablir" : "Simuler une erreur"}
            </Bouton>
          }
        />
        <Section cle="catalogue.fiche.journal-erreur" titre="Journal" compte={echec ? 3 : 2} ouverte={false} ouvrirSi={echec}>
          <pre className="journal">{`10:42:03  copie commencée\n10:42:05  copie terminée${echec ? "\n10:42:06  erreur : disque en lecture seule (EROFS)" : ""}`}</pre>
        </Section>
      </div>
    </>
  );
}

const COMMANDES_EXEMPLE: Commande[] = [
  { id: "nouvelle", libelle: "Nouvelle note", groupe: "Fichier", raccourci: "CmdOrCtrl+N" },
  { id: "ouvrir", libelle: "Ouvrir…", groupe: "Fichier", raccourci: "CmdOrCtrl+O" },
  { id: "exporter", libelle: "Exporter en PDF…", groupe: "Fichier", raccourci: "CmdOrCtrl+Shift+E", motsCles: ["imprimer"] },
  { id: "rechercher", libelle: "Rechercher dans les notes", groupe: "Édition", raccourci: "CmdOrCtrl+F" },
  { id: "dupliquer", libelle: "Dupliquer la note", groupe: "Édition", raccourci: "CmdOrCtrl+D" },
  { id: "corbeille", libelle: "Mettre à la corbeille", groupe: "Édition", raccourci: "CmdOrCtrl+Backspace", motsCles: ["supprimer", "effacer"] },
  { id: "barre", libelle: "Barre latérale", groupe: "Présentation", raccourci: "Ctrl+Cmd+S" },
  { id: "inspecteur", libelle: "Inspecteur", groupe: "Présentation", raccourci: "CmdOrCtrl+I" },
  { id: "aleatoire", libelle: "Ouvrir une note au hasard", groupe: "Commandes de l'app" },
].map((c) => ({ ...c, executer: () => toast(`Commande : « ${c.libelle} ».`) }));

function Commandes() {
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <div className="rangee">
        <Bouton icone="loupe" raccourci="⌘K" onClick={() => basculerPalette(true)}>
          Commandes de cette app
        </Bouton>
        <Bouton variante="fantome" onClick={() => setOuverte(true)}>
          Palette d'exemple
        </Bouton>
      </div>
      {ouverte && <Palette commandes={COMMANDES_EXEMPLE} onFermer={() => setOuverte(false)} memoire="catalogue.palette" etiquette="Commandes d'exemple" />}
    </>
  );
}

export const SECTIONS_FENETRE: SectionCatalogue[] = [
  {
    titre: "En-tête et nom de fichier",
    source: "composants/Disposition.tsx, NomFichier.tsx",
    description: "Ce qui s'applique (Selecteur), une précision (InfoEntete) ; nom tronqué au milieu.",
    Contenu: EnTete,
  },
  {
    titre: "Fil d'Ariane",
    source: "composants/FilAriane.tsx, ariane.ts",
    description: "Où l'on est, chaque niveau cliquable pour y remonter ; faute de place, le milieu se replie dans « … ». L'en-tête de ce catalogue en a un.",
    Contenu: Ariane,
  },
  {
    titre: "Barre latérale",
    source: "composants/Disposition.tsx",
    description:
      "Groupes, liste à choix (options), liste de boutons, notes, actions au survol et au focus, alerte, liste vide. Au clavier : Tab entre dans la liste, ↑ ↓ parcourent, une lettre va au nom qui commence par elle, Entrée ou Espace choisit (Entrée sur l'élément déjà choisi : onDoubleClick, ici « ouvrir »), ⇧F10 ouvre le menu. Dans une liste de boutons (Raccourcis), → atteint les actions ; dans une liste à choix, une option ne peut pas contenir de bouton : le « … » sert à la souris, le menu (⇧F10) offre les mêmes choix.",
    Contenu: Barre,
  },
  {
    titre: "Panneaux redimensionnables",
    source: "composants/Disposition.tsx, largeurs.ts",
    description:
      "Glissez le bord droit de la barre latérale de ce catalogue (ou celui de l'inspecteur, dans une app). Au clavier : Tab jusqu'au séparateur, puis ← → (⇧ : 32 px), Début et Fin aux bornes. Double-clic ou Entrée : la largeur par défaut. Les largeurs sont mémorisées ; quand la fenêtre rétrécit, la barre et l'inspecteur cèdent avant la zone principale, sans changer la mémoire.",
    Contenu: Redimensionnement,
  },
  {
    titre: "Fiche (inspecteur)",
    source: "composants/Fiche.tsx, Section.tsx",
    description:
      "En-tête d'une fiche (titre renommable : survolez-le), sections repliables, informations, journal ; un renommage qui échoue garde la saisie ouverte, une section peut s'ouvrir d'office (ouvrirSi).",
    Contenu: Fiche,
  },
  {
    titre: "Palette de commandes",
    source: "composants/Palette.tsx, commandes.ts",
    description:
      "⌘K (Présentation › Commandes…) : toutes les commandes des menus et celles de l'app, cherchées sans accents ni dans l'ordre (« afj » : Afficher le journal), les récentes en tête, chacune avec son raccourci.",
    Contenu: Commandes,
  },
];
