//useMorphemeRanges.ts

import { useMemo } from "react";
import { useAppSelector } from "../appcarcass/redux/hooks";
import type { MorphemeRange, MorphemeRangeName } from "./mdTypes";
import { ETableName } from "./tableNames";

//რანგები თავისი სახელებით. სახელი ცალკე ცნობარშია (MorphemeRangeNames), ამიტომ გვერდმა ორივე ცხრილი უნდა ჩატვირთოს.
//სანამ რომელიმე ჩატვირთული არ არის, შედეგი undefined-ია, როგორც ჩაუტვირთავი ცხრილისა
export function useMorphemeRanges(): MorphemeRange[] {
    const { mdataRepo } = useAppSelector((state) => state.masterDataState);
    const ranges = mdataRepo[ETableName.MorphemeRanges] as Omit<MorphemeRange, "mrName">[] | undefined;
    const names = mdataRepo[ETableName.MorphemeRangeNames] as MorphemeRangeName[] | undefined;

    return useMemo(() => {
        if (!ranges || !names) return undefined;
        const nameById = new Map(names.map((name) => [name.mrnId, name.mrnName]));
        return ranges.map((range) => ({ ...range, mrName: nameById.get(range.morphemeRangeNameId) ?? "" }));
    }, [ranges, names]) as MorphemeRange[];
}
