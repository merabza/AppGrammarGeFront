//useConfirmRejectInflection.ts

import { useCallback } from "react";
import { useConfirmRejectInflectionChangeMutation } from "../../redux/api/inflectionCrudApi";
import { useOpenInflection } from "./useOpenInflection";

export type fnConfirmRejectInflection = (
    infId: number | undefined,
    dbrId: number | undefined,
    rootId: number | undefined,
    confirm: boolean,
    withAllDescendants: boolean,
    //იძახება მხოლოდ წარმატების შემდეგ, სანამ ხე გაიხსნება
    onDone: () => void
) => void;

export function useConfirmRejectInflection(): [
    fnConfirmRejectInflection,
    boolean,
    boolean,
    () => void
] {
    const [openInflection] = useOpenInflection();
    const [
        ConfirmRejectInflection,
        {
            isLoading: workingOnConfirmRejectInflection,
            isError: confirmRejectFailure,
            reset,
        },
    ] = useConfirmRejectInflectionChangeMutation();

    const confirmRejectInflection = useCallback(
        async (
            infId: number | undefined,
            dbrId: number | undefined,
            rootId: number | undefined,
            confirm: boolean,
            withAllDescendants: boolean,
            onDone: () => void
        ) => {
            if (!infId) return;
            const { error } = await ConfirmRejectInflection({
                infId,
                confirm,
                withAllDescendants,
            });
            //შეცდომას რედაქტორი აჩვენებს და ღია რჩება
            if (error) return;

            onDone();

            await openInflection(infId, dbrId, rootId);
        },
        [ConfirmRejectInflection, openInflection]
    );

    return [
        confirmRejectInflection,
        workingOnConfirmRejectInflection,
        confirmRejectFailure,
        reset,
    ];
}
