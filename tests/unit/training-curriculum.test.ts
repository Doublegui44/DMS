import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "@formatjs/icu-messageformat-parser";
import en from "../../messages/training/en.json";
import fr from "../../messages/training/fr.json";
import { GLOSSARY, isGlossaryKey } from "@/modules/training/domain/glossary";
import { MISSIONS, TRACKS } from "@/modules/training/domain/tracks";
import { boundBy, referencedBindings } from "@/modules/training/domain/curriculum";
import { NAV } from "@/components/shell/nav";
import { ALL_RESOURCES } from "@/lib/rbac";
import { ROLE_KEYS } from "@/modules/admin/domain/role-matrix";

type Tree = { [k: string]: string | Tree };
const get = (t: Tree, key: string): string | undefined => {
  const v = key.split(".").reduce<string | Tree | undefined>((o, k) => (o && typeof o === "object" ? o[k] : undefined), t);
  return typeof v === "string" ? v : undefined;
};
function leaves(t: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(t)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(key, v);
    else for (const [kk, vv] of leaves(v, key)) out.set(kk, vv);
  }
  return out;
}
const tags = (s: string) => [...s.matchAll(/<([A-Za-z]\w*)>/g)].map((m) => m[1]).sort();
const args = (s: string) => [...new Set([...s.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => m[1]))].sort();

/** Every message key the training page, panel and quiz read. */
function expectedKeys(): string[] {
  const keys: string[] = [];
  for (const t of TRACKS) keys.push(`tracks.${t.key}.title`, `tracks.${t.key}.summary`);
  for (const m of MISSIONS) {
    keys.push(`missions.${m.key}.title`, `missions.${m.key}.story`);
    for (const s of m.steps) keys.push(`steps.${m.key}.${s.key}.title`, `steps.${m.key}.${s.key}.why`, `steps.${m.key}.${s.key}.do`);
    for (const q of m.quiz) keys.push(`quiz.${m.key}.${q.key}.question`, `quiz.${m.key}.${q.key}.explain`, ...q.options.map((o) => `quiz.${m.key}.${q.key}.${o}`));
  }
  for (const g of GLOSSARY) keys.push(`glossary.${g}.term`, `glossary.${g}.definition`);
  return keys;
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.tsx?$/.test(p)) out.push(p);
  }
  return out;
}

/** Whether `src/app` has a page for this path; `$x` segments need a dynamic folder (not a catch-all). */
function routeExists(path: string): boolean {
  const segments = path.split("?")[0].split("/").filter(Boolean);
  const walk = (dir: string, i: number): boolean => {
    const entries = readdirSync(dir).filter((e) => statSync(join(dir, e)).isDirectory());
    for (const e of entries.filter((e) => e.startsWith("("))) if (walk(join(dir, e), i)) return true;
    if (i === segments.length) return existsSync(join(dir, "page.tsx"));
    const seg = segments[i];
    const dynamic = entries.filter((e) => /^\[[^.]+\]$/.test(e));
    const exact = entries.filter((e) => e === seg);
    // A fixed segment ("customer") may also fill a dynamic folder ("[type]") when no folder has its name.
    const next = seg.startsWith("$") ? dynamic : exact.length ? exact : dynamic;
    return next.some((e) => walk(join(dir, e), i + 1));
  };
  return walk("src/app", 0);
}

