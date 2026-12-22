//useConfirmRejectDerivationBranch.ts

import { useCallback } from "react";

import { useConfirmRejectDerivationBranchChangeMutation } from "../../redux/api/derivationCrudApi";
import { useOpenDerivationBranch } from "./useOpenDerivationBranch";

export type fnConfirmRejectDerivationBranch = (
    curDbrIdVal: number | undefined,
    rootId: number | undefined,
    confirm: boolean,
    withAllDescendants: boolean,
    //იძახება მხოლოდ წარმატების შემდეგ, სანამ ხე გაიხსნება
    onDone: () => void
) => void;

export function useConfirmRejectDerivationBranch(): [
    fnConfirmRejectDerivationBranch,
    boolean,
    boolean,
    () => void
] {
    const [openDerivationBranch] = useOpenDerivationBranch();
    const [
        ConfirmRejectDerivationBranch,
        {
            isLoading: workingOnConfirmRejectDerivationBranch,
            isError: confirmRejectFailure,
            reset,
        },
    ] = useConfirmRejectDerivationBranchChangeMutation();

    const confirmRejectDerivation = useCallback(
        async (
            dbrId: number | undefined,
            rootId: number | undefined,
            confirm: boolean,
            withAllDescendants: boolean,
            onDone: () => void
        ) => {
            if (!dbrId) return;
            const { error } = await ConfirmRejectDerivationBranch({
                dbrId,
                confirm,
                withAllDescendants,
            });
            //შეცდომას რედაქტორი აჩვენებს და ღია რჩება
            if (error) return;

            onDone();

            await openDerivationBranch(dbrId, rootId);
        },
        [ConfirmRejectDerivationBranch, openDerivationBranch]
    );

    return [
        confirmRejectDerivation,
        workingOnConfirmRejectDerivationBranch,
        confirmRejectFailure,
        reset,
    ];
}
