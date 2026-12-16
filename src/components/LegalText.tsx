import { Fragment, type ReactNode } from "react";
import { articleUrl } from "@/lib/legalSources";
import { TERMS } from "@/lib/glossary";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function Term({ word, text }: { word: string; text: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" onClick={(e) => e.stopPropagation()} className="cursor-help underline decoration-dotted decoration-muted-foreground underline-offset-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" aria-label={`${word}: Erklärung anzeigen`}>
          {word}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-sm leading-relaxed" side="top">{text}</PopoverContent>
    </Popover>
  );
}

/** Erklärt jeden Fachbegriff einmal pro Textstelle. */
function withTerms(text: string, used: Set<string>, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let k = 0;
  while (rest) {
    let best: { index: number; word: string; term: (typeof TERMS)[number] } | null = null;
    for (const term of TERMS) {
      if (used.has(term.pattern.source)) continue;
      const m = rest.match(term.pattern);
      if (m && m.index !== undefined && (!best || m.index < best.index)) best = { index: m.index, word: m[0], term };
    }
    if (!best) { out.push(<Fragment key={`${keyBase}-${k}`}>{rest}</Fragment>); break; }
    used.add(best.term.pattern.source);
    out.push(<Fragment key={`${keyBase}-${k++}`}>{rest.slice(0, best.index)}</Fragment>);
    out.push(<Term key={`${keyBase}-t${k++}`} word={best.word} text={best.term.text} />);
    rest = rest.slice(best.index + best.word.length);
  }
  return out;
}

export function LegalText({ text, terms = true }: { text: string; terms?: boolean }) {
  const pattern = /Art\.\s*\d+\s*[a-z]*(?:\s*[––-]\s*\d+\s*[a-z]*|\s*(?:und|,|bis)\s*\d+\s*[a-z]*)*(?:\s+Abs\.\s*\d+[a-z]*(?:\s*(?:und|,|bis)\s*\d+)*|\s+lit\.\s*[a-z]|\s+ff\.|\s+Anhang\s+I)*\s+(?:FZA|AIG|VZAE|VFP|AsylG|EntsG|EntsV|AVG|AVV|DBG|DSG)\b/g;
  const used = new Set<string>();
  const plain = (t: string, key: string) => (terms ? withTerms(t, used, key) : [<Fragment key={key}>{t}</Fragment>]);
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    parts.push(...plain(text.slice(offset, index), `text-${index}`));
    parts.push(<a key={index} href={articleUrl(match[0])} target="_blank" rel="noopener noreferrer" className="underline decoration-primary/40 underline-offset-2 hover:text-primary">{match[0]}</a>);
    offset = index + match[0].length;
  }
  parts.push(...plain(text.slice(offset), "end"));
  return <>{parts}</>;
}
