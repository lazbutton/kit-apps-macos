/**
 * Mise en forme française des nombres, tailles et durées (voir DESIGN.md § 6) :
 * virgule décimale, signe moins typographique (−), espace insécable avant les unités.
 */

const MOINS = "\u2212";
const INSECABLE = "\u00a0";

/** « −13,9 », « 1 234,5 ». */
export function nombre(n: number, decimales = 1): string {
  if (!Number.isFinite(n)) return n > 0 ? "∞" : n < 0 ? `${MOINS}∞` : "—";
  const texte = n.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  return texte.replace("-", MOINS);
}

/** Nombre toujours signé : « +2,5 », « −9,0 ». */
export function signe(n: number, decimales = 1): string {
  const t = nombre(n, decimales);
  return n > 0 || Object.is(n, 0) ? `+${t}` : t;
}

/** Nombre suivi de son unité : « −23,0 LUFS ». */
export function mesure(n: number, unite: string, decimales = 1): string {
  return `${nombre(n, decimales)}${INSECABLE}${unite}`;
}

/** « 42 % » (fraction de 0 à 1). */
export function pourcentage(fraction: number, decimales = 0): string {
  return `${nombre(fraction * 100, decimales)}${INSECABLE}%`;
}

/** Taille en octets, unités décimales comme le Finder : « 0 o », « 12,3 Mo ». */
export function taille(octets: number): string {
  if (!Number.isFinite(octets) || octets < 0) return "—";
  if (octets < 1000) return `${octets}${INSECABLE}o`;
  const unites = ["Ko", "Mo", "Go", "To"];
  let v = octets;
  let i = -1;
  while (v >= 1000 && i < unites.length - 1) {
    v /= 1000;
    i++;
  }
  return `${nombre(v, v < 10 ? 1 : 0)}${INSECABLE}${unites[i]}`;
}

/** Durée d'un média : « 0:46 », « 32:07 », « 1:02:03 ». */
export function dureeMedia(secondes: number): string {
  if (!Number.isFinite(secondes) || secondes < 0) return "—";
  const total = Math.round(secondes);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const deux = (x: number) => String(x).padStart(2, "0");
  return h > 0 ? `${h}:${deux(m)}:${deux(s)}` : `${m}:${deux(s)}`;
}

/** Durée d'un calcul : « 850 ms », « 2,4 s », « 1 min 05 s », « 1 h 02 min ». */
export function dureeCalcul(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)}${INSECABLE}ms`;
  if (ms < 60_000) return `${nombre(ms / 1000, ms < 10_000 ? 1 : 0)}${INSECABLE}s`;
  const s = Math.round(ms / 1000);
  if (s < 3600) return `${Math.floor(s / 60)}${INSECABLE}min ${String(s % 60).padStart(2, "0")}${INSECABLE}s`;
  return `${Math.floor(s / 3600)}${INSECABLE}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}${INSECABLE}min`;
}

/** Temps restant estimé, arrondi vers le haut (« 10 s », « 3 min », « 1 h 05 ») : une estimation n'a pas de décimale. */
export function dureeEstimee(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const secondes = Math.max(5, Math.ceil(ms / 5000) * 5);
  if (secondes < 60) return `${secondes}${INSECABLE}s`;
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `${minutes}${INSECABLE}min`;
  return `${Math.floor(minutes / 60)}${INSECABLE}h${INSECABLE}${String(minutes % 60).padStart(2, "0")}`;
}

/** « 14:05 ». */
export function heure(horodatage: number): string {
  return new Date(horodatage).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/** « 1 déc. 2026, 14:05 ». */
export function dateHeure(horodatage: number): string {
  return new Date(horodatage).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Moment passé, en bref, comme dans une liste de fichiers : « à l'instant », « il y a 5 min »,
 * « il y a 3 h », « hier », « il y a 4 j », puis la date (« 12 nov. », « 12 nov. 2024 »).
 */
export function depuis(horodatage: number, maintenant = Date.now()): string {
  if (!Number.isFinite(horodatage) || horodatage <= 0) return "—";
  const ecart = Math.max(0, maintenant - horodatage);
  const minutes = Math.floor(ecart / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes}${INSECABLE}min`;
  const jour = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const jours = Math.round((jour(maintenant) - jour(horodatage)) / 86_400_000);
  if (jours === 0) return `il y a ${Math.floor(minutes / 60)}${INSECABLE}h`;
  if (jours === 1) return "hier";
  if (jours < 7) return `il y a ${jours}${INSECABLE}j`;
  const d = new Date(horodatage);
  const memeAnnee = d.getFullYear() === new Date(maintenant).getFullYear();
  return d.toLocaleDateString("fr-FR", memeAnnee ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

/** « 1 fichier », « 3 fichiers », « 0 travail ». */
export function pluriel(n: number, singulier: string, forme?: string): string {
  return `${n}${INSECABLE}${n >= 2 ? (forme ?? `${singulier}s`) : singulier}`;
}

/** Remplace le dossier personnel par « ~ » : « ~/Desktop/Exports ». */
export function cheminCourt(chemin: string, dossierPerso?: string): string {
  if (dossierPerso && (chemin === dossierPerso || chemin.startsWith(`${dossierPerso}/`))) {
    return `~${chemin.slice(dossierPerso.length)}`;
  }
  return chemin;
}

/**
 * Typographie française d'un texte affiché : espace insécable avant « : ; ? ! » et à l'intérieur des
 * guillemets, points de suspension en un seul caractère. Appliquée par les composants (aides, erreurs,
 * toasts) ; dans le JSX, écrire directement « lecture seule&nbsp;: … ».
 */
export function typo(texte: string): string {
  return texte
    .replace(/ ([:;?!»])/g, `${INSECABLE}$1`)
    .replace(/« /g, `«${INSECABLE}`)
    .replace(/\.\.\./g, "…");
}

/** Dernier élément d'un chemin POSIX. */
export function nomDeFichier(chemin: string): string {
  const morceaux = chemin.split("/").filter(Boolean);
  return morceaux[morceaux.length - 1] ?? chemin;
}
