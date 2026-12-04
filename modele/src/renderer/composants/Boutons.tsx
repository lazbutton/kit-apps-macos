import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";

interface PropsBouton extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primaire : une seule par zone ; fantome : sans fond ; danger : action destructrice. */
  variante?: "normal" | "primaire" | "fantome" | "danger";
  petit?: boolean;
  /** Pleine largeur, raccourci aligné à droite (barre latérale). */
  large?: boolean;
  icone?: NomIcone;
  /** Raccourci affiché après le libellé : « ⌘O ». */
  raccourci?: string;
}

export function Bouton({ variante = "normal", petit, large, icone, raccourci, className, children, type = "button", ...reste }: PropsBouton) {
  return (
    <button
      type={type}
      className={cx("bouton", variante !== "normal" && variante, petit && "petit", large && "large", className)}
      {...reste}
    >
      {icone && <Icone nom={icone} />}
      {children !== undefined && <span>{children}</span>}
      {raccourci && <kbd>{raccourci}</kbd>}
    </button>
  );
}

interface PropsBoutonIcone extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> {
  icone: NomIcone;
  /** Obligatoire : bulle d'aide et nom lu par VoiceOver (« Retirer de la liste »). */
  titre: string;
  petite?: boolean;
  active?: boolean;
}

export function BoutonIcone({ icone, titre, petite, active, className, type = "button", ...reste }: PropsBoutonIcone) {
  return (
    <button type={type} className={cx("icone", petite && "petite", active && "active", className)} title={titre} aria-label={titre} {...reste}>
      <Icone nom={icone} />
    </button>
  );
}

interface PropsBoutonRond extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> {
  icone: NomIcone;
  /** Obligatoire : bulle d'aide et nom lu par VoiceOver (« Écouter (Espace) »). */
  titre: string;
  /** primaire : blanc, l'action principale d'un lecteur ou d'une boîte de demande ; normal : neutre. */
  variante?: "primaire" | "normal";
}

/** Bouton rond de 32 px : lecture et pause d'un lecteur, envoi d'une demande. */
export function BoutonRond({ icone, titre, variante = "primaire", className, type = "button", ...reste }: PropsBoutonRond) {
  return (
    <button type={type} className={cx("rond", variante === "primaire" && "primaire", className)} title={titre} aria-label={titre} {...reste}>
      <Icone nom={icone} />
    </button>
  );
}
