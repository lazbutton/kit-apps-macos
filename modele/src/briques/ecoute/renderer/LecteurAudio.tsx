/**
 * La barre du lecteur, en bas de la zone principale : lecture/pause, la piste et un détail (son élément, son
 * format), la forme d'onde (un clic s'y déplace), le temps écoulé et la durée, des actions à droite. Sans
 * piste : ce que l'app dit à la place (une aide au clavier, ce qu'il faut faire pour avoir une piste).
 *
 *   <Principal …>…<LecteurAudio detail={`${projet.nom} · ${piste.format}`} actions={…} vide={<AideClavier …/>} /></Principal>
 *
 * BarreLecteur et TempsLecteur sont les mêmes, sans le lecteur : pour le catalogue ou un autre lecteur.
 */
import type { ReactNode } from "react";
import { dureeMedia } from "@commun/format";
import { BoutonRond } from "@interface/composants/Boutons";
import { FormeOnde } from "@interface/composants/FormeOnde";
import { Icone } from "@interface/composants/Icone";
import { useMagasin } from "@interface/etat/magasin";
import { basculer, chercher, lecteur, position, useForme } from "./etat";
import "./ecoute.css";

export function TempsLecteur({ t, duree }: { t: number; duree: number }) {
  return (
    <span className="lecteur-temps mono">
      <span>{dureeMedia(t)}</span>
      <span className="lecteur-duree">{duree ? dureeMedia(duree) : "—"}</span>
    </span>
  );
}

/** La barre, avec tout en paramètres : `onde` et `temps` à part, pour qu'eux seuls suivent la position. */
export function BarreLecteur(props: {
  titre: string;
  detail?: ReactNode;
  enLecture: boolean;
  onBasculer: () => void;
  onde: ReactNode;
  temps: ReactNode;
  /** À la place de la forme d'onde : pourquoi on ne peut pas écouter. */
  erreur?: string | null;
  actions?: ReactNode;
}) {
  return (
    <footer className="lecteur" aria-label="Lecteur">
      <BoutonRond icone={props.enLecture ? "pause" : "lecture"} titre={props.enLecture ? "Mettre en pause (Espace)" : "Écouter (Espace)"} onClick={props.onBasculer} />
      <div className="lecteur-piste">
        <span className="lecteur-titre" title={props.titre}>
          {props.titre}
        </span>
        {props.detail && <span className="lecteur-detail">{props.detail}</span>}
      </div>
      {props.erreur ? (
        <div className="lecteur-erreur" role="alert">
          <Icone nom="attention" />
          <span>{props.erreur}</span>
        </div>
      ) : (
        props.onde
      )}
      {props.temps}
      {props.actions && <div className="lecteur-actions">{props.actions}</div>}
    </footer>
  );
}

/** La barre sans piste : un message centré, discret. */
export function LecteurVide({ children }: { children: ReactNode }) {
  return <footer className="lecteur lecteur-vide">{children}</footer>;
}

function Onde() {
  const e = useMagasin(lecteur);
  const { t, duree } = useMagasin(position);
  const forme = useForme(e.piste);
  const total = duree || (forme && forme !== "erreur" ? forme.duree : 0);
  return (
    <FormeOnde
      pics={forme && forme !== "erreur" ? forme.pics : null}
      progression={total ? t / total : 0}
      onChercher={(f) => chercher(f * total)}
      etiquette={`Position dans « ${e.piste?.nom ?? ""} »`}
      position={`${dureeMedia(t)} sur ${dureeMedia(total)}`}
    />
  );
}

function Temps() {
  const e = useMagasin(lecteur);
  const { t, duree } = useMagasin(position);
  const forme = useForme(e.piste);
  return <TempsLecteur t={t} duree={duree || (forme && forme !== "erreur" ? forme.duree : 0)} />;
}

/** Le lecteur de la brique : la piste qu'il tient, ou `vide`. */
export function LecteurAudio(props: { detail?: ReactNode; actions?: ReactNode; vide?: ReactNode }) {
  const e = useMagasin(lecteur);
  const forme = useForme(e.piste);
  if (!e.piste) return <LecteurVide>{props.vide}</LecteurVide>;
  const erreur = e.erreur ?? (forme === "erreur" ? "Forme d'onde indisponible : macOS ne sait pas lire ce fichier." : null);
  return (
    <BarreLecteur
      titre={e.piste.nom.replace(/\.[^.]+$/, "")}
      detail={
        <>
          {props.detail ?? e.piste.format}
          {!e.erreur && e.attente && e.enLecture ? " · chargement…" : ""}
        </>
      }
      enLecture={e.enLecture}
      onBasculer={basculer}
      erreur={erreur}
      onde={<Onde />}
      temps={<Temps />}
      actions={props.actions}
    />
  );
}
