import { dureeCalcul, heure, taille, typo } from "@commun/format";
import { estActif, estFini, LIBELLES_ETATS, type Travail } from "@commun/types";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { Etiquette, PastilleNiveau, Progression, VARIANTE_ETAT } from "../composants/Indicateurs";
import { Section } from "../composants/Section";
import { enAttenteDeTentative } from "../etat/app";
import { apercu, copierRapport, montrer, prioriser, relancer } from "./actionsTravail";

/** Rapport d'un travail : résultat, contrôles qualité, fichiers produits, informations, journal. */
export function Rapport({ travail: t }: { travail: Travail }) {
  const fini = estFini(t.etat);
  const duree = t.debuteLe && t.finiLe ? dureeCalcul(t.finiLe - t.debuteLe) : null;
  const nouvelEssai = enAttenteDeTentative(t);
  return (
    <>
      <div className="rapport-tete">
        <h2 className="selectionnable">{t.nom}</h2>
        <div className="rapport-ligne">
          <Etiquette variante={nouvelEssai ? "attention" : VARIANTE_ETAT[t.etat]}>{nouvelEssai ? "Nouvel essai" : LIBELLES_ETATS[t.etat]}</Etiquette>
          {t.codeErreur && (
            <Etiquette variante={t.etat === "erreur" ? "erreur" : "neutre"} mono titre="Code de l'erreur">
              {t.codeErreur}
            </Etiquette>
          )}
          <span>{t.prereglageNom}</span>
          {duree && <span>· {duree}</span>}
          {t.finiLe && <span>· {heure(t.finiLe)}</span>}
          {t.tentative > 1 && <span>· essai {t.tentative}</span>}
          {t.reprise && <span>· repris après une interruption</span>}
          {t.origine === "surveillance" && <span>· dossier surveillé</span>}
        </div>
        {estActif(t.etat) && <Progression valeur={t.etat === "traitement" ? t.progression : null} />}
        {t.resume && <div className="rapport-resume mono selectionnable">{t.resume}</div>}
        {t.erreur && <pre className="message-erreur selectionnable">{typo(t.erreur)}</pre>}
        <div className="rapport-actions">
          <Bouton petit icone="montrer" onClick={() => void montrer(t)}>
            Afficher dans le Finder
          </Bouton>
          <Bouton petit icone="copier" onClick={() => void copierRapport(t)}>
            Copier le rapport
          </Bouton>
          {fini && (
            <Bouton petit variante="fantome" icone="relancer" onClick={() => void relancer(t)}>
              Relancer
            </Bouton>
          )}
          {t.etat === "attente" && (
            <Bouton petit variante="fantome" icone="fleche-haut" onClick={() => void prioriser(t)}>
              Traiter en premier
            </Bouton>
          )}
        </div>
      </div>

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

      {t.sorties.length > 0 && (
        <Section cle="rapport.sorties" titre="Fichiers produits" compte={t.sorties.length}>
          <ul className="fichiers">
            {t.sorties.map((s) => (
              <li key={s}>
                <span className="nom selectionnable" title={s}>
                  {s.split("/").pop()}
                </span>
                <BoutonIcone icone="oeil" titre="Coup d'œil (Espace)" petite onClick={() => void apercu(t, s)} />
                <BoutonIcone icone="montrer" titre="Afficher dans le Finder" petite onClick={() => void montrer(t, s)} />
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

const InfoLigne = ({ libelle, valeur }: { libelle: string; valeur: string }) => (
  <>
    <dt>{libelle}</dt>
    <dd className="selectionnable">{valeur}</dd>
  </>
);
