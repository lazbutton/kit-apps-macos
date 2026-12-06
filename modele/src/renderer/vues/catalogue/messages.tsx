/**
 * Catalogue — Dialogues et messages : les exemples de ces composants, dans leurs états (voir Catalogue.tsx, qui les
 * range parmi les autres). Une section ajoutée à SECTIONS_MESSAGES apparaît dans le catalogue.
 */
import { useState } from "react";
import { typo } from "@commun/format";
import { Bouton } from "../../composants/Boutons";
import { Champ, ChampTexte, Interrupteur } from "../../composants/Champs";
import { Confirmation } from "../../composants/Confirmation";
import { CadreDialogue, Dialogue } from "../../composants/Dialogue";
import { EcranErreur } from "../../composants/LimiteErreur";
import { CarteToast } from "../../composants/Toasts";
import { Banniere } from "../../composants/Vide";
import { confirmer, demanderConfirmation } from "../../etat/confirmations";
import { toast } from "../../etat/toasts";
import type { SectionCatalogue } from "../../hote";

const rien = () => {};

// ------------------------------------------------------------------ dialogue

/** Le dialogue complet : champs, bannière d'erreur, Entrée qui enregistre, confirmation par-dessus. */
function DialogueModele(props: { onFermer: () => void }) {
  const [nom, setNom] = useState("Interview");
  const [normaliser, setNormaliser] = useState(true);
  const [tente, setTente] = useState(false);
  const erreur = tente && !nom.trim() ? "Nom : à remplir." : null;

  const enregistrer = () => {
    setTente(true);
    if (!nom.trim()) return;
    toast(`Modèle « ${nom.trim()} » enregistré.`, "ok");
    props.onFermer();
  };

  const supprimer = async () => {
    const oui = await confirmer({
      titre: `Supprimer « ${nom.trim() || "sans nom"} » ?`,
      message: "Le modèle sera supprimé de cet ordinateur. Cette action est définitive.",
      detail: "Les fichiers déjà produits avec lui ne sont pas touchés.",
      action: "Supprimer",
      danger: true,
    });
    if (!oui) return;
    toast("Modèle supprimé.", "ok");
    props.onFermer();
  };

  return (
    <Dialogue
      titre="Modèle d'export"
      onFermer={props.onFermer}
      onValider={enregistrer}
      banniere={erreur && <Banniere icone="erreur" erreur texte={erreur} />}
      pied={
        <>
          <Bouton variante="fantome" icone="corbeille" className="gauche" onClick={() => void supprimer()}>
            Supprimer…
          </Bouton>
          <Bouton onClick={props.onFermer}>Annuler</Bouton>
          <Bouton variante="primaire" onClick={enregistrer}>
            Enregistrer
          </Bouton>
        </>
      }
    >
      <section>
        <h3>Modèle</h3>
        <Champ libelle="Nom" large aide="Videz-le puis appuyez sur Entrée : la bannière apparaît, et disparaît une fois corrigé.">
          <ChampTexte valeur={nom} onChange={setNom} invalide={!!erreur} />
        </Champ>
        <Champ libelle="Normaliser le volume" large>
          <div className="controle">
            <Interrupteur valeur={normaliser} onChange={setNormaliser} />
          </div>
        </Champ>
      </section>
      <section>
        <h3>Clavier</h3>
        <p className="dialogue-note">
          Tab et Maj+Tab tournent dans le dialogue&nbsp;; Entrée enregistre&nbsp;; Échap ou un clic à côté le ferment, et le focus revient au bouton qui
          l'a ouvert. « Supprimer… » ouvre une confirmation par-dessus&nbsp;: Échap ne ferme qu'elle.
        </p>
      </section>
    </Dialogue>
  );
}

/** Dialogue étroit : une seule question, un champ. */
function DialogueEtroit(props: { onFermer: () => void }) {
  const [nom, setNom] = useState("Sans titre");
  const creer = () => {
    toast(`Dossier « ${nom} » créé.`, "ok");
    props.onFermer();
  };
  return (
    <Dialogue
      titre="Nouveau dossier"
      etroit
      onFermer={props.onFermer}
      onValider={creer}
      pied={
        <>
          <Bouton onClick={props.onFermer}>Annuler</Bouton>
          <Bouton variante="primaire" onClick={creer}>
            Créer
          </Bouton>
        </>
      }
    >
      <section>
        <ChampTexte valeur={nom} onChange={setNom} etiquette="Nom du dossier" />
      </section>
    </Dialogue>
  );
}

