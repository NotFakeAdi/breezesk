import { Extension } from "@tiptap/core";
import { requestEditorUi } from "../bridge";

/** Editor-wide shortcuts that open React UI. */
export const EditorShortcuts = Extension.create({
  name: "bskShortcuts",

  addKeyboardShortcuts() {
    return {
      "Mod-k": () => requestEditorUi(this.editor, { kind: "link" }),
      "Mod-Alt-0": () => this.editor.commands.setParagraph(),
    };
  },
});
