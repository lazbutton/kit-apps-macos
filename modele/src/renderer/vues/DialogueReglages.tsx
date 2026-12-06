import { useCallback, useEffect, useState } from "react";
import { SCHEMA_REGLAGES, type Reglages } from "@app/commun/reglages";
import { cheminCourt, typo } from "@commun/format";
import { valider } from "@commun/schema";
import { api, appeler, signalerErreur } from "../api";
import { Bouton } from "../composants/Boutons";
import { Champ } from "../composants/Champs";
import { Dialogue } from "../composants/Dialogue";
import { FormulaireSchema, type EtatOutil } from "../composants/FormulaireSchema";
import { Progression } from "../composants/Indicateurs";
import { Banniere } from "../composants/Vide";
import { infos, reglages } from "../etat/coeur";
import { useMagasin } from "../etat/magasin";
import { toast } from "../etat/toasts";
import type { ModuleApp } from "../hote";

/**
 * Réglages (⌘,) : construits depuis le schéma de l'app (src/app/commun/reglages.ts), enregistrés d'un
 * bloc (Enregistrer ou Entrée) ; l'app y ajoute ses aperçus et ses sections (ModuleApp.reglages). « À
 * propos » termine la liste. Demandé avant que les réglages soient lus, le dialogue s'ouvre aussitôt,
 * relit les réglages et montre l'attente ; si la lecture échoue, une bannière le dit (avec le message du
 * principal) et « Réessayer » (ou Entrée) relit. Tant qu'on n'a rien modifié, il suit les réglages enregistrés (un changement venu
 * d'ailleurs s'y voit). Les erreurs de saisie s'affichent dans une bannière au-dessus du corps (visible
 * même défilé) et s'effacent dès qu'elles sont corrigées.
 */
export function DialogueReglages({ extensions, onFermer }: { extensions?: ModuleApp["reglages"]; onFermer: () => void }) {
  const actuels = useMagasin(reglages);
  const i = useMagasin(infos);
  // null tant qu'on n'a rien modifié : on montre les réglages enregistrés
  const [brouillon, setBrouillon] = useState<Reglages | null>(null);
  const [outils, setOutils] = useState<readonly EtatOutil[]>([]);
  // erreurs montrées après une tentative d'enregistrement, recalculées à chaque modification
  const [tente, setTente] = useState(false);
  const [enCours, setEnCours] = useState(false);
  // réglages pas encore là à l'ouverture : on les relit (la lecture du lancement a pu échouer)
  const [lecture, setLecture] = useState<{ etat: "attente" } | { etat: "echec"; erreur: string }>({ etat: "attente" });
  const lireOutils = extensions?.outils;
  const valeur = brouillon ?? actuels;

  useEffect(() => {
    void lireOutils?.().then(setOutils);
  }, [lireOutils]);

  // sans toast (api.appeler plutôt qu'appeler) : l'erreur va dans la bannière, le lancement l'a déjà montrée
  const relire = useCallback(async () => {
    setLecture({ etat: "attente" });
    let erreur: string;
    try {
      const r = await api.appeler("reglages:lire");
      if (r.ok) return reglages.ecrire(r.reglages);
      erreur = r.erreur;
    } catch (e) {
      signalerErreur("appel", e);
      erreur = (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']*': /, "");
    }
    if (!reglages.lire()) setLecture({ etat: "echec", erreur });
  }, []);

  useEffect(() => {
    if (!reglages.lire()) void relire();
  }, [relire]);

  if (!valeur) {
    // le focus sur le bouton marqué ; il disparaît quand l'état change, et le dialogue rend alors le
    // focus au nouveau bouton marqué (Réessayer, Fermer), ou au premier champ quand les réglages arrivent
    const echec = lecture.etat === "echec" ? lecture.erreur : null;
    return (
      <Dialogue
        titre="Réglages"
        onFermer={onFermer}
        onValider={echec !== null ? () => void relire() : undefined}
        banniere={echec !== null && <Banniere icone="erreur" erreur texte={`Les réglages n'ont pas pu être lus.\n${echec}`} />}
        pied={
          echec !== null ? (
            <>
              <Bouton variante="fantome" icone="journal" className="gauche" onClick={() => void appeler("journal:montrer")}>
                Journal
              </Bouton>
              <Bouton onClick={onFermer}>Fermer</Bouton>
              <Bouton key="reessayer" variante="primaire" icone="relancer" data-focus-initial onClick={() => void relire()}>
                Réessayer
              </Bouton>
            </>
          ) : (
            <Bouton key="attente" variante="primaire" data-focus-initial onClick={onFermer}>
              Fermer
            </Bouton>
          )
        }
      >
        {echec !== null ? (
          <section>
            <p className="dialogue-note">{typo("Rien n'a été modifié. Réessayez : si l'erreur revient, le journal dit ce qui s'est passé.")}</p>
          </section>
        ) : (
          <section className="dialogue-attente" aria-busy="true">
            <p>Lecture des réglages…</p>
            <Progression valeur={null} />
          </section>
        )}
      </Dialogue>
    );
  }

  // aucun réglage à enregistrer (app vierge) : le dialogue ne fait que renseigner
  const rien = Object.keys(SCHEMA_REGLAGES.champs).length === 0 && !extensions?.sections;
  const erreurs = tente ? valider(SCHEMA_REGLAGES, valeur).erreurs : [];

  const enregistrer = async () => {
    if (enCours) return;
    setTente(true);
    if (valider(SCHEMA_REGLAGES, valeur).erreurs.length) return;
    setEnCours(true);
    const r = await appeler("reglages:ecrire", valeur);
    setEnCours(false);
    if (!r) return;
    toast("Réglages enregistrés.", "ok");
    onFermer();
  };

  return (
    <Dialogue
      titre="Réglages"
      onFermer={onFermer}
      onValider={rien ? onFermer : () => void enregistrer()}
      banniere={erreurs.length > 0 && <Banniere icone="erreur" erreur texte={erreurs.join("\n")} />}
      pied={
        <>
          <Bouton variante="fantome" icone="journal" className="gauche" onClick={() => void appeler("journal:montrer")}>
            Journal
          </Bouton>
          {rien ? (
            <Bouton variante="primaire" onClick={onFermer}>
              Fermer
            </Bouton>
          ) : (
            <>
              <Bouton onClick={onFermer}>Annuler</Bouton>
              <Bouton variante="primaire" onClick={() => void enregistrer()}>
                Enregistrer
              </Bouton>
            </>
          )}
        </>
      }
    >
      <FormulaireSchema
        cle="reglages"
        mise="dialogue"
        schema={SCHEMA_REGLAGES}
        valeur={valeur as unknown as Record<string, unknown>}
        onChange={(v) => setBrouillon(v as unknown as Reglages)}
        outils={outils}
        apres={extensions?.apres?.(valeur)}
      />
      {extensions?.sections}
      {i && (
        <section>
          <h3>À propos</h3>
          <Champ libelle="Version" large>
            <span className="mono">
              {i.nom} {i.version} · Electron {i.electron}
            </span>
          </Champ>
          <Champ libelle="Données" large>
            <span className="mono selectionnable">{cheminCourt(i.donnees, i.dossierPerso)}</span>
          </Champ>
        </section>
      )}
    </Dialogue>
  );
}
