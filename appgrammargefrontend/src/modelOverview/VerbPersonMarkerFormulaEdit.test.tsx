//VerbPersonMarkerFormulaEdit.test.tsx

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setMultipleTableData, setWorkingOnLoad } from "../appcarcass/redux/slices/masterdataSlice";
import { clearVerbPersonMarkerFormulas } from "../redux/slices/modelDataSlice";
import { setVerbPersonMarkerFormulaForEdit } from "../redux/slices/verbPersonMarkerFormulasCrudSlice";
import {
    createFormulaTestStore,
    dataType,
    inflectionTables,
    type FormulaTestStoreOptions,
} from "../testUtils/formulaTestStore";
import type { VerbPersonMarkerFormulaFormData } from "./VerbPersonMarkerFormulaData";
import VerbPersonMarkerFormulaEdit from "./VerbPersonMarkerFormulaEdit";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    getOneVerbPersonMarkerFormulaById: vi.fn(),
    createVerbPersonMarkerFormula: vi.fn(),
    updateVerbPersonMarkerFormula: vi.fn(),
    deleteVerbPersonMarkerFormula: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingFormula: false, deleteFailure: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/verbPersonMarkerFormulasCrudApi", () => ({
    useLazyGetOneVerbPersonMarkerFormulaByIdQuery: () => [
        mocks.getOneVerbPersonMarkerFormulaById,
        { isLoading: mocks.status.loadingFormula },
    ],
    useCreateVerbPersonMarkerFormulaMutation: () => [mocks.createVerbPersonMarkerFormula, { isLoading: false }],
    useUpdateVerbPersonMarkerFormulaMutation: () => [mocks.updateVerbPersonMarkerFormula, { isLoading: false }],
    useDeleteVerbPersonMarkerFormulaMutation: () => [
        mocks.deleteVerbPersonMarkerFormula,
        { isLoading: false, isError: mocks.status.deleteFailure },
    ],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tables = {
    ...inflectionTables,
    VerbPersonMarkerParadigms: [
        { vpmpnId: 1, vpmpnKey: "A", sortId: 2 },
        { vpmpnId: 2, vpmpnKey: "B", sortId: 1 },
    ],
    VerbPluralityTypes: [
        { vptId: 1, vptName: "მხოლობითობა", sortId: 1 },
        { vptId: 2, vptName: "მრავლობითობა", sortId: 2 },
    ],
    VerbPersons: [
        { vprId: 1, vprName: "პირველი პირი", sortId: 1 },
        { vprId: 3, vprName: "მესამე პირი", sortId: 3 },
    ],
    VerbNumbers: [
        { vnmId: 1, vnmName: "მხოლობითი", sortId: 1 },
        { vnmId: 2, vnmName: "მრავლობითი", sortId: 2 },
    ],
};

const tableNamesForLoad = [
    "MorphemeRanges",
    "MorphemesQuery",
    "InflectionBlocks",
    "InflectionTypes",
    "MorphemeRangesByInflectionBlocks",
    "VerbPersonMarkerParadigms",
    "VerbPluralityTypes",
    "VerbPersons",
    "VerbNumbers",
];

// formula 7 of paradigm 2; its morphemes are given out of range order
function formula(
    vpmprId = 7,
    changes: Partial<VerbPersonMarkerFormulaFormData["verbPersonMarkerFormula"]> = {},
    morphemeIds = [2111, 2101]
): VerbPersonMarkerFormulaFormData {
    return {
        verbPersonMarkerFormula: {
            vpmprId,
            verbPluralityTypeId: 1,
            verbPersonMarkerParadigmId: 2,
            verbPersonId: 1,
            verbNumberId: 2,
            formulaName: "ვ-თ",
            ...changes,
        },
        morphemeIds,
    };
}

function loaded(options: FormulaTestStoreOptions = {}): FormulaTestStoreOptions {
    return { tables, dataTypes: [dataType("VerbPersonMarkerParadigms")], ...options };
}

// --- rendering ---------------------------------------------------------------------------------------------------

