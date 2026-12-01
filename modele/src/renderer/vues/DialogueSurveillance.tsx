import { useState } from "react";
import { cheminCourt } from "@commun/format";
import { appeler } from "../api";
import { Bouton } from "../composants/Boutons";
import { Champ, ChampChemin, ChampChoix } from "../composants/Champs";
import { Dialogue } from "../composants/Dialogue";
import { infos, prereglageActifId, prereglages, surveillance } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { toast } from "../etat/toasts";

/** Dossier surveillé : tout fichier qui y arrive est traité avec le préréglage choisi. */
export function DialogueSurveillance({ onFermer }: { onFermer: () => void }) {
  const s = useMagasin(surveillance);
  const liste = useMagasin(prereglages);
  const i = useMagasin(infos);
  const [dossier, setDossier] = useState(s.dossier ?? "");
  const [prereglageId, setPrereglageId] = useState(s.prereglageId ?? prereglageActifId());

  const demarrer = async () => {
    const r = await appeler("surveillance:demarrer", dossier, prereglageId);
    if (!r) return;
    toast(`Surveillance de « ${dossier.split("/").pop()} » démarrée.`, "ok");
    onFermer();
  };
  const arreter = async () => {
    if (await appeler("surveillance:arreter")) onFermer();
  };

  return (
    <Dialogue
      titre="Dossier surveillé"
      onFermer={onFermer}
      pied={
        <>
          {s.active && (
            <Bouton variante="danger" icone="stop" className="gauche" onClick={() => void arreter()}>
              Arrêter la surveillance
            </Bouton>
          )}
          <Bouton onClick={onFermer}>Annuler</Bouton>
          <Bouton variante="primaire" onClick={() => void demarrer()} disabled={!dossier || !prereglageId}>
            {s.active ? "Appliquer" : "Surveiller"}
          </Bouton>
        </>
      }
    >
      <section>
        <p className="aide">
          Chaque fichier qui arrive dans ce dossier est traité dès que sa copie est terminée, une seule fois. Les fichiers produits par
          l'app sont ignorés. La surveillance reprend au prochain lancement.
        </p>
      </section>
      <section>
        <Champ libelle="Dossier" large aide={s.active && s.dossier && i ? `Surveillé : ${cheminCourt(s.dossier, i.dossierPerso)} · ${s.traites} fichier(s) confié(s)` : undefined}>
          <ChampChemin nature="dossier" valeur={dossier} onChange={setDossier} placeholder="Choisissez un dossier" />
        </Champ>
        <Champ libelle="Préréglage" large>
          <ChampChoix etiquette="Préréglage" options={liste.map((p) => ({ valeur: p.id, libelle: p.nom }))} valeur={prereglageId} onChange={setPrereglageId} />
        </Champ>
      </section>
    </Dialogue>
  );
}
