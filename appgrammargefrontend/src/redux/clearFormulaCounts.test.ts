//clearFormulaCounts.test.ts

import { expect, it } from "vitest";
import { createFormulaTestStore } from "../testUtils/formulaTestStore";
import { clearFormulaCounts } from "./clearFormulaCounts";

it("drops only the given table, so that it is loaded again", () => {
    const store = createFormulaTestStore({ tables: { NounParadigmNamesQuery: [1], NounParadigms: [2] } });

    clearFormulaCounts(store.dispatch, "NounParadigmNamesQuery");

    expect(store.getState().masterDataState.mdataRepo).toEqual({ NounParadigms: [2] });
});
