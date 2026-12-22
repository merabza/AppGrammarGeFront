//recountPagesTables.test.tsx

import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import type { FC } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import alertReducer from "../appcarcass/redux/slices/alertSlice";
import dataTypesReducer from "../appcarcass/redux/slices/dataTypesSlice";
import masterDataReducer from "../appcarcass/redux/slices/masterdataSlice";
import navMenuReducer from "../appcarcass/redux/slices/navMenuSlice";
import { ETableName } from "../masterData/tableNames";
import filteredReducer from "../redux/slices/filteredSlice";
import { dataType } from "../testUtils/formulaTestStore";
import ActantCombinationsReCounter from "./ActantCombinationsReCounter";
import CreateAfterDominantPersonMarkers from "./CreateAfterDominantPersonMarkers";
import CreateForRecountVerbPersonMarkers from "./CreateForRecountVerbPersonMarkers";
import CreateVerbPersonMarkerCombinationFormulaDetails from "./CreateVerbPersonMarkerCombinationFormulaDetails";
import CreateVerbPersonMarkerCombinations from "./CreateVerbPersonMarkerCombinations";

vi.mock("../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables", () => ({
    useCheckLoadMdTables: () => [vi.fn()],
}));
vi.mock("./useCheckLoadFilteredForRecountVerbPersonMarkers", () => ({
    createFilteredForRecountVerbPersonMarkersUrl: () => "",
    useCheckLoadFilteredForRecountVerbPersonMarkers: () => [vi.fn(), false],
}));
vi.mock("./useCheckLoadFilteredVerbPersonMarkerCombinationFormulas", () => ({
    createFilteredVerbPersonMarkerCombinationFormulasUrl: () => "",
    useCheckLoadFilteredVerbPersonMarkerCombinationFormulas: () => [vi.fn(), false],
}));
vi.mock("../appcarcass/redux/api/masterdataApi", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useLazyGetLookupTablesQuery: () => [vi.fn(), { isLoading: false }],
}));
// the grid loads its own data; only the table it is asked for matters here
vi.mock("../appcarcass/masterdata/MdGridView", () => ({
    default: ({ tableName }: { tableName: string }) => <div data-testid="grid">{tableName}</div>,
}));

const reducer = combineReducers({
    alertState: alertReducer,
    dataTypesState: dataTypesReducer,
    filteredState: filteredReducer,
    masterDataState: masterDataReducer,
    navMenuState: navMenuReducer,
});

// every table is loaded under the exact name that the server gives it
function renderPage(Page: FC) {
    const initial = reducer(undefined, { type: "@@test/init" });
    const names = Object.values(ETableName);
    const store = configureStore({
        reducer,
        preloadedState: {
            ...initial,
            masterDataState: {
                ...initial.masterDataState,
                mdataRepo: Object.fromEntries(names.map((name) => [name, []])),
            },
            navMenuState: { ...initial.navMenuState, isMenuLoading: false },
            dataTypesState: {
                ...initial.dataTypesState,
                dataTypes: names.map((name) => ({ ...dataType(name), nameFieldName: "name", keyFieldName: "key" })),
            },
        },
        middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    render(
        <Provider store={store}>
            <MemoryRouter>
                <Page />
            </MemoryRouter>
        </Provider>
    );
}

const actantTables = ["ActantGrammarCases", "ActantPositions", "ActantTypes", "ActantGroups", "VerbTransitions"];

describe("tables of the person marker recount pages", () => {
    it.each<[string, FC, string[], string[]]>([
        [
            "ActantCombinationsReCounter",
            ActantCombinationsReCounter,
            ["ActantPositions", "VerbNumbers", "VerbPersons"],
            ["ActantCombinationDetails"],
        ],
        [
            "CreateAfterDominantPersonMarkers",
            CreateAfterDominantPersonMarkers,
            [...actantTables, "VerbPersons", "VerbNumbers", "VerbTypes", "VerbSeries"],
            [
                "ActantGrammarCasesByActantTypes",
                "ActantTypesByVerbTypes",
                "DominantActants",
                "AfterDominantPersonMarkers",
            ],
        ],
        [
            "CreateVerbPersonMarkerCombinations",
            CreateVerbPersonMarkerCombinations,
            [...actantTables, "VerbPluralityTypes", "VerbTypes", "VerbPersonMarkerParadigms", "VerbSeries"],
            [
                "ActantGrammarCasesByActantTypes",
                "ActantTypesByVerbTypes",
                "PluralityChangesByVerbTypes",
                "VerbPersonMarkerCombinations",
            ],
        ],
        [
            "CreateForRecountVerbPersonMarkers",
            CreateForRecountVerbPersonMarkers,
            [
                ...actantTables,
                "VerbPluralityTypes",
                "VerbPersons",
                "VerbNumbers",
                "VerbTypes",
                "VerbPersonMarkerParadigms",
                "VerbSeries",
            ],
            [
                "ActantGrammarCasesByActantTypes",
                "ActantTypesByVerbTypes",
                "PluralityChangesByVerbTypes",
                "VerbPersonMarkerParadigmChanges",
                "VerbPluralityTypeChanges",
                "ForRecountVerbPersonMarkers",
            ],
        ],
        [
            "CreateVerbPersonMarkerCombinationFormulaDetails",
            CreateVerbPersonMarkerCombinationFormulaDetails,
            ["VerbPluralityTypes", "VerbPersonMarkerParadigms", "VerbTypes", "VerbSeries"],
            ["VerbPersonMarkerCombinations"],
        ],
    ])("%s lists its tables by their exact names", (_name, Page, lists, grids) => {
        renderPage(Page);

        const newRecordLinks = screen.getAllByRole("link", { name: "+" }).map((link) => link.getAttribute("href"));
        expect(newRecordLinks).toEqual(lists.map((name) => `/mdItemEdit/${name}`));
        expect(screen.getAllByTestId("grid").map((grid) => grid.textContent)).toEqual(grids);
    });
});
