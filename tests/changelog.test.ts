import { describe, expect, it } from "vitest";

import { changelogJson } from "../scripts/lib/changelog.mjs";

const strings = { Todos: "할 일", Wiki: "위키", "Plan.": "계획.", "Pages.": "페이지.", "Boards.": "보드." };
const feature = (id: string, title: string, why: string, since: string, changed: unknown[] = []) => ({
    id,
    title,
    why,
    since,
    changed,
    manual: `guides/${id}`,
});

describe("changelogJson", () => {
    it("puts next first, orders releases by number not text, and lists a release's new features before its changes", () => {
        const catalogue = {
            features: [
                feature("todos", "Todos", "Plan.", "1.0.9", [{ version: "1.0.10", note: "Boards." }]),
                feature("wiki", "Wiki", "Pages.", "1.0.10", [{ version: "next", note: "Boards." }]),
            ],
        };
        const { releases } = JSON.parse(changelogJson(catalogue, strings));
        expect(releases.map((release: { version: string }) => release.version)).toEqual(["next", "1.0.10", "1.0.9"]);
        expect(releases[1].items).toEqual([
            {
                id: "wiki",
                title: { en: "Wiki", ko: "위키" },
                manual: "guides/wiki",
                kind: "new",
                text: { en: "Pages.", ko: "페이지." },
            },
            {
                id: "todos",
                title: { en: "Todos", ko: "할 일" },
                manual: "guides/todos",
                kind: "changed",
                text: { en: "Boards.", ko: "보드." },
            },
        ]);
    });

    it("fails on a key the strings don't have", () => {
        const catalogue = { features: [feature("todos", "Todos", "Missing.", "1.0.0")] };
        expect(() => changelogJson(catalogue, strings)).toThrow(/Missing\./);
    });
});
