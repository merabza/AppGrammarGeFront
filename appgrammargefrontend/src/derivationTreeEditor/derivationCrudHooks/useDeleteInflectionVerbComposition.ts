//useDeleteInflectionVerbComposition.ts

import { useCallback } from "react";

import { useDeleteInflectionVerbCompositionMutation } from "../../redux/api/inflectionVerbCompositionCrudApi";
import { useOpenInflectionVerbComposition } from "./useOpenInflectionVerbComposition";

export type fnDeleteInflectionVerbComposition = (
    ivcId: number | undefined,
    infId: number | undefined,
    dbrId: number | undefined,
    rootId: number | undefined,
    //იძახება მხოლოდ წარმატების შემდეგ, სანამ ხე გაიხსნება
    onDone: () => void
) => void;

export function useDeleteInflectionVerbComposition(): [
    fnDeleteInflectionVerbComposition,
    boolean,
    boolean
] {
    const [, openParent] = useOpenInflectionVerbComposition();
    const [
        DeleteInflectionVerbComposition,
        {
            isLoading: workingOnDeleteInflectionVerbComposition,
            isError: DeleteFailure,
        },
    ] = useDeleteInflectionVerbCompositionMutation();

    const deleteInflectionVerbComposition = useCallback(
        async (
            ivcId: number | undefined,
            infId: number | undefined,
            dbrId: number | undefined,
            rootId: number | undefined,
            onDone: () => void
        ) => {
            if (!ivcId) return;
            const { error } = await DeleteInflectionVerbComposition(ivcId);
            //შეცდომას რედაქტორი აჩვენებს და ღია რჩება
            if (error) return;

            onDone();

            openParent(ivcId, infId, dbrId, rootId);
        },
        [DeleteInflectionVerbComposition, openParent]
    );

    return [
        deleteInflectionVerbComposition,
        workingOnDeleteInflectionVerbComposition,
        DeleteFailure,
    ];
}
