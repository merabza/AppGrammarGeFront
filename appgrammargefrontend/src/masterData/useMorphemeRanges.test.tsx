//useMorphemeRanges.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import masterDataReducer, { setMultipleTableData } from "../appcarcass/redux/slices/masterdataSlice";
import { useMorphemeRanges } from "./useMorphemeRanges";

const MorphemeRanges = [
    { mrId: 2, mrKey: "K", morphemeRangeNameId: 20 },
    { mrId: 8, mrKey: "I", morphemeRangeNameId: 80 },
    { mrId: 11, mrKey: "B", morphemeRangeNameId: 80 },
    { mrId: 12, mrKey: "C", morphemeRangeNameId: 77 },
];
const MorphemeRangeNames = [
    { mrnId: 20, mrnName: "კონტაქტის ნიშანი" },
    { mrnId: 80, mrnName: "პირის ნიშანი" },
];

function renderRanges(tables: { [tableName: string]: unknown[] }) {
    const store = configureStore({ reducer: combineReducers({ masterDataState: masterDataReducer }) });
    const deliver = (tablesData: { [tableName: string]: unknown[] }) =>
        store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tablesData), tablesData }));
    deliver(tables);
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    return { deliver, ...renderHook(() => useMorphemeRanges(), { wrapper }) };
}

describe("useMorphemeRanges", () => {
    it("gives every range its name, the same one to several ranges and none for an unknown id", () => {
        const { result } = renderRanges({ MorphemeRanges, MorphemeRangeNames });

        expect(result.current.map((range) => [range.mrKey, range.mrName])).toEqual([
            ["K", "კონტაქტის ნიშანი"],
            ["I", "პირის ნიშანი"],
            ["B", "პირის ნიშანი"],
            ["C", ""],
        ]);
    });

    it.each([
        ["ranges", { MorphemeRangeNames }],
        ["names", { MorphemeRanges }],
    ])("is not loaded while the %s are missing", (_, tables) => {
        expect(renderRanges(tables as { [tableName: string]: unknown[] }).result.current).toBeUndefined();
    });

    // the pages use the list in the dependencies of their effects
    it("keeps the same list until a table changes", () => {
        const { deliver, result, rerender } = renderRanges({ MorphemeRanges, MorphemeRangeNames });
        const first = result.current;

        rerender();
        expect(result.current).toBe(first);

        act(() => {
            deliver({ MorphemeRangeNames: [{ mrnId: 20, mrnName: "ახალი" }] });
        });
        expect(result.current[0].mrName).toBe("ახალი");
    });
});
