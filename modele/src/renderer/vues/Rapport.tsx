import type { ReactNode } from "react";
import { dureeCalcul, heure, pluriel, taille, typo } from "@commun/format";
import { estActif, LIBELLES_ETATS, type Controle, type Travail } from "@commun/types";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { cx } from "../composants/cx";
import { Encadre } from "../composants/Encadre";
import { BadgeEtat, Etiquette, PastilleNiveau, Progression, VARIANTE_ETAT } from "../composants/Indicateurs";
import { NomFichier } from "../composants/NomFichier";
import { Section } from "../composants/Section";
import { enAttenteDeTentative, travaux } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { annuler, apercu, copierRapport, montrer, prioriser, relancer } from "./actionsTravail";

/**
 * Rapport d'un travail : qui il est et où il en est, puis un encadré qui explique le résultat en clair
 * (et ce qu'on peut faire), les fichiers produits, les contrôles, les informations et le journal.
 */
export function Rapport({ travail: t }: { travail: Travail }) {
  const nouvelEssai = enAttenteDeTentative(t);
  const variante = nouvelEssai ? "attention" : VARIANTE_ETAT[t.etat];
  const duree = t.debuteLe && t.finiLe ? dureeCalcul(t.finiLe - t.debuteLe) : null;
  const avertissements = t.controles.filter((c) => c.niveau === "attention" || c.niveau === "erreur");
  return (
    <>
      <div className="rapport-tete">
        <div className="rapport-identite">
          <BadgeEtat etat={t.etat} progression={t.etat === "traitement" ? t.progression : null} nouvelEssai={nouvelEssai} />
          <div>
            <h2 className="selectionnable">{t.nom}</h2>
            <div className="rapport-ligne">
              <span className={cx("rapport-etat", estActif(t.etat) ? "actif" : variante !== "neutre" && variante)}>
                {nouvelEssai ? "Nouvel essai" : LIBELLES_ETATS[t.etat]}
              </span>
              <span>{t.prereglageNom}</span>
              {t.finiLe && <span>{heure(t.finiLe)}</span>}
              {duree && <span>{duree}</span>}
              {t.tentative > 1 && <span>essai {t.tentative}</span>}
              {t.origine === "surveillance" && <span>dossier surveillé</span>}
            </div>
          </div>
        </div>
        <Explication t={t} avertissements={avertissements} />
        <div className="rapport-actions">
          {t.sorties.length > 0 && (
            <Bouton petit icone="montrer" onClick={() => void montrer(t)}>
              Afficher dans le Finder
            </Bouton>
          )}
          {t.sorties.length === 0 && t.codeErreur !== "ENOENT" && (
            <Bouton petit icone="montrer" title="Afficher le fichier source dans le Finder" onClick={() => void montrer(t, t.entree)}>
              Afficher la source
            </Bouton>
          )}
          <Bouton petit variante="fantome" icone="copier" onClick={() => void copierRapport(t)}>
            Copier le rapport
          </Bouton>
        </div>
      </div>

      {t.sorties.length > 0 && (
        <Section cle="rapport.sorties" titre="Fichiers produits" compte={t.sorties.length}>
          <ul className="fichiers">
            {t.sorties.map((s) => (
              <li key={s}>
                <NomFichier nom={s.split("/").pop() ?? s} className="nom selectionnable" />
                <BoutonIcone icone="oeil" titre="Coup d'œil (Espace)" petite onClick={() => void apercu(t, s)} />
                <BoutonIcone icone="montrer" titre="Afficher dans le Finder" petite onClick={() => void montrer(t, s)} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {t.controles.length > 0 && (
        <Section cle="rapport.controles" titre="Contrôles" compte={t.controles.length}>
          <ul className="controles">
            {t.controles.map((c, i) => (
              <li key={`${c.id}-${i}`}>
                <PastilleNiveau niveau={c.niveau} />
                <div>
                  <div className="controle-libelle">{c.libelle}</div>
                  {c.detail && <div className="controle-detail">{typo(c.detail)}</div>}
                </div>
                <div className="controle-valeurs">
                  {c.mesure && <span className="mono selectionnable">{c.mesure}</span>}
                  {c.attendu && <span className="attendu">attendu {c.attendu}</span>}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section cle="rapport.infos" titre="Informations">
        <dl className="infos">
          <dt>Source</dt>
          <dd className="mono selectionnable">{t.entree}</dd>
          <dt>Taille</dt>
          <dd>{taille(t.taille)}</dd>
          {t.infos
            .filter((i) => i.libelle !== "Taille")
            .map((i) => (
              <InfoLigne key={i.libelle} libelle={i.libelle} valeur={i.valeur} />
            ))}
        </dl>
      </Section>

      {t.journal.length > 0 && (
        <Section cle={t.etat === "erreur" ? "rapport.journal.erreur" : "rapport.journal"} titre="Journal" compte={t.journal.length} ouverte={t.etat === "erreur"}>
          <pre className="journal">{t.journal.join("\n")}</pre>
        </Section>
      )}
    </>
  );
}

const phrase = (c: Controle) => [`${c.libelle}${c.mesure ? ` : ${c.mesure}` : ""}`, c.detail].filter(Boolean).join(" — ");

/** Le résultat en clair, selon l'état, avec l'action utile du moment. */
function Explication({ t, avertissements }: { t: Travail; avertissements: Controle[] }) {
  const position = usePositionDansLaFile(t);
  let ton: "ok" | "attention" | "erreur" | undefined;
  let titre: string;
  let corps: ReactNode = null;
  let action: ReactNode = null;

  if (enAttenteDeTentative(t)) {
    ton = "attention";
    titre = "Erreur passagère : nouvel essai dans un instant";
    corps = t.erreur && <p>{typo(t.erreur)}</p>;
  } else if (t.etat === "attente") {
    titre = position > 0 ? `En attente : ${pluriel(position, "fichier passe", "fichiers passent")} avant lui` : "En attente : il passe au prochain tour";
    if (t.reprise) corps = <p>Interrompu par l'arrêt de l'app, puis repris : il recommence du début.</p>;
    action = position > 0 && (
      <Bouton petit icone="fleche-haut" onClick={() => void prioriser(t)}>
        Traiter en premier
      </Bouton>
    );
  } else if (estActif(t.etat)) {
    titre = t.etape ?? `${LIBELLES_ETATS[t.etat]}…`;
    corps = <Progression valeur={t.etat === "traitement" ? t.progression : null} />;
    action = (
      <Bouton petit variante="fantome" icone="stop" onClick={() => void annuler(t)}>
        Annuler
      </Bouton>
    );
  } else if (t.etat === "ok") {
    ton = "ok";
    titre = `Prêt : ${pluriel(t.sorties.length, "fichier produit et vérifié", "fichiers produits et vérifiés")}`;
    corps = t.resume && <p className="mono selectionnable">{t.resume}</p>;
  } else if (t.etat === "attention") {
    ton = "attention";
    titre = "Produit, mais à vérifier";
    corps = (
      <ul>
        {avertissements.map((c, i) => (
          <li key={`${c.id}-${i}`}>{typo(phrase(c))}</li>
        ))}
      </ul>
    );
  } else if (t.etat === "erreur") {
    ton = "erreur";
    titre = "Rien n'a été produit";
    corps = (
      <>
        <p className="selectionnable">{typo(t.erreur ?? "Erreur inconnue.")}</p>
        {t.codeErreur && (
          <Etiquette variante="erreur" mono titre="Code de l'erreur (à citer pour obtenir de l'aide)">
            {t.codeErreur}
          </Etiquette>
        )}
      </>
    );
    action = <BoutonRelancer t={t} />;
  } else {
    titre = "Annulé : rien n'a été produit";
    action = <BoutonRelancer t={t} />;
  }

  return (
    <Encadre ton={ton} titre={titre} action={action || undefined}>
      {corps}
    </Encadre>
  );
}

const BoutonRelancer = ({ t }: { t: Travail }) => (
  <Bouton petit icone="relancer" onClick={() => void relancer(t)}>
    Relancer
  </Bouton>
);

/** Nombre de travaux en attente qui passeront avant celui-ci. */
function usePositionDansLaFile(t: Travail): number {
  const liste = useMagasin(travaux);
  if (t.etat !== "attente") return 0;
  return liste.filter((x) => x.etat === "attente" && x.id !== t.id && x.ordre < t.ordre).length;
}

const InfoLigne = ({ libelle, valeur }: { libelle: string; valeur: string }) => (
  <>
    <dt>{libelle}</dt>
    <dd className="selectionnable">{valeur}</dd>
  </>
);
