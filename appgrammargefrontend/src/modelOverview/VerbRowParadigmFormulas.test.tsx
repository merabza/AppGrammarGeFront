//VerbRowParadigmFormulas.test.tsx

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VerbParadigmFormula } from "../masterData/mdTypes";
import {
    createFormulaTestStore,
    dataType,
    inflectionTables,
    type FormulaTestStoreOptions,
} from "../testUtils/formulaTestStore";
import VerbRowParadigmFormulas from "./VerbRowParadigmFormulas";

const mocks = vi.hoisted(() => ({
    checkLoadMdTables: vi.fn(),
    checkLoadVerbParadigmFormulas: vi.fn(),
    // what the hooks report; every test starts with all of it false
    status: { formulasLoading: false },
}));

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [mocks.checkLoadMdTables],
}));
vi.mock("./formulasHooks/useCheckloadVerbParadigmFormulas", () => ({
    useCheckLoadVerbParadigmFormulas: () => [mocks.checkLoadVerbParadigmFormulas, mocks.status.formulasLoading],
}));

// --- the model ---------------------------------------------------------------------------------------------------

const tables = {
    ...inflectionTables,
    VerbTypes: [
        { vtpId: 1, vtpName: "გარდამავალი", vtpVerbPersonsCount: 2, sortId: 1 },
        { vtpId: 2, vtpName: "გარდაუვალი", vtpVerbPersonsCount: 1, sortId: 2 },
    ],
    VerbRows: [
        { vrwId: 1, vrwName: "აწმყო", sortId: 1 },
        { vrwId: 2, vrwName: "უწყვეტელი", sortId: 2 },
    ],
    VerbParadigms: [
        { vpnId: 5, vpnKey: "I", vpnName: "პირველი" },
        { vpnId: 6, vpnKey: "II", vpnName: "მეორე" },
    ],
    VerbPersonMarkerParadigms: [
        { vpmpnId: 1, vpmpnKey: "A", sortId: 2 },
        { vpmpnId: 2, vpmpnKey: "B", sortId: 1 },
    ],
};

function formula(
    vprId: number,
    vprOrderInParadigm: number,
    vprSample: string,
    verbTypeId: number,
    verbRowId: number,
    verbPersonMarkerParadigmId: number,
    morphemeIds: number[]
): VerbParadigmFormula {
    return { vprId, vprOrderInParadigm, vprSample, verbTypeId, verbRowId, verbPersonMarkerParadigmId, morphemeIds };
}

// paradigm 5 lists its formulas out of order
const verbParadigmFormulas = {
    5: [formula(7, 1, "წერებდა", 1, 2, 1, [2012, 2001]), formula(6, 0, "წერს", 1, 1, 2, [2011])],
    6: [formula(9, 0, "ხატავდა", 2, 2, 2, [2012])],
};

function loaded(options: FormulaTestStoreOptions = {}): FormulaTestStoreOptions {
    return { tables, dataTypes: [dataType("VerbParadigms")], verbParadigmFormulas, ...options };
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
                    <Route path="/verbRowParadigmFormulas/:paradigmId/:formulaId" element={<VerbRowParadigmFormulas />} />
                    <Route path="/verbRowParadigmFormulas/:paradigmId" element={<VerbRowParadigmFormulas />} />
                </Routes>
                <GoTo to="/verbRowParadigmFormulas/6" />
                <GoTo to="/verbRowParadigmFormulas/5/7" />
            </MemoryRouter>
        </Provider>
    );
    return { store };
}

// the cells of the rows: number, sample, formula, verb type, verb row, person marker paradigm
function rows() {
    return within(screen.getByRole("table"))
        .getAllByRole("row")
        .slice(1)
        .map((row) =>
            within(row)
                .getAllByRole("cell")
                .slice(0, 6)
                .map((cell) => cell.textContent)
        );
}