function GoTo({ to }: { to: string }) {
    const navigate = useNavigate();
    return (
        <button type="button" onClick={() => navigate(to)}>
            {`გადასვლა ${to}`}
        </button>
    );
}

function renderEditor(path: string, options: FormulaTestStoreOptions) {
    const store = createFormulaTestStore(options);
    const dispatch = vi.spyOn(store, "dispatch");
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/verbPersonMarkerFormulaEdit/:formulaId" element={<VerbPersonMarkerFormulaEdit />} />
                    <Route path="/verbPersonMarkerFormulaEdit" element={<VerbPersonMarkerFormulaEdit />} />
                </Routes>
                <GoTo to="/verbPersonMarkerFormulaEdit" />
                <GoTo to="/verbPersonMarkerFormulaEdit/9" />
            </MemoryRouter>
        </Provider>
    );
    return { store, dispatch };
}

const result = () => screen.getByLabelText("შედეგი");
const paradigmSelect = () => screen.getByLabelText("პარადიგმა");
const firstSlot = () => screen.getByLabelText("1. პრეფიქსი");
const secondSlot = () => screen.getByLabelText("5. სუფიქსი");

function optionsOf(select: HTMLElement) {
    return within(select)
        .getAllByRole("option")
        .map((option) => [option.getAttribute("value"), option.textContent]);
}