describe("training curriculum (D-089)", () => {
  it("has unique keys and sound quizzes", () => {
    const missionKeys = MISSIONS.map((m) => m.key);
    expect(new Set(missionKeys).size).toBe(missionKeys.length);
    for (const m of MISSIONS) {
      expect(new Set(m.steps.map((s) => s.key)).size, m.key).toBe(m.steps.length);
      expect(m.quiz.length, m.key).toBeGreaterThanOrEqual(2);
      for (const q of m.quiz) expect(q.options, `${m.key}.${q.key}`).toContain(q.answer);
      if (m.inheritsFrom) expect(missionKeys.indexOf(m.inheritsFrom), m.key).toBeLessThan(missionKeys.indexOf(m.key));
      if (m.role) expect(ROLE_KEYS).toContain(m.role);
    }
  });

  it("has every text in English and French, with the same arguments and terms", () => {
    const enLeaves = leaves(en as Tree);
    const frLeaves = leaves(fr as Tree);
    const expected = expectedKeys();
    expect(expected.filter((k) => !get(en as Tree, k))).toEqual([]);
    expect([...enLeaves.keys()].filter((k) => !expected.includes(k))).toEqual([]);
    expect([...frLeaves.keys()].sort()).toEqual([...enLeaves.keys()].sort());
    const differ = [...enLeaves].filter(([k, v]) => {
      const f = frLeaves.get(k) ?? "";
      return !f.trim() || args(v).join() !== args(f).join() || tags(v).join() !== tags(f).join();
    });
    expect(differ.map(([k]) => k)).toEqual([]);
  });

  it("writes valid ICU messages whose tags are glossary terms (or <b>)", () => {
    for (const [file, tree] of [["en", en], ["fr", fr]] as const) {
      for (const [k, v] of leaves(tree as Tree)) {
        expect(() => parse(v), `${file}: ${k}`).not.toThrow();
        for (const tag of tags(v)) expect(tag === "b" || isGlossaryKey(tag), `${file}: ${k} <${tag}>`).toBe(true);
      }
    }
  });

  it("names glossary terms, menu items and permissions that exist", () => {
    const nav = NAV.flatMap((g) => g.items);
    for (const m of MISSIONS)
      for (const s of m.steps) {
        const where = `${m.key}.${s.key}`;
        for (const t of s.terms ?? []) expect(isGlossaryKey(t), `${where}: ${t}`).toBe(true);
        if (s.resource) expect(ALL_RESOURCES, where).toContain(s.resource);
        if (s.nav) {
          const items = nav.filter((i) => i.key === s.nav);
          expect(items.length, `${where}: nav ${s.nav}`).toBe(1);
          const path = s.href ?? (s.rule.kind === "visit" ? s.rule.path : "");
          expect(path.startsWith(items[0].href), `${where}: ${path} is not under ${items[0].href}`).toBe(true);
        }
      }
  });

  it("highlights elements the screens really have", () => {
    const files = sourceFiles("src").filter((f) => !f.includes("modules/training"));
    const text = files.map((f) => readFileSync(f, "utf8")).join("\n");
    // Template test ids (`job-${job.lineNo}-done`) as patterns, when they have a fixed part.
    const part = String.raw`\$\{[^{}\x60]*\}`;
    const templates = [...text.matchAll(new RegExp(String.raw`\x60((?:[\w-]|${part})*${part}(?:[\w-]|${part})*)\x60`, "g"))]
      .map((m) => m[1])
      .filter((t) => t.replace(new RegExp(part, "g"), "").replace(/-/g, "").length >= 3)
      .map((t) => new RegExp(`^${t.split(new RegExp(part)).map((p) => p.replace(/-/g, "\\-")).join("[\\w-]+")}$`));
    const missing: string[] = [];
    for (const m of MISSIONS)
      for (const s of m.steps)
        for (const target of s.targets ?? []) {
          const id = target.replace(/\$[A-Za-z]+/g, "X1"); // a binding stands for any value
          const literal = text.includes(`"${id}"`) || text.includes(`'${id}'`);
          if (!literal && !templates.some((re) => re.test(id))) missing.push(`${m.key}.${s.key}: ${id}`);
        }
    expect(missing).toEqual([]);
  });

  it("sends the trainee to screens that exist", () => {
    const missing: string[] = [];
    for (const m of MISSIONS)
      for (const s of m.steps) {
        const paths = [s.href, s.rule.kind === "visit" ? s.rule.path : undefined].filter((p): p is string => !!p);
        for (const p of paths) if (!routeExists(p)) missing.push(`${m.key}.${s.key}: ${p}`);
      }
    expect(missing).toEqual([]);
  });

  it("only refers to bindings an earlier step, the setup or the previous mission provides", () => {
    for (const m of MISSIONS) {
      if (m.setup || m.inheritsFrom) continue; // checked against the real setup in the integration test
      const known = new Set<string>();
      for (const s of m.steps) {
        for (const b of referencedBindings(s)) expect(known.has(b), `${m.key}.${s.key}: $${b}`).toBe(true);
        boundBy(s).forEach((b) => known.add(b));
      }
    }
  });

  it("gives every colleague step a job other than the mission's", () => {
    for (const m of MISSIONS)
      for (const s of m.steps)
        if (s.colleague) {
          expect(ROLE_KEYS, `${m.key}.${s.key}`).toContain(s.colleague.role);
          expect(s.colleague.role, `${m.key}.${s.key}`).not.toBe(m.role);
          expect(s.rule.kind === "event" || s.rule.kind === "audit", `${m.key}.${s.key}`).toBe(true);
        }
  });
});
