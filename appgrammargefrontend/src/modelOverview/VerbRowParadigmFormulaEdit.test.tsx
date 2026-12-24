//VerbRowParadigmFormulaEdit.test.tsx

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setMultipleTableData, setWorkingOnLoad } from "../appcarcass/redux/slices/masterdataSlice";
import { clearVerbParadigmFormulas } from "../redux/slices/modelDataSlice";
import { setVerbParadigmFormulaForEdit } from "../redux/slices/verbParadigmFormulasCrudSlice";
import {
    createFormulaTestStore,
    dataType,
    inflectionTables,
    type FormulaTestStoreOptions,
} from "../testUtils/formulaTestStore";
import type { VerbParadigmFormulaFormData } from "./VerbParadigmFormulaData";
import VerbRowParadigmFormulaEdit from "./VerbRowParadigmFormulaEdit";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    clearTables: vi.fn(),
    getOneVerbParadigmFormulaById: vi.fn(),
    createVerbParadigmFormula: vi.fn(),
    updateVerbParadigmFormula: vi.fn(),
    deleteVerbParadigmFormula: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { loadingFormula: false, deleteFailure: false, creating: false, updating: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo", () => ({
    useClearTablesFromRepo: () => [mocks.clearTables],
}));
vi.mock("../redux/api/verbParadigmFormulasCrudApi", () => ({
    useLazyGetOneVerbParadigmFormulaByIdQuery: () => [
        mocks.getOneVerbParadigmFormulaById,
        { isFetching: mocks.status.loadingFormula },
    ],
    useCreateVerbParadigmFormulaMutation: () => [mocks.createVerbParadigmFormula, { isLoading: mocks.status.creating }],
    useUpdateVerbParadigmFormulaMutation: () => [mocks.updateVerbParadigmFormula, { isLoading: mocks.status.updating }],
    useDeleteVerbParadigmFormulaMutation: () => [
        mocks.deleteVerbParadigmFormula,
        { isLoading: false, isError: mocks.status.deleteFailure },
    ],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tables = {
    ...inflectionTables,
    VerbParadigms: [
        { vpnId: 5, vpnKey: "I", vpnName: "პირველი" },
        { vpnId: 6, vpnKey: "II", vpnName: "მეორე" },
    ],
    VerbTypes: [
        { vtpId: 1, vtpName: "გარდამავალი", vtpVerbPersonsCount: 2, sortId: 1 },
        { vtpId: 2, vtpName: "გარდაუვალი", vtpVerbPersonsCount: 1, sortId: 2 },
    ],
    VerbRows: [
        { vrwId: 1, vrwName: "აწმყო", sortId: 1 },
        { vrwId: 2, vrwName: "უწყვეტელი", sortId: 2 },
    ],
    // listed out of sortId order
    VerbPersonMarkerParadigms: [
        { vpmpnId: 1, vpmpnKey: "A", sortId: 2 },
        { vpmpnId: 2, vpmpnKey: "B", sortId: 1 },
    ],
};

const tableNamesForLoad = [
    "MorphemeRanges",
    "MorphemeRangeNames",
    "MorphemesQuery",
    "InflectionBlocks",
    "InflectionTypes",
    "MorphemeRangesByInflectionBlocks",
    "VerbParadigms",
    "VerbTypes",
    "VerbRows",
    "VerbPersonMarkerParadigms",
];

// formula 7 of paradigm 5; its morphemes are given out of range order
function formula(
    vprId = 7,
    changes: Partial<VerbParadigmFormulaFormData["verbParadigmFormula"]> = {},
    morphemeIds = [2012, 2001]
): VerbParadigmFormulaFormData {
    return {
        verbParadigmFormula: {
            vprId,
            verbParadigmId: 5,
            verbTypeId: 1,
            verbRowId: 2,
            verbPersonMarkerParadigmId: 1,
            vprSample: "წერებდა",
            ...changes,
        },
        morphemeIds,
    };
}

function loaded(options: FormulaTestStoreOptions = {}): FormulaTestStoreOptions {
    return { tables, dataTypes: [dataType("VerbParadigms")], ...options };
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
                    <Route path="/verbRowParadigmFormulaEdit/:formulaId" element={<VerbRowParadigmFormulaEdit />} />
                    <Route path="/verbRowParadigmFormulaEdit" element={<VerbRowParadigmFormulaEdit />} />
                </Routes>
                <GoTo to="/verbRowParadigmFormulaEdit" />
                <GoTo to="/verbRowParadigmFormulaEdit/9" />
            </MemoryRouter>
        </Provider>
    );
    return { store, dispatch };
}

const result = () => screen.getByLabelText("შედეგი");
const paradigmSelect = () => screen.getByLabelText("პარადიგმა");
const personMarkersSelect = () => screen.getByLabelText("პირის ნიშნების პარადიგმა");
const firstSlot = () => screen.getByLabelText("3. თემის ნიშანი");
const secondSlot = () => screen.getByLabelText("4. მწკრივის ნიშანი");

function optionsOf(select: HTMLElement) {
    return within(select)
        .getAllByRole("option")
        .map((option) => [option.getAttribute("value"), option.textContent]);
}

function expectFilledWithFormula7() {
    expect(screen.getByRole("heading", { name: "ზმნის მწკრივის პარადიგმის ფორმულის რედაქტორი" })).toBeInTheDocument();
    expect(paradigmSelect()).toHaveValue("5");
    expect(screen.getByLabelText("ზმნის ტიპი")).toHaveValue("1");
    expect(screen.getByLabelText("მწკრივი")).toHaveValue("2");
    expect(personMarkersSelect()).toHaveValue("1");
    expect(firstSlot()).toHaveValue("2001");
    expect(secondSlot()).toHaveValue("2012");
    expect(result()).toHaveValue("ებ-და");
}

describe("VerbRowParadigmFormulaEdit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Object.assign(mocks.status, { loadingFormula: false, deleteFailure: false, creating: false, updating: false });
    });

    describe("loading", () => {
        it("asks once for the tables it needs", () => {
            renderEditor("/verbRowParadigmFormulaEdit", loaded());

            expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
            expect(mocks.checkLoadMdTables).toHaveBeenCalledWith(tableNamesForLoad);
        });

        it("loads the formula of the address", () => {
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded());

            expect(mocks.getOneVerbParadigmFormulaById).toHaveBeenCalledTimes(1);
            expect(mocks.getOneVerbParadigmFormulaById).toHaveBeenCalledWith(7);
        });

        it("waits while the formula is loading", () => {
            mocks.status.loadingFormula = true;
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded());

            expect(screen.getByText("მოიცადე...")).toBeInTheDocument();
        });

        it("reports a loading problem while the formula of the address is not there", () => {
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded());

            expect(screen.getByRole("heading", { name: "ჩატვირთვის პრობლემა" })).toBeInTheDocument();
        });

        it("fills the form when the formula arrives", () => {
            const { store } = renderEditor("/verbRowParadigmFormulaEdit/7", loaded());

            act(() => {
                store.dispatch(setVerbParadigmFormulaForEdit(formula()));
            });

            expectFilledWithFormula7();
        });

        it("fills the form from a formula that was in the store before the page opened", () => {
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded({ verbParadigmFormulaForEdit: formula() }));

            expect(mocks.getOneVerbParadigmFormulaById).toHaveBeenCalledWith(7);
            expectFilledWithFormula7();
        });

        it("fills the form when the tables arrive after the formula", () => {
            const { store } = renderEditor("/verbRowParadigmFormulaEdit/7", {
                dataTypes: [dataType("VerbParadigms")],
                verbParadigmFormulaForEdit: formula(),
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
                "/verbRowParadigmFormulaEdit/7",
                loaded({ verbParadigmFormulaForEdit: formula(8, { verbParadigmId: 6 }, [2011]) })
            );

            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");

            act(() => {
                store.dispatch(setVerbParadigmFormulaForEdit(formula()));
            });

            expectFilledWithFormula7();
        });
    });

    describe("the morphemes", () => {
        it("offers the ranges of the verb rows block in position order with their morphemes", () => {
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded({ verbParadigmFormulaForEdit: formula() }));

            expect(optionsOf(firstSlot())).toEqual([
                ["2000", "∅ თემის ნიშანი"],
                ["2001", "ებ"],
            ]);
            expect(optionsOf(secondSlot())).toEqual([
                ["2010", "∅ მწკრივის ნიშანი"],
                ["2011", "ი"],
                ["2012", "და"],
            ]);
            expect(screen.queryByLabelText("1. პრეფიქსი")).not.toBeInTheDocument();
            expect(screen.queryByLabelText("1. სხვა ჯგუფის რანგი")).not.toBeInTheDocument();
        });

        it("lists the person marker paradigms by their sort order", () => {
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded({ verbParadigmFormulaForEdit: formula() }));

            expect(optionsOf(personMarkersSelect())).toEqual([
                ["0", "აირჩიეთ პირის ნიშნების პარადიგმა"],
                ["2", "B"],
                ["1", "A"],
            ]);
        });

        it("changes the morphemes of the form and the result", async () => {
            const user = userEvent.setup();
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded({ verbParadigmFormulaForEdit: formula() }));

            await user.selectOptions(secondSlot(), "2011");
            expect(secondSlot()).toHaveValue("2011");
            expect(result()).toHaveValue("ებ-ი");

            // the empty morpheme is not kept in the formula
            await user.selectOptions(firstSlot(), "2000");
            expect(firstSlot()).toHaveValue("2000");
            expect(result()).toHaveValue("ი");

            await user.click(screen.getByRole("button", { name: "შენახვა" }));
            expect(mocks.updateVerbParadigmFormula).toHaveBeenCalledWith({
                verbParadigmFormulaFormData: formula(7, {}, [2011]),
                navigate: expect.any(Function),
            });
        });

        // the formulas stored before have no sample, and the form has no field for it
        it.each([null, ""])("saves a formula whose sample is %j", async (vprSample) => {
            const user = userEvent.setup();
            renderEditor(
                "/verbRowParadigmFormulaEdit/7",
                loaded({ verbParadigmFormulaForEdit: formula(7, { vprSample }) })
            );

            await user.selectOptions(paradigmSelect(), "6");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateVerbParadigmFormula).toHaveBeenCalledWith({
                verbParadigmFormulaFormData: formula(7, { vprSample, verbParadigmId: 6 }, [2001, 2012]),
                navigate: expect.any(Function),
            });
        });
    });

    describe("a new formula", () => {
        it("shows an empty form with the empty morphemes chosen", () => {
            renderEditor("/verbRowParadigmFormulaEdit", loaded());

            expect(
                screen.getByRole("heading", { name: "იქმნება ახალი ზმნის მწკრივის პარადიგმის ფორმულა" })
            ).toBeInTheDocument();
            expect(mocks.getOneVerbParadigmFormulaById).not.toHaveBeenCalled();
            expect(paradigmSelect()).toHaveValue("0");
            expect(firstSlot()).toHaveValue("2000");
            expect(secondSlot()).toHaveValue("2010");
            expect(result()).toHaveValue("");
            expect(screen.getByRole("button", { name: "შექმნა" })).toBeDisabled();
            expect(screen.queryByRole("button", { name: /წაშლა/ })).not.toBeInTheDocument();
        });

        it("ignores a formula left from an earlier edit", () => {
            renderEditor("/verbRowParadigmFormulaEdit", loaded({ verbParadigmFormulaForEdit: formula() }));

            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");
        });

        it("creates the formula and clears the cached data", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/verbRowParadigmFormulaEdit", loaded());

            await user.selectOptions(paradigmSelect(), "6");
            await user.selectOptions(screen.getByLabelText("ზმნის ტიპი"), "2");
            await user.selectOptions(screen.getByLabelText("მწკრივი"), "1");
            await user.selectOptions(personMarkersSelect(), "2");
            await user.selectOptions(secondSlot(), "2011");
            expect(result()).toHaveValue("ი");
            await user.click(screen.getByRole("button", { name: "შექმნა" }));

            expect(mocks.createVerbParadigmFormula).toHaveBeenCalledWith({
                verbParadigmFormulaFormData: {
                    verbParadigmFormula: {
                        vprId: 0,
                        verbParadigmId: 6,
                        verbTypeId: 2,
                        verbRowId: 1,
                        verbPersonMarkerParadigmId: 2,
                        vprSample: "-",
                    },
                    morphemeIds: [2011],
                },
                navigate: expect.any(Function),
            });
            expect(mocks.updateVerbParadigmFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["VerbRowParadigmRows"], tableNamesForLoad);
            // the list of the paradigm of the new formula must be reloaded
            expect(dispatch).toHaveBeenCalledWith(clearVerbParadigmFormulas([6]));
        });

        it("starts an empty form when the address moves to a new formula", async () => {
            renderEditor("/verbRowParadigmFormulaEdit/7", loaded({ verbParadigmFormulaForEdit: formula() }));
            expect(paradigmSelect()).toHaveValue("5");

            await userEvent
                .setup()
                .click(screen.getByRole("button", { name: "გადასვლა /verbRowParadigmFormulaEdit" }));

            expect(
                screen.getByRole("heading", { name: "იქმნება ახალი ზმნის მწკრივის პარადიგმის ფორმულა" })
            ).toBeInTheDocument();
            expect(paradigmSelect()).toHaveValue("0");
            expect(result()).toHaveValue("");
        });
    });

    describe("an existing formula", () => {
        it("clears the formulas of both paradigms when the formula moves to another one", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor("/verbRowParadigmFormulaEdit/7", loaded({ verbParadigmFormulaForEdit: formula() }));

            await user.selectOptions(paradigmSelect(), "6");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(dispatch).toHaveBeenCalledWith(clearVerbParadigmFormulas([5, 6]));
        });

        it("saves the changes and clears the formulas of its paradigm", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/verbRowParadigmFormulaEdit/7",
                loaded({ verbParadigmFormulaForEdit: formula() })
            );

            await user.selectOptions(screen.getByLabelText("მწკრივი"), "1");
            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(mocks.updateVerbParadigmFormula).toHaveBeenCalledWith({
                verbParadigmFormulaFormData: formula(7, { verbRowId: 1 }, [2001, 2012]),
                navigate: expect.any(Function),
            });
            expect(mocks.createVerbParadigmFormula).not.toHaveBeenCalled();
            expect(mocks.clearTables).toHaveBeenCalledWith(["VerbRowParadigmRows"], tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearVerbParadigmFormulas([5]));
        });

        it("deletes the formula after the question and clears the formulas of its paradigm", async () => {
            const user = userEvent.setup();
            const { dispatch } = renderEditor(
                "/verbRowParadigmFormulaEdit/7",
                loaded({ verbParadigmFormulaForEdit: formula() })
            );

            await user.click(screen.getByRole("button", { name: "ამ ზმნის მწკრივის პარადიგმის ფორმულის წაშლა" }));
            const dialog = await screen.findByRole("dialog");
            expect(
                within(dialog).getByText(
                    'დარწმუნებული ხართ, რომ გსურთ წაშალოთ ზმნის მწკრივის პარადიგმის ფორმულა "წერებდა"'
                )
            ).toBeInTheDocument();
            await user.click(within(dialog).getByRole("button", { name: "დიახ" }));

            expect(mocks.deleteVerbParadigmFormula).toHaveBeenCalledWith({ vprId: 7, paradigmId: 5, navigate: expect.any(Function) });
            expect(mocks.clearTables).toHaveBeenCalledWith(["VerbRowParadigmRows"], tableNamesForLoad);
            expect(dispatch).toHaveBeenCalledWith(clearVerbParadigmFormulas([5]));
        });

        it("does not offer saving and deleting without the rights", () => {
            renderEditor(
                "/verbRowParadigmFormulaEdit/7",
                loaded({
                    dataTypes: [dataType("VerbParadigms", { update: false, delete: false })],
                    verbParadigmFormulaForEdit: formula(),
                })
            );

            expect(screen.queryByRole("button", { name: "შენახვა" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: /წაშლა/ })).not.toBeInTheDocument();
        });

        it("loads the other formula when the address moves to it and fills the form when it arrives", async () => {
            const { store } = renderEditor(
                "/verbRowParadigmFormulaEdit/7",
                loaded({ verbParadigmFormulaForEdit: formula() })
            );

            await userEvent
                .setup()
                .click(screen.getByRole("button", { name: "გადასვლა /verbRowParadigmFormulaEdit/9" }));
            expect(mocks.getOneVerbParadigmFormulaById).toHaveBeenLastCalledWith(9);

            act(() => {
                store.dispatch(setVerbParadigmFormulaForEdit(formula(9, { verbParadigmId: 6 }, [2011])));
            });

            expect(paradigmSelect()).toHaveValue("6");
            expect(result()).toHaveValue("ი");
        });

        it("clears the formulas of the paradigm of the formula it moved to", async () => {
            const user = userEvent.setup();
            const { store, dispatch } = renderEditor(
                "/verbRowParadigmFormulaEdit/7",
                loaded({ verbParadigmFormulaForEdit: formula() })
            );
            await user.click(screen.getByRole("button", { name: "გადასვლა /verbRowParadigmFormulaEdit/9" }));
            act(() => {
                store.dispatch(setVerbParadigmFormulaForEdit(formula(9, { verbParadigmId: 6 }, [2011])));
            });

            await user.click(screen.getByRole("button", { name: "შენახვა" }));

            expect(dispatch).toHaveBeenCalledWith(clearVerbParadigmFormulas([6]));
        });
    });

    describe("the state of the page", () => {
        const alerts = { ApiMutation: [{ errorCode: "Old", errorMessage: "ძველი შეცდომა" }] };
        const existing = {
            path: "/verbRowParadigmFormulaEdit/7",
            options: (options: FormulaTestStoreOptions = {}) => loaded({ verbParadigmFormulaForEdit: formula(), ...options }),
        };
        const saveButton = () => screen.getByRole("button", { name: "შენახვა" });
        const formOf = (button: HTMLElement) => button.closest("form")!;

        // the tables are loaded again, which runs the filling of the form once more
        function reloadTables(store: ReturnType<typeof renderEditor>["store"]) {
            act(() => void store.dispatch(setWorkingOnLoad(true)));
            act(() => void store.dispatch(setWorkingOnLoad(false)));
        }

        it("asks to choose in every combo box", () => {
            renderEditor("/verbRowParadigmFormulaEdit", loaded());

            expect(optionsOf(paradigmSelect())[0]).toEqual(["0", "აირჩიეთ პარადიგმა"]);
            expect(optionsOf(paradigmSelect())).toContainEqual(["5", "I - პირველი"]);
            expect(optionsOf(screen.getByLabelText("ზმნის ტიპი"))[0]).toEqual(["0", "აირჩიეთ ზმნის ტიპი"]);
            expect(optionsOf(screen.getByLabelText("მწკრივი"))[0]).toEqual(["0", "აირჩიეთ მწკრივი"]);
        });

        it("shows only the error when loading failed", () => {
            renderEditor(
                existing.path,
                existing.options({ alerts: { ApiLoad: [{ errorCode: "Failed", errorMessage: "ვერ ჩაიტვირთა" }] } })
            );

            expect(screen.getByText("ვერ ჩაიტვირთა")).toBeInTheDocument();
            expect(screen.queryByLabelText("პარადიგმა")).not.toBeInTheDocument();
        });

        it("waits while one of the tables is loading", () => {
            renderEditor(existing.path, existing.options({ mdWorkingOnLoadingTables: { MorphemesQuery: true } }));

            expect(screen.queryByLabelText("პარადიგმა")).not.toBeInTheDocument();
        });

        it("takes the rights of its own table", () => {
            const noRights = { create: false, update: false, delete: false };
            renderEditor(
                existing.path,
                existing.options({ dataTypes: [dataType("Other", noRights), dataType("VerbParadigms")] })
            );

            expect(saveButton()).toBeInTheDocument();
        });

        it.each([existing.path, "/verbRowParadigmFormulaEdit"])("keeps what was entered at %s when the tables are reloaded", async (path) => {
            const { store } = renderEditor(path, existing.options());
            await userEvent.setup().selectOptions(paradigmSelect(), "6");

            reloadTables(store);

            expect(paradigmSelect()).toHaveValue("6");
        });

        it("does not let the browser submit the form", () => {
            renderEditor(existing.path, existing.options());

            // false: the default action was prevented
            expect(fireEvent.submit(formOf(saveButton()))).toBe(false);
        });

        it("does not save a form with errors", () => {
            renderEditor("/verbRowParadigmFormulaEdit", loaded());

            fireEvent.submit(formOf(screen.getByRole("button", { name: "შექმნა" })));

            expect(mocks.createVerbParadigmFormula).not.toHaveBeenCalled();
        });

        it.each(["შენახვა", "უარი"])("clears the old errors on '%s'", async (name) => {
            const { store } = renderEditor(existing.path, existing.options({ alerts }));

            await userEvent.setup().click(screen.getByRole("button", { name }));

            expect(store.getState().alertState.alert).toEqual({});
        });

        it("shows no progress while nothing is being saved", () => {
            renderEditor(existing.path, existing.options());

            expect(within(saveButton()).queryByRole("status", { hidden: true })).not.toBeInTheDocument();
        });

        it.each(["creating", "updating"] as const)("shows the progress while %s", (action) => {
            mocks.status[action] = true;
            renderEditor(existing.path, existing.options());

            expect(within(saveButton()).getByRole("status", { hidden: true })).toBeInTheDocument();
        });

        it("asks about a formula without a name with an empty name", async () => {
            const nameless = formula();
            nameless.verbParadigmFormula.vprSample = "";
            const user = userEvent.setup();
            renderEditor(existing.path, loaded({ verbParadigmFormulaForEdit: nameless }));

            await user.click(screen.getByRole("button", { name: /წაშლა/ }));

            expect(within(await screen.findByRole("dialog")).getByText(/ ""$/)).toBeInTheDocument();
        });
    });
});
