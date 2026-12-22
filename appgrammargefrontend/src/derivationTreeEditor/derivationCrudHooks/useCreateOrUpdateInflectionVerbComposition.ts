//useCreateOrUpdateInflectionVerbComposition.ts

import { useCallback } from "react";

import {
    useCreateInflectionVerbCompositionMutation,
    useUpdateInflectionVerbCompositionMutation,
} from "../../redux/api/inflectionVerbCompositionCrudApi";
import type { InflectionVerbCompositionData } from "../TypesAndSchemas/InflectionVerbCompositionDataTypeAndSchema";
import { useOpenInflectionVerbComposition } from "./useOpenInflectionVerbComposition";

export type fnCreateOrUpdateInflectionVerbComposition = (
    infId: number | undefined,
    dbrId: number | undefined,
    rootId: number | undefined,
    InflectionVerbComposition: InflectionVerbCompositionData,
    //იძახება მხოლოდ წარმატებული შენახვის შემდეგ, სანამ ძირები თავიდან ჩაიტვირთება
    onSaved: () => void
) => void;

export function useCreateOrUpdateInflectionVerbComposition(): [
    fnCreateOrUpdateInflectionVerbComposition,
    boolean
] {
    const [
        createInflectionVerbComposition,
        { isLoading: creatingInflectionVerbComposition },
    ] = useCreateInflectionVerbCompositionMutation();
    const [
        updateInflectionVerbComposition,
        { isLoading: updatingInflectionVerbComposition },
    ] = useUpdateInflectionVerbCompositionMutation();
    const [openInflectionVerbComposition] = useOpenInflectionVerbComposition();

    const createOrUpdateInflectionVerbComposition = useCallback(
        async (
            infId: number | undefined,
            dbrId: number | undefined,
            rootId: number | undefined,
            InflectionVerbComposition: InflectionVerbCompositionData,
            onSaved: () => void
        ) => {
            //ახალ ჩანაწერს იდენტიფიკატორი ჯერ არ აქვს. მისამართი ამისთვის არ გამოდგება: მოსაგვარებელი საკითხებიდან
            //ჩანაწერი მხოლოდ თავისი იდენტიფიკატორით იხსნება, ფუძისა და ძირის გარეშე
            let recordId = InflectionVerbComposition.inflectionVerbComposition.ivcId;
            if (recordId) {
                const { data: duplicateId, error } = await updateInflectionVerbComposition(
                    InflectionVerbComposition
                );
                //შეცდომას რედაქტორი აჩვენებს, შეყვანილი მონაცემები კი ფორმაში რჩება
                if (error) return;
                //დამოწმების უფლების გარეშე ცვლილება ჩანაწერის დუბლიკატში ინახება
                recordId = duplicateId || recordId;
            } else {
                const { data, error } = await createInflectionVerbComposition(
                    InflectionVerbComposition
                );
                if (error) return;
                recordId = data.inflectionVerbComposition.ivcId;
            }

            onSaved();

            await openInflectionVerbComposition(recordId, infId, dbrId, rootId);
        },
        [createInflectionVerbComposition, updateInflectionVerbComposition, openInflectionVerbComposition]
    );

    return [
        createOrUpdateInflectionVerbComposition,
        creatingInflectionVerbComposition || updatingInflectionVerbComposition,
    ];
}
