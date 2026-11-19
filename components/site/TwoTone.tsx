import type { ElementType } from "react";
import { splitHeading } from "@/lib/homepage/schema";

/**
 * A heading set in two tones: the first sentence in ink, anything after it
 * quieter ("Most read. What readers keep coming back to.").
 */
export function TwoTone({
  text,
  as: Tag = "h2",
  className,
  quietClassName = "text-muted",
  id,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  quietClassName?: string;
  id?: string;
}) {
  const [lead, rest] = splitHeading(text);
  return (
    <Tag id={id} className={className}>
      {lead}
      {rest ? (
        <>
          {" "}
          <span className={quietClassName}>{rest}</span>
        </>
      ) : null}
    </Tag>
  );
}
