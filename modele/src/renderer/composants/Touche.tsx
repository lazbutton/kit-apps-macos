/** Touches du clavier, pour apprendre les gestes là où ils servent (état vide, lecteur, aide). */

/** Une touche dessinée comme sur le clavier : « Espace », « ↑ », « ⌘O ». */
export const Touche = ({ children }: { children: string }) => <kbd className="touche">{children}</kbd>;

/** Quelques gestes au clavier, en ligne : « [Espace] écouter · [↵] ouvrir ». */
export function AideClavier(props: { aides: readonly { touches: readonly string[]; libelle: string }[] }) {
  return (
    <ul className="aide-clavier">
      {props.aides.map((a) => (
        <li key={a.libelle}>
          {a.touches.map((t) => (
            <Touche key={t}>{t}</Touche>
          ))}
          <span>{a.libelle}</span>
        </li>
      ))}
    </ul>
  );
}
