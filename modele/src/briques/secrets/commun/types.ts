/** Types des secrets, partagés par le principal et l'interface. */

/** Secret déclaré par l'app (clé d'API…). */
export interface DeclarationSecret {
  /** Identifiant (« cle_api »). */
  nom: string;
  libelle: string;
  aide?: string;
}

export interface EtatSecret {
  present: boolean;
  /** Valeur masquée (« sk-ant-…a1b2 »), jamais la valeur réelle. */
  masque: string;
}
