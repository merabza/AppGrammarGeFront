//modelDataSlice.ts

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type {
    DerivationFormula,
    NounParadigmFormula,
    VerbParadigmFormula,
    VerbPersonMarkerFormula,
} from "../../masterData/mdTypes";

export interface IformulasssState {
    derivFormulasLoading: boolean;
    derivationFormulas: DerivationFormula[];
    nounParadigmFormulasLoading: boolean;
    nounParadigmFormulas: { [key: number]: NounParadigmFormula[] };

    verbParadigmFormulasLoading: boolean;
    verbParadigmFormulas: { [key: number]: VerbParadigmFormula[] };

    verbPersonMarkerFormulasLoading: boolean;
    verbPersonMarkerFormulas: { [key: number]: VerbPersonMarkerFormula[] };
}

const initialState: IformulasssState = {
    derivFormulasLoading: false,
    derivationFormulas: [] as DerivationFormula[],

    nounParadigmFormulasLoading: false,
    nounParadigmFormulas: {} as { [key: number]: NounParadigmFormula[] },

    verbParadigmFormulasLoading: false,
    verbParadigmFormulas: {} as { [key: number]: VerbParadigmFormula[] },

    verbPersonMarkerFormulasLoading: false,
    verbPersonMarkerFormulas: {} as {
        [key: number]: VerbPersonMarkerFormula[];
    },
};

export const modelDataSlice = createSlice({
    initialState,
    name: "modelDataSlice",
    reducers: {
        //////////////////////////////////////
        clearDerivFormulas: (state) => {
            state.derivationFormulas = [] as DerivationFormula[];
            state.derivFormulasLoading = false;
        },
        //////////////////////////////////////
        clearNounParadigmFormulas: (state, action: PayloadAction<number[] | undefined>) => {
            const paradigmIdsForClear = action.payload;
            //თუ პარადიგმები მითითებული არ არის, ყველა სია თავიდან ჩასატვირთია
            if (!paradigmIdsForClear) {
                state.nounParadigmFormulas = {};
                state.nounParadigmFormulasLoading = false;
                return;
            }
            paradigmIdsForClear.forEach((paradigmId) => {
                if (paradigmId in state.nounParadigmFormulas)
                    state.nounParadigmFormulas[paradigmId] =
                        [] as NounParadigmFormula[];
            });
            state.nounParadigmFormulasLoading = false;
        },
        //////////////////////////////////////
        clearVerbParadigmFormulas: (state, action: PayloadAction<number[] | undefined>) => {
            const paradigmIdsForClear = action.payload;
            //თუ პარადიგმები მითითებული არ არის, ყველა სია თავიდან ჩასატვირთია
            if (!paradigmIdsForClear) {
                state.verbParadigmFormulas = {};
                state.verbParadigmFormulasLoading = false;
                return;
            }
            paradigmIdsForClear.forEach((paradigmId) => {
                if (paradigmId in state.verbParadigmFormulas)
                    state.verbParadigmFormulas[paradigmId] =
                        [] as VerbParadigmFormula[];
            });
            state.verbParadigmFormulasLoading = false;
        },
        //////////////////////////////////////
        clearVerbPersonMarkerFormulas: (
            state,
            action: PayloadAction<number[] | undefined>
        ) => {
            const paradigmIdsForClear = action.payload;
            //თუ პარადიგმები მითითებული არ არის, ყველა სია თავიდან ჩასატვირთია
            if (!paradigmIdsForClear) {
                state.verbPersonMarkerFormulas = {};
                state.verbPersonMarkerFormulasLoading = false;
                return;
            }
            paradigmIdsForClear.forEach((paradigmId) => {
                if (paradigmId in state.verbPersonMarkerFormulas)
                    state.verbPersonMarkerFormulas[paradigmId] =
                        [] as VerbPersonMarkerFormula[];
            });
            state.verbPersonMarkerFormulasLoading = false;
        },
        //////////////////////////////////////
        removeNounParadigmFormula: (
            state,
            action: PayloadAction<{ paradigmId: number; nprId: number }>
        ) => {
            const { paradigmId, nprId } = action.payload;
            if (paradigmId in state.nounParadigmFormulas)
                state.nounParadigmFormulas[paradigmId] =
                    state.nounParadigmFormulas[paradigmId].filter(
                        (f) => f.nprId !== nprId
                    );
        },
        //////////////////////////////////////
        removeVerbParadigmFormula: (
            state,
            action: PayloadAction<{ paradigmId: number; vprId: number }>
        ) => {
            const { paradigmId, vprId } = action.payload;
            if (paradigmId in state.verbParadigmFormulas)
                state.verbParadigmFormulas[paradigmId] =
                    state.verbParadigmFormulas[paradigmId].filter(
                        (f) => f.vprId !== vprId
                    );
        },
        //////////////////////////////////////
        removeVerbPersonMarkerFormula: (
            state,
            action: PayloadAction<{ paradigmId: number; vpmprId: number }>
        ) => {
            const { paradigmId, vpmprId } = action.payload;
            if (paradigmId in state.verbPersonMarkerFormulas)
                state.verbPersonMarkerFormulas[paradigmId] =
                    state.verbPersonMarkerFormulas[paradigmId].filter(
                        (f) => f.vpmprId !== vpmprId
                    );
        },
        //////////////////////////////////////
        setDerivationFormulas: (
            state,
            action: PayloadAction<DerivationFormula[]>
        ) => {
            const data = action.payload;
            state.derivationFormulas = data;
        },
        //////////////////////////////////////
        setNounParadigmFormulas: (
            state,
            action: PayloadAction<{
                paradigmId: number;
                data: NounParadigmFormula[];
            }>
        ) => {
            const payload = action.payload;
            state.nounParadigmFormulas[payload.paradigmId] = payload.data;
        },
        //////////////////////////////////////
        setVerbParadigmFormulas: (
            state,
            action: PayloadAction<{
                paradigmId: number;
                data: VerbParadigmFormula[];
            }>
        ) => {
            const payload = action.payload;
            state.verbParadigmFormulas[payload.paradigmId] = payload.data;
        },
        //////////////////////////////////////
        setVerbPersonMarkerFormulas: (
            state,
            action: PayloadAction<{
                paradigmId: number;
                data: VerbPersonMarkerFormula[];
            }>
        ) => {
            const payload = action.payload;
            state.verbPersonMarkerFormulas[payload.paradigmId] = payload.data;
        },
        /////////////////////////////////////
    },
});

export default modelDataSlice.reducer;

export const {
    setDerivationFormulas,
    clearDerivFormulas,
    setNounParadigmFormulas,
    clearNounParadigmFormulas,
    setVerbParadigmFormulas,
    clearVerbParadigmFormulas,
    setVerbPersonMarkerFormulas,
    clearVerbPersonMarkerFormulas,
    removeNounParadigmFormula,
    removeVerbParadigmFormula,
    removeVerbPersonMarkerFormula,
} = modelDataSlice.actions;
