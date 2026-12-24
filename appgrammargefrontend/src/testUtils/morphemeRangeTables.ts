//morphemeRangeTables.ts

import type { MorphemeRange } from "../masterData/mdTypes";

// the two tables behind the ranges: the rows without the name and the reference table with it
export function morphemeRangeTables(ranges: MorphemeRange[]) {
    return {
        MorphemeRanges: ranges.map((range) => {
            const row: Partial<MorphemeRange> = { ...range };
            delete row.mrName;
            return row;
        }),
        MorphemeRangeNames: ranges.map((range) => ({ mrnId: range.morphemeRangeNameId, mrnName: range.mrName })),
    };
}
