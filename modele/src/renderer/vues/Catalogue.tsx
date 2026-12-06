/**
 * Catalogue des composants et des briques (Présentation › Catalogue, ou npm run capture -- --catalogue) :
 * chaque composant du cœur dans ses états, les gabarits, chaque brique avec des données factices, puis les
 * vues de l'app (ModuleApp.catalogue). C'est là qu'on pioche, et qu'on vérifie l'interface d'un coup d'œil.
 * Tout composant ajouté à DESIGN.md § 4 se montre ici.
 */
import { useEffect, useRef, useState } from "react";
import { typo } from "@commun/format";
import { moduleApp } from "@app/renderer";
import { CATALOGUE_BRIQUES } from "@briques/catalogue";
import { Accueil } from "../composants/Accueil";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { Chiffres } from "../composants/Chiffres";
import { CadreDepot } from "../composants/Depot";
import { BarreLaterale, Disposition, ElementBarre, GroupeBarre, ListeBarre, Principal } from "../composants/Disposition";
import { Encadre } from "../composants/Encadre";
import { FilAriane } from "../composants/FilAriane";
import { Icone, NOMS_ICONES, type NomIcone } from "../composants/Icone";
import { Badge, Etiquette, PastilleNiveau, Point, Progression } from "../composants/Indicateurs";
import { Puce } from "../composants/Puce";
import { Segment } from "../composants/Segment";
import { AideClavier, Touche } from "../composants/Touche";
import { Vide } from "../composants/Vide";
import { vue } from "../etat/coeur";
import { toast } from "../etat/toasts";
import type { SectionCatalogue } from "../hote";
import { SECTIONS_CHAMPS } from "./catalogue/champs";
import { SECTIONS_FENETRE } from "./catalogue/fenetre";
import { SECTIONS_LISTES } from "./catalogue/listes";
import { SECTIONS_MESSAGES } from "./catalogue/messages";

// ------------------------------------------------------------------ composants du cœur

function Boutons() {
  return (
    <>
      <div className="rangee">
        <Bouton variante="primaire" icone="plus" raccourci="⌘O">
          Ajouter
        </Bouton>
        <Bouton>Normal</Bouton>
        <Bouton icone="copier">Avec icône</Bouton>
        <Bouton variante="fantome" icone="dossier">
          Fantôme
        </Bouton>
        <Bouton variante="danger" icone="corbeille">
          Supprimer
        </Bouton>
        <Bouton disabled>Désactivé</Bouton>
        <Bouton petit>Petit</Bouton>
      </div>
      <div className="rangee">
        <BoutonIcone icone="montrer" titre="Afficher dans le Finder" />
        <BoutonIcone icone="stop" titre="Annuler" />
        <BoutonIcone icone="inspecteur" titre="Inspecteur" active />
        <BoutonIcone icone="fermer" titre="Fermer" petite />
        <kbd>⌘O</kbd>
        <kbd>⇧⌘K</kbd>
      </div>
    </>
  );
}

function Indicateurs() {
  return (
    <>
      <div className="rangee">
        <Etiquette>Interview</Etiquette>
        <Etiquette mono>RADIO</Etiquette>
        <Etiquette variante="ok">Prêt</Etiquette>
        <Etiquette variante="attention">À vérifier</Etiquette>
        <Etiquette variante="erreur">Erreur</Etiquette>
        <Etiquette variante="info">Info</Etiquette>
        <Etiquette variante="accent">Nouveau</Etiquette>
      </div>
      <div className="rangee">
        <Badge icone="horloge" titre="En attente" />
        <Badge actif titre="En cours, durée inconnue" />
        <Badge actif progression={0.42} titre="En cours : 42 %" />
        <Badge ton="ok" icone="ok" titre="Prêt" />
        <Badge ton="attention" icone="attention" titre="À vérifier" />
        <Badge ton="erreur" icone="erreur" titre="Erreur" />
        <Badge icone="annule" titre="Annulé" />
        <Badge icone="lecture" titre="Écouter (cliquable)" onClick={() => toast("Badge cliqué")} />
        <Badge actif progression={0.64} icone="pause" titre="Mettre en pause (anneau avec icône)" onClick={() => toast("Badge cliqué")} />
      </div>
      <div className="rangee">
        <PastilleNiveau niveau="ok" />
        <PastilleNiveau niveau="info" />
        <PastilleNiveau niveau="attention" />
        <PastilleNiveau niveau="erreur" />
        <Point />
        <Point etat="ok" />
        <Point etat="attention" />
        <Point etat="erreur" />
        <Point etat="actif" />
      </div>
      <div className="colonne">
        <Progression valeur={0.42} />
        <Progression valeur={null} />
        <Progression valeur={0.64} epaisse />
        <Progression valeur={0.64} epaisse enPause />
      </div>
    </>
  );
}

