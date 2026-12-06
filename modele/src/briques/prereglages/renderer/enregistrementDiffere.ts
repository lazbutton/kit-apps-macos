/**
 * Enregistrement différé : garde la dernière valeur et l'envoie après une pause sans changement, ou tout de
 * suite quand on la quitte (`vider`). Une valeur ne part qu'une fois. Ni DOM ni React : testé par vitest.
 */
export interface EnregistrementDiffere<T> {
  /** Retient la valeur (elle remplace la précédente) ; elle part après `delai` ms sans autre changement. */
  planifier(valeur: T): void;
  /** Envoie tout de suite la valeur en attente, s'il y en a une. */
  vider(): void;
  /** Oublie la valeur en attente. */
  annuler(): void;
  /** Une valeur attend son envoi, ou son envoi n'a pas encore répondu. */
  enCours(): boolean;
}

export function creerEnregistrementDiffere<T>(envoyer: (valeur: T) => unknown, delai: number): EnregistrementDiffere<T> {
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let attente: { valeur: T } | undefined;
  let envois = 0;

  const annuler = () => {
    clearTimeout(minuterie);
    minuterie = undefined;
    attente = undefined;
  };
  const vider = () => {
    const a = attente;
    annuler();
    if (!a) return;
    envois++;
    // envoyer() part tout de suite (avant un démontage ou une fermeture) ; l'appelant signale lui-même un échec
    void (async () => {
      try {
        await envoyer(a.valeur);
      } catch {
        // rien de plus à faire ici
      } finally {
        envois--;
      }
    })();
  };

  return {
    planifier(valeur) {
      clearTimeout(minuterie);
      attente = { valeur };
      minuterie = setTimeout(vider, delai);
    },
    vider,
    annuler,
    enCours: () => attente !== undefined || envois > 0,
  };
}
