import { Fragment } from "react";
import { articleUrl } from "@/lib/legalSources";

export function LegalText({ text }: { text: string }) {
  const pattern = /Art\.\s*\d+\s*[a-z]*(?:\s*[––-]\s*\d+\s*[a-z]*|\s*(?:und|,|bis)\s*\d+\s*[a-z]*)*(?:\s+Abs\.\s*\d+[a-z]*(?:\s*(?:und|,|bis)\s*\d+)*|\s+lit\.\s*[a-z]|\s+ff\.|\s+Anhang\s+I)*\s+(?:FZA|AIG|VZAE|VFP|AsylG|EntsG|EntsV|AVG|AVV|DBG|DSG)\b/g;
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    parts.push(<Fragment key={`text-${index}`}>{text.slice(offset, index)}</Fragment>);
    parts.push(<a key={index} href={articleUrl(match[0])} target="_blank" rel="noopener noreferrer" className="underline decoration-primary/40 underline-offset-2 hover:text-primary">{match[0]}</a>);
    offset = index + match[0].length;
  }
  parts.push(<Fragment key="end">{text.slice(offset)}</Fragment>);
  return <>{parts}</>;
}