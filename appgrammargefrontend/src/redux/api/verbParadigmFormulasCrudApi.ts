//verbParadigmFormulasCrudApi.ts

import { createApi } from "@reduxjs/toolkit/query/react";
import { jwtBaseQuery } from "../../appcarcass/redux/api/jwtBaseQuery";
import {
    setAlertApiLoadError,
    setAlertApiMutationError,
} from "../../appcarcass/redux/slices/alertSlice";
import { buildErrorMessage } from "../../appcarcass/redux/types/errorTypes";
// import { redirect } from "react-router-dom";
// import { redirect } from "react-router-dom";
import type {
    CreateUpdateVerbParadigmFormulaFormData,
    VerbParadigmFormulaFormData,
} from "../../modelOverview/VerbParadigmFormulaData";
import { setVerbParadigmFormulaForEdit } from "../slices/verbParadigmFormulasCrudSlice";
import {
    clearVerbParadigmFormulas,
    removeVerbParadigmFormula,
} from "../slices/modelDataSlice";
import { clearFormulaCounts } from "../clearFormulaCounts";
import { ETableName } from "../../masterData/tableNames";
import type { NavigateFunction } from "react-router-dom";

export const verbParadigmFormulasCrudApi = createApi({
    reducerPath: "verbParadigmFormulasCrudApi",
    baseQuery: jwtBaseQuery,
    endpoints: (builder) => ({
        //////////////////////////////////////////////////////
        getOneVerbParadigmFormulaById: builder.query<
            VerbParadigmFormulaFormData,
            number
        >({
            query(vprId) {
                return {
                    url: `/modeleditor/verbParadigmformula/${vprId}`,
                };
            },
            async onQueryStarted(_, { dispatch, queryFulfilled }) {
                try {
                    const queryResult = await queryFulfilled;
                    const { data } = queryResult;
                    // console.log(
                    //   "verbParadigmFormulasCrudApi getOneVerbParadigmFormulaById data=",
                    //   data
                    // );
                    dispatch(setVerbParadigmFormulaForEdit(data));
                } catch (error) {
                    dispatch(setAlertApiLoadError(buildErrorMessage(error)));
                }
            },
        }),
        ////////////////////////////////////////////////////
        createVerbParadigmFormula: builder.mutation<
            VerbParadigmFormulaFormData,
            CreateUpdateVerbParadigmFormulaFormData
        >({
            query({ verbParadigmFormulaFormData }) {
                return {
                    url: `/modeleditor/verbParadigmformula`,
                    method: "POST",
                    body: verbParadigmFormulaFormData,
                };
            },
            async onQueryStarted({ navigate }, { dispatch, queryFulfilled }) {
                try {
                    const queryResult = await queryFulfilled;
                    const { data } = queryResult;
                    dispatch(setVerbParadigmFormulaForEdit(data));
                    //სერვერის პასუხამდე გახსნილ გვერდს ძველი სია შეიძლება ჰქონდეს ჩატვირთული
                    dispatch(clearVerbParadigmFormulas());
                    clearFormulaCounts(
                        dispatch,
                        ETableName.VerbParadigmNamesQuery
                    );
                    navigate(
                        `/verbRowParadigmFormulas/${data.verbParadigmFormula.verbParadigmId}/${data.verbParadigmFormula.vprId}`
                    );
                } catch (error) {
                    dispatch(
                        setAlertApiMutationError(buildErrorMessage(error))
                    );
                }
            },
        }),
        //////////////////////////////////////////////////////
        updateVerbParadigmFormula: builder.mutation<
            void,
            CreateUpdateVerbParadigmFormulaFormData
        >({
            query({ verbParadigmFormulaFormData }) {
                return {
                    url: `/modeleditor/verbParadigmformula/${verbParadigmFormulaFormData.verbParadigmFormula.vprId}`,
                    method: "PUT",
                    body: verbParadigmFormulaFormData,
                };
            },
            async onQueryStarted(
                { verbParadigmFormulaFormData, navigate },
                { dispatch, queryFulfilled }
            ) {
                try {
                    await queryFulfilled;
                    const vprId =
                        verbParadigmFormulaFormData.verbParadigmFormula.vprId;
                    //სერვერის პასუხამდე გახსნილ გვერდს ძველი სია შეიძლება ჰქონდეს ჩატვირთული
                    dispatch(clearVerbParadigmFormulas());
                    clearFormulaCounts(
                        dispatch,
                        ETableName.VerbParadigmNamesQuery
                    );
                    navigate(
                        `/verbRowParadigmFormulas/${verbParadigmFormulaFormData.verbParadigmFormula.verbParadigmId}/${vprId}`
                    );
                } catch (error) {
                    dispatch(
                        setAlertApiMutationError(buildErrorMessage(error))
                    );
                }
            },
        }),
        //////////////////////////////////////////////////////
        deleteVerbParadigmFormula: builder.mutation<
            void,
            { vprId: number; paradigmId: number; navigate: NavigateFunction }
        >({
            query({ vprId }) {
                return {
                    url: `/modeleditor/verbParadigmformula/${vprId}`,
                    method: "DELETE",
                };
            },
            async onQueryStarted(
                { vprId, paradigmId, navigate },
                { dispatch, queryFulfilled }
            ) {
                try {
                    await queryFulfilled;
                    //წაშლილი ფორმულა ქეშირებული სიიდანაც უნდა წაიშალოს
                    dispatch(removeVerbParadigmFormula({ paradigmId, vprId }));
                    clearFormulaCounts(
                        dispatch,
                        ETableName.VerbParadigmNamesQuery
                    );
                    navigate(`/verbRowParadigmFormulas/${paradigmId}`);
                } catch (error) {
                    // dispatch(setDeleteFailureVerbParadigm(true));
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
    useLazyGetOneVerbParadigmFormulaByIdQuery,
    useCreateVerbParadigmFormulaMutation,
    useUpdateVerbParadigmFormulaMutation,
    useDeleteVerbParadigmFormulaMutation,
} = verbParadigmFormulasCrudApi;
