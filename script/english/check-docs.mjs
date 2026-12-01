import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "@mdx-js/mdx";
import {
  HIGHLIGHT_KINDS,
  parseGrammarText,
  extractPlainGrammarText,
  auditGrammarText,
} from "../../lib/grammar-text.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "../..");
const docsRoot = path.resolve(projectRoot, "content/english-learn");

function walkMdx(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkMdx(fullPath));
    } else if (entry.name.endsWith(".mdx")) {
      out.push(fullPath);
    }
  }
  return out.sort();
}

function stripFencedCodeBlocks(text) {
  return text.replace(/^```[\s\S]*?^```/gm, "");
}

function stripInlineCode(text) {
  return text.replace(/`[^`\n]+`/g, "");
}

function runParserChecks() {
  const checks = [
    [
      "recognizes all 7 official highlight kinds including em",
      () => {
        assert.deepEqual(
          [...HIGHLIGHT_KINDS],
          ["sig", "aux", "verb", "rule", "err", "ok", "em"],
        );
        for (const kind of HIGHLIGHT_KINDS) {
          const segs = parseGrammarText(`[[${kind}:keyword]]`);
          assert.equal(segs.length, 1);
          assert.equal(segs[0].type, "token");
          assert.equal(segs[0].kind, kind);
          assert.equal(segs[0].text, "keyword");
        }
      },
    ],
    [
      "preserves contraction textContent and detects left attachment",
      () => {
        const input = "I[[aux:'ll]] [[verb:answer]] it.";
        assert.equal(extractPlainGrammarText(input), "I'll answer it.");
        const segs = parseGrammarText(input);
        assert.equal(segs[0].type, "text");
        assert.equal(segs[0].text, "I");
        assert.equal(segs[1].type, "token");
        assert.equal(segs[1].kind, "aux");
        assert.equal(segs[1].text, "'ll");
        assert.equal(segs[1].attachedLeft, true);
        assert.equal(segs[1].attachedRight, false);
      },
    ],
    [
      "handles multiple markers, adjacent markers, Unicode, quotes, and spaces",
      () => {
        const input =
          '[[sig:Hôm nay]] she [[aux:doesn\'t]][[verb:work]] — [[rule:ngoại lệ "đặc biệt"]].';
        assert.equal(
          extractPlainGrammarText(input),
          'Hôm nay she doesn\'twork — ngoại lệ "đặc biệt".',
        );
        const tokens = parseGrammarText(input).filter((s) => s.type === "token");
        assert.deepEqual(
          tokens.map((t) => t.kind),
          ["sig", "aux", "verb", "rule"],
        );
      },
    ],
    [
      "supports legacy <<...>> and «...» by default and preserves real quotes via escape or explicit-only",
      () => {
        const legacy = "Trạng từ «usually» và <<often>>.";
        const tokensDefault = parseGrammarText(legacy).filter(
          (s) => s.type === "token",
        );
        assert.equal(tokensDefault.length, 2);
        assert.equal(tokensDefault[0].kind, "em");
        assert.equal(tokensDefault[0].text, "usually");
        assert.equal(tokensDefault[1].kind, "em");
        assert.equal(tokensDefault[1].text, "often");

        const segsExplicit = parseGrammarText(legacy, { legacyMarkers: false });
        assert.equal(segsExplicit.length, 1);
        assert.equal(segsExplicit[0].type, "text");
        assert.equal(segsExplicit[0].text, legacy);

        const escaped = "Trích dẫn thật: \\«Xin chào\\» và \\<<100\\>> và \\[[raw]].";
        assert.equal(
          extractPlainGrammarText(escaped),
          "Trích dẫn thật: «Xin chào» và <<100>> và [[raw]].",
        );
        assert.equal(
          parseGrammarText(escaped).filter((s) => s.type === "token").length,
          0,
        );
        assert.equal(auditGrammarText(escaped).length, 0);
      },
    ],
    [
      "preserves text on unclosed, unknown-kind, empty, and nested markers and flags them in audit",
      () => {
        const unclosed = "She [[verb:goes home";
        assert.equal(extractPlainGrammarText(unclosed), unclosed);
        assert.equal(auditGrammarText(unclosed)[0]?.kind, "unclosed-marker");

        const unknown = "She [[foo:goes]] home";
        assert.equal(extractPlainGrammarText(unknown), unknown);
        assert.equal(auditGrammarText(unknown)[0]?.kind, "unknown-kind");

        const empty = "She [[verb:]] home";
        assert.equal(extractPlainGrammarText(empty), empty);
        assert.equal(auditGrammarText(empty)[0]?.kind, "empty-marker");

        const nested = "[[rule:a [[verb:b]]]]";
        assert.equal(extractPlainGrammarText(nested), "[[rule:a b]]");
        assert.equal(auditGrammarText(nested)[0]?.kind, "nested-marker");
      },
    ],
    [
      "keeps HTML-like content as plain text without injection",
      () => {
        const htmlLike = "[[em:<script>alert(1)</script>]] and <b>bold</b>";
        const segs = parseGrammarText(htmlLike);
        assert.equal(segs[0].type, "token");
        assert.equal(segs[0].text, "<script>alert(1)</script>");
        assert.equal(
          extractPlainGrammarText(htmlLike),
          "<script>alert(1)</script> and <b>bold</b>",
        );
      },
    ],
  ];

  const errors = [];
  for (const [name, fn] of checks) {
    try {
      fn();
    } catch (err) {
      errors.push(`parser check "${name}": ${err?.message ?? err}`);
    }
  }
  return { count: checks.length, errors };
}

async function main() {
  const errors = [];

  // 1. Validate shared grammar highlight parser contract
  const parserResult = runParserChecks();
  errors.push(...parserResult.errors);

  // 2. Validate all English Learn MDX pages
  const files = walkMdx(docsRoot);
  if (files.length === 0) {
    errors.push(`no .mdx files found under ${docsRoot}`);
  }

  let totalSvgs = 0;
  let totalSvgTexts = 0;

  for (const file of files) {
    const rel = path.relative(projectRoot, file).replace(/\\/g, "/");
    const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");

    // 2a. Frontmatter title
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!fmMatch) {
      errors.push(`${rel}: missing YAML frontmatter`);
      continue;
    }
    if (!/^title:\s*\S+/m.test(fmMatch[1])) {
      errors.push(`${rel}: frontmatter missing non-empty "title"`);
    }

    const body = raw.slice(fmMatch[0].length);

    // 2b. Compile MDX and verify no <_components.p> inside SVG <text>
    let compiled = "";
    try {
      compiled = String(await compile(body, { jsx: false }));
    } catch (err) {
      errors.push(`${rel}: MDX compilation failed — ${err?.message ?? err}`);
      continue;
    }

    const compiledTextCalls = compiled.match(/_jsx\("text"[\s\S]*?\}\)/g) ?? [];
    for (const tc of compiledTextCalls) {
      if (tc.includes("_components.p")) {
        errors.push(
          `${rel}: compiled SVG <text> contains <_components.p> (wrap label in {"..."} so browsers render it)`,
        );
      }
    }

    // 2c. Inspect inline SVGs
    const svgs = [...body.matchAll(/<svg\b[\s\S]*?<\/svg>/g)];
    const pageSvgIds = new Set();
    for (let i = 0; i < svgs.length; i++) {
      const svgCode = svgs[i][0];
      const svgLabel = `${rel} SVG #${i + 1}`;
      totalSvgs++;

      if (!/\bviewBox=/.test(svgCode)) {
        errors.push(`${svgLabel}: missing viewBox attribute`);
      }
      if (!/\brole="img"/.test(svgCode)) {
        errors.push(`${svgLabel}: missing role="img"`);
      }
      if (!/\baria-label=/.test(svgCode) && !/<title\b/.test(svgCode)) {
        errors.push(`${svgLabel}: missing accessible name (aria-label or <title>)`);
      }
      if (/<script\b|\bon[A-Z][a-zA-Z]*=|\bon[a-z]+=/.test(svgCode)) {
        errors.push(`${svgLabel}: inline <script> or event handlers are not allowed in SVG`);
      }

      for (const idMatch of svgCode.matchAll(/\bid="([^"]+)"/g)) {
        const id = idMatch[1];
        if (pageSvgIds.has(id)) {
          errors.push(`${svgLabel}: duplicate SVG id="${id}" on the same page`);
        }
        pageSvgIds.add(id);
      }

      const texts = [...svgCode.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)];
      for (const tm of texts) {
        totalSvgTexts++;
        const inner = tm[1].trim();
        if (!(inner.startsWith('{"') && inner.endsWith('"}'))) {
          errors.push(
            `${svgLabel}: <text> child must use JSX string expression {"..."} to prevent Prettier/MDX <p> breakage (found: ${inner.slice(0, 40)})`,
          );
        }
      }
    }

    // 2d. Grammar marker audit (outside fenced code blocks)
    const proseAndProps = stripFencedCodeBlocks(body);
    const markerIssues = auditGrammarText(proseAndProps);
    for (const issue of markerIssues) {
      errors.push(
        `${rel}: marker issue (${issue.kind}) near "${issue.snippet}"`,
      );
    }

    // 2e. Disallow mixed aux + verb / "+" inside [[aux:...]]
    const mixedAux =
      proseAndProps.match(/\[\[aux:[^\]]*(?:\bV[123]\b|V-ing|\+)[^\]]*\]\]/g) ??
      [];
    for (const token of mixedAux) {
      errors.push(
        `${rel}: split mixed aux token "${token}" so verb forms and "+" stay outside [[aux:...]]`,
      );
    }

    // 2f. CommonMark contraction bolding trap (e.g. I**'ll -> literal asterisks)
    const noCode = stripInlineCode(proseAndProps);
    const badBold = noCode.match(/[A-Za-z]\*\*['’][A-Za-z]+/g) ?? [];
    for (const sample of badBold) {
      errors.push(
        `${rel}: CommonMark contraction bolding "${sample}" renders literal "**" — bold the whole word instead (e.g. **I'll**)`,
      );
    }

    // 2g. Guard MistakeCorrection context / usage-note items against [[err:...]]
    const softMistakeBlocks =
      proseAndProps.match(
        /\{[^{}]*type:\s*"(?:context|usage-note)"[^{}]*\}/g,
      ) ?? [];
    for (const block of softMistakeBlocks) {
      if (block.includes("[[err:")) {
        errors.push(
          `${rel}: context/usage-note MistakeCorrection item must not use [[err:...]] strikethrough`,
        );
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[english:docs] FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[english:docs] ${files.length} pages; ${totalSvgs} SVGs (${totalSvgTexts} <text> labels); ${parserResult.count} parser checks validated`,
  );
}

main().catch((err) => {
  console.error("[english:docs] Unexpected error:", err);
  process.exit(1);
});
