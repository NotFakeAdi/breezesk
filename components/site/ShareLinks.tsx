import { CopyLinkButton, NativeShareButton } from "./client";

export function ShareLinks({ url, title, className = "" }: { url: string; title: string; className?: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "X", href: `https://x.com/intent/post?url=${u}&text=${t}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: "Email", href: `mailto:?subject=${t}&body=${u}` },
  ];
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 ${className}`}>
      <span className="meta">Share</span>
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          className="label hover:text-accent"
          {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {l.label}
        </a>
      ))}
      <CopyLinkButton url={url} />
      <NativeShareButton url={url} title={title} />
    </div>
  );
}
