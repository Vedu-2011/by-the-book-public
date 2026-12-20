// A logic-check sentence (built in English by the engine) in the page's language; see lib/ui/testcase-es.ts.
import { Fragment } from "react";
import type { Lang } from "@/lib/ui/i18n";
import { logicText } from "@/lib/ui/testcase-es";

interface LogicLineProps {
  text: string;
  /** The page's language (client components read it from the URL, server ones from getLang()). */
  lang: Lang;
}

export function LogicLine({ text, lang }: LogicLineProps) {
  const line = logicText(text, lang);
  return <span lang={line.lang}>{line.text}</span>;
}

interface LogicLinesProps {
  lines: readonly string[];
  lang: Lang;
}

/** Several sentences in a row, separated by a space, each marked with its own language. */
export function LogicLines({ lines, lang }: LogicLinesProps) {
  return (
    <>
      {lines.map((text, i) => (
        <Fragment key={`${i}-${text}`}>
          {i > 0 && " "}
          <LogicLine text={text} lang={lang} />
        </Fragment>
      ))}
    </>
  );
}
