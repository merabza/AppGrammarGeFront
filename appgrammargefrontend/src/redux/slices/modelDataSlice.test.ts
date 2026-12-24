//modelDataSlice.test.ts

import { describe, expect, it } from "vitest";
import type { DerivationFormula } from "../../masterData/mdTypes";
import reducer, {
    clearDerivFormulas,
    clearNounParadigmFormulas,
    clearVerbParadigmFormulas,
    clearVerbPersonMarkerFormulas,
    removeNounParadigmFormula,
    removeVerbParadigmFormula,
    removeVerbPersonMarkerFormula,
    setDerivationFormulas,
    setNounParadigmFormulas,
    setVerbParadigmFormulas,
    setVerbPersonMarkerFormulas,
    type IformulasssState,
} from "./modelDataSlice";

const initial = reducer(undefined, { type: "@@test/init" });

const paradigmKinds = [
    {
        field: "nounParadigmFormulas",
        loading: "nounParadigmFormulasLoading",
        idField: "nprId",
        set: setNounParadigmFormulas,
        clear: clearNounParadigmFormulas,
        remove: (paradigmId: number, id: number) => removeNounParadigmFormula({ paradigmId, nprId: id }),
    },
    {
        field: "verbParadigmFormulas",
        loading: "verbParadigmFormulasLoading",
        idField: "vprId",
        set: setVerbParadigmFormulas,
        clear: clearVerbParadigmFormulas,
        remove: (paradigmId: number, id: number) => removeVerbParadigmFormula({ paradigmId, vprId: id }),
    },
    {
        field: "verbPersonMarkerFormulas",
        loading: "verbPersonMarkerFormulasLoading",
        idField: "vpmprId",
        set: setVerbPersonMarkerFormulas,
        clear: clearVerbPersonMarkerFormulas,
        remove: (paradigmId: number, id: number) => removeVerbPersonMarkerFormula({ paradigmId, vpmprId: id }),
    },
] as const;

it("starts empty and not loading", () => {
    expect(initial).toEqual({
        derivFormulasLoading: false,
        derivationFormulas: [],
        nounParadigmFormulasLoading: false,
        nounParadigmFormulas: {},
        verbParadigmFormulasLoading: false,
        verbParadigmFormulas: {},
        verbPersonMarkerFormulasLoading: false,
        verbPersonMarkerFormulas: {},
    });
});

describe("derivation formulas", () => {
    const formulas = [{ dfId: 1 }] as unknown as DerivationFormula[];

    it("stores the loaded formulas", () => {
        expect(reducer(initial, setDerivationFormulas(formulas)).derivationFormulas).toEqual(formulas);
    });

    it("clears the formulas and the loading flag", () => {
        const state = { ...initial, derivationFormulas: formulas, derivFormulasLoading: true };
        expect(reducer(state, clearDerivFormulas())).toEqual(initial);
    });
});

describe.each(paradigmKinds)("$field", ({ field, loading, idField, set, clear, remove }) => {
    const formula = (id: number) => ({ [idField]: id });
    const stateWith = (formulas: { [paradigmId: number]: object[] }) =>
        ({ ...initial, [field]: formulas, [loading]: true }) as unknown as IformulasssState;

    it("stores the formulas of one paradigm beside the others", () => {
        const state = stateWith({ 3: [formula(7)] });
        const action = set({ paradigmId: 4, data: [formula(9)] as never });
        expect(reducer(state, action)[field]).toEqual({ 3: [formula(7)], 4: [formula(9)] });
    });

    it("clears only the loaded paradigms that are given", () => {
        const result = reducer(stateWith({ 3: [formula(7)], 4: [formula(9)] }), clear([3, 5]));
        expect(result[field]).toEqual({ 3: [], 4: [formula(9)] });
    });

    it("drops every loaded paradigm when none is given", () => {
        const result = reducer(stateWith({ 3: [formula(7)], 4: [] }), clear());
        expect(result).toEqual(initial);
    });

    it("resets the loading flag when clearing", () => {
        expect(reducer(stateWith({}), clear([]))[loading]).toBe(false);
    });

    it("removes only the given formula of the paradigm", () => {
        const result = reducer(stateWith({ 3: [formula(7), formula(8)], 4: [formula(7)] }), remove(3, 7));
        expect(result[field]).toEqual({ 3: [formula(8)], 4: [formula(7)] });
    });

    it("changes nothing when the paradigm of the removed formula is not loaded", () => {
        const state = stateWith({ 4: [formula(7)] });
        expect(reducer(state, remove(3, 7))).toEqual(state);
    });
});
