//derivationFormulasCrudApi.ts

import { createApi } from "@reduxjs/toolkit/query/react";
import { jwtBaseQuery } from "../../appcarcass/redux/api/jwtBaseQuery";
import {
    setAlertApiLoadError,
    setAlertApiMutationError,
} from "../../appcarcass/redux/slices/alertSlice";
import { buildErrorMessage } from "../../appcarcass/redux/types/errorTypes";
import type {
    DerivationFormulaFormData,
    CreateUpdateDerivationFormulaData,
} from "../../modelOverview/DerivationFormulaFormData";
import { setDerivationFormulaForEdit } from "../slices/derivationFormulasCrudSlice";
import { clearDerivFormulas } from "../slices/modelDataSlice";
import { clearTablesFromRepo } from "../../appcarcass/redux/slices/masterdataSlice";
import { ETableName } from "../../masterData/tableNames";
import type { Dispatch } from "@reduxjs/toolkit";
import type { NavigateFunction } from "react-router-dom";
// import { redirect } from "react-router-dom";

//სერვერის პასუხამდე გახსნილ გვერდს ფორმულების ძველი სია შეიძლება ჰქონდეს ჩატვირთული,
//ამიტომ სია სერვერზე ცვლილების დასრულების შემდეგაც უნდა გასუფთავდეს
function clearCachedFormulas(dispatch: Dispatch) {
    dispatch(clearDerivFormulas());
    dispatch(clearTablesFromRepo([ETableName.DerivationFormulasQuery]));
}

export const derivationFormulasCrudApi = createApi({
    reducerPath: "derivationFormulasCrudApi",
    baseQuery: jwtBaseQuery,
    endpoints: (builder) => ({
        //////////////////////////////////////////////////////
        getOneDerivationFormulaById: builder.query<DerivationFormulaFormData, number>({
            query(dfId) {
                return {
                    url: `/modeleditor/derivationformula/${dfId}`,
                };
            },
            async onQueryStarted(_, { dispatch, queryFulfilled }) {
                try {
                    const queryResult = await queryFulfilled;
                    const { data } = queryResult;
                    // console.log(
                    //   "derivationFormulasCrudApi getOneDerivationFormulaById data=",
                    //   data
                    // );
                    dispatch(setDerivationFormulaForEdit(data));
                } catch (error) {
                    dispatch(setAlertApiLoadError(buildErrorMessage(error)));
                }
            },
        }),
        ////////////////////////////////////////////////////
        createDerivationFormula: builder.mutation<DerivationFormulaFormData, CreateUpdateDerivationFormulaData>({
            query({ derivationFormulaFormData }) {
                return {
                    url: `/modeleditor/derivationformula`,
                    method: "POST",
                    body: derivationFormulaFormData,
                };
            },
            async onQueryStarted({ navigate }, { dispatch, queryFulfilled }) {
                try {
                    const queryResult = await queryFulfilled;
                    const { data } = queryResult;
                    dispatch(setDerivationFormulaForEdit(data));
                    clearCachedFormulas(dispatch);
                    navigate(
                        `/derivationFormulasOverview/df/${data.derivationFormula.dfId}`
                    );
                } catch (error) {
                    dispatch(
                        setAlertApiMutationError(buildErrorMessage(error))
                    );
                }
            },
        }),
        //////////////////////////////////////////////////////
        updateDerivationFormula: builder.mutation<void, CreateUpdateDerivationFormulaData>({
            query({ derivationFormulaFormData }) {
                return {
                    url: `/modeleditor/derivationformula/${derivationFormulaFormData.derivationFormula.dfId}`,
                    method: "PUT",
                    body: derivationFormulaFormData,
                };
            },
            async onQueryStarted(
                { derivationFormulaFormData, navigate },
                { dispatch, queryFulfilled }
            ) {
                try {
                    await queryFulfilled;
                    const dfId =
                        derivationFormulaFormData.derivationFormula.dfId;
                    clearCachedFormulas(dispatch);
                    navigate(`/derivationFormulasOverview/df/${dfId}`);
                } catch (error) {
                    dispatch(
                        setAlertApiMutationError(buildErrorMessage(error))
                    );
                }
            },
        }),
        //////////////////////////////////////////////////////
        deleteDerivationFormula: builder.mutation<void, { dfId: number; navigate: NavigateFunction }>({
            query({ dfId }) {
                return {
                    url: `/modeleditor/derivationformula/${dfId}`,
                    method: "DELETE",
                };
            },
            async onQueryStarted({ navigate }, { dispatch, queryFulfilled }) {
                try {
                    await queryFulfilled;
                    clearCachedFormulas(dispatch);
                    navigate("/derivationFormulasOverview");
                } catch (error) {
                    // dispatch(setDeleteFailureDerivation(true));
                    dispatch(
                        setAlertApiMutationError(buildErrorMessage(error))
                    );
                }
            },
        }),
        //////////////////////////////////////////////////////
    }),
});

export const {
    useLazyGetOneDerivationFormulaByIdQuery,
    useCreateDerivationFormulaMutation,
    useUpdateDerivationFormulaMutation,
    useDeleteDerivationFormulaMutation,
} = derivationFormulasCrudApi;
