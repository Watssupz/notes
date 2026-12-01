import React from "react";
import {
  HIGHLIGHT_KINDS,
  parseGrammarText,
  type HighlightKind,
  type ParseGrammarOptions,
} from "@/lib/grammar-text";

type SurfaceTone = "default" | "teal";

const PILL_KINDS: ReadonlySet<HighlightKind> = new Set(["sig", "err", "ok"]);

const HIGHLIGHT_STYLES: Record<SurfaceTone, Record<HighlightKind, string>> = {
  default: {
    sig: "inline rounded-sm py-0.5 font-semibold bg-amber-500/20 text-amber-950 ring-1 ring-inset ring-amber-600/30 dark:bg-amber-400/20 dark:text-amber-200 dark:ring-amber-400/35",
    aux: "font-semibold text-sky-800 underline decoration-sky-600/45 decoration-dotted underline-offset-[3px] dark:text-sky-300 dark:decoration-sky-400/50",
    verb: "font-semibold text-emerald-800 dark:text-emerald-300",
    rule: "font-semibold text-violet-800 dark:text-violet-300",
    err: "inline rounded-sm py-0.5 font-semibold bg-rose-500/15 text-rose-900 line-through decoration-rose-600 decoration-2 ring-1 ring-inset ring-rose-600/30 dark:bg-rose-500/25 dark:text-rose-200 dark:decoration-rose-400 dark:ring-rose-400/35",
    ok: "inline rounded-sm py-0.5 font-semibold bg-emerald-500/15 text-emerald-950 underline decoration-emerald-700 decoration-2 underline-offset-2 ring-1 ring-inset ring-emerald-600/30 dark:bg-emerald-400/20 dark:text-emerald-200 dark:decoration-emerald-400 dark:ring-emerald-400/35",
    em: "font-semibold text-[#0b4f51] dark:text-teal-200",
  },
  teal: {
    sig: "inline rounded-sm py-0.5 font-semibold bg-amber-300/25 text-amber-100 ring-1 ring-inset ring-amber-300/45",
    aux: "font-semibold text-sky-200 underline decoration-sky-300/55 decoration-dotted underline-offset-[3px]",
    verb: "font-semibold text-emerald-200",
    rule: "font-semibold text-violet-200",
    err: "inline rounded-sm py-0.5 font-semibold bg-rose-400/25 text-rose-100 line-through decoration-rose-200 decoration-2 ring-1 ring-inset ring-rose-300/45",
    ok: "inline rounded-sm py-0.5 font-semibold bg-emerald-300/25 text-emerald-100 underline decoration-emerald-200 decoration-2 underline-offset-2 ring-1 ring-inset ring-emerald-300/45",
    em: "font-semibold text-white underline decoration-teal-300/60 underline-offset-[3px]",
  },
};

// Compile-time & runtime guard so HIGHLIGHT_KINDS and HIGHLIGHT_STYLES never drift out of sync
void HIGHLIGHT_KINDS;

function getTokenClassName(
  kind: HighlightKind,
  surface: SurfaceTone,
  attachedLeft: boolean,
  attachedRight: boolean,
): string {
  const base = HIGHLIGHT_STYLES[surface][kind];
  if (!PILL_KINDS.has(kind)) return base;
  const padLeft = attachedLeft ? "pl-0" : "pl-1";
  const padRight = attachedRight ? "pr-0" : "pr-1";
  return `${base} ${padLeft} ${padRight}`;
}

function renderGrammarText(
  value: React.ReactNode,
  surface: SurfaceTone = "default",
  options?: ParseGrammarOptions,
): React.ReactNode {
  if (typeof value !== "string") return value;
  if (
    !value.includes("[[") &&
    !value.includes("<<") &&
    !value.includes("«") &&
    !value.includes("\\")
  ) {
    return value;
  }

  const segments = parseGrammarText(value, options);
  if (segments.length === 1 && segments[0].type === "text") {
    return segments[0].text;
  }

  return segments.map((seg, idx) => {
    if (seg.type === "text") {
      return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
    }
    return (
      <span
        key={idx}
        data-grammar-kind={seg.kind}
        className={getTokenClassName(
          seg.kind,
          surface,
          seg.attachedLeft,
          seg.attachedRight,
        )}
      >
        {seg.text}
      </span>
    );
  });
}

