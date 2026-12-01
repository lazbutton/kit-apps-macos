import { typo } from "@commun/format";
import { useMagasin } from "../etat/magasin";
import { fermerToast, toasts, type TypeToast } from "../etat/toasts";
import { Bouton, BoutonIcone } from "./Boutons";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";

const ICONES: Record<TypeToast, NomIcone> = { info: "info", ok: "ok", attention: "attention", erreur: "erreur" };

/** Pile des toasts (en bas à droite). Un clic sur le texte le garde, la croix le ferme. */
export function Toasts() {
  const liste = useMagasin(toasts);
  return (
    <div className="toasts" aria-live="polite">
      {liste.map((t) => (
        <div key={t.id} className={cx("toast", t.type)} role={t.type === "erreur" ? "alert" : "status"}>
          <Icone nom={ICONES[t.type]} />
          <div className="toast-texte">
            {t.detail ? (
              <>
                <strong>{typo(t.texte)}</strong>
                <span>{typo(t.detail)}</span>
              </>
            ) : (
              typo(t.texte)
            )}
          </div>
          {t.action && (
            <Bouton
              petit
              onClick={() => {
                t.action!.fn();
                fermerToast(t.id);
              }}
            >
              {t.action.libelle}
            </Bouton>
          )}
          <BoutonIcone icone="fermer" titre="Fermer" petite onClick={() => fermerToast(t.id)} />
        </div>
      ))}
    </div>
  );
}
