import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { creerMinuteries, MAX_DELAI } from "./minuteries";
import { aChasser, epinglerToast, fermerToast, ordreAffiche, reprendreToasts, suspendreToasts, tempsRestant, toast, toasts, voisinDe, type Toast } from "./toasts";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  reprendreToasts();
  for (const t of toasts.lire()) fermerToast(t.id);
  vi.useRealTimers();
});

describe("creerMinuteries", () => {
  it("appelle surFin une fois, à l'heure", () => {
    const fin = vi.fn();
    const m = creerMinuteries(fin);
    m.armer(1, 1000);
    vi.advanceTimersByTime(999);
    expect(fin).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fin).toHaveBeenCalledExactlyOnceWith(1);
    expect(m.restant(1)).toBeNull();
  });

  it("suspendre arrête le temps, reprendre repart de ce qui restait", () => {
    const fin = vi.fn();
    const m = creerMinuteries(fin, 0);
    m.armer(1, 5000);
    vi.advanceTimersByTime(3000);
    m.suspendre();
    expect(m.restant(1)).toBe(2000);
    vi.advanceTimersByTime(60_000);
    expect(fin).not.toHaveBeenCalled();
    m.reprendre();
    vi.advanceTimersByTime(1999);
    expect(fin).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fin).toHaveBeenCalledWith(1);
  });

  it("à la reprise, il reste au moins le plancher", () => {
    const fin = vi.fn();
    const m = creerMinuteries(fin, 1000);
    m.armer(1, 1000);
    vi.advanceTimersByTime(900);
    m.suspendre();
    m.reprendre();
    expect(m.restant(1)).toBe(1000);
    vi.advanceTimersByTime(999);
    expect(fin).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fin).toHaveBeenCalled();
  });

  it("une minuterie armée pendant la suspension attend la reprise ; null n'a pas de fin ; retirer l'oublie", () => {
    const fin = vi.fn();
    const m = creerMinuteries(fin, 0);
    m.suspendre();
    m.armer(1, 100);
    m.armer(2, null);
    m.armer(3, 100);
    m.retirer(3);
    vi.advanceTimersByTime(1000);
    expect(fin).not.toHaveBeenCalled();
    m.reprendre();
    vi.advanceTimersByTime(100);
    expect(fin.mock.calls).toEqual([[1]]);
    expect(m.restant(2)).toBeNull();
  });

  it("une durée non finie n'a pas de fin ; une durée trop longue pour setTimeout est bornée", () => {
    const fin = vi.fn();
    const m = creerMinuteries(fin, 0);
    m.armer(1, Infinity);
    m.armer(2, Number.NaN);
    m.armer(3, 3_000_000_000);
    vi.advanceTimersByTime(60_000);
    expect(fin).not.toHaveBeenCalled();
    expect(m.restant(1)).toBeNull();
    expect(m.restant(2)).toBeNull();
    expect(m.restant(3)).toBe(MAX_DELAI - 60_000);
    vi.advanceTimersByTime(MAX_DELAI - 60_000);
    expect(fin.mock.calls).toEqual([[3]]);
  });

  it("suspendre ou reprendre deux fois ne change rien", () => {
    const fin = vi.fn();
    const m = creerMinuteries(fin, 0);
    m.armer(1, 1000);
    m.reprendre();
    vi.advanceTimersByTime(400);
    m.suspendre();
    vi.advanceTimersByTime(400);
    m.suspendre();
    expect(m.restant(1)).toBe(600);
    m.reprendre();
    m.reprendre();
    vi.advanceTimersByTime(600);
    expect(fin).toHaveBeenCalledOnce();
  });
});

