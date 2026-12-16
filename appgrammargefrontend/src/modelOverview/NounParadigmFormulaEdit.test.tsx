//NounParadigmFormulaEdit.test.tsx

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setMultipleTableData, setWorkingOnLoad } from "../appcarcass/redux/slices/masterdataSlice";
import { clearNounParadigmFormulas } from "../redux/slices/modelDataSlice";
import { setNounParadigmFormulaForEdit } from "../redux/slices/nounParadigmFormulasCrudSlice";
import {
    createFormulaTestStore,
    dataType,
    inflectionTables,
    type FormulaTestStoreOptions,
} from "../testUtils/formulaTestStore";
import NounParadigmFormulaEdit from "./NounParadigmFormulaEdit";
import type { NounParadigmFormulaFormData } from "./NounParadigmFormulaData";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    getOneNounParadigmFormulaById: vi.fn(),
    createNounParadigmFormula: vi.fn(),
    updateNounParadigmFormula: vi.fn(),
    deleteNounParadigmFormula: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingFormula: false, deleteFailure: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/nounParadigmFormulasCrudApi", () => ({
    useLazyGetOneNounParadigmFormulaByIdQuery: () => [
        mocks.getOneNounParadigmFormulaById,
        { isLoading: mocks.status.loadingFormula },
    ],
    useCreateNounParadigmFormulaMutation: () => [mocks.createNounParadigmFormula, { isLoading: false }],
    useUpdateNounParadigmFormulaMutation: () => [mocks.updateNounParadigmFormula, { isLoading: false }],
    useDeleteNounParadigmFormulaMutation: () => [
        mocks.deleteNounParadigmFormula,
        { isLoading: false, isError: mocks.status.deleteFailure },
    ],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tables = {
    ...inflectionTables,
    NounParadigms: [
        { npnId: 3, npnKey: "kaci", npnName: "კაცი" },
        { npnId: 4, npnKey: "qali", npnName: "ქალი" },
    ],
    GrammarCases: [
        { grcId: 1, grcName: "სახელობითი", sortId: 1 },
        { grcId: 2, grcName: "ნათესაობითი", sortId: 2 },
    ],
    NounNumbers: [
        { nnnId: 1, nnnName: "მხოლობითი", sortId: 1 },
        { nnnId: 2, nnnName: "მრავლობითი", sortId: 2 },
    ],
};

const tableNamesForLoad = [
    "MorphemeRanges",
    "MorphemesQuery",
    "InflectionBlocks",
    "InflectionTypes",
    "MorphemeRangesByInflectionBlocks",
    "NounParadigms",
    "GrammarCases",
    "NounNumbers",
];

// formula 7 of paradigm 3; its morphemes are given out of range order
function formula(
    nprId = 7,
    changes: Partial<NounParadigmFormulaFormData["nounParadigmFormula"]> = {},
    morphemeIds = [1012, 1001]
): NounParadigmFormulaFormData {
    return {
        nounParadigmFormula: {
            nprId,
            nounParadigmId: 3,
            nprOrderInParadigm: 1,
            grammarCaseId: 2,
            nounNumberId: 1,
            nprSample: "კაცის",
            ...changes,
        },
        morphemeIds,
    };
}

function loaded(options: FormulaTestStoreOptions = {}): FormulaTestStoreOptions {
    return { tables, dataTypes: [dataType("NounParadigms")], ...options };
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

function renderEditor(path: string, options: FormulaTestStoreOptions, previousPath?: string) {
    const store = createFormulaTestStore(options);
    const dispatch = vi.spyOn(store, "dispatch");
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={previousPath ? [previousPath, path] : [path]}>
                <Routes>
                    <Route path="/previous" element={<p>წინა გვერდი</p>} />
                    <Route path="/nounParadigmFormulas/*" element={<p>ფორმულების სია</p>} />
                    <Route path="/nounParadigmFormulaEdit/:formulaId" element={<NounParadigmFormulaEdit />} />
                    <Route path="/nounParadigmFormulaEdit" element={<NounParadigmFormulaEdit />} />
                </Routes>
                <GoTo to="/nounParadigmFormulaEdit" />
                <GoTo to="/nounParadigmFormulaEdit/9" />
            </MemoryRouter>
        </Provider>
    );
    return { store, dispatch };
}

