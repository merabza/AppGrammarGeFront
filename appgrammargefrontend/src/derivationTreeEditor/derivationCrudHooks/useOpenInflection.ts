//useOpenInflection.ts

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppSelector } from "../../appcarcass/redux/hooks";
import { useLazyGetRootByInflectionIdQuery } from "../../redux/api/rootsApi";
import { getInflectionByIdFromStore } from "./derivationCommonFunctionsModule";
import { funAfterSaveInflection } from "./inflectionCommonFunctionsModule";
import { useReloadRoots } from "./useReloadRoots";

type fnOpenInflection = (
    infId: number,
    dbrId: number | undefined,
    rootId: number | undefined
) => void;

//ხეში ხსნის შეცვლილ ფლექსიას, ან წაშლილის შემდეგ მის ფუძეს
export function useOpenInflection(): [fnOpenInflection, fnOpenInflection] {
    const { rootsRepo } = useAppSelector((state) => state.rootsState);
    const navigate = useNavigate();
    const [getRootByInflectionId] = useLazyGetRootByInflectionIdQuery();
    const [reloadRoots] = useReloadRoots();

    const openParent = useCallback<fnOpenInflection>(
        (infId, dbrId, rootId) => {
            const parentIds =
                getInflectionByIdFromStore(
                    rootsRepo,
                    infId
                )?.inflectionPredecessors.map((ip) => ip.parentBranchId) ?? [];
            const parentId = dbrId || parentIds[0];
            funAfterSaveInflection(
                rootsRepo,
                rootId,
                parentId,
                undefined,
                null,
                navigate
            );
        },
        [rootsRepo, navigate]
    );

    const openInflection = useCallback(
        async (
            infId: number,
            dbrId: number | undefined,
            rootId: number | undefined
        ) => {
            const newRoots = await reloadRoots(getRootByInflectionId, infId);
            if (getInflectionByIdFromStore(newRoots, infId))
                funAfterSaveInflection(
                    newRoots,
                    rootId,
                    dbrId,
                    infId,
                    null,
                    navigate
                );
            else openParent(infId, dbrId, rootId);
        },
        [getRootByInflectionId, reloadRoots, openParent, navigate]
    );

    return [openInflection, openParent];
}
