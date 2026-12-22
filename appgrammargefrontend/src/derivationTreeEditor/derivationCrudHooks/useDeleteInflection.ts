//useDeleteInflection.ts

import { useCallback } from "react";
import { useDeleteInflectionMutation } from "../../redux/api/inflectionCrudApi";
import { useOpenInflection } from "./useOpenInflection";

export type fnDeleteInflection = (
    infId: number | undefined,
    dbrId: number | undefined,
    rootId: number | undefined,
    //იძახება მხოლოდ წარმატების შემდეგ, სანამ ხე გაიხსნება
    onDone: () => void
) => void;

export function useDeleteInflection(): [fnDeleteInflection, boolean, boolean] {
    const [, openParent] = useOpenInflection();
    const [
        DeleteInflection,
        { isLoading: workingOnDeleteInflection, isError: DeleteFailure },
    ] = useDeleteInflectionMutation();

    const deleteInflection = useCallback(
        async (
            infId: number | undefined,
            dbrId: number | undefined,
            rootId: number | undefined,
            onDone: () => void
        ) => {
            if (!infId) return;
            const { error } = await DeleteInflection(infId);
            //შეცდომას რედაქტორი აჩვენებს და ღია რჩება
            if (error) return;

            onDone();

            openParent(infId, dbrId, rootId);
        },
        [DeleteInflection, openParent]
    );

    return [deleteInflection, workingOnDeleteInflection, DeleteFailure];
}