function Dialogues() {
  const [ouvert, setOuvert] = useState<"modele" | "etroit" | null>(null);
  return (
    <>
      <div className="rangee">
        <Bouton onClick={() => setOuvert("modele")}>Ouvrir un dialogue</Bouton>
        <Bouton onClick={() => setOuvert("etroit")}>Dialogue étroit</Bouton>
      </div>
      {ouvert === "modele" && <DialogueModele onFermer={() => setOuvert(null)} />}
      {ouvert === "etroit" && <DialogueEtroit onFermer={() => setOuvert(null)} />}
      <h3>En place, sans voile&nbsp;: l'erreur d'enregistrement en bannière, au-dessus du corps</h3>
      <CadreDialogue
        titre="Réglages"
        onFermer={rien}
        banniere={<Banniere icone="erreur" erreur texte={"Dossier de sortie : le dossier n'existe plus.\nNombre de travaux simultanés : entre 1 et 8."} />}
        pied={
          <>
            <Bouton onClick={rien}>Annuler</Bouton>
            <Bouton variante="primaire" onClick={rien}>
              Enregistrer
            </Bouton>
          </>
        }
      >
        <section>
          <h3>Traitement</h3>
          <Champ libelle="Travaux simultanés" large erreur="Entre 1 et 8.">
            <ChampTexte valeur="12" onChange={rien} invalide />
          </Champ>
        </section>
      </CadreDialogue>
    </>
  );
}

// ------------------------------------------------------------------ confirmation

const SIMPLE = {
  titre: "Relancer les 3 échecs ?",
  message: "Les 3 travaux en erreur repartent avec le même préréglage. Leurs anciens rapports sont remplacés.",
  action: "Relancer",
};
const DESTRUCTRICE = {
  titre: "Annuler tous les travaux ?",
  message: "12 travaux seront annulés : 2 en cours et 10 en attente. Les fichiers déjà produits sont gardés.",
  detail: "Un travail annulé reste dans la file : il peut être relancé.",
  action: "Tout annuler",
  annuler: "Continuer",
  danger: true,
};

async function demander(options: Parameters<typeof confirmer>[0]): Promise<void> {
  const oui = await confirmer(options);
  toast(oui ? `Confirmé : « ${options.action} ».` : "Rien n'a été fait.", oui ? "ok" : "info");
}

/** Une alerte qui suit ce qu'elle annonce (un lot qui avance) : réécrite chaque seconde, retirée à zéro. */
async function demanderSuivie(): Promise<void> {
  let restants = 6;
  const phrase = () => `${restants} fichier${restants > 1 ? "s" : ""} en attente ser${restants > 1 ? "ont" : "a"} retiré${restants > 1 ? "s" : ""} de la file.`;
  const d = demanderConfirmation({ titre: "Vider la file ?", message: phrase(), detail: "Le compte suit la file ; à zéro, l'alerte se retire seule.", action: "Vider", danger: true });
  const minuterie = setInterval(() => {
    restants--;
    if (restants > 0) d.modifier({ message: phrase() });
    else d.retirer();
  }, 1000);
  const oui = await d.reponse;
  clearInterval(minuterie);
  toast(oui ? "File vidée." : restants > 0 ? "Rien n'a été fait." : "Plus rien à vider : l'alerte s'est retirée.", oui ? "ok" : "info");
}

