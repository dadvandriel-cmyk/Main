import { expect, mock, test } from "bun:test";
import { SRC } from "./src";

let writes = 0;
let saved = "";
const modules = { 0: { foo: 1 }, 1: { __esModule: true, default: { foo: 2 } }, 2: { foo: false } };
Object.assign(globalThis, { window: { modules } });
mock.module(SRC + "lib/api/native/fs", () => ({
    fileExists: async () => true,
    readFile: async () => JSON.stringify({ _v: 102, _modulesCount: 3, _buildNumber: "test",
        flagsIndex: {}, findIndex: {}, polyfillIndex: {}, assetIndex: {} }),
    writeFile: (_path: string, value: string) => { writes++; saved = value; }
}));
mock.module(SRC + "lib/api/native/modules", () => ({
    NativeClientInfoModule: { getConstants: () => ({ Build: "test" }) }
}));
mock.module("es-toolkit", () => ({ debounce: (fn: Function) => fn }));
mock.module(SRC + "metro/internals/modules", () => ({
    metroModules: modules,
    getModules: () => Object.entries(modules),
    requireModule: (id: keyof typeof modules) => modules[id]
}));

test("preserves default, raw and all results and coalesces cache updates", async () => {
    const cache = await import("../src/metro/internals/caches");
    await cache.initMetroCache();
    const { byProps } = await import("../src/metro/filters");
    const { findAllExports, findExports } = await import("../src/metro/finders");
    function check() {
        expect(findExports(byProps("foo"))).toBe(modules[0]);
        expect(findExports(byProps.byRaw("foo"))).toBe(modules[1]);
        expect(findAllExports(byProps("foo"))).toEqual([modules[0], modules[1].default]);
        expect(findExports(byProps("foo", "missing"))).toBeUndefined();
        cache.indexAssetName("icon", 1);
        cache.indexAssetModuleFlag(1);
        cache.indexBlacklistFlag(2);
        const poly = cache.getPolyfillModuleCacher("sample");
        poly.cacheId(1);
        poly.finish();
    }
    check();
    await Promise.resolve();
    expect(writes).toBe(1);
    expect(JSON.parse(saved).assetIndex.icon).toBe(1);
    for (let i = 0; i < 1000; i++) check();
    await Promise.resolve();
    expect(writes).toBe(1);
    cache.indexAssetName("icon", 2);
    await Promise.resolve();
    expect(writes).toBe(2);
    expect(JSON.parse(saved).assetIndex.icon).toBe(2);
});
