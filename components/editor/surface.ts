import styles from "./editor.module.css";

/** Class list for the ProseMirror element: the public article typography plus editor-only tweaks. */
export const SURFACE_CLASS = `prose-bsk clearfix ${styles.surface}`;

/** Same, with a shorter minimum height for embedded editors (e.g. the About page). */
export const SURFACE_COMPACT_CLASS = `${SURFACE_CLASS} ${styles.compact}`;
