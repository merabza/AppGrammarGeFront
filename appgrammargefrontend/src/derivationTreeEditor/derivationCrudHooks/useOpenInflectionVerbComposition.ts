//useOpenInflectionVerbComposition.ts

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppSelector } from "../../appcarcass/redux/hooks";
import { useLazyGetRootByInflectionVerbCompositionIdQuery } from "../../redux/api/rootsApi";
import { getInflectionVerbCompositionByIdFromStore } from "./derivationCommonFunctionsModule";
import { funAfterSaveInflectionVerbComposition } from "./inflectionVerbCompositionCommonFunctionsModule";
import { useReloadRoots } from "./useReloadRoots";

type fnOpenInflectionVerbComposition = (
    ivcId: number,
    infId: number | undefined,
    dbrId: number | undefined,
    rootId: number | undefined
) => void;

//ხეში ხსნის შეცვლილ ზმნურ კომპოზიციას, ან წაშლილის შემდეგ მის ზმნას
export function useOpenInflectionVerbComposition(): [
    fnOpenInflectionVerbComposition,
    fnOpenInflectionVerbComposition
] {
    const { rootsRepo } = useAppSelector((state) => state.rootsState);
    const navigate = useNavigate();
    const [getRootByInflectionVerbCompositionId] =
        useLazyGetRootByInflectionVerbCompositionIdQuery();
    const [reloadRoots] = useReloadRoots();

    const openParent = useCallback<fnOpenInflectionVerbComposition>(
        (ivcId, infId, dbrId, rootId) => {
            const verbIds =
                getInflectionVerbCompositionByIdFromStore(
                    rootsRepo,
                    ivcId
                )?.inflectionVerbCompositionPredecessors.map(
                    (ip) => ip.parentInflectionId
                ) ?? [];
            funAfterSaveInflectionVerbComposition(
                rootsRepo,
                rootId,
                dbrId,
                infId || verbIds[0],
                undefined,
                null,
                navigate
            );
        },
        [rootsRepo, navigate]
    );

    const openInflectionVerbComposition = useCallback(
        async (
            ivcId: number,
            infId: number | undefined,
            dbrId: number | undefined,
            rootId: number | undefined
        ) => {
            const newRoots = await reloadRoots(
                getRootByInflectionVerbCompositionId,
                ivcId
            );
            if (getInflectionVerbCompositionByIdFromStore(newRoots, ivcId))
                funAfterSaveInflectionVerbComposition(
                    newRoots,
                    rootId,
                    dbrId,
                    infId,
                    ivcId,
                    null,
                    navigate
                );
            else openParent(ivcId, infId, dbrId, rootId);
        },
        [
            getRootByInflectionVerbCompositionId,
            reloadRoots,
            openParent,
            navigate,
        ]
    );

    return [openInflectionVerbComposition, openParent];
}
