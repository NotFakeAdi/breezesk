"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { Badge, Button, buttonClass, cx } from "@/components/admin/ui";
import { STATUS_LABELS, type ArticleStatus } from "@/lib/articles/schema";
import { Icon } from "../icons";
import { formatDateTime, numberFormat, shortcutLabel } from "../lib/format";
import { useIsMac } from "../lib/platform";
import { MenuButton, MenuItem, MenuLink, MenuSeparator } from "../ui/Menu";
import type { SaveStatus } from "./autosave";
import { isCommitted, type ArticleInfo, type Stats } from "./model";
import { SaveIndicator } from "./SaveIndicator";

export type MoreAction = "duplicate" | "archive" | "restoreArchived" | "unpublish" | "discard" | "delete";

const BADGE_TONE: Record<ArticleStatus, "draft" | "scheduled" | "published" | "archived"> = {
  draft: "draft",
  scheduled: "scheduled",
  published: "published",
  archived: "archived",
};

export function TopBar({
  info,
  status,
  stats,
  pending,
  publishing,
  sidebarOpen,
  onBack,
  onSave,
  onPreview,
  onRevisions,
  onAutoLayout,
  onPublish,
  onUpdate,
  onToggleSidebar,
  onMore,
}: {
  info: ArticleInfo;
  status: SaveStatus;
  stats: Stats;
  pending: boolean;
  publishing: boolean;
  sidebarOpen: boolean;
  onBack: (e: MouseEvent<HTMLAnchorElement>) => void;
  onSave: () => void;
  onPreview: () => void;
  onRevisions: () => void;
  onAutoLayout: () => void;
  onPublish: () => void;
  onUpdate: () => void;
  onToggleSidebar: () => void;
  onMore: (action: MoreAction) => void;
}) {
  const mac = useIsMac();
  const committed = isCommitted(info.status);
  const blocked = status.kind === "conflict";

  return (
    <div className="flex h-14 items-center gap-2 px-2 sm:gap-3 sm:px-4">
      <Link
        href="/admin/articles"
        onClick={onBack}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 px-2 font-sans text-sm text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Icon name="arrowLeft" />
        <span className="hidden sm:inline">Articles</span>
      </Link>
      <span aria-hidden className="hidden h-5 w-px bg-rule-soft sm:block" />

      <div className="flex min-w-0 items-center gap-2">
        <Badge tone={BADGE_TONE[info.status]}>{STATUS_LABELS[info.status]}</Badge>
        {info.status === "scheduled" && info.publishedAt ? (
          <time dateTime={info.publishedAt} suppressHydrationWarning className="meta hidden normal-case xl:inline">
            {formatDateTime(info.publishedAt)}
          </time>
        ) : null}
        {committed && pending ? (
          <Badge tone="warning" className="max-md:hidden">
            Unpublished changes
          </Badge>
        ) : null}
        <SaveIndicator status={status} compact />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <span className="meta mr-2 hidden tabular normal-case xl:inline" aria-label={`${stats.words} words, ${stats.minutes} minute read`}>
          {numberFormat.format(stats.words)} words · {stats.minutes} min read
        </span>
        <Button variant="ghost" size="sm" className="max-md:hidden" onClick={onAutoLayout} title="Lay the piece out like the rest of the magazine">
          <Icon name="layout" />
          <span className="hidden lg:inline">Auto layout</span>
        </Button>
        <Button variant="ghost" size="sm" className="max-md:hidden" onClick={onRevisions} title="Version history">
          <Icon name="history" />
          <span className="hidden lg:inline">History</span>
        </Button>
        <Button variant="ghost" size="sm" className="max-md:hidden" onClick={onPreview} title="Save and open a preview in a new tab">
          <Icon name="eye" />
          <span className="hidden lg:inline">Preview</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="max-sm:hidden"
          onClick={onSave}
          disabled={blocked}
          title={`Save now and keep a version (${shortcutLabel("Mod-s", mac)})`}
        >
          Save
        </Button>

        <MenuButton label="More actions" className={buttonClass("ghost", "sm", "w-8 px-0!")} button={<Icon name="more" />}>
          <div className="md:hidden">
            <MenuItem icon={<Icon name="layout" size={14} />} onSelect={onAutoLayout}>
              Auto layout
            </MenuItem>
            <MenuItem icon={<Icon name="eye" size={14} />} onSelect={onPreview}>
              Preview
            </MenuItem>
            <MenuItem icon={<Icon name="history" size={14} />} onSelect={onRevisions}>
              History
            </MenuItem>
            <div className="sm:hidden">
              <MenuItem icon={<Icon name="save" size={14} />} onSelect={onSave} disabled={blocked}>
                Save now
              </MenuItem>
            </div>
            <MenuSeparator />
          </div>
          {info.status === "published" ? (
            <MenuLink href={`/articles/${info.liveSlug}`} icon={<Icon name="external" size={14} />}>
              View live article
            </MenuLink>
          ) : null}
          <MenuItem icon={<Icon name="plus" size={14} />} onSelect={() => onMore("duplicate")}>
            Duplicate
          </MenuItem>
          {committed && info.hasPendingChanges ? (
            <MenuItem onSelect={() => onMore("discard")} danger>
              Discard unpublished changes
            </MenuItem>
          ) : null}
          {committed ? (
            <MenuItem onSelect={() => onMore("unpublish")} danger>
              {info.status === "scheduled" ? "Unschedule" : "Unpublish"}
            </MenuItem>
          ) : null}
          {info.status === "archived" ? (
            <MenuItem onSelect={() => onMore("restoreArchived")}>Restore from archive</MenuItem>
          ) : (
            <MenuItem onSelect={() => onMore("archive")} danger>
              Archive
            </MenuItem>
          )}
          <MenuSeparator />
          <MenuItem icon={<Icon name="trash" size={14} />} onSelect={() => onMore("delete")} danger>
            Delete article
          </MenuItem>
        </MenuButton>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Article settings"
          aria-pressed={sidebarOpen}
          title="Article settings"
          className={cx(buttonClass("ghost", "sm", "w-8 px-0!"), sidebarOpen && "lg:bg-paper-2")}
        >
          <Icon name="sidebar" />
        </button>

        {committed ? (
          <div className="flex">
            <Button
              variant="primary"
              size="sm"
              onClick={onUpdate}
              disabled={!pending || blocked}
              loading={publishing}
              title={pending ? "Make your changes live" : "No unpublished changes"}
            >
              Update
            </Button>
            <Button variant="primary" size="sm" className="w-8 border-l-paper/30 px-0!" onClick={onPublish} aria-label="Publishing options">
              <Icon name="chevronDown" size={14} />
            </Button>
          </div>
        ) : (
          <Button variant="primary" size="sm" onClick={onPublish} disabled={blocked}>
            Publish
          </Button>
        )}
      </div>
    </div>
  );
}