function Puces() {
  const [active, setActive] = useState("tous");
  const puces = [
    { id: "tous", libelle: "Tous", compte: 128 },
    { id: "actifs", libelle: "En cours", compte: 12, point: "actif" as const },
    { id: "ok", libelle: "Prêts", compte: 109, point: "ok" as const },
    { id: "attention", libelle: "À vérifier", compte: 5, point: "attention" as const },
    { id: "erreur", libelle: "Erreurs", compte: 2, point: "erreur" as const },
  ];
  return (
    <div className="puces" role="radiogroup" aria-label="Exemple de filtres">
      {puces.map((p) => (
        <Puce key={p.id} libelle={p.libelle} compte={p.compte} point={p.point} active={active === p.id} onClick={() => setActive(p.id)} />
      ))}
    </div>
  );
}

function Encadres() {
  return (
    <div className="colonne">
      <Encadre ton="ok" titre="Prêt : 2 fichiers produits et vérifiés">
        <p className="mono">−13,9 → −23,0 LUFS · pic −9,8 dBFS</p>
      </Encadre>
      <Encadre ton="attention" titre="Produit, mais à vérifier">
        <ul>
          <li>Pic vrai : −0,6 dBTP — limiteur appliqué, vérifiez à l'écoute.</li>
        </ul>
      </Encadre>
      <Encadre
        ton="erreur"
        titre="Rien n'a été produit"
        action={
          <Bouton petit icone="relancer">
            Relancer
          </Bouton>
        }
      >
        <p>Disque plein « Traités » : libérez de la place ou choisissez un autre dossier de sortie.</p>
        <Etiquette variante="erreur" mono>
          ENOSPC
        </Etiquette>
      </Encadre>
      <Encadre
        titre="En attente : 3 fichiers passent avant lui"
        action={
          <Bouton petit icone="fleche-haut">
            Traiter en premier
          </Bouton>
        }
      />
    </div>
  );
}

function Accueils() {
  return (
    <>
      <div className="encart">
        <CadreDepot>
          <Accueil
            icone="deposer"
            titre="Déposez des fichiers ou des dossiers"
            points={[
              { icone: "cadenas", texte: "Les originaux ne sont jamais modifiés." },
              { icone: "ok", texte: "Chaque résultat est vérifié et classé : prêt, à vérifier ou en erreur." },
            ]}
            actions={
              <Bouton icone="plus" onClick={() => {}}>
                Choisir des fichiers…
              </Bouton>
            }
            note="Tous les fichiers, et les dossiers (parcourus en entier)"
          >
            Ils seront traités avec <strong>Interview</strong>.
          </Accueil>
        </CadreDepot>
      </div>
      <div className="encart">
        <Vide icone="loupe" actions={<Bouton petit>Tout afficher</Bouton>}>
          Aucun fichier à vérifier.
        </Vide>
      </div>
    </>
  );
}

function ChiffresEtClavier() {
  return (
    <>
      <Chiffres
        elements={[
          { libelle: "Tempo", valeur: "124", unite: "BPM" },
          { libelle: "Tonalité", valeur: "Fa♯ mineur" },
          { libelle: "Mesure", valeur: "4/4" },
        ]}
      />
      <div className="rangee">
        <AideClavier
          aides={[
            { touches: ["Espace"], libelle: "écouter" },
            { touches: ["↵"], libelle: "ouvrir" },
            { touches: ["↑", "↓"], libelle: "changer d'élément" },
          ]}
        />
      </div>
      <div className="rangee">
        <Touche>⌘</Touche>
        <Touche>⇧</Touche>
        <Touche>Espace</Touche>
      </div>
    </>
  );
}

