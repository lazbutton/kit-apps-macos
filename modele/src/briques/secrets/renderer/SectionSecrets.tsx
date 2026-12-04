/**
 * Secrets dans les réglages : une section « Comptes » avec un champ par secret déclaré par l'app. La valeur
 * saisie part au principal, qui la chiffre (trousseau macOS) ; l'interface ne reçoit qu'une version masquée.
 *
 *   moduleApp.reglages.sections = <SectionSecrets declarations={SECRETS} />
 */
import { useEffect, useState } from "react";
import { appelerDe } from "@interface/api";
import { Bouton } from "@interface/composants/Boutons";
import { Champ } from "@interface/composants/Champs";
import { toast } from "@interface/etat/toasts";
import type { RequetesSecrets } from "../commun/contrat";
import type { DeclarationSecret, EtatSecret } from "../commun/types";

const appeler = appelerDe<RequetesSecrets>();

export function SectionSecrets({ declarations, titre = "Comptes" }: { declarations: readonly DeclarationSecret[]; titre?: string }) {
  const [etats, setEtats] = useState<Record<string, EtatSecret>>({});
  useEffect(() => {
    if (declarations.length) void appeler("secrets:lire").then((r) => r && setEtats(r.secrets));
  }, [declarations]);
  if (!declarations.length) return null;
  return (
    <section>
      <h3>{titre}</h3>
      {declarations.map((d) => (
        <ChampSecret key={d.nom} declaration={d} etat={etats[d.nom]} onChange={setEtats} />
      ))}
    </section>
  );
}

/** Un secret (clé d'API…) : saisi ici, chiffré par le trousseau, jamais réaffiché en clair. */
export function ChampSecret(props: { declaration: DeclarationSecret; etat?: EtatSecret; onChange: (etats: Record<string, EtatSecret>) => void }) {
  const { nom, libelle, aide } = props.declaration;
  const [saisie, setSaisie] = useState("");
  const enregistrer = async () => {
    const r = await appeler("secret:enregistrer", nom, saisie);
    if (!r) return;
    props.onChange(r.secrets);
    setSaisie("");
    toast(`${libelle} enregistrée.`, "ok");
  };
  const effacer = async () => {
    const r = await appeler("secret:effacer", nom);
    if (r) props.onChange(r.secrets);
  };
  return (
    <Champ libelle={libelle} large aide={props.etat?.present ? `Enregistrée : ${props.etat.masque}` : (aide ?? "Chiffrée par le trousseau macOS.")}>
      <div className="chemin">
        <input
          className="saisie mono"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={saisie}
          placeholder={props.etat?.present ? props.etat.masque : ""}
          onChange={(e) => setSaisie(e.target.value)}
        />
        {props.etat?.present && (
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