/**
 * Shared inline component for rendering semantic grammar highlights in Markdown prose
 * or custom JSX outside grammar-sheet components.
 */
export function GrammarText({
  text,
  children,
  surface = "default",
  legacyMarkers = true,
}: {
  text?: React.ReactNode;
  children?: React.ReactNode;
  surface?: SurfaceTone;
  legacyMarkers?: boolean;
}) {
  const content = text ?? children;
  return <>{renderGrammarText(content, surface, { legacyMarkers })}</>;
}

export type DialogueTurn = {
  speaker: string;
  text: React.ReactNode;
  translation?: React.ReactNode;
};

function DialogueTurnsList({
  turns,
  compact = false,
}: {
  turns: DialogueTurn[];
  compact?: boolean;
}) {
  return (
    <div className={compact ? "space-y-2" : "space-y-2.5"}>
      {turns.map((turn, idx) => (
        <div
          key={idx}
          className="rounded-r-lg border-l-[3px] border-[#d99b38] bg-[#faefd9] px-3.5 py-2.5 dark:border-amber-400 dark:bg-amber-500/10"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex min-h-5 min-w-5 max-w-[9rem] shrink-0 items-center justify-center rounded-md bg-[#084445] px-1.5 py-0.5 text-center text-[11px] leading-tight font-bold break-words text-white dark:bg-teal-700">
              {turn.speaker}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p
                lang="en"
                className="text-sm leading-snug font-normal text-[#182222] dark:text-fd-foreground"
              >
                {renderGrammarText(turn.text)}
              </p>
              {turn.translation ? (
                <p
                  lang="vi"
                  className="text-xs leading-relaxed font-normal text-[#52605f] dark:text-fd-muted-foreground sm:text-sm"
                >
                  {renderGrammarText(turn.translation)}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DialogueBlock({
  title,
  turns,
  explanation,
}: {
  title?: React.ReactNode;
  turns: DialogueTurn[];
  explanation?: React.ReactNode;
}) {
  return (
    <div className="not-prose my-4 rounded-xl border border-[#ece7da] bg-white p-4 sm:p-5 dark:border-fd-border dark:bg-fd-card">
      {title ? (
        <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#0b4f51] dark:text-teal-300">
          {renderGrammarText(title)}
        </div>
      ) : null}
      <DialogueTurnsList turns={turns} />
      {explanation ? (
        <p className="mt-3 border-l-2 border-[#7fc4be] pl-3 text-sm leading-relaxed text-[#52605f] text-pretty dark:border-teal-400/70 dark:text-fd-muted-foreground">
          {renderGrammarText(explanation)}
        </p>
      ) : null}
    </div>
  );
}

export type TheoryHeroProps = {
  level?: string;
  summary: React.ReactNode;
  formula: React.ReactNode;
  subFormula?: React.ReactNode;
  centerExample: React.ReactNode;
  centerNote?: React.ReactNode;
  highlights?: React.ReactNode[];
};

export function TheoryHero({
  level,
  summary,
  formula,
  subFormula,
  centerExample,
  centerNote = "Mốc nhanh để nhận ra cấu trúc",
  highlights = [],
}: TheoryHeroProps) {
  return (
    <div className="@container not-prose my-6 space-y-4">
      {/* Hàng trên: Tóm tắt nhanh (trái) + Công thức chính (phải) */}
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#ece7da] bg-[#fcfaf4] p-5 dark:border-fd-border dark:bg-fd-card @2xl:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#52605f] dark:text-fd-muted-foreground">
                Tóm tắt nhanh
              </span>
              {level ? (
                <span className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-lg bg-[#084445] px-2.5 text-xs font-semibold text-white dark:bg-teal-700">
                  {level}
                </span>
              ) : null}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#182222] text-pretty dark:text-fd-foreground">
              {renderGrammarText(summary)}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-2xl bg-[#084445] p-5 text-white dark:bg-[#0b4f51] @2xl:col-span-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#cde6e5]">
            Công thức chính
          </span>
          <div className="mt-2 text-lg leading-snug font-medium tracking-tight text-balance sm:text-xl">
            {renderGrammarText(formula, "teal")}
          </div>
          {subFormula ? (
            <div className="mt-1.5 text-xs leading-relaxed text-[#cde6e5]">
              {renderGrammarText(subFormula, "teal")}
            </div>
          ) : null}
        </div>
      </div>

      {/* Hàng giữa: Ví dụ trung tâm */}
      <div className="flex flex-col gap-2 rounded-r-xl border-l-[3px] border-[#d99b38] bg-[#faefd9] px-4 py-4 dark:border-amber-400 dark:bg-amber-500/10 @xl:flex-row @xl:items-center @xl:gap-5 @xl:px-5">
        <div className="shrink-0 @xl:border-r @xl:border-[#ddd2ba] @xl:pr-5 dark:@xl:border-amber-400/25">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-amber-200/90">
            Ví dụ trung tâm
          </div>
          <div className="mt-0.5 text-xs text-[#647271] dark:text-fd-muted-foreground">
            {renderGrammarText(centerNote)}
          </div>
        </div>
        <div
          lang="en"
          className="text-base leading-snug font-medium text-[#182222] @xl:text-lg dark:text-amber-50"
        >
          {renderGrammarText(centerExample)}
        </div>
      </div>

      {/* Hàng dưới: Dải tóm tắt nhanh */}
      {highlights.length > 0 ? (
        <div
          className={`grid grid-cols-1 gap-3 ${
            highlights.length === 2 || highlights.length === 4
              ? "@xl:grid-cols-2"
              : highlights.length >= 3
                ? "@3xl:grid-cols-3"
                : ""
          }`}
        >
          {highlights.map((item, idx) => (
            <div
              key={idx}
              className="border-t-2 border-[#7fc4be] pt-2.5 text-sm font-normal text-[#182222] dark:border-teal-500/60 dark:text-fd-foreground"
            >
              {renderGrammarText(item)}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export type FunctionItem = {
  title: React.ReactNode;
  description: React.ReactNode;
  /** Optional when `dialogue` is provided; both render if both are non-empty. */
  examples?: React.ReactNode[];
  dialogue?: DialogueTurn[];
};

export function FunctionGrid({
  subtitle,
  items,
  remember,
}: {
  subtitle?: React.ReactNode;
  items: FunctionItem[];
  remember?: React.ReactNode;
}) {
  return (
    <div className="@container not-prose my-5 space-y-4">
      {subtitle ? (
        <p className="text-sm text-[#52605f] text-pretty dark:text-fd-muted-foreground">
          {renderGrammarText(subtitle)}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        {items.map((fn, idx) => {
          const exampleList = fn.examples ?? [];
          const hasDialogue = Boolean(fn.dialogue && fn.dialogue.length > 0);

          return (
            <article
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-[#ece7da] bg-white p-4 sm:p-5 dark:border-fd-border dark:bg-fd-card"
            >
              <div>
                <h3 className="text-base font-semibold text-[#0b4f51] text-balance dark:text-teal-300">
                  {renderGrammarText(fn.title)}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#52605f] text-pretty dark:text-fd-muted-foreground">
                  {renderGrammarText(fn.description)}
                </p>
              </div>
              <div className="mt-3.5 space-y-2.5">
                {exampleList.length > 0 ? (
                  <div className="grid gap-1.5 rounded-r-lg border-l-[3px] border-[#d99b38] bg-[#faefd9] px-3.5 py-2.5 text-sm font-normal text-[#182222] dark:border-amber-400 dark:bg-amber-500/10 dark:text-fd-foreground">
                    {exampleList.map((ex, i) => (
                      <div key={i} lang="en">
                        {renderGrammarText(ex)}
                      </div>
                    ))}
                  </div>
                ) : null}
                {hasDialogue ? (
                  <DialogueTurnsList turns={fn.dialogue!} compact />
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {remember ? (
        <div className="flex flex-col gap-1.5 rounded-xl bg-[#084445] px-4 py-3.5 text-sm text-white @xl:flex-row @xl:items-center @xl:gap-4 @xl:px-5 dark:bg-[#0b4f51]">
          <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-[#cde6e5]">
            Ghi nhớ
          </span>
          <span
            className="hidden h-4 w-px bg-white/25 @xl:block"
            aria-hidden="true"
          />
          <span className="leading-relaxed text-pretty">
            {renderGrammarText(remember, "teal")}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export type StructureFormItem = {
  label: React.ReactNode;
  lines: React.ReactNode[];
  /** Single example fallback when `examples` array is omitted. */
  example?: React.ReactNode;
  /** Takes precedence over `example` when non-empty to prevent duplicate rendering. */
  examples?: React.ReactNode[];
  /** Independent dialogue block; renders alongside `examples` if both are supplied. */
  dialogue?: DialogueTurn[];
};

export type StructureStepItem = {
  title: React.ReactNode;
  description: React.ReactNode;
  example: React.ReactNode;
};

export function StructureSplit({
  formula,
  formsTitle = "Các dạng thường gặp",
  stepsTitle = "Cách phân tích",
  forms,
  steps,
}: {
  formula?: React.ReactNode;
  formsTitle?: React.ReactNode;
  stepsTitle?: React.ReactNode;
  forms: StructureFormItem[];
  steps: StructureStepItem[];
}) {
  return (
    <div className="@container not-prose my-5 space-y-5">
      {formula ? (
        <div className="rounded-2xl bg-[#084445] px-5 py-4 text-white sm:px-6 dark:bg-[#0b4f51]">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#cde6e5]">
            Công thức chính
          </div>
          <div className="mt-1 text-lg leading-snug font-medium tracking-tight sm:text-xl">
            {renderGrammarText(formula, "teal")}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 @3xl:grid-cols-2">
        {/* Cột trái: Các dạng thường gặp */}
        <div>
          <div className="border-l-2 border-[#7fc4be] pl-3 dark:border-teal-400">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-fd-muted-foreground">
              Các dạng
            </div>
            <h3 className="text-base font-semibold text-[#182222] dark:text-fd-foreground">
              {renderGrammarText(formsTitle)}
            </h3>
          </div>

          <div className="mt-3 grid gap-3">
            {forms.map((form, idx) => {
              const exampleList =
                form.examples && form.examples.length > 0
                  ? form.examples
                  : form.example
                    ? [form.example]
                    : [];
              const hasDialogue = Boolean(
                form.dialogue && form.dialogue.length > 0,
              );

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-[#ece7da] bg-white p-4 sm:p-5 dark:border-fd-border dark:bg-fd-card"
                >
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-fd-muted-foreground">
                    {renderGrammarText(form.label)}
                  </div>
                  <div className="mt-1.5 grid gap-1 text-sm font-normal text-[#182222] dark:text-fd-foreground">
                    {form.lines.map((line, i) => (
                      <div key={i}>{renderGrammarText(line)}</div>
                    ))}
                  </div>
                  {exampleList.length > 0 || hasDialogue ? (
                    <div className="mt-3 space-y-2.5">
                      {exampleList.length > 0 ? (
                        <div className="grid gap-1 rounded-r-lg border-l-[3px] border-[#d99b38] bg-[#faefd9] px-3.5 py-2 text-sm font-normal text-[#182222] dark:border-amber-400 dark:bg-amber-500/10 dark:text-fd-foreground">
                          {exampleList.map((ex, i) => (
                            <div key={i} lang="en">
                              {renderGrammarText(ex)}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {hasDialogue ? (
                        <DialogueTurnsList turns={form.dialogue!} compact />
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Cột phải: Các bước phân tích 01 - 02 - 03 */}
        <div>
          <div className="border-l-2 border-[#7fc4be] pl-3 dark:border-teal-400">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-fd-muted-foreground">
              Các bước
            </div>
            <h3 className="text-base font-semibold text-[#182222] dark:text-fd-foreground">
              {renderGrammarText(stepsTitle)}
            </h3>
          </div>

          <div className="mt-3 grid gap-3 border-l border-[#ddd6c5] pl-4 dark:border-fd-border">
            {steps.map((step, idx) => {
              const stepNum = String(idx + 1).padStart(2, "0");
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-[#ece7da] bg-white p-4 sm:p-5 dark:border-fd-border dark:bg-fd-card"
                >
                  <div className="text-xs font-semibold text-[#0b4f51] dark:text-teal-300">
                    Bước {stepNum}
                  </div>
                  <h4 className="mt-1 text-base font-semibold text-[#182222] text-balance dark:text-fd-foreground">
                    {renderGrammarText(step.title)}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-[#52605f] text-pretty dark:text-fd-muted-foreground">
                    {renderGrammarText(step.description)}
                  </p>
                  <div className="mt-3 rounded-r-lg border-l-[3px] border-[#d99b38] bg-[#faefd9] px-3.5 py-2 text-sm font-normal text-[#182222] dark:border-amber-400 dark:bg-amber-500/10 dark:text-fd-foreground">
                    {renderGrammarText(step.example)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export type ExplainedExampleItem = {
  tag: React.ReactNode;
  sentence?: React.ReactNode;
  translation?: React.ReactNode;
  dialogue?: DialogueTurn[];
  explanation: React.ReactNode;
};

export function ExplainedExamples({
  bannerText = "Đọc các ví dụ tiêu biểu kèm dịch nghĩa và giải thích ngắn gọn.",
  items,
}: {
  bannerText?: React.ReactNode;
  items: ExplainedExampleItem[];
}) {
  return (
    <div className="@container not-prose my-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#e6f2f1] px-4 py-2.5 dark:bg-teal-500/10">
        <span className="text-sm font-medium text-[#182222] dark:text-fd-foreground">
          {renderGrammarText(bannerText)}
        </span>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`${HIGHLIGHT_STYLES.default.sig} px-1`}>
            Dấu hiệu
          </span>
          <span className={HIGHLIGHT_STYLES.default.aux}>Trợ động từ</span>
          <span className={HIGHLIGHT_STYLES.default.verb}>Động từ</span>
          <span className={HIGHLIGHT_STYLES.default.rule}>Quy tắc</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        {items.map((item, idx) => {
          const hasDialogue = Boolean(item.dialogue && item.dialogue.length > 0);

          return (
            <article
              key={idx}
              className="flex flex-col rounded-xl border border-[#ece7da] bg-white p-4 sm:p-5 dark:border-fd-border dark:bg-fd-card"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-fd-muted-foreground">
                {renderGrammarText(item.tag)}
              </span>

              {item.sentence ? (
                <div className="mt-2.5 rounded-r-lg border-l-[3px] border-[#d99b38] bg-[#faefd9] px-3.5 py-2.5 dark:border-amber-400 dark:bg-amber-500/10">
                  <p
                    lang="en"
                    className="text-sm font-normal text-[#182222] dark:text-fd-foreground"
                  >
                    {renderGrammarText(item.sentence)}
                  </p>
                </div>
              ) : null}

              {item.translation ? (
                <p
                  lang="vi"
                  className="mt-2 text-sm font-normal text-[#182222] dark:text-fd-foreground"
                >
                  {renderGrammarText(item.translation)}
                </p>
              ) : null}

              {hasDialogue ? (
                <div className="mt-2.5">
                  <DialogueTurnsList turns={item.dialogue!} compact />
                </div>
              ) : null}

              <p className="mt-2.5 border-l-2 border-[#7fc4be] pl-3 text-sm leading-relaxed text-[#52605f] text-pretty dark:border-teal-400/70 dark:text-fd-muted-foreground">
                {renderGrammarText(item.explanation)}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export type SubjectRefItem = {
  subject: React.ReactNode;
  note: React.ReactNode;
  /** Single example fallback when `examples` array is omitted. */
  example?: React.ReactNode;
  /** Takes precedence over `example` when non-empty to prevent duplicate rendering. */
  examples?: React.ReactNode[];
  /** Independent dialogue block; renders alongside `examples` if both are supplied. */
  dialogue?: DialogueTurn[];
};

export function SubjectReference({
  label = "Bảng tra",
  title = "Chia động từ theo nhóm chủ ngữ",
  items,
}: {
  label?: React.ReactNode;
  title?: React.ReactNode;
  items: SubjectRefItem[];
}) {
  return (
    <div className="@container not-prose my-5 space-y-3">
      <div className="border-l-2 border-[#7fc4be] pl-3 dark:border-teal-400">
        <div className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-fd-muted-foreground">
          {renderGrammarText(label)}
        </div>
        <h3 className="text-base font-semibold text-[#182222] dark:text-fd-foreground">
          {renderGrammarText(title)}
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        {items.map((item, idx) => {
          const exampleList =
            item.examples && item.examples.length > 0
              ? item.examples
              : item.example
                ? [item.example]
                : [];
          const hasDialogue = Boolean(item.dialogue && item.dialogue.length > 0);

          return (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-[#ece7da] bg-white p-4 sm:p-5 dark:border-fd-border dark:bg-fd-card"
            >
              <div>
                <div className="text-base font-semibold text-[#182222] dark:text-fd-foreground">
                  {renderGrammarText(item.subject)}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-[#52605f] text-pretty dark:text-fd-muted-foreground">
                  {renderGrammarText(item.note)}
                </p>
              </div>
              {exampleList.length > 0 || hasDialogue ? (
                <div className="mt-3 space-y-2.5">
                  {exampleList.length > 0 ? (
                    <div className="grid gap-1 rounded-r-lg border-l-[3px] border-[#d99b38] bg-[#faefd9] px-3.5 py-2 text-sm font-normal text-[#182222] dark:border-amber-400 dark:bg-amber-500/10 dark:text-fd-foreground">
                      {exampleList.map((ex, i) => (
                        <div key={i} lang="en">
                          {renderGrammarText(ex)}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {hasDialogue ? (
                    <DialogueTurnsList turns={item.dialogue!} compact />
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type CorrectionType = "grammar-error" | "context" | "usage-note";

export type MistakeItem = {
  /** Defaults to `"grammar-error"` for backward compatibility. */
  type?: CorrectionType;
  wrongLabel?: string;
  rightLabel?: string;
  wrong: React.ReactNode;
  right: React.ReactNode;
  reason: React.ReactNode;
};

const CORRECTION_VARIANTS: Record<
  CorrectionType,
  {
    defaultWrongLabel: string;
    defaultRightLabel: string;
    wrongBoxClass: string;
    wrongLabelClass: string;
    rightBoxClass: string;
    rightLabelClass: string;
    rightTextClass: string;
  }
> = {
  "grammar-error": {
    defaultWrongLabel: "Câu sai",
    defaultRightLabel: "Câu đúng",
    wrongBoxClass: "bg-[#fdecef] dark:bg-rose-500/10",
    wrongLabelClass: "text-[#9f1239] dark:text-rose-400",
    rightBoxClass: "bg-[#e6f4f1] dark:bg-emerald-500/10",
    rightLabelClass: "text-[#065f46] dark:text-emerald-400",
    rightTextClass: "text-[#084445] dark:text-emerald-200",
  },
  context: {
    defaultWrongLabel: "Đúng ngữ pháp",
    defaultRightLabel: "Phù hợp hơn với ngữ cảnh",
    wrongBoxClass: "bg-[#f6f3eb] dark:bg-amber-500/10",
    wrongLabelClass: "text-[#78531b] dark:text-amber-300",
    rightBoxClass: "bg-[#e6f4f1] dark:bg-emerald-500/10",
    rightLabelClass: "text-[#065f46] dark:text-emerald-400",
    rightTextClass: "text-[#084445] dark:text-emerald-200",
  },
  "usage-note": {
    defaultWrongLabel: "Cách dùng / lưu ý",
    defaultRightLabel: "Cách diễn đạt phổ biến hơn",
    wrongBoxClass: "bg-[#f3f4f6] dark:bg-slate-500/15",
    wrongLabelClass: "text-[#475569] dark:text-slate-300",
    rightBoxClass: "bg-[#e6f2f1] dark:bg-teal-500/10",
    rightLabelClass: "text-[#0b4f51] dark:text-teal-300",
    rightTextClass: "text-[#084445] dark:text-teal-100",
  },
};

export function MistakeCorrection({
  label = "Tự sửa",
  title = "Lỗi thường gặp & lưu ý ngữ cảnh",
  items,
}: {
  label?: React.ReactNode;
  title?: React.ReactNode;
  items: MistakeItem[];
}) {
  return (
    <div className="@container not-prose my-6 space-y-3">
      <div className="border-l-2 border-[#7fc4be] pl-3 dark:border-teal-400">
        <div className="text-xs font-semibold uppercase tracking-wide text-[#52605f] dark:text-fd-muted-foreground">
          {renderGrammarText(label)}
        </div>
        <h3 className="text-base font-semibold text-[#182222] dark:text-fd-foreground">
          {renderGrammarText(title)}
        </h3>
      </div>

      <div className="grid gap-3">
        {items.map((m, idx) => {
          const variant = CORRECTION_VARIANTS[m.type ?? "grammar-error"];
          const leftLabel = m.wrongLabel ?? variant.defaultWrongLabel;
          const rightLabel = m.rightLabel ?? variant.defaultRightLabel;

          return (
            <div
              key={idx}
              data-correction-type={m.type ?? "grammar-error"}
              className="grid grid-cols-1 items-center gap-3 rounded-xl border border-[#ece7da] bg-white p-4 @3xl:grid-cols-12 dark:border-fd-border dark:bg-fd-card"
            >
              <div
                className={`rounded-lg p-3 @3xl:col-span-4 ${variant.wrongBoxClass}`}
              >
                <div
                  className={`text-xs font-semibold uppercase tracking-wide ${variant.wrongLabelClass}`}
                >
                  {leftLabel}
                </div>
                <div
                  lang="en"
                  className="mt-1 text-sm font-normal text-[#182222] dark:text-fd-foreground"
                >
                  {renderGrammarText(m.wrong)}
                </div>
              </div>

              <div
                className={`rounded-lg p-3 @3xl:col-span-4 ${variant.rightBoxClass}`}
              >
                <div
                  className={`text-xs font-semibold uppercase tracking-wide ${variant.rightLabelClass}`}
                >
                  {rightLabel}
                </div>
                <div
                  lang="en"
                  className={`mt-1 text-sm font-normal ${variant.rightTextClass}`}
                >
                  {renderGrammarText(m.right)}
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#52605f] text-pretty @3xl:col-span-4 dark:text-fd-muted-foreground">
                {renderGrammarText(m.reason)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function KeyTakeaways({
  title = "Kiến thức cần ghi nhớ",
  subtitle = "Nắm chắc các nguyên tắc cốt lõi dưới đây để nhận diện đúng cấu trúc câu.",
  items,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  items: React.ReactNode[];
}) {
  return (
    <div className="@container not-prose my-6 grid grid-cols-1 gap-4 rounded-2xl bg-[#084445] p-5 text-white sm:p-6 @3xl:grid-cols-12 dark:bg-[#0b4f51]">
      <div className="@3xl:col-span-4">
        <div className="text-base font-semibold text-balance">
          {renderGrammarText(title, "teal")}
        </div>
        {subtitle ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[#cde6e5] text-pretty">
            {renderGrammarText(subtitle, "teal")}
          </p>
        ) : null}
      </div>

      <ul className="grid gap-2.5 border-t border-white/15 pt-3.5 text-sm leading-relaxed @3xl:col-span-8 @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-6">
        {items.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-pretty">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#7fc4be]" />
            <span>{renderGrammarText(item, "teal")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
