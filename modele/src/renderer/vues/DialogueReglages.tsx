import { useEffect, useState } from "react";
import { cheminCourt } from "@commun/format";
import { exempleSortie, phraseDestination } from "@commun/nommage";
import { SCHEMA_REGLAGES, type Reglages } from "@commun/reglages";
import { valider } from "@commun/schema";
import { SECRETS } from "@commun/traitement";
import type { EtatBinaire } from "@commun/types";
import { appeler } from "../api";
import { Bouton } from "../composants/Boutons";
import { Champ } from "../composants/Champs";
import { Dialogue } from "../composants/Dialogue";
import { FormulaireSchema } from "../composants/FormulaireSchema";
import { Banniere } from "../composants/Vide";
import { infos, reglages, secrets, usePrereglageActif } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { toast } from "../etat/toasts";

/** Réglages (⌘,) : construits depuis SCHEMA_REGLAGES, enregistrés d'un bloc. */
export function DialogueReglages({ onFermer }: { onFermer: () => void }) {
  const actuels = useMagasin(reglages);
  const i = useMagasin(infos);
  const [brouillon, setBrouillon] = useState<Reglages | null>(actuels);
  const [binaires, setBinaires] = useState<EtatBinaire[]>([]);
  const [erreurs, setErreurs] = useState<string[]>([]);

  useEffect(() => {
    void appeler("binaires:etat").then((r) => r && setBinaires(r.binaires));
  }, []);

  if (!brouillon) return null;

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
          <Bouton onClick={onFermer}>Annuler</Bouton>
          <Bouton variante="primaire" onClick={() => void enregistrer()}>
            Enregistrer
          </Bouton>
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
        binaires={binaires}
        apres={{ sortie: <ApercuSortie sortie={brouillon.sortie} /> }}
      />
      {SECRETS.length > 0 && (
        <section>
          <h3>Comptes</h3>
          {SECRETS.map((s) => (
            <ChampSecret key={s.nom} nom={s.nom} libelle={s.libelle} aide={s.aide} />
          ))}
        </section>
      )}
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

/** Exemple concret de nom et d'emplacement, recalculé à chaque frappe : le modèle de nom devient lisible. */
function ApercuSortie({ sortie }: { sortie: Reglages["sortie"] }) {
  const p = usePrereglageActif();
  const i = useMagasin(infos);
  if (!p) return null;
  return (
    <Champ libelle="Exemple" large aide={`Pour Entretien.wav traité avec « ${p.nom} » : ${phraseDestination(sortie, i?.dossierPerso)}.`}>
      <div className="controle">
        <span className="mono selectionnable">{exempleSortie(sortie, p.etiquette, p.nom)}</span>
      </div>
    </Champ>
  );
}

/** Secret (clé d'API…) : saisi ici, chiffré par le trousseau, jamais réaffiché en clair. */
function ChampSecret(props: { nom: string; libelle: string; aide?: string }) {
  const etat = useMagasin(secrets)[props.nom];
  const [saisie, setSaisie] = useState("");
  const enregistrer = async () => {
    const r = await appeler("secret:enregistrer", props.nom, saisie);
    if (!r) return;
    secrets.ecrire(r.secrets);
    setSaisie("");
    toast(`${props.libelle} enregistrée.`, "ok");
  };
  const effacer = async () => {
    const r = await appeler("secret:effacer", props.nom);
    if (r) secrets.ecrire(r.secrets);
  };
  return (
    <Champ libelle={props.libelle} large aide={etat?.present ? `Enregistrée : ${etat.masque}` : (props.aide ?? "Chiffrée par le trousseau macOS.")}>
      <div className="chemin">
        <input
          className="saisie mono"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={saisie}
          placeholder={etat?.present ? etat.masque : ""}
          onChange={(e) => setSaisie(e.target.value)}
        />
        {etat?.present && (
          <Bouton variante="fantome" onClick={() => void effacer()}>
            Effacer
          </Bouton>
        )}
        <Bouton onClick={() => void enregistrer()} disabled={!saisie.trim()}>
          Enregistrer
        </Bouton>
      </div>
    </Champ>
  );
}
