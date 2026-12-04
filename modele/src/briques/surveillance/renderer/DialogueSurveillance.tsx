import { useState } from "react";
import { prereglageActifId, prereglages } from "@briques/prereglages/renderer/etat";
import { cheminCourt } from "@commun/format";
import { Bouton } from "@interface/composants/Boutons";
import { Champ, ChampChemin, ChampChoix, Interrupteur } from "@interface/composants/Champs";
import { Dialogue } from "@interface/composants/Dialogue";
import { Banniere } from "@interface/composants/Vide";
import { infos } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { toast } from "@interface/etat/toasts";
import { appelerSurveillance, arreterSurveillance, surveillance } from "./etat";

/** Dossier surveillé : tout fichier qui y arrive est traité avec le préréglage choisi. */
export function DialogueSurveillance({ onFermer }: { onFermer: () => void }) {
  const s = useMagasin(surveillance);
  const liste = useMagasin(prereglages);
  const i = useMagasin(infos);
  const [dossier, setDossier] = useState(s.dossier ?? "");
  const [prereglageId, setPrereglageId] = useState(s.prereglageId ?? prereglageActifId());
  const [existants, setExistants] = useState(false);
  const memeDossier = s.active && s.dossier === dossier;

  const demarrer = async () => {
    // Même dossier : on change seulement le préréglage (rien n'est retraité).
    const r = await appelerSurveillance("surveillance:demarrer", dossier, prereglageId, { existants: existants && !memeDossier ? "traiter" : "ignorer" });
    if (!r) return;
    toast(`Surveillance de « ${dossier.split("/").pop()} » ${s.active ? "mise à jour" : "démarrée"}.`, "ok", {
      detail: r.etat.mode === "scrutation" ? "Volume réseau : le dossier est scruté toutes les 2 s." : undefined,
    });
    onFermer();
  };
  const arreter = async () => {
    if (await arreterSurveillance()) onFermer();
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
      {s.active && s.erreur && <Banniere icone="attention" erreur texte={s.erreur} />}
      <section>
        <p className="aide">
          Chaque fichier qui arrive dans ce dossier (et ses sous-dossiers) est traité dès que sa copie est terminée, une seule fois. Les
          fichiers produits par l'app sont ignorés. Si le volume est déconnecté, la surveillance reprend à son retour ; elle reprend aussi
          au prochain lancement, avec les fichiers arrivés entre-temps.
        </p>
      </section>
      <section>
        <Champ
          libelle="Dossier"
          large
          aide={s.active && s.dossier && i ? `Surveillé : ${cheminCourt(s.dossier, i.dossierPerso)} · ${s.traites} fichier(s) confié(s)${s.mode === "scrutation" ? " · scrutation (volume réseau)" : ""}` : undefined}
        >
          <ChampChemin nature="dossier" valeur={dossier} onChange={setDossier} placeholder="Choisissez un dossier" />
        </Champ>
        <Champ libelle="Préréglage" large>
          <ChampChoix etiquette="Préréglage" options={liste.map((p) => ({ valeur: p.id, libelle: p.nom }))} valeur={prereglageId} onChange={setPrereglageId} />
        </Champ>
        {!memeDossier && (
          <Champ libelle="Fichiers déjà présents" large aide={existants ? "Ils seront traités dès le démarrage." : "Seuls les fichiers qui arriveront seront traités."}>
            <div className="controle">
              <Interrupteur valeur={existants} onChange={setExistants} etiquette="Traiter les fichiers déjà présents" />
            </div>
          </Champ>
        )}
      </section>
    </Dialogue>
  );
}
