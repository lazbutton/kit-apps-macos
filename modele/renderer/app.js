"use strict";
/* {{NOM}} — interface. Point de départ : remplacez le travail d'exemple par le vôtre. */
(() => {
  const api = window.api;
  const $ = (s) => document.querySelector(s);
  const e = { reglages: null, elements: [], ouvert: null, enCours: false };

  // ------------------------------------------------------------ outils d'interface (réutilisables)

  function toast(texte, type = "info") {
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    const s = document.createElement("span");
    s.className = "texte";
    s.textContent = texte;
    t.append(s);
    t.addEventListener("click", () => t.remove());
    $("#toasts").append(t);
    setTimeout(() => t.remove(), type === "erreur" ? 12000 : 4500);
  }

  const segment = (el, v) => el.querySelectorAll("button").forEach((b) => b.classList.toggle("actif", b.dataset.valeur === v));
  const surSegment = (el, fn) => el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (b) {
      segment(el, b.dataset.valeur);
      fn(b.dataset.valeur);
    }
  });
  const statut = (texte) => { $("#statut").textContent = texte; };

  function curseur(input, sortie, decimales = 2) {
    const maj = () => {
      const p = (input.value - input.min) / (input.max - input.min);
      input.style.setProperty("--p", `${p * 100}%`);
      if (sortie) sortie.textContent = Number(input.value).toFixed(decimales);
    };
    input.addEventListener("input", maj);
    maj();
  }

  // Panneau repliable avec des champs (voir DESIGN.md § 4)
  function section(titre, ouvert = true) {
    const d = document.createElement("details");
    d.className = "section";
    d.open = ouvert;
    d.innerHTML = `<summary><svg class="chevron ico" viewBox="0 0 16 16"><path d="M6 4l4 4-4 4"/></svg><span></span></summary><div class="section-corps"></div>`;
    d.querySelector("summary span").textContent = titre;
    $("#panneau").append(d);
    return d.querySelector(".section-corps");
  }

  function champ(parent, libelle, controle) {
    const l = document.createElement("div");
    l.className = "champ";
    const lab = document.createElement("label");
    lab.textContent = libelle;
    l.append(lab, controle);
    parent.append(l);
  }

  function controleNombre(valeur, min, max) {
    const c = document.createElement("div");
    c.className = "controle";
    c.innerHTML = `<input type="range" min="${min}" max="${max}" step="any"><input type="number" class="valeur mono">`;
    const [r, n] = c.querySelectorAll("input");
    r.value = n.value = valeur;
    curseur(r);
    r.addEventListener("input", () => { n.value = Number(r.value).toFixed(2); });
    n.addEventListener("change", () => { r.value = n.value; r.dispatchEvent(new Event("input")); });
    return c;
  }

  function controleCouleur(hex) {
    const c = document.createElement("div");
    c.className = "couleur";
    c.innerHTML = '<input type="color"><input type="text" maxlength="7" spellcheck="false">';
    const [p, t] = c.querySelectorAll("input");
    p.value = hex.toLowerCase();
    t.value = hex.toUpperCase();
    p.addEventListener("input", () => { t.value = p.value.toUpperCase(); });
    return c;
  }

  function controleListe(options, valeur) {
    const s = document.createElement("select");
    for (const [v, l] of options) s.append(new Option(l, v));
    s.value = valeur;
    return s;
  }

  // ------------------------------------------------------------ démonstration

  function dessinerListe() {
    const ul = $("#liste");
    ul.replaceChildren();
    for (const x of e.elements) {
      const li = document.createElement("li");
      li.classList.toggle("actif", e.ouvert === x.id);
      const nom = document.createElement("span");
      nom.className = "nom";
      nom.textContent = x.nom;
      const date = document.createElement("span");
      date.className = "date";
      date.textContent = x.heure;
      li.append(nom, date);
      li.addEventListener("click", () => ouvrir(x.id));
      ul.append(li);
    }
    $("#liste-vide").hidden = e.elements.length > 0;
  }

  function ouvrir(id) {
    e.ouvert = id;
    const x = e.elements.find((y) => y.id === id);
    $("#titre").textContent = x ? x.nom : "{{NOM}}";
    dessinerListe();
  }

  async function lancer() {
    if (e.enCours) return;
    const texte = $("#demande").value.trim() || "Essai";
    e.enCours = true;
    $("#cadre").classList.add("calcul");
    statut("Travail en cours…");
    const res = await api.exemple.travailler({ texte });
    e.enCours = false;
    $("#cadre").classList.remove("calcul");
    if (!res.ok) return toast(res.erreur, "erreur");
    const id = String(Date.now());
    e.elements.unshift({ id, nom: texte, heure: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) });
    ouvrir(id);
    $("#demande").value = "";
    statut(res.message);
    toast(res.message, "ok");
  }

  function construirePanneau() {
    const a = section("Général");
    const nom = document.createElement("input");
    nom.type = "text";
    nom.value = "Exemple";
    champ(a, "Nom", nom);
    champ(a, "Forme", controleListe([["ronde", "Ronde"], ["carree", "Carrée"]], "ronde"));
    champ(a, "Taille", controleNombre(0.6, 0, 1));
    const b = section("Couleurs");
    champ(b, "Principale", controleCouleur("#A2BCFF"));
    champ(b, "Secondaire", controleCouleur("#F2CF76"));
    const c = section("Avancé", false);
    const i = document.createElement("input");
    i.type = "checkbox";
    i.className = "interrupteur";
    const ci = document.createElement("div");
    ci.className = "controle";
    ci.append(i);
    champ(c, "Option", ci);
  }

  // ------------------------------------------------------------ réglages

  async function chargerReglages() {
    const r = await api.reglages.lire();
    if (!r.ok) return toast(r.erreur, "erreur");
    e.reglages = r.reglages;
    $("#etat").classList.toggle("ok", e.reglages.secret_present);
    $("#etat").classList.toggle("manque", !e.reglages.secret_present);
    $("#etat-texte").textContent = e.reglages.secret_present ? "Clé enregistrée" : "Pas de clé";
  }

  function ouvrirReglages() {
    $("#r-secret").value = "";
    $("#r-secret").placeholder = e.reglages.secret_present ? `${e.reglages.secret_masque} (enregistrée)` : "";
    $("#r-inter").checked = !!e.reglages.exemple_interrupteur;
    $("#r-choix").value = e.reglages.exemple_choix;
    $("#voile").hidden = false;
    $("#r-secret").focus();
  }

  async function enregistrerReglages() {
    if ($("#r-secret").value.trim()) {
      const s = await api.secret.enregistrer($("#r-secret").value);
      if (!s.ok) return toast(s.erreur, "erreur");
    }
    const r = await api.reglages.ecrire({ exemple_interrupteur: $("#r-inter").checked, exemple_choix: $("#r-choix").value });
    if (!r.ok) return toast(r.erreur, "erreur");
    await chargerReglages();
    $("#voile").hidden = true;
    toast("Réglages enregistrés.", "ok");
  }

  // ------------------------------------------------------------ branchements

  function brancher() {
    $("#btn-nouveau").addEventListener("click", () => $("#demande").focus());
    $("#btn-lancer").addEventListener("click", lancer);
    $("#btn-envoyer").addEventListener("click", lancer);
    $("#btn-reglages").addEventListener("click", ouvrirReglages);
    $("#btn-fermer").addEventListener("click", () => { $("#voile").hidden = true; });
    $("#r-annuler").addEventListener("click", () => { $("#voile").hidden = true; });
    $("#r-enregistrer").addEventListener("click", enregistrerReglages);
    $("#r-secret-enregistrer").addEventListener("click", enregistrerReglages);
    $("#demande").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        lancer();
      }
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") $("#voile").hidden = true;
      if (ev.key === "Enter" && ev.metaKey) lancer();
    });
    surSegment($("#seg-vue"), (v) => statut(`Affichage : ${v}`));
    surSegment($("#seg-mode"), () => {});
    surSegment($("#onglets"), () => {});
    segment($("#seg-vue"), "un");
    segment($("#seg-mode"), "a");
    segment($("#onglets"), "reglages");
    curseur($("#intensite"), $("#intensite-valeur"));
    api.exemple.surProgres((p) => { $("#progres-barre").style.width = `${Math.round(p.fraction * 100)}%`; });
    api.surMenu((a) => ({ reglages: ouvrirReglages, nouveau: () => $("#demande").focus() })[a]?.());
    for (const s of ["Une première idée", "Un autre essai"]) {
      const b = document.createElement("button");
      b.textContent = s;
      b.addEventListener("click", () => { $("#demande").value = s; $("#demande").focus(); });
      $("#suggestions").append(b);
    }
  }

  brancher();
  construirePanneau();
  dessinerListe();
  chargerReglages();
})();