const result = () => screen.getByLabelText("შედეგი");
const sample = () => screen.getByLabelText("ნიმუში");
const paradigmSelect = () => screen.getByLabelText("პარადიგმა");
const firstSlot = () => screen.getByLabelText("1. ფუძის ბოლო");
const secondSlot = () => screen.getByLabelText("2. ბრუნვის ნიშანი");

function optionsOf(select: HTMLElement) {
    return within(select)
        .getAllByRole("option")
        .map((option) => [option.getAttribute("value"), option.textContent]);
}

function expectFilledWithFormula7() {
    expect(screen.getByRole("heading", { name: "სახელის პარადიგმის ფორმულის რედაქტორი" })).toBeInTheDocument();
    expect(sample()).toHaveValue("კაცის");
    expect(paradigmSelect()).toHaveValue("3");
    expect(screen.getByLabelText("ბრუნვა")).toHaveValue("2");
    expect(screen.getByLabelText("რიცხვი")).toHaveValue("1");
    expect(screen.getByLabelText("რიგითი ნომერი")).toHaveValue(2);
    expect(firstSlot()).toHaveValue("1001");
    expect(secondSlot()).toHaveValue("1012");
    expect(result()).toHaveValue("ი-ის");
}

describe("NounParadigmFormulaEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, { loadingFormula: false, deleteFailure: false });
    });

    describe("loading", () => {
        it("asks once for the tables it needs", () => {
            renderEditor("/nounParadigmFormulaEdit", loaded());

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it("loads the formula of the address", () => {
            renderEditor("/nounParadigmFormulaEdit/7", loaded());

            expect(mocks.getOneNounParadigmFormulaById).toHaveBeenCalledTimes(1);
            expect(mocks.getOneNounParadigmFormulaById).toHaveBeenCalledWith(7);
        });

        it("waits while the formula is loading", () => {
            mocks.status.loadingFormula = true;
            renderEditor("/nounParadigmFormulaEdit/7", loaded());

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
        });

        it("reports a loading problem while the formula of the address is not there", () => {
            renderEditor("/nounParadigmFormulaEdit/7", loaded());

            expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("fills the form when the formula arrives", () => {
            const { store } = renderEditor("/nounParadigmFormulaEdit/7", loaded());

            act(() => {
                store.dispatch(setNounParadigmFormulaForEdit(formula()));
            });

            expectFilledWithFormula7();
        });

        it("fills the form from a formula that was in the store before the page opened", () => {
            renderEditor("/nounParadigmFormulaEdit/7", loaded({ nounParadigmFormulaForEdit: formula() }));

            expect(mocks.getOneNounParadigmFormulaById).toHaveBeenCalledWith(7);
            expectFilledWithFormula7();
        });

        it("fills the form when the tables arrive after the formula", () => {
            const { store } = renderEditor("/nounParadigmFormulaEdit/7", {
                dataTypes: [dataType("NounParadigms")],
                nounParadigmFormulaForEdit: formula(),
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
                "/nounParadigmFormulaEdit/7",
                loaded({ nounParadigmFormulaForEdit: formula(8, { nprSample: "ძველი" }, [1011]) })
            );

            expect(sample()).toHaveValue("-");
            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");

            act(() => {
                store.dispatch(setNounParadigmFormulaForEdit(formula()));
            });

            expectFilledWithFormula7();
        });
    });

    describe("the morphemes", () => {
        it("offers the ranges of the noun rows block in position order with their morphemes", () => {
            renderEditor("/nounParadigmFormulaEdit/7", loaded({ nounParadigmFormulaForEdit: formula() }));

            expect(optionsOf(firstSlot())).toEqual([
                ["1000", "∅ ფუძის ბოლო"],
                ["1001", "ი"],
            ]);
            expect(optionsOf(secondSlot())).toEqual([
                ["1010", "∅ ბრუნვის ნიშანი"],
                ["1011", "მა"],
                ["1012", "ის"],
            ]);
            expect(screen.queryByLabelText("3. ნაწილაკი")).not.toBeInTheDocument();
            expect(screen.queryByLabelText("1. სხვა ჯგუფის რანგი")).not.toBeInTheDocument();
        });

        it("changes the morphemes of the form and the result", async () => {
            const user = userEvent.setup();
            renderEditor("/nounParadigmFormulaEdit/7", loaded({ nounParadigmFormulaForEdit: formula() }));

            await user.selectOptions(secondSlot(), "1011");
            expect(secondSlot()).toHaveValue("1011");
            expect(result()).toHaveValue("ი-მა");

            // the empty morpheme is not kept in the formula
            await user.selectOptions(firstSlot(), "1000");
            expect(firstSlot()).toHaveValue("1000");
            expect(result()).toHaveValue("მა");

            await user.click(screen.getByRole("button", { name: "შენახვა" }));
            expect(mocks.updateNounParadigmFormula).toHaveBeenCalledWith({
                nounParadigmFormulaFormData: formula(7, {}, [1011]),
                navigate: expect.any(Function),
            });
        });
    });

    describe("a new formula", () => {
        it("shows an empty form with the empty morphemes chosen", () => {
            renderEditor("/nounParadigmFormulaEdit", loaded());

            expect(
                screen.getByRole("heading", { name: "იქმნება ახალი სახელის პარადიგმის ფორმულა" })
            ).toBeInTheDocument();
            expect(mocks.getOneNounParadigmFormulaById).not.toHaveBeenCalled();
            expect(sample()).toHaveValue("-");
            expect(paradigmSelect()).toHaveValue("0");
            expect(firstSlot()).toHaveValue("1000");
            expect(secondSlot()).toHaveValue("1010");
            expect(result()).toHaveValue("");
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(screen.queryByRole("button", { name: /წაშლა/ })).not.toBeInTheDocument();
        });

        it("ignores a formula left from an earlier edit", () => {
            renderEditor("/nounParadigmFormulaEdit", loaded({ nounParadigmFormulaForEdit: formula() }));

            expect(sample()).toHaveValue("-");
            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");
        });

        it("creates the formula and clears the cached data", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/nounParadigmFormulaEdit", loaded());

            await user.selectOptions(paradigmSelect(), "4");
            await user.selectOptions(screen.getByLabelText("ბრუნვა"), "1");
            await user.selectOptions(screen.getByLabelText("რიცხვი"), "2");
            await user.selectOptions(secondSlot(), "1011");
            expect(result()).toHaveValue("მა");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createNounParadigmFormula).toHaveBeenCalledWith({
                nounParadigmFormulaFormData: {
                    nounParadigmFormula: {
                        nprId: 0,
                        nounParadigmId: 4,
                        nprOrderInParadigm: 0,
                        grammarCaseId: 1,
                        nounNumberId: 2,
                        nprSample: "-",
                    },
                    morphemeIds: [1011],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updateNounParadigmFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["NounParadigmRows"], tableNamesForLoad);
            // the list of the paradigm of the new formula must be reloaded
            expect(dispatch).toHaveBeenCalledWith(clearNounParadigmFormulas([4]));
        });

        it("goes back on 'უარი' while no paradigm is chosen", async () => {
            renderEditor("/nounParadigmFormulaEdit", loaded(), "/previous");

            await userEvent.setup().click(screen.getByRole("button", { name: "უარი" }));

            expect(await screen.findByText("წინა გვერდი")).toBeInTheDocument();
            expect(screen.queryByText("ფორმულების სია")).not.toBeInTheDocument();
        });

        it("goes to the formulas of the chosen paradigm on 'უარი'", async () => {
            const user = userEvent.setup();
            renderEditor("/nounParadigmFormulaEdit", loaded(), "/previous");

            await user.selectOptions(paradigmSelect(), "4");
            await user.click(screen.getByRole("button", { name: "უარი" }));

            expect(await screen.findByText("ფორმულების სია")).toBeInTheDocument();
        });

        it("starts an empty form when the address moves to a new formula", async () => {
            renderEditor("/nounParadigmFormulaEdit/7", loaded({ nounParadigmFormulaForEdit: formula() }));
            expect(sample()).toHaveValue("კაცის");

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /nounParadigmFormulaEdit" }));

            expect(
                screen.getByRole("heading", { name: "იქმნება ახალი სახელის პარადიგმის ფორმულა" })
            ).toBeInTheDocument();
            expect(sample()).toHaveValue("-");
            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");
        });
    });

    describe("an existing formula", () => {
        it("clears the formulas of both paradigms when the formula moves to another one", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/nounParadigmFormulaEdit/7",
                loaded({ nounParadigmFormulaForEdit: formula() })
            );

            await user.selectOptions(paradigmSelect(), "4");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateNounParadigmFormula).toHaveBeenCalledWith({
                nounParadigmFormulaFormData: formula(7, { nounParadigmId: 4 }, [1001, 1012]),
                navigate: expect.any(Function),
            });
            expect(dispatch).toHaveBeenCalledWith(clearNounParadigmFormulas([3, 4]));
        });

        it("saves the changes and clears the formulas of its paradigm", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/nounParadigmFormulaEdit/7",
                loaded({ nounParadigmFormulaForEdit: formula() })
            );

            await user.clear(sample());
            await user.type(sample(), "კაცმა");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateNounParadigmFormula).toHaveBeenCalledWith({
                nounParadigmFormulaFormData: formula(7, { nprSample: "კაცმა" }, [1001, 1012]),
                navigate: expect.any(Function),
            });
            expect(mocks.createNounParadigmFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["NounParadigmRows"], tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearNounParadigmFormulas([3]));
        });

        it("deletes the formula after the question and clears the formulas of its paradigm", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/nounParadigmFormulaEdit/7",
                loaded({ nounParadigmFormulaForEdit: formula() })
            );

            await user.click(screen.getByRole("button", { name: "ამ სახელის პარადიგმის ფორმულის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText('დარწმუნებული ხართ, რომ გსურთ წაშალოთ სახელის პარადიგმის ფორმულა "კაცის"')
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteNounParadigmFormula).toHaveBeenCalledWith({ nprId: 7, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(["NounParadigmRows"], tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearNounParadigmFormulas([3]));
        });

        it("does not offer saving and deleting without the rights", () => {
            renderEditor(
                "/nounParadigmFormulaEdit/7",
                loaded({
                    dataTypes: [dataType("NounParadigms", { update: false, delete: false })],
                    nounParadigmFormulaForEdit: formula(),
                })
            );

            expect(screen.queryByRole("button", { name: "შენახვა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /წაშლა/ })).not.toBeInTheDocument();
        });

        it("loads the other formula when the address moves to it and fills the form when it arrives", async () => {
            const { store } = renderEditor(
                "/nounParadigmFormulaEdit/7",
                loaded({ nounParadigmFormulaForEdit: formula() })
            );

            await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /nounParadigmFormulaEdit/9" }));
            expect(mocks.getOneNounParadigmFormulaById).toHaveBeenLastCalledWith(9);

            act(() => {
                store.dispatch(
                    setNounParadigmFormulaForEdit(
                        formula(9, { nounParadigmId: 4, nprSample: "ქალმა" }, [1011])
                    )
                );
            });

            expect(sample()).toHaveValue("ქალმა");
            expect(paradigmSelect()).toHaveValue("4");
            expect(result()).toHaveValue("მა");
        });

        it("clears the formulas of the paradigm of the formula it moved to", async () => {
            const user = userEvent.setup();
            const { store, dispatch } = renderEditor(
                "/nounParadigmFormulaEdit/7",
                loaded({ nounParadigmFormulaForEdit: formula() })
            );
            await user.click(screen.getByRole("button", { name: "გადასვლა /nounParadigmFormulaEdit/9" }));
            act(() => {
                store.dispatch(setNounParadigmFormulaForEdit(formula(9, { nounParadigmId: 4 }, [1011])));
            });

            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(dispatch).toHaveBeenCalledWith(clearNounParadigmFormulas([4]));
        });
    });
});
