"use client";

import type { Editor } from "@tiptap/core";
import { useId, useState } from "react";
import { Button, Dialog, Field, Input } from "@/components/admin/ui";
import { safeHref } from "@/lib/content/sanitize";
import { useInitialFocus } from "../lib/use-initial-focus";

/** Turns friendly input ("example.com", "me@site.com") into a full href. */
export function normalizeHref(input: string): string {
  const v = input.trim();
  if (!v) return "";
  if (/^(https?:|mailto:)/i.test(v) || v.startsWith("/") || v.startsWith("#")) return v;
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(v)) return `mailto:${v}`;
  if (/^[^\s/]+\.[a-z]{2,}(?:[/?#].*)?$/i.test(v)) return `https://${v}`;
  return v;
}

/** Only http(s), mailto, site paths (/…) and in-page anchors (#…) are allowed — same rules as the server. */
export function validHref(href: string): string | null {
  if (!href || href.startsWith("//")) return null;
  return safeHref(href);
}

export function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const id = useId();
  const inputRef = useInitialFocus<HTMLInputElement>();
  const [initial] = useState(() => {
    const href = editor.getAttributes("link").href;
    const { empty, from, to } = editor.state.selection;
    return {
      href: typeof href === "string" ? href : "",
      inLink: editor.isActive("link"),
      needsText: empty && !editor.isActive("link"),
      selected: empty ? "" : editor.state.doc.textBetween(from, to, " "),
    };
  });
  const [value, setValue] = useState(initial.href);
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);

  const href = validHref(normalizeHref(value));
  const error = touched && value.trim() && !href ? "Use a full web address (https://…), an email address, or a site path like /about." : null;

  function apply() {
    setTouched(true);
    if (!href) return;
    const target = /^https?:/i.test(href) ? "_blank" : null;
    if (initial.needsText) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: text.trim() || href, marks: [{ type: "link", attrs: { href, target } }] })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href, target }).run();
    }
    onClose();
  }

  function remove() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial.inLink ? "Edit link" : "Add link"}
      description={initial.selected ? `“${initial.selected.slice(0, 80)}${initial.selected.length > 80 ? "…" : ""}”` : undefined}
      size="sm"
      footer={
        <>
          {initial.inLink ? (
            <Button variant="ghost" className="mr-auto text-danger!" onClick={remove}>
              Remove link
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={apply} disabled={!href}>
            {initial.inLink ? "Update" : "Add link"}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <Field label="Address" htmlFor={id} error={error} hint="External links open in a new tab.">
          <Input
            id={id}
            ref={inputRef}
            value={value}
            placeholder="https://…, name@example.com or /about"
            aria-invalid={!!error || undefined}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => setTouched(true)}
          />
        </Field>
        {initial.needsText ? (
          <Field label="Text" htmlFor={`${id}-text`} hint="Leave empty to show the address.">
            <Input id={`${id}-text`} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