function expectFilledWithFormula7() {
    expect(
        screen.getByRole("heading", { name: "ზმნის ცალი პირის პარადიგმის ფორმულის რედაქტორი" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("მრავლობითობა")).toHaveValue("1");
    expect(paradigmSelect()).toHaveValue("2");
    expect(screen.getByLabelText("პირი")).toHaveValue("1");
    expect(screen.getByLabelText("რიცხვი")).toHaveValue("2");
    expect(firstSlot()).toHaveValue("2101");
    expect(secondSlot()).toHaveValue("2111");
    expect(result()).toHaveValue("ვ-თ");
}

describe("VerbPersonMarkerFormulaEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, { loadingFormula: false, deleteFailure: false });
    });

    describe("loading", () => {
        it("asks once for the tables it needs", () => {
            renderEditor("/verbPersonMarkerFormulaEdit", loaded());

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it("loads the formula of the address", () => {
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded());

            expect(mocks.getOneVerbPersonMarkerFormulaById).toHaveBeenCalledTimes(1);
            expect(mocks.getOneVerbPersonMarkerFormulaById).toHaveBeenCalledWith(7);
        });

        it("waits while the formula is loading", () => {
            mocks.status.loadingFormula = true;
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded());

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
        });

        it("reports a loading problem while the formula of the address is not there", () => {
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded());

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("fills the form when the formula arrives", () => {
            const { store } = renderEditor("/verbPersonMarkerFormulaEdit/7", loaded());

            act(() => {
                store.dispatch(setVerbPersonMarkerFormulaForEdit(formula()));
            });

            expectFilledWithFormula7();
        });

        it("fills the form from a formula that was in the store before the page opened", () => {
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded({ verbPersonMarkerFormulaForEdit: formula() }));

            expect(mocks.getOneVerbPersonMarkerFormulaById).toHaveBeenCalledWith(7);
            expectFilledWithFormula7();
        });

        it("fills the form when the tables arrive after the formula", () => {
            const { store } = renderEditor("/verbPersonMarkerFormulaEdit/7", {
                dataTypes: [dataType("VerbPersonMarkerParadigms")],
                verbPersonMarkerFormulaForEdit: formula(),
                mdWorkingOnLoad: true,
            });
            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();

            act(() => {
                store.dispatch(setMultipleTableData({ realyNeedTables: Object.keys(tables), tablesData: tables }));
                store.dispatch(setWorkingOnLoad(false));
            });

            expectFilledWithFormula7();
        });

        it("ignores a formula of another id left in the store", () => {
            const { store } = renderEditor(
                "/verbPersonMarkerFormulaEdit/7",
                loaded({ verbPersonMarkerFormulaForEdit: formula(8, { verbPersonMarkerParadigmId: 1 }, [2102]) })
            );

            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");

            act(() => {
                store.dispatch(setVerbPersonMarkerFormulaForEdit(formula()));
            });

            expectFilledWithFormula7();
        });
    });

    describe("the morphemes", () => {
        it("offers the ranges of the person markers block in position order with their morphemes", () => {
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded({ verbPersonMarkerFormulaForEdit: formula() }));

            expect(optionsOf(firstSlot())).toEqual([
                ["2100", "∅ პრეფიქსი"],
                ["2101", "ვ"],
                ["2102", "გ"],
            ]);
            expect(optionsOf(secondSlot())).toEqual([
                ["2110", "∅ სუფიქსი"],
                ["2111", "თ"],
            ]);
            expect(screen.queryByLabelText("3. თემის ნიშანი")).not.toBeInTheDocument();
            expect(screen.queryByLabelText("1. სხვა ჯგუფის რანგი")).not.toBeInTheDocument();
        });

        it("changes the morphemes of the form and the result", async () => {
            const user = userEvent.setup();
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded({ verbPersonMarkerFormulaForEdit: formula() }));

            await user.selectOptions(firstSlot(), "2102");
            expect(firstSlot()).toHaveValue("2102");
            expect(result()).toHaveValue("გ-თ");

            // the empty morpheme is not kept in the formula
            await user.selectOptions(secondSlot(), "2110");
            expect(secondSlot()).toHaveValue("2110");
            expect(result()).toHaveValue("გ");

            await user.click(screen.getByRole("button", { name: "შენახვა" }));
            expect(mocks.updateVerbPersonMarkerFormula).toHaveBeenCalledWith({
                verbPersonMarkerFormulaFormData: formula(7, {}, [2102]),
                navigate: expect.any(Function),
            });
        });
    });

    describe("a new formula", () => {
        it("shows an empty form with the empty morphemes chosen", () => {
            renderEditor("/verbPersonMarkerFormulaEdit", loaded());

            expect(
                screen.getByRole("heading", { name: "იქმნება ახალი ზმნის ცალი პირის პარადიგმის ფორმულა" })
            ).toBeInTheDocument();
            expect(mocks.getOneVerbPersonMarkerFormulaById).not.toHaveBeenCalled();
            expect(paradigmSelect()).toHaveValue("0");
            expect(firstSlot()).toHaveValue("2100");
            expect(secondSlot()).toHaveValue("2110");
            expect(result()).toHaveValue("");
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(screen.queryByRole("button", { name: /წაშლა/ })).not.toBeInTheDocument();
        });

        it("ignores a formula left from an earlier edit", () => {
            renderEditor("/verbPersonMarkerFormulaEdit", loaded({ verbPersonMarkerFormulaForEdit: formula() }));

            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");
        });

        it("creates the formula and clears the cached data", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/verbPersonMarkerFormulaEdit", loaded());

            await user.selectOptions(screen.getByLabelText("მრავლობითობა"), "2");
            await user.selectOptions(paradigmSelect(), "1");
            await user.selectOptions(screen.getByLabelText("პირი"), "3");
            await user.selectOptions(screen.getByLabelText("რიცხვი"), "1");
            await user.selectOptions(firstSlot(), "2101");
            expect(result()).toHaveValue("ვ");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createVerbPersonMarkerFormula).toHaveBeenCalledWith({
                verbPersonMarkerFormulaFormData: {
                    verbPersonMarkerFormula: {
                        vpmprId: 0,
                        verbPluralityTypeId: 2,
                        verbPersonMarkerParadigmId: 1,
                        verbPersonId: 3,
                        verbNumberId: 1,
                    },
                    morphemeIds: [2101],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updateVerbPersonMarkerFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["VerbPersonMarkerParadigmRows"], tableNamesForLoad);
            // the list of the paradigm of the new formula must be reloaded
            expect(dispatch).toHaveBeenCalledWith(clearVerbPersonMarkerFormulas([1]));
        });

        it("starts an empty form when the address moves to a new formula", async () => {
            renderEditor("/verbPersonMarkerFormulaEdit/7", loaded({ verbPersonMarkerFormulaForEdit: formula() }));
            expect(paradigmSelect()).toHaveValue("2");

            await userEvent
                .setup()
                .click(screen.getByRole("button", { name: "გადასვლა /verbPersonMarkerFormulaEdit" }));

            expect(
                screen.getByRole("heading", { name: "იქმნება ახალი ზმნის ცალი პირის პარადიგმის ფორმულა" })
            ).toBeInTheDocument();
            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");
        });
    });

    describe("an existing formula", () => {
        it("clears the formulas of both paradigms when the formula moves to another one", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/verbPersonMarkerFormulaEdit/7", loaded({ verbPersonMarkerFormulaForEdit: formula() }));

            await user.selectOptions(paradigmSelect(), "1");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(dispatch).toHaveBeenCalledWith(clearVerbPersonMarkerFormulas([2, 1]));
        });

        it("saves the changes and clears the formulas of its paradigm", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/verbPersonMarkerFormulaEdit/7",
                loaded({ verbPersonMarkerFormulaForEdit: formula() })
            );

            await user.selectOptions(screen.getByLabelText("პირი"), "3");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateVerbPersonMarkerFormula).toHaveBeenCalledWith({
                verbPersonMarkerFormulaFormData: formula(7, { verbPersonId: 3 }, [2101, 2111]),
                navigate: expect.any(Function),
            });
            expect(mocks.createVerbPersonMarkerFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["VerbPersonMarkerParadigmRows"], tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearVerbPersonMarkerFormulas([2]));
        });

        it("deletes the formula after the question and clears the formulas of its paradigm", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/verbPersonMarkerFormulaEdit/7",
                loaded({ verbPersonMarkerFormulaForEdit: formula() })
            );

            await user.click(screen.getByRole("button", { name: "ამ ზმნის ცალი პირის პარადიგმის ფორმულის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ ზმნის ცალი პირის პარადიგმის ფორმულა "ვ-თ"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteVerbPersonMarkerFormula).toHaveBeenCalledWith({
                vpmprId: 7,
                navigate: expect.any(Function),
            });
            expect(mocks.clearTables).toHaveBeenCalledWith(["VerbPersonMarkerParadigmRows"], tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearVerbPersonMarkerFormulas([2]));
        });

        it("does not offer saving and deleting without the rights", () => {
            renderEditor(
                "/verbPersonMarkerFormulaEdit/7",
                loaded({
                    dataTypes: [dataType("VerbPersonMarkerParadigms", { update: false, delete: false })],
                    verbPersonMarkerFormulaForEdit: formula(),
                })
            );

            expect(screen.queryByRole("button", { name: "შენახვა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /წაშლა/ })).not.toBeInTheDocument();
        });

        it("loads the other formula when the address moves to it and fills the form when it arrives", async () => {
            const { store } = renderEditor(
                "/verbPersonMarkerFormulaEdit/7",
                loaded({ verbPersonMarkerFormulaForEdit: formula() })
            );

            await userEvent
                .setup()
                .click(screen.getByRole("button", { name: "გადასვლა /verbPersonMarkerFormulaEdit/9" }));
            expect(mocks.getOneVerbPersonMarkerFormulaById).toHaveBeenLastCalledWith(9);

            act(() => {
                store.dispatch(
                    setVerbPersonMarkerFormulaForEdit(formula(9, { verbPersonMarkerParadigmId: 1 }, [2102]))
                );
            });

            expect(paradigmSelect()).toHaveValue("1");
            expect(result()).toHaveValue("გ");
        });

        it("clears the formulas of the paradigm of the formula it moved to", async () => {
            const user = userEvent.setup();
            const { store, dispatch } = renderEditor(
                "/verbPersonMarkerFormulaEdit/7",
                loaded({ verbPersonMarkerFormulaForEdit: formula() })
            );
            await user.click(screen.getByRole("button", { name: "გადასვლა /verbPersonMarkerFormulaEdit/9" }));
            act(() => {
                store.dispatch(
                    setVerbPersonMarkerFormulaForEdit(formula(9, { verbPersonMarkerParadigmId: 1 }, [2102]))
                );
            });

            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(dispatch).toHaveBeenCalledWith(clearVerbPersonMarkerFormulas([1]));
        });
    });
});
