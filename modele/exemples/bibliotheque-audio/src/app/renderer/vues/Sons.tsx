/**
 * ⚠ PROPRE À L'APP — zone principale : l'en-tête (vue, nombre de sons, recherche, tri, actualiser), la liste
 * des sons au clavier (↑ ↓ choisir, Espace ou Entrée écouter, ← → se déplacer dans l'écoute, clic droit) et,
 * en bas, le lecteur. Sans dossier suivi : l'accueil, et un dossier glissé depuis le Finder est suivi.
 */
import { useEffect, useRef, type KeyboardEvent } from "react";
import type { Son } from "@app/commun/types";
import { LecteurAudio } from "@briques/ecoute/renderer/LecteurAudio";
import { ecouter, lecteur, useAvancement } from "@briques/ecoute/renderer/etat";
import { cheminCourt, depuis, pluriel, taille } from "@commun/format";
import { appeler } from "@interface/api";
import { Accueil } from "@interface/composants/Accueil";
import { Bouton, BoutonIcone } from "@interface/composants/Boutons";
import { CadreDepot, Depot } from "@interface/composants/Depot";
import { Principal } from "@interface/composants/Disposition";
import { Badge } from "@interface/composants/Indicateurs";
import { Ligne, ListeLignes } from "@interface/composants/Lignes";
import { ouvrirMenu, SEPARATEUR } from "@interface/composants/menu";
import { ChampRecherche } from "@interface/composants/Recherche";
import { Segment } from "@interface/composants/Segment";
import { AideClavier } from "@interface/composants/Touche";
import { Vide } from "@interface/composants/Vide";
import { infos } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { AIDES_CLAVIER, toucheEcoute } from "../clavier";
import { actualiser, bibliotheque, choisir, deposer, libelleVue, montrerDansFinder, recherche, selection, suivreDossier, tri, useSonsVisibles, vue } from "../etat";

/** Le champ de recherche et la liste, pour ⌘F et pour rendre la main au clavier. */
export const champRecherche = { courant: null as HTMLInputElement | null };
export const listeSons = { courant: null as HTMLDivElement | null };

/** Badge de tête d'une ligne : lecture, ou l'anneau de l'écoute en cours avec pause. */
export function BadgeSon({ s }: { s: Son }) {
  const avancement = useAvancement(s.chemin);
  const { enLecture } = useMagasin(lecteur);
  if (avancement !== null && (enLecture || avancement > 0)) {
    return <Badge actif progression={avancement} icone={enLecture ? "pause" : "lecture"} titre={enLecture ? "Mettre en pause (Espace)" : "Reprendre (Espace)"} onClick={() => ecouter(s, s.chemin)} />;
  }
  return <Badge icone="lecture" titre="Écouter (Espace)" onClick={() => ecouter(s, s.chemin)} />;
}

/** « WAV · 12 Mo · Prises/Mardi » : ce qu'on sait du son, en une ligne. */
export const resumeSon = (s: Son): string => [s.format, taille(s.taille), s.dossier].filter(Boolean).join(" · ");

/** Menu d'un son : sous le pointeur (clic droit), ou sous sa ligne (`position`, ⇧F10). */
async function menuSon(s: Son, position?: { x: number; y: number }): Promise<void> {
  const choix = await ouvrirMenu(
    [
      { id: "ecouter", libelle: "Écouter" },
      SEPARATEUR,
      { id: "finder", libelle: "Afficher dans le Finder" },
      { id: "copier", libelle: "Copier le chemin" },
    ],
    position,
  );
  if (choix === "ecouter") ecouter(s, s.chemin);
  else if (choix === "finder") montrerDansFinder(s.chemin);
  else if (choix === "copier") void appeler("systeme:copier", s.chemin);
}

function AccueilBibliotheque() {
  const b = useMagasin(bibliotheque);
  const perso = useMagasin(infos)?.dossierPerso;
  return (
    <Accueil
      icone="casque"
      titre="Tous vos sons, à portée d'oreille"
      points={[
        { icone: "dossier", texte: "Choisissez les dossiers où vous rangez vos sons : l'app les retrouve, sous-dossiers compris." },
        { icone: "lecture", texte: "Un clic sur un son, puis Espace : il se fait entendre, avec sa forme d'onde." },
        { icone: "cadenas", texte: "Vos fichiers sont seulement lus : rien n'est modifié ni déplacé." },
      ]}
      actions={
        b.suggestion ? (
          <>
            <Bouton variante="primaire" icone="dossier" onClick={() => void suivreDossier(b.suggestion)}>
              Suivre {cheminCourt(b.suggestion, perso)}
            </Bouton>
            <Bouton icone="dossier-plus" raccourci="⇧⌘O" onClick={() => void suivreDossier()}>
              Autre dossier…
            </Bouton>
          </>
        ) : (
          <Bouton variante="primaire" icone="dossier-plus" raccourci="⇧⌘O" onClick={() => void suivreDossier()}>
            Choisir un dossier…
          </Bouton>
        )
      }
      note="Ou glissez ici un dossier depuis le Finder."
    />
  );
}

