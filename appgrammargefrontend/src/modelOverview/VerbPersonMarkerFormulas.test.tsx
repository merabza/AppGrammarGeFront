//VerbPersonMarkerFormulas.test.tsx

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VerbPersonMarkerFormula } from "../masterData/mdTypes";
import {
    createFormulaTestStore,
    dataType,
    inflectionTables,
    type FormulaTestStoreOptions,
} from "../testUtils/formulaTestStore";
import VerbPersonMarkerFormulas from "./VerbPersonMarkerFormulas";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    checkLoadVerbPersonMarkerFormulas: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { formulasLoading: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("./formulasHooks/useCheckLoadVerbPersonMarkerFormulas", () => ({
    useCheckLoadVerbPersonMarkerFormulas: () => [
        mocks.checkLoadVerbPersonMarkerFormulas,
        mocks.status.formulasLoading,
    ],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tables = {
    ...inflectionTables,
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
    VerbPersonMarkerParadigms: [
        { vpmpnId: 1, vpmpnKey: "A", sortId: 2 },
        { vpmpnId: 2, vpmpnKey: "B", sortId: 1 },
    ],
};

function formula(
    vpmprId: number,
    vprOrderInParadigm: number,
    verbPluralityTypeId: number,
    verbNumberId: number,
    verbPersonId: number,
    morphemeIds: number[]
): VerbPersonMarkerFormula {
    return { vpmprId, vpmpnKey: "", vprOrderInParadigm, verbPluralityTypeId, verbNumberId, verbPersonId, morphemeIds };
}

// paradigm 2 lists its formulas out of order
const verbPersonMarkerFormulas = {
    2: [formula(7, 1, 1, 2, 1, [2111, 2101]), formula(6, 0, 1, 1, 3, [2102])],
    1: [formula(9, 0, 2, 1, 1, [2101])],
};

// the page reads its rights from the person marker paradigms, like its editor
function loaded(options: FormulaTestStoreOptions = {}): FormulaTestStoreOptions {
    return { tables, dataTypes: [dataType("VerbPersonMarkerParadigms")], verbPersonMarkerFormulas, ...options };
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

function renderPage(path: string, options: FormulaTestStoreOptions) {
    const store = createFormulaTestStore(options);
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route
                        path="/verbPersonMarkerFormulas/:paradigmId/:formulaId"
                        element={<VerbPersonMarkerFormulas />}
                    />
                    <Route path="/verbPersonMarkerFormulas/:paradigmId" element={<VerbPersonMarkerFormulas />} />
                </Routes>
                <GoTo to="/verbPersonMarkerFormulas/1" />
                <GoTo to="/verbPersonMarkerFormulas/2/7" />
            </MemoryRouter>
        </Provider>
    );
    return { store };
}

// the cells of the rows: number, formula, plurality, verb number, verb person
function rows() {
    return within(screen.getByRole("table"))
        .getAllByRole("row")
        .slice(1)
        .map((row) =>
            within(row)
                .getAllByRole("cell")
                .slice(0, 5)
                .map((cell) => cell.textContent)
        );
}

describe("VerbPersonMarkerFormulas", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.formulasLoading = false;
        Element.prototype.scrollIntoView = vi.fn();
    });

    it("asks once for the tables it needs and for the formulas of the paradigm of the address", () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
        expect(mocks.checkLoadMdTables).toHaveBeenCalledWith([
            "MorphemeRanges",
            "MorphemesQuery",
            "InflectionBlocks",
            "InflectionTypes",
            "MorphemeRangesByInflectionBlocks",
            "VerbPluralityTypes",
            "VerbPersons",
            "VerbNumbers",
            "VerbPersonMarkerParadigms",
        ]);
        expect(mocks.checkLoadVerbPersonMarkerFormulas).toHaveBeenCalledTimes(1);
        expect(mocks.checkLoadVerbPersonMarkerFormulas).toHaveBeenCalledWith(2);
    });

    it("shows the formulas of the paradigm of the address in their order", () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("ზმნის პირის ნიშნების პარადიგმა B (2)");
        expect(rows()).toEqual([
            ["1", "გ", "მხოლობითობა", "მხოლობითი", "მესამე პირი"],
            ["2", "ვ-თ", "მხოლობითობა", "მრავლობითი", "პირველი პირი"],
        ]);
    });

    it("links to the editors of the formulas and of a new one", () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
        expect(links).toEqual([
            "/VerbPersonMarkersOverview/VerbPersonMarkerParadigms/2",
            "/verbPersonMarkerFormulaEdit",
            "/verbPersonMarkerFormulaEdit/6",
            "/verbPersonMarkerFormulaEdit/7",
        ]);
    });

    it("takes its rights from the person marker paradigms, not from the verb paradigms", () => {
        renderPage(
            "/verbPersonMarkerFormulas/2",
            loaded({
                dataTypes: [
                    dataType("VerbParadigms"),
                    dataType("VerbPersonMarkerParadigms", { create: false, update: false, delete: false }),
                ],
            })
        );

        const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
        expect(links).toEqual(["/VerbPersonMarkersOverview/VerbPersonMarkerParadigms/2"]);
    });

    it("reports a loading problem without rights on the person marker paradigms", () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded({ dataTypes: [dataType("VerbParadigms")] }));

        expect(screen.getByRole("heading", { name: /ჩატვირთვის პრობლემა/ })).toBeInTheDocument();
    });

    it("loads and shows the formulas of the other paradigm when the address moves to it", async () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /verbPersonMarkerFormulas/1" }));

        expect(mocks.checkLoadVerbPersonMarkerFormulas).toHaveBeenCalledTimes(2);
        expect(mocks.checkLoadVerbPersonMarkerFormulas).toHaveBeenLastCalledWith(1);
        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("ზმნის პირის ნიშნების პარადიგმა A (1)");
        expect(rows()).toEqual([["1", "ვ", "მრავლობითობა", "მხოლობითი", "პირველი პირი"]]);
    });

    it("does not load again when only the formula of the address changes, and marks that formula", async () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /verbPersonMarkerFormulas/2/7" }));

        expect(mocks.checkLoadVerbPersonMarkerFormulas).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("cell", { name: "ვ-თ" })).toHaveClass("backLigth");
        expect(screen.getByRole("cell", { name: "გ" })).not.toHaveClass("backLigth");
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });

    it("filters the formulas by the verb person", async () => {
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        await userEvent.setup().selectOptions(screen.getByLabelText("ზმნის პირი"), "1");

        expect(rows()).toEqual([["1", "ვ-თ", "მხოლობითობა", "მრავლობითი", "პირველი პირი"]]);
    });

    it("waits while the formulas are loading", () => {
        mocks.status.formulasLoading = true;
        renderPage("/verbPersonMarkerFormulas/2", loaded());

        expect(screen.getByText("მიმდინარეობს ჩატვირთვა...")).toBeInTheDocument();
    });

    it("reports a loading problem while the formulas of the paradigm are not there", () => {
        renderPage("/verbPersonMarkerFormulas/8", loaded());

        expect(mocks.checkLoadVerbPersonMarkerFormulas).toHaveBeenCalledWith(8);
        expect(screen.getByRole("heading", { name: /ჩატვირთვის პრობლემა/ })).toBeInTheDocument();
    });
});