describe("VerbRowParadigmFormulas", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.status.formulasLoading = false;
        Element.prototype.scrollIntoView = vi.fn();
    });

    it("asks once for the tables it needs and for the formulas of the paradigm of the address", () => {
        renderPage("/verbRowParadigmFormulas/5", loaded());

        expect(mocks.checkLoadMdTables).toHaveBeenCalledTimes(1);
        expect(mocks.checkLoadMdTables).toHaveBeenCalledWith([
            "MorphemeRanges",
            "MorphemesQuery",
            "InflectionBlocks",
            "InflectionTypes",
            "MorphemeRangesByInflectionBlocks",
            "VerbTypes",
            "VerbRows",
            "VerbParadigms",
            "VerbPersonMarkerParadigms",
        ]);
        expect(mocks.checkLoadVerbParadigmFormulas).toHaveBeenCalledTimes(1);
        expect(mocks.checkLoadVerbParadigmFormulas).toHaveBeenCalledWith(5);
    });

    it("shows the formulas of the paradigm of the address in their order", () => {
        renderPage("/verbRowParadigmFormulas/5", loaded());

        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("ზმნის მწკრივების პარადიგმა I - პირველი (2)");
        expect(rows()).toEqual([
            ["1", "წერს", "ი", "გარდამავალი", "აწმყო", "B"],
            ["2", "წერებდა", "ებ-და", "გარდამავალი", "უწყვეტელი", "A"],
        ]);
    });

    it("links to the editors of the formulas and of a new one", () => {
        renderPage("/verbRowParadigmFormulas/5", loaded());

        const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
        expect(links).toEqual([
            "/VerbRowParadigmsOverview/VerbParadigms/5",
            "/verbRowParadigmFormulaEdit",
            "/verbRowParadigmFormulaEdit/6",
            "/verbRowParadigmFormulaEdit/7",
        ]);
    });

    it("loads and shows the formulas of the other paradigm when the address moves to it", async () => {
        renderPage("/verbRowParadigmFormulas/5", loaded());

        await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /verbRowParadigmFormulas/6" }));

        expect(mocks.checkLoadVerbParadigmFormulas).toHaveBeenCalledTimes(2);
        expect(mocks.checkLoadVerbParadigmFormulas).toHaveBeenLastCalledWith(6);
        expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("ზმნის მწკრივების პარადიგმა II - მეორე (1)");
        expect(rows()).toEqual([["1", "ხატავდა", "და", "გარდაუვალი", "უწყვეტელი", "B"]]);
    });

    it("does not load again when only the formula of the address changes, and marks that formula", async () => {
        renderPage("/verbRowParadigmFormulas/5", loaded());

        await userEvent.setup().click(screen.getByRole("button", { name: "გადასვლა /verbRowParadigmFormulas/5/7" }));

        expect(mocks.checkLoadVerbParadigmFormulas).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("cell", { name: "წერებდა" })).toHaveClass("backLigth");
        expect(screen.getByRole("cell", { name: "წერს" })).not.toHaveClass("backLigth");
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });

    it("filters the formulas by the verb row", async () => {
        renderPage("/verbRowParadigmFormulas/5", loaded());

        await userEvent.setup().selectOptions(screen.getByLabelText("მწკრივი"), "2");

        expect(rows()).toEqual([["1", "წერებდა", "ებ-და", "გარდამავალი", "უწყვეტელი", "A"]]);
    });

    it("waits while the formulas are loading", () => {
        mocks.status.formulasLoading = true;
        renderPage("/verbRowParadigmFormulas/5", loaded());

        expect(screen.getByText("მიმდინარეობს ჩატვირთვა...")).toBeInTheDocument();
    });

    it("reports a loading problem while the formulas of the paradigm are not there", () => {
        renderPage("/verbRowParadigmFormulas/8", loaded());

        expect(mocks.checkLoadVerbParadigmFormulas).toHaveBeenCalledWith(8);
        expect(screen.getByRole("heading", { name: /ჩატვირთვის პრობლემა/ })).toBeInTheDocument();
    });
});