function ListeSons() {
  const visibles = useSonsVisibles();
  const { id } = useMagasin(selection);
  const b = useMagasin(bibliotheque);
  const texte = useMagasin(recherche);
  const ref = useRef<HTMLDivElement | null>(null);

  // au lancement, la liste prend le clavier : Espace et les flèches marchent tout de suite
  const pret = visibles.length > 0;
  useEffect(() => {
    if (pret && document.activeElement === document.body) ref.current?.focus();
  }, [pret]);

  const vide = texte ? (
    <Vide
      icone="loupe"
      titre="Aucun son trouvé"
      actions={
        <Bouton petit onClick={() => recherche.ecrire("")}>
          Effacer la recherche
        </Bouton>
      }
    >
      {`Rien ne correspond à « ${texte} » dans les noms et les dossiers.`}
    </Vide>
  ) : b.analyse ? (
    <Vide icone="loupe" titre="Recherche des sons…">
      L'app parcourt les dossiers suivis.
    </Vide>
  ) : (
    <Vide icone="dossier" titre="Aucun son dans ce dossier">
      Les sons sont cherchés dans les sous-dossiers ; la profondeur se règle dans les réglages (⌘,).
    </Vide>
  );

  return (
    <ListeLignes
      ref={(el) => {
        ref.current = el;
        listeSons.courant = el;
      }}
      etiquette="Sons"
      elements={visibles}
      cle={(s) => s.chemin}
      choisi={id}
      onChoisir={choisir}
      onActiver={(s) => ecouter(s, s.chemin)}
      onEspace={(s) => ecouter(s, s.chemin)}
      onMenu={(s, position) => void menuSon(s, position)}
      onTouche={(e: KeyboardEvent<HTMLDivElement>) => toucheEcoute(e)}
      vide={vide}
      rendu={(s) => (
        <Ligne
          debut={<BadgeSon s={s} />}
          titre={s.nom.replace(/\.[^.]+$/, "")}
          detail={resumeSon(s)}
          fin={<span title={new Date(s.modifie).toLocaleString("fr-FR")}>{depuis(s.modifie)}</span>}
          actions={<BoutonIcone icone="dossier" petite titre="Afficher dans le Finder (⇧⌘R)" onClick={() => montrerDansFinder(s.chemin)} />}
        />
      )}
    />
  );
}

export function Sons() {
  const b = useMagasin(bibliotheque);
  const { v } = useMagasin(vue);
  const texte = useMagasin(recherche);
  const { par } = useMagasin(tri);
  const visibles = useSonsVisibles();
  const sansDossier = !b.dossiers.length;
  const outils = (
    <>
      <ChampRecherche
        valeur={texte}
        onChange={(t) => recherche.ecrire(t)}
        placeholder="Rechercher un son"
        raccourci="⌘F"
        ref={(el) => {
          champRecherche.courant = el;
        }}
      />
      <Segment
        etiquette="Trier les sons"
        petit
        valeur={par}
        onChange={(x) => tri.ecrire({ par: x })}
        options={[
          { valeur: "date", libelle: "Récents", titre: "Les derniers modifiés d'abord" },
          { valeur: "nom", libelle: "A–Z", titre: "Par nom" },
        ]}
      />
      <BoutonIcone icone="relancer" titre="Actualiser (⌘R)" onClick={() => void actualiser()} />
    </>
  );
  return (
    <Principal
      titre={libelleVue(v, b)}
      detail={sansDossier ? undefined : b.analyse && !b.sons.length ? "Recherche des sons…" : pluriel(visibles.length, "son")}
      outils={sansDossier ? undefined : outils}
      inspecteur="le son choisi"
    >
      <Depot onFichiers={(c) => void deposer(c)} message="Suivre ce dossier">
        {sansDossier ? (
          <CadreDepot>
            <AccueilBibliotheque />
          </CadreDepot>
        ) : (
          <>
            <ListeSons />
            <LecteurAudio vide={<AideClavier aides={AIDES_CLAVIER} />} />
          </>
        )}
      </Depot>
    </Principal>
  );
}
