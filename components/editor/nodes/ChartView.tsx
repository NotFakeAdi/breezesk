"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useState } from "react";
import { DataChart } from "@/components/content/DataChart";
import { parseChartCsv } from "@/lib/content/chart";
import type { ChartAttrs } from "@/lib/content/types";
import { ChartDialog } from "../dialogs/ChartDialog";
import { Portal } from "../ui/Portal";
import { NodeAction, NodeToolbar } from "./NodeChrome";

export function ChartView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const a = node.attrs as ChartAttrs;
  const editable = editor.isEditable;
  const [editing, setEditing] = useState(false);
  const data = parseChartCsv(a.data ?? "");
  const rows = data?.labels.length ?? 0;

  return (
    <NodeViewWrapper className="group relative" data-selected={selected ? "true" : "false"}>
      <div className="relative min-h-24 pt-1">
        {data ? (
          <DataChart kind={a.kind === "bar" ? "bar" : "line"} title={a.title} csv={a.data} yLabel={a.yLabel} />
        ) : (
          <div className="flex h-48 items-center justify-center border border-dashed border-danger/50 font-sans text-sm text-danger">
            This chart has no plottable data. Edit it to fix the CSV.
          </div>
        )}
        {editable ? (
          <NodeToolbar label={`${a.kind === "bar" ? "Bar" : "Line"} chart · ${rows} ${rows === 1 ? "row" : "rows"}`}>
            <NodeAction label="Edit chart" onClick={() => setEditing(true)}>
              Edit
            </NodeAction>
            <NodeAction label="Remove chart" icon="trash" danger onClick={deleteNode} />
          </NodeToolbar>
        ) : null}
      </div>

      {editable ? (
        <figcaption>
          <input
            className="bsk-bare-input"
            value={a.caption}
            maxLength={1000}
            placeholder="Add a caption or source"
            aria-label="Chart caption"
            onChange={(e) => updateAttributes({ caption: e.target.value })}
          />
        </figcaption>
      ) : a.caption ? (
        <figcaption>{a.caption}</figcaption>
      ) : null}

      {editing ? (
        <Portal>
          <ChartDialog initial={a} onClose={() => setEditing(false)} onSubmit={(next) => updateAttributes(next)} />
        </Portal>
      ) : null}
    </NodeViewWrapper>
  );
}
