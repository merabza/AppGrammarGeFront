//clearFormulaCounts.ts

import type { Dispatch } from "@reduxjs/toolkit";
import {
    clearTablesFromRepoAfterCrudOperations,
    setTablesForClearAfterCrudOperations,
} from "../appcarcass/redux/slices/masterdataSlice";

//პარადიგმების სიაში ფორმულების რაოდენობაა, ამიტომ ფორმულის შეცვლის შემდეგ თავიდან უნდა ჩაიტვირთოს.
//clearTablesFromRepo აქ არ გამოდგება: ის მხოლოდ mdLookupRepo-ს ასუფთავებს და არა mdataRepo-ს
export function clearFormulaCounts(
    dispatch: Dispatch,
    paradigmNamesTableName: string
) {
    dispatch(setTablesForClearAfterCrudOperations([paradigmNamesTableName]));
    dispatch(clearTablesFromRepoAfterCrudOperations());
}
