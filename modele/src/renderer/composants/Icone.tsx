/**
 * Icônes : SVG 16 × 16 au trait de 1 px, couleur du texte (classe .ico). Tracés repris pour la plupart du
 * jeu d'icônes d'opencode (packages/ui/src/icons, licence MIT). Une icône pleine utilise la classe .plein.
 */
import type { ReactNode } from "react";
import { cx } from "./cx";

const i16 = (corps: ReactNode) => ({ boite: 16, corps });
const i20 = (corps: ReactNode) => ({ boite: 20, corps });

const ICONES = {
  plus: i16(<path d="M8 2.5V8M8 8V13.5M8 8H2.5M8 8H13.5" />),
  moins: i16(<path d="M2.5 8H13.5" />),
  fermer: i16(<path d="M4.5 11.5L8 8M8 8L11.5 4.5M8 8L4.5 4.5M8 8L11.5 11.5" />),
  coche: i16(<path d="M4.5 7.5L7 11.5L11.5 4.5" />),
  ok: i16(
    <>
      <path d="M5 8L7.5 11L11 5.5" />
      <circle cx="8" cy="8" r="6.5" />
    </>,
  ),
  erreur: i16(
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M5.75 5.75l4.5 4.5M10.25 5.75l-4.5 4.5" />
    </>,
  ),
  attention: i20(<path d="M10 7.9V11.7M10 13.74V13.75M10 2.5L1.9 16.25H18.1L10 2.5Z" />),
  info: i16(
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 7.25V11M8 5V5.01" />
    </>,
  ),
  horloge: i16(
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4.5V8L10.5 9.75" />
    </>,
  ),
  annule: i16(
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M3.5 12.5L12.5 3.5" />
    </>,
  ),
  dossier: i16(<path d="M1.5 13.5V2.5H5.5L8.5 5.5H14.5V13.5H1.5Z" />),
  "dossier-plus": i16(
    <>
      <path d="M7.5 13.5H1.5V2.5H5.5L8.5 5.5H14.5V6.5" />
      <path d="M9.5 11.5H15.5M12.5 8.5V14.5" />
    </>,
  ),
  fichier: i16(<path d="M3.5 13.5V2.5H8.5L12.5 6.5V13.5H3.5ZM8.5 2.5V6.5H12.5" />),
  copier: i16(
    <>
      <path d="M9.5 3.5V1.5H1.5V10.5H4.5" />
      <path d="M6.5 14.5V5.5H14.5V14.5H6.5Z" />
    </>,
  ),
  corbeille: i16(<path d="M5.5 4.5H2.5L4 14.5H12L13.5 4.5H10.5M5.5 4.5V1.5H10.5V4.5M5.5 4.5H10.5M6.5 11.5L6 7M9.5 11.5L10 7" />),
  stop: i16(<rect className="plein" x="4.5" y="4.5" width="7" height="7" rx="1" />),
  pause: i16(
    <>
      <rect className="plein" x="4.5" y="3.5" width="2.5" height="9" rx="0.75" />
      <rect className="plein" x="9" y="3.5" width="2.5" height="9" rx="0.75" />
    </>,
  ),
  lecture: i16(<path className="plein" d="M5 3.6C5 3.2 5.45 2.95 5.8 3.17L12.4 7.57C12.7 7.77 12.7 8.23 12.4 8.43L5.8 12.83C5.45 13.05 5 12.8 5 12.4V3.6Z" />),
  relancer: i20(<path d="M16.25 7.5A6.5 6.5 0 1 0 16.5 11M16.25 3.5v4h-4" />),
  oeil: i16(
    <>
      <path d="M1.5 8C2.5 6.5 4.5 4 8 4C11.5 4 13.5 6.5 14.5 8C13.5 9.5 11.5 12 8 12C4.5 12 2.5 9.5 1.5 8Z" />
      <circle className="plein" cx="8" cy="8" r="1.5" />
    </>,
  ),
  reglages: i16(
    <>
      <path d="M1.5 11V5L8 1L14.5 5V11L8 15L1.5 11Z" />
      <circle cx="8" cy="8" r="2.5" />
    </>,
  ),
  curseurs: i16(<path d="M2.5 4.5H7.5M10.5 4.5H13.5M2.5 11.5H4.5M7.5 11.5H13.5M9 3V6M6 10V13" />),
  deposer: i16(
    <>
      <path d="M8 2.5V10.5M4.5 7L8 10.5L11.5 7" />
      <path d="M1.5 10.5V13.5H14.5V10.5" />
    </>,
  ),
  chevron: i16(<path d="M6.5 4.5L10 8L6.5 11.5" />),
  "chevron-bas": i16(<path d="M4.5 6.5L8 10L11.5 6.5" />),
  montrer: i16(<path d="M5.5 2.5H2.5V13.5H13.5V10.5M8.5 7.5L13.5 2.5M13.5 7.5V2.5H8.5" />),
  crayon: i16(<path d="M10.5 2.5L13.5 5.5L5.5 13.5H2.5V10.5L10.5 2.5ZM8.5 4.5L11.5 7.5" />),
  archive: i16(<path d="M2.5 5.5V13.5H13.5V5.5M2.5 5.5H1.5V2.5H14.5V5.5H13.5M2.5 5.5H13.5M6.5 7.5H9.5" />),
  "barre-laterale": i16(
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="M5.5 2.5V13.5" />
    </>,
  ),
  inspecteur: i16(
    <>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="M10.5 2.5V13.5" />
    </>,
  ),
  cadenas: i16(
    <>
      <path d="M2.5 14.5V7.5H13.5V14.5H2.5Z" />
      <path d="M5.5 7.5V4C5.5 2.6 6.6 1.5 8 1.5C9.4 1.5 10.5 2.6 10.5 4V7.5" />
    </>,
  ),
  surveillance: i16(
    <>
      <circle className="plein" cx="8" cy="8" r="1.5" />
      <path d="M5.2 5.2A4 4 0 0 0 5.2 10.8M10.8 5.2A4 4 0 0 1 10.8 10.8M3.1 3.1A7 7 0 0 0 3.1 12.9M12.9 3.1A7 7 0 0 1 12.9 12.9" />
    </>,
  ),
  menu: i16(<path d="M2 8H14M2 4.5H14M2 11.5H14" />),
  points: i16(
    <>
      <circle className="plein" cx="3.5" cy="8" r="1.1" />
      <circle className="plein" cx="8" cy="8" r="1.1" />
      <circle className="plein" cx="12.5" cy="8" r="1.1" />
    </>,
  ),
  "fleche-haut": i16(<path d="M8 12.5V3.5M11.5 7L8 3.5L4.5 7" />),
  loupe: i16(
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M13.5 13.5L10.5 10.5" />
    </>,
  ),
  note: i16(
    <>
      <path d="M6 12V3.5L13 2V10.5" />
      <circle cx="4.25" cy="12" r="1.75" />
      <circle cx="11.25" cy="10.5" r="1.75" />
    </>,
  ),
  casque: i16(
    <>
      <path d="M2.5 11V8.5C2.5 5.46 4.96 3 8 3C11.04 3 13.5 5.46 13.5 8.5V11" />
      <path d="M2.5 10H4.5V13.5H3.5C2.95 13.5 2.5 13.05 2.5 12.5V10ZM13.5 10H11.5V13.5H12.5C13.05 13.5 13.5 13.05 13.5 12.5V10Z" />
    </>,
  ),
  onde: i16(<path d="M2 7V9M4.5 5V11M7 2.5V13.5M9.5 4.5V11.5M12 6V10M14.5 7.25V8.75" />),
  journal: i16(<path d="M3.5 1.5H12.5V14.5H3.5V1.5ZM5.5 4.5H10.5M5.5 7H10.5M5.5 9.5H8.5" />),
  maison: i16(<path d="M1.5 7.5L8 2L14.5 7.5M3.5 6V13.5H6.5V9.5H9.5V13.5H12.5V6" />),
  briques: i16(
    <>
      <rect x="4.5" y="2.5" width="7" height="5" rx="1" />
      <rect x="1.5" y="8.5" width="6" height="5" rx="1" />
      <rect x="8.5" y="8.5" width="6" height="5" rx="1" />
    </>,
  ),
} satisfies Record<string, { boite: number; corps: ReactNode }>;

export type NomIcone = keyof typeof ICONES;
export const NOMS_ICONES = Object.keys(ICONES) as NomIcone[];

export function Icone({ nom, className, titre }: { nom: NomIcone; className?: string; titre?: string }) {
  const { boite, corps } = ICONES[nom];
  return (
    <svg className={cx("ico", className)} viewBox={`0 0 ${boite} ${boite}`} aria-hidden={titre ? undefined : true} role={titre ? "img" : undefined}>
      {titre && <title>{titre}</title>}
      {corps}
    </svg>
  );
}
