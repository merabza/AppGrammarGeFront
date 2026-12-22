//useConfirmRejectInflectionVerbComposition.ts

import { useCallback } from "react";

import { useConfirmRejectInflectionVerbCompositionChangeMutation } from "../../redux/api/inflectionVerbCompositionCrudApi";
import { useOpenInflectionVerbComposition } from "./useOpenInflectionVerbComposition";

export type fnConfirmRejectInflectionVerbComposition = (
    ivcId: number | undefined,
    infId: number | undefined,
    dbrId: number | undefined,
    rootId: number | undefined,
    confirm: boolean,
    withAllDescendants: boolean,
    //იძახება მხოლოდ წარმატების შემდეგ, სანამ ხე გაიხსნება
    onDone: () => void
) => void;

export function useConfirmRejectInflectionVerbComposition(): [
    fnConfirmRejectInflectionVerbComposition,
    boolean,
    boolean,
    () => void
] {
    const [openInflectionVerbComposition] = useOpenInflectionVerbComposition();
    const [
        ConfirmRejectInflectionVerbComposition,
        {
            isLoading: workingOnConfirmRejectInflectionVerbComposition,
            isError: confirmRejectFailure,
            reset,
        },
    ] = useConfirmRejectInflectionVerbCompositionChangeMutation();

    const confirmRejectInflectionVerbComposition = useCallback(
        async (
            ivcId: number | undefined,
            infId: number | undefined,
            dbrId: number | undefined,
            rootId: number | undefined,
            confirm: boolean,
            withAllDescendants: boolean,
            onDone: () => void
        ) => {
            if (!ivcId) return;
            const { error } = await ConfirmRejectInflectionVerbComposition({
                ivcId,
                confirm,
                withAllDescendants,
            });
            //შეცდომას რედაქტორი აჩვენებს და ღია რჩება
            if (error) return;

            onDone();

            await openInflectionVerbComposition(ivcId, infId, dbrId, rootId);
        },
        [ConfirmRejectInflectionVerbComposition, openInflectionVerbComposition]
    );

    return [
        confirmRejectInflectionVerbComposition,
        workingOnConfirmRejectInflectionVerbComposition,
        confirmRejectFailure,
        reset,
    ];
}
