//InflectionVerbCompositionEdit.test.tsx

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setAlertApiMutationError } from "../appcarcass/redux/slices/alertSlice";
import { createTestStore, type TestStoreOptions } from "../testUtils/testStore";
import InflectionVerbCompositionEdit from "./InflectionVerbCompositionEdit";
import type InflectionVerbCompositionPredecessors from "./InflectionVerbCompositionPredecessors";
import type { InflectionVerbCompositionData } from "./TypesAndSchemas/InflectionVerbCompositionDataTypeAndSchema";

const mocks = vi.hoisted(() => ({
    getOneInflectionVerbCompositionById: vi.fn(),
    checkLoadRootsByInflectionVerbCompositionId: vi.fn(),
    save: vi.fn(),
    clearTables: vi.fn(),
    // the predecessors the page gave the replaced predecessors' editor last
    predecessors: undefined as unknown,
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [vi.fn()],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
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
    useCreateOrUpdateInflectionVerbComposition: () => [mocks.save, false],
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

// the creator of composition 56, with the confirm right
const confirmer = { userName: "tester", appClaims: ["Confirm"] };

const classifiers = [{ clfId: 14, clfKey: "kegli", clfName: "ქეგლი" }];

function renderEditor(path: string, user: TestStoreOptions["user"] = { userName: "tester" }) {
    const store = createTestStore({
        user,
        tables: { MorphemeRanges: [], MorphemeRangeNames: [], Classifiers: classifiers },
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
                    <Route path="/inflVerbCompEdit" element={editor} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
    return store;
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

    // the header takes the id of the composition, not the id of its derivation
    it.each([
        ["only the composition", "/inflVerbCompEdit/56"],
        ["the whole path the root page links to", "/inflVerbCompEdit/56/109977/35158/21624"],
    ])("offers deleting and confirming the loaded composition when the address names %s", (_, path) => {
        renderEditor(path, confirmer);

        expect(screen.getByRole("heading", { name: "ზმნური კომპოზიციის რედაქტორი" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "ამ ზმნური კომპოზიციის წაშლა" })).toBeInTheDocument();
        expect(screen.getByLabelText("სტატუსი")).toHaveValue("ახალი");
    });

    // the database does not store a composition without a classifier
    it("saves only after a classifier is chosen", async () => {
        const user = userEvent.setup();
        const store = renderEditor("/inflVerbCompEdit/56/109977/35158/21624");
        const classifier = screen.getByLabelText("კლასიფიკატორი");
        const save = screen.getByRole("button", { name: "შენახვა" });

        expect(classifier).toHaveDisplayValue("აირჩიე კლასიფიკატორი");
        expect(screen.getByText("კლასიფიკატორი არჩეული უნდა იყოს")).toBeInTheDocument();
        expect(save).toBeDisabled();

        await user.selectOptions(classifier, "ქეგლი");
        expect(screen.queryByText("კლასიფიკატორი არჩეული უნდა იყოს")).not.toBeInTheDocument();
        await user.click(save);

        expect(mocks.save).toHaveBeenCalledExactlyOnceWith(
            109977,
            35158,
            21624,
            expect.objectContaining({
                inflectionVerbComposition: expect.objectContaining({ ivcId: 56, classifierId: 14 }),
            }),
            expect.any(Function)
        );

        // nothing is cleared until the server accepts the save, so a refused form stays as it is
        expect(mocks.clearTables).not.toHaveBeenCalled();
        expect(classifier).toHaveDisplayValue("ქეგლი");
        act(() => {
            store.dispatch(setAlertApiMutationError([{ errorCode: "x", errorMessage: "შენახვა ვერ მოხერხდა" }]));
        });
        expect(screen.getByText("შენახვა ვერ მოხერხდა")).toBeInTheDocument();

        act(() => mocks.save.mock.lastCall?.[4]());
        expect(mocks.clearTables).toHaveBeenCalledTimes(1);
    });

    it("offers neither deleting nor confirming a new composition", () => {
        renderEditor("/inflVerbCompEdit", confirmer);

        expect(screen.getByRole("heading", { name: "იქმნება ახალი ზმნური კომპოზიცია" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "ამ ზმნური კომპოზიციის წაშლა" })).not.toBeInTheDocument();
        expect(screen.queryByLabelText("სტატუსი")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "მთლიანი დადასტურება" })).not.toBeInTheDocument();
        expect(mocks.getOneInflectionVerbCompositionById).not.toHaveBeenCalled();
    });
});