describe("toast", () => {
  const textes = () => toasts.lire().map((t) => t.texte);

  it("rend son identifiant ; garde l'appel d'avant (texte, type, détail, action)", () => {
    const fn = vi.fn();
    const id = toast("Préréglage supprimé.", "info", { detail: "Radio", action: { libelle: "Annuler", fn } });
    expect(toasts.lire()).toEqual([{ id, texte: "Préréglage supprimé.", type: "info", detail: "Radio", action: { libelle: "Annuler", fn }, duree: 4500, epingle: false }]);
    expect(toast("Sans type")).toBe(id + 1);
    expect(toasts.lire()[1].type).toBe("info");
  });

  it("4,5 s par défaut, 12 s pour une erreur", () => {
    toast("info");
    toast("erreur", "erreur");
    vi.advanceTimersByTime(4500);
    expect(textes()).toEqual(["erreur"]);
    vi.advanceTimersByTime(7500);
    expect(textes()).toEqual([]);
  });

  it("duree : en ms, ou null jusqu'à fermeture", () => {
    toast("court", "ok", { duree: 1000 });
    const id = toast("persistant", "erreur", { duree: null });
    vi.advanceTimersByTime(1000);
    expect(textes()).toEqual(["persistant"]);
    vi.advanceTimersByTime(3_600_000);
    expect(textes()).toEqual(["persistant"]);
    expect(tempsRestant(id)).toBeNull();
    fermerToast(id);
    expect(textes()).toEqual([]);
  });

  it("la pile suspendue (souris, focus) arrête le temps ; il reprend avec ce qui restait", () => {
    toast("a", "ok", { duree: 4000 });
    vi.advanceTimersByTime(3000);
    suspendreToasts();
    toast("b", "ok", { duree: 2000 });
    vi.advanceTimersByTime(30_000);
    expect(textes()).toEqual(["a", "b"]);
    reprendreToasts();
    vi.advanceTimersByTime(1000);
    expect(textes()).toEqual(["b"]);
    vi.advanceTimersByTime(1000);
    expect(textes()).toEqual([]);
  });

  it("épinglé : reste jusqu'à fermeture", () => {
    const id = toast("à garder", "attention");
    vi.advanceTimersByTime(4000);
    epinglerToast(id);
    vi.advanceTimersByTime(60_000);
    expect(toasts.lire()).toMatchObject([{ id, epingle: true }]);
    fermerToast(id);
    expect(textes()).toEqual([]);
  });

  it("duree Infinity : jusqu'à fermeture, comme null ; NaN : la durée du type", () => {
    const infini = toast("infini", "info", { duree: Infinity });
    toast("nan", "info", { duree: Number.NaN });
    expect(toasts.lire().map((t) => t.duree)).toEqual([null, 4500]);
    vi.advanceTimersByTime(4500);
    expect(textes()).toEqual(["infini"]);
    vi.advanceTimersByTime(30 * 24 * 3_600_000);
    expect(textes()).toEqual(["infini"]);
    expect(tempsRestant(infini)).toBeNull();
  });

  it("au plus quatre : le plus ancien part, sa minuterie avec lui", () => {
    const [premier] = ["1", "2", "3", "4"].map((t) => toast(t, "ok", { duree: 10_000 }));
    expect(tempsRestant(premier)).toBe(10_000);
    toast("5");
    expect(textes()).toEqual(["2", "3", "4", "5"]);
    expect(tempsRestant(premier)).toBeNull();
  });

  it("un toast persistant ou épinglé n'est jamais chassé : le plus ancien des autres part", () => {
    toast("Connexion perdue", "erreur", { duree: null });
    const epingle = toast("à garder", "attention");
    epinglerToast(epingle);
    for (const t of ["a", "b", "c", "d"]) toast(t, "ok");
    expect(textes()).toEqual(["Connexion perdue", "à garder", "c", "d"]);
  });

  it("si tous sont gardés, la pile dépasse quatre plutôt que d'en chasser un", () => {
    for (const t of ["1", "2", "3", "4"]) toast(t, "erreur", { duree: null });
    toast("5", "ok");
    expect(textes()).toEqual(["1", "2", "3", "4", "5"]);
    toast("6", "ok");
    expect(textes()).toEqual(["1", "2", "3", "4", "6"]);
  });
});

describe("aChasser, voisinDe, ordreAffiche", () => {
  const t = (id: number, garde = false, type: Toast["type"] = "info"): Toast => ({ id, texte: String(id), type, duree: garde ? null : 4500, epingle: false });

  it("aChasser : les plus anciens qui ne sont pas gardés, autant qu'il faut", () => {
    expect(aChasser([t(1), t(2), t(3)], 3)).toEqual([]);
    expect(aChasser([t(1), t(2), t(3), t(4)], 3)).toEqual([1]);
    expect(aChasser([t(1, true), t(2), t(3, true), t(4), t(5)], 3)).toEqual([2, 4]);
    expect(aChasser([t(1, true), t(2, true), t(3, true), t(4, true)], 3)).toEqual([]);
    expect(aChasser([{ ...t(1), epingle: true }, t(2), t(3), t(4)], 3)).toEqual([2]);
  });

  it("voisinDe : le suivant, sinon le précédent, sinon personne", () => {
    expect(voisinDe([1, 2, 3], [1, 3], 2)).toBe(3);
    expect(voisinDe([1, 2, 3], [1, 2], 3)).toBe(2);
    expect(voisinDe([1, 2, 3], [1], 3)).toBe(1);
    expect(voisinDe([1], [], 1)).toBeNull();
    expect(voisinDe([1, 2], [1, 2], 9)).toBeNull();
  });

  it("ordreAffiche : les messages, puis les erreurs", () => {
    expect(ordreAffiche([t(1, false, "erreur"), t(2), t(3, false, "ok")]).map((x) => x.id)).toEqual([2, 3, 1]);
  });
});
