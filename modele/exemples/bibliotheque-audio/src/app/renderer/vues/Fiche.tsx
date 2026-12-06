/**
 * ⚠ PROPRE À L'APP — inspecteur : la fiche du son choisi. Son nom, sa forme d'onde (un clic s'y déplace),
 * les chiffres clés (durée, format, taille), Écouter et Finder, et où il se trouve.
 */
import type { Son } from "@app/commun/types";
import { chercher, ecouter, lecteur, position, useForme } from "@briques/ecoute/renderer/etat";
import { cheminCourt, dateHeure, depuis, dureeMedia, taille } from "@commun/format";
import { Bouton } from "@interface/composants/Boutons";
import { Chiffres } from "@interface/composants/Chiffres";
import { Inspecteur } from "@interface/composants/Disposition";
import { EnTeteFiche, ListeInfos } from "@interface/composants/Fiche";
import { FormeOnde } from "@interface/composants/FormeOnde";
import { Section } from "@interface/composants/Section";
import { Vide } from "@interface/composants/Vide";
import { infos } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { bibliotheque, montrerDansFinder, useSonChoisi } from "../etat";

/** La forme d'onde du son, compacte ; la partie écoutée s'il est celui que tient le lecteur. */
function OndeSon({ s }: { s: Son }) {
  const forme = useForme(s);
  const e = useMagasin(lecteur);
  const { t, duree } = useMagasin(position);
  const tenu = e.cle === s.chemin;
  const total = duree || (forme && forme !== "erreur" ? forme.duree : 0);
  if (forme === "erreur") return <p className="aide">Forme d'onde indisponible : macOS ne sait pas lire ce fichier.</p>;
  return (
    <FormeOnde
      compacte
      pics={forme?.pics ?? null}
      progression={tenu && total ? t / total : 0}
      duree={total}
      onChercher={(f) => {
        if (!tenu) ecouter(s, s.chemin);
        chercher(f * total);
      }}
      etiquette={`Forme d'onde de « ${s.nom} »`}
    />
  );
}

export function FicheSon({ s }: { s: Son }) {
  const perso = useMagasin(infos)?.dossierPerso;
  const b = useMagasin(bibliotheque);
  const forme = useForme(s);
  const racine = b.dossiers.find((d) => d.chemin === s.racine);
  const chiffres = [
    forme && forme !== "erreur" ? { libelle: "Durée", valeur: dureeMedia(forme.duree) } : null,
    { libelle: "Format", valeur: s.format },
    { libelle: "Taille", valeur: taille(s.taille) },
  ].filter((c) => c !== null);
  return (
    <>
      <EnTeteFiche
        titre={s.nom.replace(/\.[^.]+$/, "")}
        ligne={
          <>
            <span>Modifié {depuis(s.modifie)}</span>
            <span>{racine?.nom ?? "Dossier suivi"}</span>
          </>
        }
        actions={
          <>
            <Bouton variante="primaire" petit icone="lecture" raccourci="Espace" onClick={() => ecouter(s, s.chemin)}>
              Écouter
            </Bouton>
            <Bouton petit icone="dossier" onClick={() => montrerDansFinder(s.chemin)}>
              Finder
            </Bouton>
          </>
        }
      >
        <Chiffres elements={chiffres} />
      </EnTeteFiche>
      <Section cle="son-onde" titre="Forme d'onde">
        <OndeSon s={s} />
      </Section>
      <Section cle="son-infos" titre="Informations">
        <ListeInfos
          infos={[
            { libelle: "Nom", valeur: s.nom },
            { libelle: "Modifié", valeur: dateHeure(s.modifie) },
            { libelle: "Emplacement", valeur: cheminCourt(s.chemin, perso), mono: true },
          ]}
        />
      </Section>
    </>
  );
}

export function Fiche() {
  const s = useSonChoisi();
  return (
    <Inspecteur titre="Son">
      {s ? (
        <FicheSon s={s} />
      ) : (
        <Vide icone="note" titre="Aucun son choisi">
          Choisissez un son dans la liste pour voir sa forme d'onde et où il se trouve.
        </Vide>
      )}
    </Inspecteur>
  );
}
