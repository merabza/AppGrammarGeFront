//BasesAndFreeMorphemes.test.tsx

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MorphemeRange, PhoneticsChangeQueryModel } from "../masterData/mdTypes";
import { SetBasesForDropdown } from "../redux/slices/rootsSlice";
import { sjul } from "../testUtils/rootsFixtures";
import { createTestStore } from "../testUtils/testStore";
import BasesAndFreeMorphemes from "./BasesAndFreeMorphemes";

vi.mock("./RootsHooks/useBasesForDropDownList", () => ({
    useBasesForDropDownList: () => [vi.fn()],
}));

const onPredecessorChange = vi.fn();
const onPhoneticsChange = vi.fn();

// a prefix (base 0) and a base (base 1), as in a verb; base 0 is also the only base of a noun
const ranges = [
    { mrId: 1, mrName: "სართი", mrPosition: 0, mrBaseNom: 0 },
    { mrId: 2, mrName: "ფუძე", mrPosition: 3, mrBaseNom: 1 },
] as unknown as MorphemeRange[];

// both bases are სჯულ (84) and the dropdown knows კაც (500)
function renderBases(selectPhoneticsType = true) {
    const store = createTestStore({ rootsRepo: { 11872: sjul } });
    store.dispatch(
        SetBasesForDropdown({ pagekey: "კაც", data: [{ dbrId: 500, dbrBaseName: "კაც", roots: [] }] })
    );

    function Host() {
        const [bases, setBases] = useState<{ [baseNom: number]: number }>({ 0: 84, 1: 84 });
        return (
            <BasesAndFreeMorphemes
                ranges={ranges}
                morphemes={[]}
                morphemesQuery={[]}
                phoneticsTypes={[{ id: 36, name: "ა/ე მონაცვლეობა" }]}
                phoneticsChangesQuery={
                    [{ phcId: 36, phcName: "ა/ე მონაცვლეობა", onlyPhoneticsType: false }] as PhoneticsChangeQueryModel[]
                }
                autoPhonetics={false}
                selectPhoneticsType={selectPhoneticsType}
                morphemesdPath="morphemes"
                predecessors={Object.entries(bases).map(([baseNom, parentBranchId]) => ({
                    baseNom: Number(baseNom),
                    parentBranchId,
                    phoneticsTypeId: null,
                    phoneticsChangeId: null,
                }))}
                getError={() => ""}
                onMorphemeChange={vi.fn()}
                onPredecessorChange={(baseNom, item) => {
                    onPredecessorChange(baseNom, item?.itemId ?? null);
                    setBases((current) => {
                        const next = { ...current };
                        if (item) next[baseNom] = item.itemId;
                        else delete next[baseNom];
                        return next;
                    });
                }}
                onPredecessorPhoneticsTypeChange={onPhoneticsChange}
            />
        );
    }

    render(
        <Provider store={store}>
            <Host />
        </Provider>
    );
}

describe.each([
    [0, "სართი"],
    [1, "ფუძე"],
])("BasesAndFreeMorphemes, base %i", (baseNom, name) => {
    beforeEach(() => vi.clearAllMocks());

    it("takes another base from the list", async () => {
        const user = userEvent.setup();
        renderBases();
        const field = screen.getByPlaceholderText(name);
        expect(field).toHaveValue("სჯულ (სჯულ)");

        await user.tripleClick(field);
        await user.keyboard("კაც");
        await user.click(screen.getByText("კაც"));

        expect(onPredecessorChange).toHaveBeenCalledExactlyOnceWith(baseNom, 500);
    });

    it("removes the base when the field is cleared, and only then", async () => {
        const user = userEvent.setup();
        renderBases();
        const field = screen.getByPlaceholderText(name);

        await user.type(field, "{Backspace}");
        expect(onPredecessorChange).not.toHaveBeenCalled();

        await user.clear(field);
        expect(onPredecessorChange).toHaveBeenCalledExactlyOnceWith(baseNom, null);
        expect(field).toHaveValue("");
        expect(screen.getAllByLabelText("ფონეტიკური ტიპი")).toHaveLength(1);
    });

    it.each([
        [true, "ფონეტიკური ტიპი"],
        [false, "ფონეტიკური ცვლილება"],
    ])("changes the phonetics of the base (type: %s)", async (selectPhoneticsType, label) => {
        renderBases(selectPhoneticsType);

        await userEvent.setup().selectOptions(screen.getAllByLabelText(label)[baseNom], "ა/ე მონაცვლეობა");

        expect(onPhoneticsChange).toHaveBeenCalledExactlyOnceWith(baseNom, 36);
    });
});
