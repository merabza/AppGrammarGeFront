//derivationCrudSlice.ts

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { DerivationBranchData } from "../../derivationTreeEditor/TypesAndSchemas/DerivationBranchDataTypeAndSchema";

export interface IDerivationsCrudState {
    DeleteFailureDerivation: boolean;
    derivationBranchForEdit: DerivationBranchData | null;
}

const initialState: IDerivationsCrudState = {
    DeleteFailureDerivation: false,
    derivationBranchForEdit: null,
};

export const derivationCrudSlice = createSlice({
    initialState,
    name: "derivationCrudSlice",
    reducers: {
        //////////////////////////////////////
        setDerivationBranchForEdit: (
            state,
            action: PayloadAction<DerivationBranchData>
        ) => {
            state.derivationBranchForEdit = action.payload;
        },
        //////////////////////////////////////
        setDeleteFailureDerivation: (state, action: PayloadAction<boolean>) => {
            state.DeleteFailureDerivation = action.payload;
        },

        //////////////////////////////////////
    },
});

export default derivationCrudSlice.reducer;

export const {
    setDerivationBranchForEdit,
    setDeleteFailureDerivation,
} = derivationCrudSlice.actions;