function Confirmations() {
  return (
    <>
      <div className="rangee">
        <Bouton onClick={() => void demander(SIMPLE)}>Confirmation simple</Bouton>
        <Bouton onClick={() => void demander(DESTRUCTRICE)}>Confirmation destructrice</Bouton>
        <Bouton
          onClick={() => {
            void demander(SIMPLE);
            void demander({ titre: "Vider la corbeille ?", message: "Les 4 éléments de la corbeille seront supprimés définitivement.", action: "Vider", danger: true });
          }}
        >
          Deux demandes à la suite
        </Bouton>
        <Bouton onClick={() => void demanderSuivie()}>Qui suit un compte</Bouton>
      </div>
      <h3>En place, sans voile&nbsp;: action ordinaire (focus sur l'action) et action destructrice (focus sur Annuler)</h3>
      <div className="rangee">
        <Confirmation apercu demande={SIMPLE} onRepondre={rien} />
        <Confirmation apercu demande={DESTRUCTRICE} onRepondre={rien} />
      </div>
    </>
  );
}

// ------------------------------------------------------------------ toasts

function Toasts() {
  return (
    <>
      <div className="rangee">
        <Bouton onClick={() => toast("Réglages enregistrés.", "ok")}>Réussite</Bouton>
        <Bouton onClick={() => toast("3 fichiers prêts · 1 à vérifier", "info", { detail: "Lot terminé en 2 min 05 s" })}>Info</Bouton>
        <Bouton onClick={() => toast("2 éléments ignorés", "attention", { detail: "notes.txt : format non pris en charge" })}>Attention</Bouton>
        <Bouton onClick={() => toast("ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages.", "erreur")}>Erreur</Bouton>
        <Bouton onClick={() => toast("Préréglage supprimé.", "info", { action: { libelle: "Annuler", fn: () => toast("Préréglage rétabli.", "ok") } })}>Avec action</Bouton>
        <Bouton onClick={() => toast("Connexion au serveur perdue.", "erreur", { detail: "Il reste affiché jusqu'à ce qu'on le ferme.", duree: null })}>Persistant</Bouton>
        <Bouton
          onClick={() => {
            toast("Lot terminé.", "ok", { detail: "12 fichiers en 4 min 10 s" });
            toast("1 fichier à vérifier", "attention", { detail: "ITW 3.wav : niveau trop faible (−31 LUFS)" });
            toast("Le disque « Archives » est plein.", "erreur");
          }}
        >
          Plusieurs à la fois
        </Bouton>
      </div>
      <p className="dialogue-note">
        Un toast persistant ou épinglé n'est jamais chassé par les suivants («&nbsp;Persistant&nbsp;» puis «&nbsp;Plusieurs à la fois&nbsp;»). Au
        clavier, Tab jusqu'à la pile&nbsp;: le toast qui reçoit le focus est gardé, la croix le ferme et le focus passe au voisin.
      </p>
      <h3>En place&nbsp;: chaque type, une action, un toast épinglé (un clic sur son texte ou le focus clavier l'a gardé)</h3>
      <div className="rangee">
        <CarteToast toast={{ texte: "Réglages enregistrés.", type: "ok", epingle: false }} />
        <CarteToast toast={{ texte: "3 fichiers prêts · 1 à vérifier", detail: "Lot terminé en 2 min 05 s", type: "info", epingle: false }} />
        <CarteToast toast={{ texte: "2 éléments ignorés", detail: "notes.txt : format non pris en charge", type: "attention", epingle: false }} />
        <CarteToast toast={{ texte: "ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages.", type: "erreur", epingle: false }} />
        <CarteToast toast={{ texte: "Préréglage supprimé.", type: "info", action: { libelle: "Annuler", fn: rien }, epingle: false }} />
        <CarteToast toast={{ texte: "Connexion au serveur perdue.", detail: "Gardé jusqu'à fermeture.", type: "erreur", epingle: true }} />
      </div>
    </>
  );
}

// ------------------------------------------------------------------ écran d'erreur

// une vraie erreur de rendu ressemble à ceci (message du moteur JavaScript, en anglais), ici avec la pile d'appels
const ERREUR_DEMO = new TypeError(
  [
    "Cannot read properties of undefined (reading 'duree')",
    ...["LigneTravail", "ListeTravaux", "div", "Principal", "Disposition", "App", "LimiteErreur", "Suspense", "Racine"].flatMap((composant, i) => [
      `    at ${composant} (app://interface/assets/index-4f2a9c.js:${412 + i * 37}:${31 + i})`,
      `    at renderWithHooks (app://interface/assets/index-4f2a9c.js:${9120 + i}:18)`,
    ]),
  ].join("\n"),
);

function EcranErreurDemo() {
  return (
    <div className="encart">
      <EcranErreur erreur={ERREUR_DEMO} onRecharger={() => toast("Ici, l'interface serait rechargée.")} />
    </div>
  );
}

export const SECTIONS_MESSAGES: SectionCatalogue[] = [
  {
    titre: "Dialogue",
    source: "composants/Dialogue.tsx",
    description: typo(
      "Modal : Tab tourne dedans, Échap ou le voile le ferment, Entrée le valide (onValider), le focus revient où il était ; le reste de la fenêtre est inerte. Dialogues empilés : seul celui du dessus réagit, un voile léger éteint celui du dessous. etroit pour une question courte ; banniere pour une erreur toujours visible."
    ),
    Contenu: Dialogues,
  },
  {
    titre: "Confirmation",
    source: "composants/Confirmation.tsx, etat/confirmations.ts",
    description: typo(
      "if (!(await confirmer({ titre, message, action, danger }))) return; — une alerte à la fois, dans l'ordre. Le message dit ce qui va se passer et si c'est réversible. Échap et le voile renoncent. demanderConfirmation() rend une poignée : modifier() réécrit l'alerte qui attend, retirer() la retire."
    ),
    Contenu: Confirmations,
  },
  {
    titre: "Toasts",
    source: "etat/toasts.ts, composants/Toasts.tsx",
    description: typo(
      "toast(texte, type, { detail, action, duree }) : erreur 12 s, sinon 4,5 s, null jusqu'à fermeture ; quatre au plus, un toast gardé n'est jamais chassé. Le temps s'arrête sous la souris ou le focus ; un clic sur le texte ou le focus clavier le gardent. VoiceOver annonce les erreurs aussitôt."
    ),
    Contenu: Toasts,
  },
  {
    titre: "Écran d'erreur",
    source: "composants/LimiteErreur.tsx",
    description: typo(
      "Ce qui remplace l'interface quand un composant lève une exception (LimiteErreur) : l'erreur part au journal, on recharge l'interface. Un message long (pile d'appels) défile dans son cadre."
    ),
    Contenu: EcranErreurDemo,
  },
];
