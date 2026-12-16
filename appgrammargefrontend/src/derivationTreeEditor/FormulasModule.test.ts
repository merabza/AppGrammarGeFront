//FormulasModule.test.ts

import { describe, expect, it } from "vitest";
import {
    inflectionBlocks,
    inflectionTypes,
    morphemeRanges,
    morphemeRangesByInflectionBlocks,
    range,
} from "../testUtils/formulaTestStore";
import { getInflectionBlockRanges } from "./FormulasModule";

function rangesOf(inbKey: string) {
    return getInflectionBlockRanges(
        inbKey,
        inflectionBlocks,
        inflectionTypes,
        morphemeRangesByInflectionBlocks,
        morphemeRanges
    );
}

describe("getInflectionBlockRanges", () => {
    it.each([
        ["the inflection blocks", { inflectionBlocks: undefined }],
        ["the inflection types", { inflectionTypes: undefined }],
        ["the ranges of the blocks", { morphemeRangesByInflectionBlocks: undefined }],
        ["the morpheme ranges", { morphemeRanges: undefined }],
    ])("gives nothing while %s are not loaded", (_, missing) => {
        const tables = {
            inflectionBlocks,
            inflectionTypes,
            morphemeRangesByInflectionBlocks,
            morphemeRanges,
            ...missing,
        };

        expect(
            getInflectionBlockRanges(
                "NounRowsBlock",
                tables.inflectionBlocks,
                tables.inflectionTypes,
                tables.morphemeRangesByInflectionBlocks,
                tables.morphemeRanges
            )
        ).toBeUndefined();
    });

    it("gives nothing for an unknown block", () => {
        expect(rangesOf("UnknownBlock")).toBeUndefined();
    });

    it("gives nothing when the inflection type of the block is not found", () => {
        expect(
            getInflectionBlockRanges(
                "NounRowsBlock",
                [{ inbId: 1, inbKey: "NounRowsBlock", inflectionTypeId: 77, inbContainsNecessaryBase: false }],
                inflectionTypes,
                morphemeRangesByInflectionBlocks,
                morphemeRanges
            )
        ).toBeUndefined();
    });

    it("gives the ranges of the block that belong to the morpheme group of its inflection type", () => {
        // range 102 is of the noun group but not of the block, range 900 is of the block but of another group
        expect(rangesOf("NounRowsBlock")?.map((r) => r.mrId)).toEqual([100, 101]);
    });

    it("tells the blocks of one inflection type apart", () => {
        expect(rangesOf("VerbRowsBlock")?.map((r) => r.mrId)).toEqual([200, 201]);
        expect(rangesOf("PersonMarkersBlock")?.map((r) => r.mrId)).toEqual([210, 211]);
    });

    it("sorts the ranges by their position", () => {
        const ranges = [range(3, 10, 5, "c"), range(1, 10, 0, "a"), range(2, 10, 2, "b")];
        const byBlock = ranges.map((r) => ({ inflectionBlockId: 1, morphemeRangeId: r.mrId }));

        const result = getInflectionBlockRanges("NounRowsBlock", inflectionBlocks, inflectionTypes, byBlock, ranges);

        expect(result?.map((r) => [r.mrId, r.mrPosition])).toEqual([
            [1, 0],
            [2, 2],
            [3, 5],
        ]);
        // the given table stays as it was
        expect(ranges.map((r) => r.mrId)).toEqual([3, 1, 2]);
    });

    it("gives an empty list for a block without ranges", () => {
        expect(
            getInflectionBlockRanges("NounRowsBlock", inflectionBlocks, inflectionTypes, [], morphemeRanges)
        ).toEqual([]);
    });
});
