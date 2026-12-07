//useClearRootsByInflectionVerbComposition.ts

import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../../appcarcass/redux/hooks";
import { removeRootsFromRepo } from "../../redux/slices/rootsSlice";
import {
    funInflectionPredRoots,
    getInflectionVerbCompositionByIdFromStore,
    getVerbInflectionByIdFromStore,
} from "./derivationCommonFunctionsModule";

export type fnClearRootsByInflectionVerbComposition = (ivcId: number) => void;

export function useClearRootsByInflectionVerbComposition(): [
    fnClearRootsByInflectionVerbComposition
] {
    const dispatch = useAppDispatch();

    const { rootsRepo } = useAppSelector((state) => state.rootsState);

    const clearRootsByInflectionVerbComposition = useCallback(
        (ivcId: number) => {
            const composition = getInflectionVerbCompositionByIdFromStore(
                rootsRepo,
                ivcId
            );
            const predRootIds = (
                composition?.inflectionVerbCompositionPredecessors ?? []
            ).flatMap((itm) =>
                funInflectionPredRoots(
                    getVerbInflectionByIdFromStore(
                        rootsRepo,
                        itm.parentInflectionId
                    ),
                    rootsRepo
                )
            );
            dispatch(removeRootsFromRepo(predRootIds));
        },
        [dispatch, rootsRepo]
    );

    return [clearRootsByInflectionVerbComposition];
}
