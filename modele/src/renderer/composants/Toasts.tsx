import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { typo } from "@commun/format";
import { useMagasin } from "../etat/magasin";
import { epinglerToast, fermerToast, ordreAffiche, reprendreToasts, suspendreToasts, toasts, voisinDe, type Toast, type TypeToast } from "../etat/toasts";
import { Bouton, BoutonIcone } from "./Boutons";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";

const ICONES: Record<TypeToast, NomIcone> = { info: "info", ok: "ok", attention: "attention", erreur: "erreur" };

/**
 * Pile des toasts (en bas à droite, au-dessus des dialogues ; posée par Racine). Le temps ne s'écoule pas
 * tant que la souris ou le focus sont sur la pile, et reprend avec ce qui restait. Un toast se garde
 * (épinglé : un filet le signale, VoiceOver lit « gardé jusqu'à fermeture ») par un clic sur son texte, ou
 * au clavier dès que le focus y entre (Tab jusqu'à son action ou sa croix) ; la croix le ferme, et le
 * focus passe au toast voisin, ou revient où il était. VoiceOver annonce les erreurs tout de suite (région
 * assertive, en bas de la pile) et les autres messages poliment (région polie). Rendue dans <body>, hors
 * de l'app : un dialogue ouvert ne la rend pas inerte (data-hors-dialogue), mais Tab reste dans le dialogue.
 */
export function Toasts() {
  const liste = useMagasin(toasts);
  const pile = useRef<HTMLDivElement>(null);
  const [survol, setSurvol] = useState(false);
  const [focus, setFocus] = useState(false);
  // le toast qui a le focus, l'ordre affiché au rendu précédent, l'élément d'où vient le focus
  const idFocus = useRef<number | null>(null);
  const ordre = useRef<number[]>([]);
  const retour = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (survol || focus) suspendreToasts();
    else reprendreToasts();
  }, [survol, focus]);

  // un toast fermé sous la souris ou avec le focus ne laisse pas la pile suspendue ; s'il avait le focus,
  // celui-ci passe au voisin, ou revient d'où il venait (sinon il tomberait sur <body>)
  useLayoutEffect(() => {
    const ids = ordreAffiche(liste).map((t) => t.id);
    const actif = document.activeElement;
    if (!liste.length) setSurvol(false);
    if (idFocus.current !== null && !ids.includes(idFocus.current) && (!actif || actif === document.body)) {
      const voisin = voisinDe(ordre.current, ids, idFocus.current);
      const cible = voisin !== null ? pile.current?.querySelector<HTMLElement>(`[data-toast="${voisin}"] button:last-of-type`) : retour.current;
      idFocus.current = null;
      if (cible?.isConnected && !cible.closest("[inert]")) cible.focus({ preventScroll: true });
    }
    ordre.current = ids;
    setFocus(!!pile.current?.contains(document.activeElement));
  }, [liste]);

  return createPortal(
    <div
      className="toasts"
      ref={pile}
      data-hors-dialogue=""
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
      onFocus={(e) => {
        const depuis = e.relatedTarget;
        if (!(depuis instanceof Node && e.currentTarget.contains(depuis))) retour.current = depuis instanceof HTMLElement ? depuis : null;
        // seulement le focus clavier : après un clic sur une croix, le focus ne passe pas au voisin
        const cible = e.target as HTMLElement;
        const carte = cible.closest<HTMLElement>("[data-toast]");
        idFocus.current = carte && cible.matches(":focus-visible") ? Number(carte.dataset.toast) : null;
        setFocus(true);
      }}
      onBlur={(e) => {
        const dedans = !!e.relatedTarget && e.currentTarget.contains(e.relatedTarget as Node);
        if (dedans || e.relatedTarget) idFocus.current = null;
        setFocus(dedans);
      }}
    >
      <div className="toasts-groupe" aria-live="polite">
        {liste
          .filter((t) => t.type !== "erreur")
          .map((t) => (
            <CarteToast key={t.id} toast={t} />
          ))}
      </div>
      <div className="toasts-groupe" aria-live="assertive">
        {liste
          .filter((t) => t.type === "erreur")
          .map((t) => (
            <CarteToast key={t.id} toast={t} />
          ))}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Un toast : icône du type, texte (et détail), au plus une action, la croix. Un clic sur le texte ou le
 * focus clavier qui entre dans le toast l'épinglent. Toasts les empile ; le catalogue les montre en place (sans
 * `id` : ni épinglage ni fermeture).
 */
export function CarteToast(props: { toast: Pick<Toast, "texte" | "detail" | "type" | "action" | "epingle"> & { id?: number } }) {
  const t = props.toast;
  const id = t.id;
  return (
    <div
      className={cx("toast", t.type, t.epingle && "epingle")}
      data-toast={id}
      // le focus clavier (Tab jusqu'à l'action ou la croix) garde le toast ; un clic de souris sur la croix, non
      onFocus={(e) => id !== undefined && (e.target as HTMLElement).matches(":focus-visible") && epinglerToast(id)}
    >
      <Icone nom={ICONES[t.type]} />
      <div className={cx("toast-texte", t.epingle ? "selectionnable" : "cliquable")} onClick={() => id !== undefined && epinglerToast(id)}>
        {t.detail ? (
          <>
            <strong>{typo(t.texte)}</strong>
            <span>{typo(t.detail)}</span>
          </>
        ) : (
          typo(t.texte)
        )}
        {t.epingle && <span className="toast-garde">{typo(" Gardé jusqu'à fermeture.")}</span>}
      </div>
      {t.action && (
        <Bouton
          petit
          onClick={() => {
            t.action!.fn();
            if (id !== undefined) fermerToast(id);
          }}
        >
          {t.action.libelle}
        </Bouton>
      )}
      <BoutonIcone icone="fermer" titre="Fermer" petite onClick={() => id !== undefined && fermerToast(id)} />
    </div>
  );
}
