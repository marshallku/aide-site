import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import plugins from "../src/data/plugins.json";

const DOCS = join(import.meta.dirname, "../src/content/docs");
const EN = join(DOCS, "docs");
const KO = join(DOCS, "ko/docs");

function pages(root: string): string[] {
    if (!existsSync(root)) return [];
    return readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((path) => /\.mdx?$/.test(path))
        .map((path) => relative(root, join(root, path)).replace(/\.mdx?$/, ""))
        .sort();
}

const page = (root: string, slug: string) => ["md", "mdx"].some((ext) => existsSync(join(root, `${slug}.${ext}`)));

const CODE =
    /^---\n[\s\S]*?\n---\n|^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1[ \t]*$|(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?[^`]\2(?!`)/gm;
const MARK = /[\p{P}\p{S}]/u;
const LETTER = /[\p{L}\p{N}]/u;

/** The `**bold**` labels Markdown shows with their asterisks: one ending in punctuation right before a letter, or the reverse, or with a space inside. */
function rawBold(source: string): string[] {
    return source
        .replace(CODE, "`")
        .split(/\n[ \t]*\n/)
        .flatMap((block) => {
            const pieces = block.split("**");
            return pieces.filter((label, at) => {
                if (at % 2 === 0 || at === pieces.length - 1) return false;
                const [before, after] = [pieces[at - 1].slice(-1), pieces[at + 1].slice(0, 1)];
                return (
                    /^\s|\s$/.test(label) ||
                    (MARK.test(label.slice(-1)) && LETTER.test(after)) ||
                    (MARK.test(label.slice(0, 1)) && LETTER.test(before))
                );
            });
        });
}

describe("the manual", () => {
    it("writes a bold label as <strong> where Markdown would show its asterisks", () => {
        const raw = [EN, KO].flatMap((root) =>
            pages(root).flatMap((slug) =>
                rawBold(readFileSync(join(root, `${slug}.mdx`), "utf8")).map(
                    (label) => `${relative(DOCS, root)}/${slug}: ${label}`,
                ),
            ),
        );
        expect(raw).toEqual([]);
    });

    it("has every English page in Korean too, and nothing only in Korean", () => {
        expect(pages(KO)).toEqual(pages(EN));
    });

    it.each([...plugins.server.map((plugin) => plugin.id), ...plugins.device.map((plugin) => plugin.id)])(
        "has a page for the %s plugin",
        (id) => {
            expect(page(EN, `plugins/${id}`)).toBe(true);
        },
    );
});

describe("the landing page", () => {
    it("has a line for every plugin in both languages", async () => {
        const { PLUGIN_BLURBS } = await import("../src/lib/landing-copy");
        const ids = [...plugins.server, ...plugins.device].map((plugin) => plugin.id);
        for (const lang of ["en", "ko"] as const) {
            expect(ids.filter((id) => !PLUGIN_BLURBS[lang][id])).toEqual([]);
        }
    });
});
