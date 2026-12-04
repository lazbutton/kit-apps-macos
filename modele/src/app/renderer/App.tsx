/**
 * ⚠ PROPRE À L'APP — fenêtre de l'app vierge : une barre latérale et un accueil qui dit par où commencer.
 * À remplacer par l'app elle-même (AGENTS.md, « Construire l'app »).
 */
import { Accueil } from "@interface/composants/Accueil";
import { Bouton } from "@interface/composants/Boutons";
import { BarreLaterale, Disposition, ElementBarre, GroupeBarre, ListeBarre, Principal } from "@interface/composants/Disposition";
import { infos, ouvrirReglages, vue } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";

export function App() {
  const nom = useMagasin(infos)?.nom ?? "";
  return (
    <Disposition
      barre={
        <BarreLaterale>
          <GroupeBarre titre={nom}>
            <ListeBarre etiquette="Navigation" choix>
              <ElementBarre icone="maison" libelle="Accueil" actif />
            </ListeBarre>
          </GroupeBarre>
        </BarreLaterale>
      }
    >
      <Principal titre="Accueil">
        <Accueil
          icone="briques"
          titre={nom}
          points={[
            {
              icone: "journal",
              texte: (
                <>
                  Décrivez l'app à votre IA : elle lit d'abord <span className="mono">AGENTS.md</span>, puis la construit dans <span className="mono">src/app</span>.
                </>
              ),
            },
            {
              icone: "briques",
              texte: (
                <>
                  Elle pioche dans les briques de <span className="mono">src/briques</span> : file de travaux, préréglages, fichiers, dossier surveillé, aperçus,
                  écoute, secrets…
                </>
              ),
            },
            { icone: "loupe", texte: "Composants et briques se voient dans le catalogue, avec des exemples." },
          ]}
          actions={
            <>
              <Bouton icone="loupe" onClick={() => vue.ecrire("catalogue")}>
                Ouvrir le catalogue
              </Bouton>
              <Bouton variante="fantome" icone="reglages" onClick={ouvrirReglages}>
                Réglages
              </Bouton>
            </>
          }
          note={
            <>
              Deux apps complètes pour s'inspirer : <span className="mono">exemples/traitement-par-lots</span>, <span className="mono">exemples/bibliotheque-audio</span>
            </>
          }
        >
          Une app vierge, créée avec le kit : fenêtre, menus, réglages, sécurité et design system sont prêts. Il reste à dire ce qu'elle fait.
        </Accueil>
      </Principal>
    </Disposition>
  );
}
