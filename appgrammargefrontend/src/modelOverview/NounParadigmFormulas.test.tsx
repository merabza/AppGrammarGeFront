//NounParadigmFormulas.test.tsx

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NounParadigmFormula } from "../masterData/mdTypes";
import {
    createFormulaTestStore,
    dataType,
    inflectionTables,
    type FormulaTestStoreOptions,
} from "../testUtils/formulaTestStore";
import NounParadigmFormulas from "./NounParadigmFormulas";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    checkLoadNounParadigmFormulas: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { formulasLoading: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("./formulasHooks/useCheckloadNounParadigmFormulas", () => ({
    useCheckLoadNounParadigmFormulas: () => [mocks.checkLoadNounParadigmFormulas, mocks.status.formulasLoading],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tables = {
    ...inflectionTables,
    GrammarCases: [
        { grcId: 2, grcName: "ნათესაობითი", sortId: 2 },
        { grcId: 1, grcName: "სახელობითი", sortId: 1 },
    ],
    NounNumbers: [
        { nnnId: 1, nnnName: "მხოლობითი", sortId: 1 },
        { nnnId: 2, nnnName: "მრავლობითი", sortId: 2 },
    ],
    NounParadigms: [
        { npnId: 3, npnKey: "kaci", npnName: "კაცი" },
        { npnId: 4, npnKey: "qali", npnName: "ქალი" },
    ],
};

function formula(
    nprId: number,
    nprOrderInParadigm: number,
    nprSample: string,
    grammarCaseId: number,
    nounNumberId: number,
    morphemeIds: number[]
): NounParadigmFormula {
    return { nprId, nprOrderInParadigm, nprSample, grammarCaseId, nounNumberId, morphemeIds };
}

// paradigm 3 lists its formulas out of order
const nounParadigmFormulas = {
    3: [formula(7, 1, "კაცის", 2, 1, [1012, 1001]), formula(6, 0, "კაცი", 1, 1, [1001])],
    4: [formula(9, 0, "ქალმა", 1, 2, [1011])],
};

function loaded(options: FormulaTestStoreOptions = {}): FormulaTestStoreOptions {
    return { tables, dataTypes: [dataType("NounParadigms")], nounParadigmFormulas, ...options };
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
                    <Route path="/nounParadigmFormulas/:paradigmId/:formulaId" element={<NounParadigmFormulas />} />
                    <Route path="/nounParadigmFormulas/:paradigmId" element={<NounParadigmFormulas />} />
                </Routes>
                <GoTo to="/nounParadigmFormulas/4" />
                <GoTo to="/nounParadigmFormulas/3/7" />
            </MemoryRouter>
        </Provider>
    );
    return { store };
}

// the cells of the rows: number, sample, formula, case, number of the noun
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

describe("NounParadigmFormulas", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.formulasLoading = false;
        Element.prototype.scrollIntoView = vi.fn();
    });

    it("asks once for the tables it needs and for the formulas of the paradigm of the address", () => {
        renderPage("/nounParadigmFormulas/3", loaded());

        expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
        expect(mocks.checkLoadMdTables).toHaveBeenCalledWith([
            "MorphemeRanges",
            "MorphemesQuery",
            "InflectionBlocks",
            "InflectionTypes",
            "MorphemeRangesByInflectionBlocks",
            "GrammarCases",
            "NounNumbers",
            "NounParadigms",
        ]);
        expect(mocks.checkLoadNounParadigmFormulas).toHaveBeenCalledTimes(1);
        expect(mocks.checkLoadNounParadigmFormulas).toHaveBeenCalledWith(3);
    });

    it("shows the formulas of the paradigm of the address in their order", () => {
        renderPage("/nounParadigmFormulas/3", loaded());

        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("სახელის პარადიგმა კაცი (2)");
        expect(rows()).toEqual([
            ["1", "კაცი", "ი", "სახელობითი", "მხოლობითი"],
            ["2", "კაცის", "ი-ის", "ნათესაობითი", "მხოლობითი"],
        ]);
    });

    it("links to the editors of the formulas and of a new one", () => {
        renderPage("/nounParadigmFormulas/3", loaded());

        const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
        expect(links).toEqual([
            "/NounParadigmsOverview/NounParadigms/3",
            "/nounParadigmFormulaEdit",
            "/nounParadigmFormulaEdit/6",
            "/nounParadigmFormulaEdit/7",
        ]);
    });

    it("loads and shows the formulas of the other paradigm when the address moves to it", async () => {
        renderPage("/nounParadigmFormulas/3", loaded());

        await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /nounParadigmFormulas/4" }));

        expect(mocks.checkLoadNounParadigmFormulas).toHaveBeenCalledTimes(2);
        expect(mocks.checkLoadNounParadigmFormulas).toHaveBeenLastCalledWith(4);
        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("სახელის პარადიგმა ქალი (1)");
        expect(rows()).toEqual([["1", "ქალმა", "მა", "სახელობითი", "მრავლობითი"]]);
    });

    it("does not load again when only the formula of the address changes, and marks that formula", async () => {
        renderPage("/nounParadigmFormulas/3", loaded());

        await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /nounParadigmFormulas/3/7" }));

        expect(mocks.checkLoadNounParadigmFormulas).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("cell", { name: "კაცის" })).toHaveClass("backLigth");
        expect(screen.getByRole("cell", { name: "კაცი" })).not.toHaveClass("backLigth");
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });

    it("filters the formulas by the grammar case", async () => {
        renderPage("/nounParadigmFormulas/3", loaded());

        await userEvent.setup().selectOptions(screen.getByLabelText("ბრუნვა"), "2");

        expect(rows()).toEqual([["1", "კაცის", "ი-ის", "ნათესაობითი", "მხოლობითი"]]);
    });

    it("waits while the formulas are loading", () => {
        mocks.status.formulasLoading = true;
        renderPage("/nounParadigmFormulas/3", loaded());

        expect(screen.getByText("მიმდინარეობს ჩატვირთვა...")).toBeInTheDocument();
    });

    it("reports a loading problem while the formulas of the paradigm are not there", () => {
        renderPage("/nounParadigmFormulas/5", loaded());

        expect(mocks.checkLoadNounParadigmFormulas).toHaveBeenCalledWith(5);
        expect(screen.getByRole("heading", { name: "ინფორმაციის ჩატვირთვის პრობლემა" })).toBeInTheDocument();
    });
});