function Icones() {
  return (
    <div className="rangee">
      {NOMS_ICONES.map((n) => (
        <span key={n} title={n}>
          <Icone nom={n} />
        </span>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ gabarits (balisage et classes, à composer)

function BoiteDemande() {
  const [mode, setMode] = useState<"creer" | "retoucher">("creer");
  return (
    <>
      <div className="boite">
        <textarea rows={2} placeholder="Écrivez une demande… (Entrée pour envoyer)" />
        <div className="boite-pied">
          <Segment
            etiquette="Mode"
            petit
            valeur={mode}
            onChange={setMode}
            options={[
              { valeur: "creer", libelle: "Créer" },
              { valeur: "retoucher", libelle: "Retoucher" },
            ]}
          />
          <span className="modele mono">claude-sonnet</span>
          <button className="envoyer" type="button" title="Envoyer (Entrée)" aria-label="Envoyer">
            <Icone nom="fleche-haut" />
          </button>
        </div>
      </div>
      <div className="rangee">
        <div className="suggestions">
          <button type="button">Une première idée</button>
          <button type="button">Un autre essai</button>
        </div>
      </div>
    </>
  );
}

function Apercu() {
  return (
    <div className="rangee">
      <div className="cadre">
        <Vide icone="onde" />
      </div>
      <div className="cadre calcul">
        <Progression valeur={null} />
        <Vide icone="onde" />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ le catalogue

const COMPOSANTS: SectionCatalogue[] = [
  { titre: "Boutons", source: "composants/Boutons.tsx", Contenu: Boutons },
  ...SECTIONS_CHAMPS,
  {
    titre: "Indicateurs",
    source: "composants/Indicateurs.tsx",
    description: "Étiquettes, badges, pastilles de niveau, points, barres de progression.",
    Contenu: Indicateurs,
  },
  { titre: "Puces", source: "composants/Puce.tsx", description: "Filtres avec un nombre (« ● À vérifier 3 »).", Contenu: Puces },
  { titre: "Encadrés", source: "composants/Encadre.tsx", description: "Un résultat expliqué en clair, avec l'action utile du moment.", Contenu: Encadres },
  ...SECTIONS_FENETRE,
  ...SECTIONS_LISTES,
  {
    titre: "Chiffres clés et clavier",
    source: "composants/Chiffres.tsx, Touche.tsx",
    description: "Trois ou quatre valeurs d'un coup d'œil ; les touches à connaître.",
    Contenu: ChiffresEtClavier,
  },
  { titre: "Accueil et état vide", source: "composants/Accueil.tsx, Depot.tsx, Vide.tsx", Contenu: Accueils },
  ...SECTIONS_MESSAGES,
  { titre: "Icônes", source: "composants/Icone.tsx", Contenu: Icones },
];

const GABARITS: SectionCatalogue[] = [
  {
    titre: "Boîte de demande",
    source: "styles/composants.css (.boite)",
    description: "Pour une app qui dialogue avec une IA : saisie, mode, modèle, envoi, suggestions.",
    Contenu: BoiteDemande,
  },
  { titre: "Aperçu", source: "styles/composants.css (.cadre)", description: "Image, forme d'onde… ; « calcul » pendant qu'il se met à jour.", Contenu: Apercu },
];

const TOUS_LES_GROUPES: { titre: string; icone: NomIcone; sections: SectionCatalogue[] }[] = [
  { titre: "Composants du cœur", icone: "curseurs", sections: COMPOSANTS },
  { titre: "Gabarits", icone: "fichier", sections: GABARITS },
  { titre: "Briques", icone: "briques", sections: CATALOGUE_BRIQUES },
  { titre: "Vues de l'app", icone: "dossier", sections: moduleApp.catalogue ?? [] },
];
const GROUPES = TOUS_LES_GROUPES.filter((g) => g.sections.length > 0);

const ancre = (g: number, s: number) => `catalogue-${g}-${s}`;
const fermer = () => vue.ecrire("app");

export function Catalogue() {
  const page = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(ancre(0, 0));

  // la section en haut de la page est mise en évidence dans la barre latérale
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const suivre = () => {
      const sections = Array.from(el.querySelectorAll<HTMLElement>("section[id]"));
      const haut = el.getBoundingClientRect().top + 24;
      const courante = sections.filter((s) => s.getBoundingClientRect().top <= haut).pop() ?? sections[0];
      if (courante) setVisible(courante.id);
    };
    el.addEventListener("scroll", suivre, { passive: true });
    return () => el.removeEventListener("scroll", suivre);
  }, []);

  const aller = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    setVisible(id);
  };
  // l'en-tête dit où l'on est : Catalogue › groupe › section (la section en haut de la page)
  const [iGroupe, iSection] = visible.split("-").slice(1).map(Number);
  const groupe = GROUPES[iGroupe];

  return (
    <Disposition
      barre={
        <BarreLaterale>
          {GROUPES.map((g, i) => (
            <GroupeBarre key={g.titre} titre={g.titre}>
              <ListeBarre etiquette={g.titre} choix>
                {g.sections.map((s, j) => (
                  <ElementBarre key={s.titre} icone={g.icone} libelle={s.titre} actif={visible === ancre(i, j)} onClick={() => aller(ancre(i, j))} />
                ))}
              </ListeBarre>
            </GroupeBarre>
          ))}
        </BarreLaterale>
      }
    >
      <Principal
        contexte={
          <FilAriane
            etiquette="Emplacement dans le catalogue"
            segments={[
              { libelle: "Catalogue", icone: "briques", titre: "Catalogue des composants et des briques (DESIGN.md § 4, src/briques)" },
              ...(groupe ? [{ libelle: groupe.titre }, { libelle: groupe.sections[iSection]?.titre ?? "" }] : []),
            ]}
            onAller={(niveau) => aller(ancre(niveau === 0 ? 0 : iGroupe, 0))}
          />
        }
        outils={
          <Bouton variante="fantome" icone="fermer" onClick={fermer}>
            Fermer le catalogue
          </Bouton>
        }
      >
        <div className="catalogue" ref={page}>
          {GROUPES.map((g, i) => (
            <div key={g.titre} className="catalogue-groupe">
              <h1>{g.titre}</h1>
              {g.sections.map((s, j) => (
                <section key={s.titre} id={ancre(i, j)}>
                  <h2>{s.titre}</h2>
                  {(s.description || s.source) && (
                    <p className="catalogue-description">
                      {s.description && typo(s.description)}
                      {s.source && <span className="mono">{s.source}</span>}
                    </p>
                  )}
                  <s.Contenu />
                </section>
              ))}
            </div>
          ))}
        </div>
      </Principal>
    </Disposition>
  );
}
