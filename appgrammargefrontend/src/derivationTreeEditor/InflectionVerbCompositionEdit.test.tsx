//InflectionVerbCompositionEdit.test.tsx

import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestStore } from "../testUtils/testStore";
import InflectionVerbCompositionEdit from "./InflectionVerbCompositionEdit";
import type InflectionVerbCompositionPredecessors from "./InflectionVerbCompositionPredecessors";
import type { InflectionVerbCompositionData } from "./TypesAndSchemas/InflectionVerbCompositionDataTypeAndSchema";

const mocks = vi.hoisted(() => ({
    getOneInflectionVerbCompositionById: vi.fn(),
    checkLoadRootsByInflectionVerbCompositionId: vi.fn(),
    // the predecessors the page gave the replaced predecessors' editor last
    predecessors: undefined as unknown,
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [vi.fn()],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [vi.fn()],
}));
vi.mock("../redux/api/inflectionVerbCompositionCrudApi", () => ({
    useLazyGetOneInflectionVerbCompositionByIdQuery: () => [
        mocks.getOneInflectionVerbCompositionById,
        { isLoading: false },
    ],
}));
vi.mock("./derivationCrudHooks/useCheckLoadRootsByInflectionVerbCompositionId", () => ({
    useCheckLoadRootsByInflectionVerbCompositionId: () => [mocks.checkLoadRootsByInflectionVerbCompositionId],
}));
vi.mock("./derivationCrudHooks/useClearRootsByInflectionVerbComposition", () => ({
    useClearRootsByInflectionVerbComposition: () => [vi.fn()],
}));
vi.mock("./derivationCrudHooks/useCreateOrUpdateInflectionVerbComposition", () => ({
    useCreateOrUpdateInflectionVerbComposition: () => [vi.fn(), false],
}));
vi.mock("./derivationCrudHooks/useDeleteInflectionVerbComposition", () => ({
    useDeleteInflectionVerbComposition: () => [vi.fn(), false, false],
}));
vi.mock("./derivationCrudHooks/useConfirmRejectInflectionVerbComposition", () => ({
    useConfirmRejectInflectionVerbComposition: () => [vi.fn(), false, false, vi.fn()],
}));
// the paradigm loads its own data; the predecessors' editor is replaced to read what the page gives it
vi.mock("./Paradigm", () => ({
    default: () => <div>პარადიგმა</div>,
}));
vi.mock("./InflectionVerbCompositionPredecessors", () => ({
    default: (props: ComponentProps<typeof InflectionVerbCompositionPredecessors>) => {
        mocks.predecessors = props.predecessors;
        return <div>წინაპარი ზმნები</div>;
    },
}));

// composition 56 of the root ხედ, as the server sends it
const composition = {
    inflectionVerbComposition: {
        ivcId: 56,
        ivcName: "ახედ-დახედავ-ს",
        ivcSamples: "ახედ-დახედა, აუხედ-დაუხედავს",
        classifierId: 0,
        recordStatusId: 0,
        creator: "tester",
        applier: null,
    },
    inflectionVerbCompositionPredecessors: [
        { parentNom: 0, parentInflectionId: 109977, lastMorphemeRangeId: 15 },
        { parentNom: 1, parentInflectionId: 112894, lastMorphemeRangeId: null },
    ],
} as InflectionVerbCompositionData;

const editor = <InflectionVerbCompositionEdit />;

function renderEditor(path: string) {
    const store = createTestStore({
        user: { userName: "tester" },
        tables: { MorphemeRanges: [], Classifiers: [] },
        inflectionVerbCompositionForEdit: composition,
    });
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/inflVerbCompEdit/:ivcId/:infId/:dbrId/:rootId" element={editor} />
                    <Route path="/inflVerbCompEdit/:ivcId/:infId/:dbrId" element={editor} />
                    <Route path="/inflVerbCompEdit/:ivcId/:infId" element={editor} />
                    <Route path="/inflVerbCompEdit/:ivcId" element={editor} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

describe("InflectionVerbCompositionEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.predecessors = undefined;
    });

    it.each([
        ["only the composition", "/inflVerbCompEdit/56"],
        ["the whole path the root page links to", "/inflVerbCompEdit/56/109977/35158/21624"],
    ])("shows the loaded composition when the address names %s", (_, path) => {
        renderEditor(path);

        expect(mocks.getOneInflectionVerbCompositionById).toHaveBeenCalledWith(56);
        expect(mocks.checkLoadRootsByInflectionVerbCompositionId).toHaveBeenCalledWith(56);
        expect(screen.getByLabelText("შედეგი")).toHaveValue("ახედ-დახედავ-ს");
        expect(mocks.predecessors).toEqual(composition.inflectionVerbCompositionPredecessors);
    });
});
