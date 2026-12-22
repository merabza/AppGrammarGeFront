//useDeleteDerivationBranch.ts

import { useCallback } from "react";

import { useDeleteDerivationBranchMutation } from "../../redux/api/derivationCrudApi";
import { useOpenDerivationBranch } from "./useOpenDerivationBranch";

export type fnDeleteDerivationBranch = (
    dbrId: number | undefined,
    rootId: number | undefined,
    //იძახება მხოლოდ წარმატების შემდეგ, სანამ ხე გაიხსნება
    onDone: () => void
) => void;

export function useDeleteDerivationBranch(): [
    fnDeleteDerivationBranch,
    boolean,
    boolean
] {
    const [, openParent] = useOpenDerivationBranch();
    const [
        DeleteDerivationBranch,
        { isLoading: workingOnDeleteDerivationBranch, isError: DeleteFailure },
    ] = useDeleteDerivationBranchMutation();

    const deleteDerivation = useCallback(
        async (
            dbrId: number | undefined,
            rootId: number | undefined,
            onDone: () => void
        ) => {
            if (!dbrId) return;
            const { error } = await DeleteDerivationBranch(dbrId);
            //შეცდომას რედაქტორი აჩვენებს და ღია რჩება
            if (error) return;

            onDone();

            openParent(dbrId, rootId);
        },
        [DeleteDerivationBranch, openParent]
    );

    return [deleteDerivation, workingOnDeleteDerivationBranch, DeleteFailure];
}
