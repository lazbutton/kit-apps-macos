import { useEffect, useState } from "react";
import { SCHEMA_REGLAGES, type Reglages } from "@app/commun/reglages";
import { cheminCourt } from "@commun/format";
import { valider } from "@commun/schema";
import { appeler } from "../api";
import { Bouton } from "../composants/Boutons";
import { Champ } from "../composants/Champs";
import { Dialogue } from "../composants/Dialogue";
import { FormulaireSchema, type EtatOutil } from "../composants/FormulaireSchema";
import { Banniere } from "../composants/Vide";
import { infos, reglages } from "../etat/coeur";
import { useMagasin } from "../etat/magasin";
import { toast } from "../etat/toasts";
import type { ModuleApp } from "../hote";

/**
 * Réglages (⌘,) : construits depuis le schéma de l'app (src/app/commun/reglages.ts), enregistrés d'un
 * bloc ; l'app y ajoute ses aperçus et ses sections (ModuleApp.reglages). « À propos » termine la liste.
 */
export function DialogueReglages({ extensions, onFermer }: { extensions?: ModuleApp["reglages"]; onFermer: () => void }) {
  const actuels = useMagasin(reglages);
  const i = useMagasin(infos);
  const [brouillon, setBrouillon] = useState<Reglages | null>(actuels);
  const [outils, setOutils] = useState<readonly EtatOutil[]>([]);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const lireOutils = extensions?.outils;

  useEffect(() => {
    void lireOutils?.().then(setOutils);
  }, [lireOutils]);

  if (!brouillon) return null;
  // aucun réglage à enregistrer (app vierge) : le dialogue ne fait que renseigner
  const rien = Object.keys(SCHEMA_REGLAGES.champs).length === 0 && !extensions?.sections;

  const enregistrer = async () => {
    const { erreurs: e } = valider(SCHEMA_REGLAGES, brouillon);
    setErreurs(e);
    if (e.length) return;
    const r = await appeler("reglages:ecrire", brouillon);
    if (!r) return;
    toast("Réglages enregistrés.", "ok");
    onFermer();
  };

  return (
    <Dialogue
      titre="Réglages"
      onFermer={onFermer}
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
      {erreurs.length > 0 && <Banniere icone="erreur" erreur texte={erreurs.join("\n")} />}
      <FormulaireSchema
        cle="reglages"
        mise="dialogue"
        schema={SCHEMA_REGLAGES}
        valeur={brouillon as unknown as Record<string, unknown>}
        onChange={(v) => setBrouillon(v as unknown as Reglages)}
        outils={outils}
        apres={extensions?.apres?.(brouillon)}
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
