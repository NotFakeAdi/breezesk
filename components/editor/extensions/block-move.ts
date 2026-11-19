import { Extension } from "@tiptap/core";
import { NodeSelection, Selection, TextSelection, type Transaction } from "@tiptap/pm/state";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockMove: {
      /** Moves the top-level block containing the selection up by one. */
      moveBlockUp: () => ReturnType;
      /** Moves the top-level block containing the selection down by one. */
      moveBlockDown: () => ReturnType;
    };
  }
}

function moveBlock(tr: Transaction, dispatch: unknown, dir: -1 | 1): boolean {
  const { selection, doc } = tr;
  const { $from } = selection;
  let start: number;
  if (selection instanceof NodeSelection && $from.depth === 0) start = selection.from;
  else if ($from.depth >= 1) start = $from.before(1);
  else return false;

  const index = doc.resolve(start).index(0);
  if (dir === -1 && index === 0) return false;
  if (dir === 1 && index >= doc.childCount - 1) return false;
  if (!dispatch) return true;

  const node = doc.child(index);
  const end = start + node.nodeSize;
  const anchorOffset = selection.anchor - start;
  const headOffset = selection.head - start;

  let target: number;
  if (dir === -1) {
    target = start - doc.child(index - 1).nodeSize;
    tr.delete(start, end).insert(target, node);
  } else {
    const nextSize = doc.child(index + 1).nodeSize;
    tr.delete(start, end);
    target = start + nextSize;
    tr.insert(target, node);
  }

  try {
    if (selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc, target));
    else if (selection instanceof TextSelection)
      tr.setSelection(TextSelection.create(tr.doc, target + anchorOffset, target + headOffset));
    else tr.setSelection(Selection.near(tr.doc.resolve(Math.min(target + 1, tr.doc.content.size))));
  } catch {
    tr.setSelection(Selection.near(tr.doc.resolve(Math.min(target + 1, tr.doc.content.size))));
  }
  tr.scrollIntoView();
  return true;
}

/** Reorder top-level blocks with Alt+↑ / Alt+↓ (also exposed in the toolbar). */
export const BlockMove = Extension.create({
  name: "blockMove",

  addCommands() {
    return {
      moveBlockUp:
        () =>
        ({ tr, dispatch }) =>
          moveBlock(tr, dispatch, -1),
      moveBlockDown:
        () =>
        ({ tr, dispatch }) =>
          moveBlock(tr, dispatch, 1),
    };
  },

  addKeyboardShortcuts() {
    return {
      "Alt-ArrowUp": () => this.editor.commands.moveBlockUp(),
      "Alt-ArrowDown": () => this.editor.commands.moveBlockDown(),
    };
  },
});
