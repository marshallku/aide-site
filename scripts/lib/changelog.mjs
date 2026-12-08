// The Changelog page's data from AIDE's feature catalogue (core/features.json): each release with the
// features it first shipped and the changes it made to others, in English and Korean.

const NEXT = "next";

const parts = (version) => version.split(".").map(Number);

/** Newest first: `next`, then X.Y.Z by number. */
function newerFirst(a, b) {
    if (a === NEXT || b === NEXT) return (b === NEXT) - (a === NEXT);
    const [x, y] = [parts(a), parts(b)];
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
}

/**
 * The page's releases from `catalogue` (core/features.json) and `strings` (i18n/strings.json, English
 * key → Korean). Every item has `{id, kind: "new" | "changed", title, text, manual}`, `title` and
 * `text` as `{en, ko}`; a release lists its new features first, then the changes, in catalogue order.
 * Throws on a key the strings don't have, as AIDE's own checks would.
 */
export function changelogJson(catalogue, strings) {
    const words = (key) => {
        const ko = strings[key];
        if (ko === undefined) throw new Error(`changelog: "${key}" isn't in i18n/strings.json`);
        return { en: key, ko };
    };
    const releases = new Map();
    const add = (version, item) => {
        if (!releases.has(version)) releases.set(version, { version, items: [] });
        releases.get(version).items.push(item);
    };
    for (const feature of catalogue.features) {
        const base = { id: feature.id, title: words(feature.title), manual: feature.manual };
        add(feature.since, { ...base, kind: "new", text: words(feature.why) });
    }
    for (const feature of catalogue.features) {
        for (const change of feature.changed ?? []) {
            add(change.version, {
                id: feature.id,
                title: words(feature.title),
                manual: feature.manual,
                kind: "changed",
                text: words(change.note),
            });
        }
    }
    const sorted = [...releases.values()].sort((a, b) => newerFirst(a.version, b.version));
    return `${JSON.stringify({ note: "AIDE's feature catalogue, as scripts/sync-from-aide.mjs last read it.", releases: sorted }, null, 4)}\n`;
}
