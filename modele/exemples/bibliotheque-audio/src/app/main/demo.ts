/**
 * ⚠ PROPRE À L'APP — la démonstration (npm run demo, capture --demo) : un dossier temporaire de sons
 * synthétisés (accords, notes tenues, silences), rangés en sous-dossiers comme une vraie bibliothèque. Les
 * dossiers suivis de l'utilisateur ne sont ni lus ni modifiés.
 */
import fs from "node:fs";
import path from "node:path";
import { creerTemporaire } from "@briques/ecoute/main/temporaires";

export const PREFIXE_DEMO = "{{IDENTIFIANT}}-demo-";

/** WAV 16 bits mono : une suite de notes (fréquences en Hz, 0 = silence), avec attaque et extinction. */
function wav(notes: readonly { f: number[]; duree: number }[], frequence = 22050): Buffer {
  const total = notes.reduce((n, x) => n + Math.round(x.duree * frequence), 0);
  const b = Buffer.alloc(44 + total * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + total * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(frequence, 24);
  b.writeUInt32LE(frequence * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(total * 2, 40);
  let p = 44;
  for (const n of notes) {
    const longueur = Math.round(n.duree * frequence);
    for (let i = 0; i < longueur; i++) {
      const t = i / frequence;
      const enveloppe = Math.min(1, t / 0.02) * Math.exp(-2.2 * (t / n.duree));
      const v = n.f.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t), 0) / Math.max(1, n.f.length);
      b.writeInt16LE(Math.round(v * enveloppe * 0.8 * 32767), p);
      p += 2;
    }
  }
  return b;
}

const DO = [261.63, 329.63, 392];
const FA = [349.23, 440, 523.25];
const SOL = [392, 493.88, 587.33];
const LA_M = [440, 523.25, 659.25];

/** Crée les sons de la démonstration ; rend le dossier à suivre. */
export function preparerDemo(): string {
  const racine = path.join(creerTemporaire(PREFIXE_DEMO), "Sons de démonstration");
  const ecrire = (relatif: string, notes: readonly { f: number[]; duree: number }[], age: number) => {
    const f = path.join(racine, relatif);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, wav(notes));
    const quand = new Date(Date.now() - age);
    fs.utimesSync(f, quand, quand);
  };
  const HEURE = 3_600_000;
  ecrire("Maquettes/Refrain v3.wav", [DO, SOL, LA_M, FA, DO, SOL, FA, DO].map((f) => ({ f, duree: 0.9 })), 0.2 * HEURE);
  ecrire("Maquettes/Refrain v2.wav", [DO, FA, SOL, DO].map((f) => ({ f, duree: 1.2 })), 26 * HEURE);
  ecrire("Maquettes/Couplet.wav", [LA_M, FA, DO, SOL, LA_M, FA].map((f) => ({ f, duree: 1.4 })), 3 * 24 * HEURE);
  ecrire("Prises/Basse — prise 2.wav", [[65.41], [87.31], [98], [65.41], [0], [65.41], [98], [87.31]].map((f) => ({ f, duree: 0.6 })), 5 * HEURE);
  ecrire("Prises/Note tenue.wav", [{ f: [220, 330], duree: 6 }], 9 * 24 * HEURE);
  ecrire("Ambiance.wav", [{ f: [110, 164.81, 220], duree: 8 }], 40 * 24 * HEURE);
  return racine;
}
