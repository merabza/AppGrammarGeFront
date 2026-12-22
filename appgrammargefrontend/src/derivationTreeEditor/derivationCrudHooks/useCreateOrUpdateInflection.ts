//useCreateOrUpdateInflection.ts

import { useCallback } from "react";
import {
    useCreateInflectionMutation,
    useUpdateInflectionMutation,
} from "../../redux/api/inflectionCrudApi";
import type { InflectionData } from "../TypesAndSchemas/InflectionDataTypeAndSchema";
import { useOpenInflection } from "./useOpenInflection";

export type fnCreateOrUpdateInflection = (
    curDbrIdVal: number | undefined,
    rootId: number | undefined,
    Inflection: InflectionData,
    //იძახება მხოლოდ წარმატებული შენახვის შემდეგ, სანამ ძირები თავიდან ჩაიტვირთება
    onSaved: () => void
) => void;

export function useCreateOrUpdateInflection(): [
    fnCreateOrUpdateInflection,
    boolean
] {
    const [createInflection, { isLoading: creatingInflection }] =
        useCreateInflectionMutation();
    const [updateInflection, { isLoading: updatingInflection }] =
        useUpdateInflectionMutation();
    const [openInflection] = useOpenInflection();

    const createOrUpdateInflection = useCallback(
        async (
            dbrId: number | undefined,
            rootId: number | undefined,
            Inflection: InflectionData,
            onSaved: () => void
        ) => {
            //ახალ ჩანაწერს იდენტიფიკატორი ჯერ არ აქვს. მისამართი ამისთვის არ გამოდგება: მოსაგვარებელი საკითხებიდან
            //ჩანაწერი მხოლოდ თავისი იდენტიფიკატორით იხსნება, ფუძისა და ძირის გარეშე
            let recordId = Inflection.inflection.infId;
            if (recordId) {
                const { data: duplicateId, error } = await updateInflection(
                    Inflection
                );
                //შეცდომას რედაქტორი აჩვენებს, შეყვანილი მონაცემები კი ფორმაში რჩება
                if (error) return;
                //დამოწმების უფლების გარეშე ცვლილება ჩანაწერის დუბლიკატში ინახება
                recordId = duplicateId || recordId;
            } else {
                const { data, error } = await createInflection(Inflection);
                if (error) return;
                recordId = data.inflection.infId;
            }

            onSaved();

            await openInflection(recordId, dbrId, rootId);
        },
        [createInflection, updateInflection, openInflection]
    );

    return [createOrUpdateInflection, creatingInflection || updatingInflection];
}
