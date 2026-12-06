import { describe, expect, it } from "vitest";
import { decomposerRaccourci, raccourciAria, symbolesRaccourci, touchesRaccourci } from "./raccourcis";

describe("raccourcis", () => {
  it("dit un accélérateur d'Electron en symboles de macOS, modificateurs dans l'ordre ⌃ ⌥ ⇧ ⌘", () => {
    expect(symbolesRaccourci("CmdOrCtrl+Shift+O")).toBe("⇧⌘O");
    expect(symbolesRaccourci("Shift+CmdOrCtrl+O")).toBe("⇧⌘O");
    expect(symbolesRaccourci("Cmd+Ctrl+S")).toBe("⌃⌘S");
    expect(symbolesRaccourci("CmdOrCtrl+Alt+R")).toBe("⌥⌘R");
    expect(symbolesRaccourci("Control+Option+Shift+Command+Z")).toBe("⌃⌥⇧⌘Z");
    expect(symbolesRaccourci("CmdOrCtrl+,")).toBe("⌘,");
    expect(symbolesRaccourci("CmdOrCtrl+.")).toBe("⌘.");
    expect(symbolesRaccourci("CmdOrCtrl+1")).toBe("⌘1");
  });

  it("ignore la casse et les espaces, et les modificateurs répétés", () => {
    expect(symbolesRaccourci("cmdorctrl+shift+o")).toBe("⇧⌘O");
    expect(symbolesRaccourci(" CommandOrControl + K ")).toBe("⌘K");
    expect(symbolesRaccourci("Cmd+Command+K")).toBe("⌘K");
  });

  it("touches nommées : flèches, effacement, échappement, espace, touches de fonction, plus", () => {
    expect(symbolesRaccourci("CmdOrCtrl+Shift+Backspace")).toBe("⇧⌘⌫");
    expect(symbolesRaccourci("Delete")).toBe("⌦");
    expect(symbolesRaccourci("Escape")).toBe("⎋");
    expect(symbolesRaccourci("Esc")).toBe("⎋");
    expect(symbolesRaccourci("CmdOrCtrl+Up")).toBe("⌘↑");
    expect(symbolesRaccourci("Alt+Return")).toBe("⌥↩");
    expect(symbolesRaccourci("Shift+Tab")).toBe("⇧⇥");
    expect(symbolesRaccourci("Space")).toBe("Espace");
    expect(symbolesRaccourci("F5")).toBe("F5");
    expect(symbolesRaccourci("Shift+f12")).toBe("⇧F12");
    expect(symbolesRaccourci("CommandOrControl+Plus")).toBe("⌘+");
    expect(symbolesRaccourci("CmdOrCtrl++")).toBe("⌘+");
    expect(symbolesRaccourci("PageDown")).toBe("⇟");
  });

  it("refuse un accélérateur vide ou mal formé", () => {
    expect(symbolesRaccourci("")).toBe("");
    expect(symbolesRaccourci("Hyper+O")).toBe("");
    expect(symbolesRaccourci("CmdOrCtrl+")).toBe("");
    expect(decomposerRaccourci("   ")).toBeNull();
    expect(touchesRaccourci("Hyper+O")).toEqual([]);
  });

  it("donne les touches une à une, pour les dessiner", () => {
    expect(touchesRaccourci("CmdOrCtrl+Shift+O")).toEqual(["⇧", "⌘", "O"]);
    expect(touchesRaccourci("Cmd+Ctrl+S")).toEqual(["⌃", "⌘", "S"]);
    expect(touchesRaccourci("K")).toEqual(["K"]);
  });

  it("donne la valeur d'aria-keyshortcuts", () => {
    expect(raccourciAria("CmdOrCtrl+Shift+O")).toBe("Shift+Meta+O");
    expect(raccourciAria("Cmd+Ctrl+S")).toBe("Control+Meta+S");
    expect(raccourciAria("CmdOrCtrl+Shift+Backspace")).toBe("Shift+Meta+Backspace");
    expect(raccourciAria("CmdOrCtrl+Plus")).toBe("");
    expect(raccourciAria("")).toBe("");
  });
});
