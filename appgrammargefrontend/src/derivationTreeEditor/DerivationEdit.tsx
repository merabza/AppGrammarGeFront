//DerivationEdit.tsx

import { useEffect, useCallback, useMemo, useRef, type FC } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Form, Row, Col } from "react-bootstrap";

import StatusConfirmRejectPart from "./StatusConfirmRejectPart";
import { useCheckLoadMdTables } from "../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables";
import { useCheckLoadDerivationFormulas } from "../modelOverview/formulasHooks/useCheckLoadDerivationFormulas";
import {
  type DerivationBranchData,
  type DerivationPredecessorModel,
  derivationBranchDataSchema,
} from "./TypesAndSchemas/DerivationBranchDataTypeAndSchema";
import { useAppDispatch, useAppSelector } from "../appcarcass/redux/hooks";
import {
  clearForConfirmRootsPagesMemo,
  clearMemo,
} from "../redux/slices/rootsSlice";
import { useClearTablesFromRepo } from "../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo";
import { useClearRootsByDerivation } from "./derivationCrudHooks/useClearRootsByDerivation";
import type {
  DerivationType,
  Morpheme,
  MorphemeGroup,
  MorphemeRange,
  MorphemeRangeByDerivationType,
  PhoneticsChangeQueryModel,
} from "../masterData/mdTypes";
import {
  clearAllAlerts,
  EAlertKind,
  setAlertClientRunTimeError,
} from "../appcarcass/redux/slices/alertSlice";
import { createFormulaFormData } from "./FormulasModule";
import { useLazyGetOneDerivationBranchByIdQuery } from "../redux/api/derivationCrudApi";
import { useCheckLoadRootsByBranchId } from "./derivationCrudHooks/useCheckLoadRootsByBranchId";
import WaitPage from "../appcarcass/common/WaitPage";
import { useCreateOrUpdateDerivationBranch } from "./derivationCrudHooks/useCreateOrUpdateDerivationBranch";
import EditorHeader from "../appcarcass/editorParts/EditorHeader";
import { useDeleteDerivationBranch } from "./derivationCrudHooks/useDeleteDerivationBranch";
import { setDeleteFailureDerivation } from "../redux/slices/derivationCrudSlice";
import { useConfirmRejectDerivationBranch } from "./derivationCrudHooks/useConfirmRejectDerivationBranch";
import OnePlaintextRow from "../appcarcass/editorParts/OnePlaintextRow";
import OneStrongLabel from "../appcarcass/editorParts/OneStrongLabel";
import OneComboBoxControl from "../appcarcass/editorParts/OneComboBoxControl";
import BasesAndFreeMorphemes from "./BasesAndFreeMorphemes";
import OneSaveCancelButtons from "../appcarcass/editorParts/OneSaveCancelButtons";
import OneErrorRow from "../appcarcass/editorParts/OneErrorRow";
import { useAlert } from "../appcarcass/hooks/useAlert";
import type { Err } from "../appcarcass/redux/types/errorTypes";
import AlertMessages from "../appcarcass/common/AlertMessages";
import { useForman } from "../appcarcass/hooks/useForman";
import { isAllowEditAndDelete } from "./dteFunctions";
import { useCheckLoadLookupTables } from "../appcarcass/masterdata/masterDataHooks/useCheckLoadLookupTables";
import type { ILookup } from "../appcarcass/redux/types/masterdataTypes";
import MultiCombEditor from "../appcarcass/editorParts/MultiCombEditor";
import { ETableName } from "../masterData/tableNames";
import { useMorphemeRanges } from "../masterData/useMorphemeRanges";

const DerivationEdit: FC = () => {
  const navigate = useNavigate();

  const { rootId: fromParamsRootId } = useParams<string>();
  const { dbrId: fromParamsDbrId } = useParams<string>();

  //1. იდენტიფიკატორები მისამართიდან
  const currentRootId = fromParamsRootId ? parseInt(fromParamsRootId) : 0;
  const curDbrIdVal = fromParamsDbrId ? parseInt(fromParamsDbrId) : 0;
  //რომელი იდენტიფიკატორისთვის დაიწყო უკვე ჩატვირთვა (ან ახალი ჩანაწერის მომზადება)
  const loadedIdRef = useRef<number | undefined>(undefined);

  const dispatch = useAppDispatch();

  const { mdataRepo, mdLookupRepo, mdWorkingOnLoad, mdWorkingOnLoadingTables } =
    useAppSelector((state) => state.masterDataState);

  const { rootLoading } = useAppSelector((state) => state.rootsState);
  const { derivationFormulas } = useAppSelector(
    (state) => state.modelDataState
  );

  const morphemesQuery = mdataRepo[ETableName.MorphemesQuery] as Morpheme[];
  const morphemeRanges = useMorphemeRanges();
  const derivationTypes = mdataRepo[
    ETableName.DerivationTypes
  ] as DerivationType[];
  const morphemeRangesByDerivationTypes = mdataRepo[
    ETableName.MorphemeRangesByDerivationTypes
  ] as MorphemeRangeByDerivationType[];

  const derivationFormulasQuery = mdLookupRepo[
    ETableName.DerivationFormulasQuery
  ] as ILookup[];
  const morphemeGroups = mdataRepo[
    ETableName.MorphemeGroups
  ] as MorphemeGroup[];
  const classifiers = mdLookupRepo[ETableName.Classifiers] as ILookup[];
  const phoneticsChangesQuery = mdataRepo[
    ETableName.PhoneticsChangesQuery
  ] as PhoneticsChangeQueryModel[];
  const phoneticsTypes = mdLookupRepo[ETableName.PhoneticsTypes] as ILookup[];

  const { derivationBranchForEdit } = useAppSelector(
    (state) => state.derivationCrudState
  );
  const [deleteDerivation, workingOnDeleteDerivationBranch, DeleteFailure] =
    useDeleteDerivationBranch();
  const [createOrUpdateDerivationBranch, creatingOrupdatingDerivationBranch] =
    useCreateOrUpdateDerivationBranch();
  const [
    confirmRejectDerivation,
    workingOnConfirmRejectDerivationBranch,
    confirmRejectFailure,
    clearConfirmRejectFailure,
  ] = useConfirmRejectDerivationBranch();

  //3. ეს არის ის ცხრილები, რომელზეც მოქმედებს ეს კონკრეტული რედაქტორი
  //   const tableNamesForClear = useMemo(() => [], []);

  //4. ეს არის ის ცხრილები, რომლებიდანაც ინფორმაცია სჭირდება ამ რედაქტრს
  const tableNamesForLoadLookup = useMemo(
    () => [
      ETableName.DerivationFormulasQuery,
      ETableName.Classifiers,
      ETableName.PhoneticsTypes,
    ],
    []
  );

  //4. ეს არის ის ცხრილები, რომლებიდანაც ინფორმაცია სჭირდება ამ რედაქტრს
  const tableNamesForLoad = useMemo(
    () => [
      ETableName.DerivationTypes,
      ETableName.MorphemeGroups,
      ETableName.MorphemeRanges,
      ETableName.MorphemeRangeNames,
      ETableName.MorphemeRangesByDerivationTypes,
      ETableName.MorphemesQuery,
      ETableName.PhoneticsChangesQuery,
    ],
    []
  );

  const [checkLoadLookupTables] = useCheckLoadLookupTables();
  const [checkLoadMdTables] = useCheckLoadMdTables();
  const [checkLoadDerivationFormulas, derivFormulasLoading] =
    useCheckLoadDerivationFormulas();
  const [clearTables] = useClearTablesFromRepo();
  const [clearRootsByDerivation] = useClearRootsByDerivation();

  const { user } = useAppSelector((state) => state.userState);

  useEffect(() => {
    checkLoadLookupTables(tableNamesForLoadLookup);
    checkLoadMdTables(tableNamesForLoad);
    // console.log("DerivationEdit useEffect checkLoadDerivationFormulas started");
    checkLoadDerivationFormulas();
    // console.log(
    //   "DerivationEdit useEffect checkLoadDerivationFormulas finished"
    // );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableNamesForLoad, tableNamesForLoadLookup]);

  //6. ფორმის მენეჯერი
  const [
    frm,
    changeField,
    getError,
    getAllErrors,
    clearToDefaults,
    setFormData,
  ] = useForman<typeof derivationBranchDataSchema, DerivationBranchData>(
    derivationBranchDataSchema
  );

  function clearUsedTables() {
    dispatch(clearMemo());
    clearTables(null, tableNamesForLoad);
    if (curDbrIdVal) clearRootsByDerivation(curDbrIdVal);
    dispatch(clearForConfirmRootsPagesMemo());
  }

  const copyMorphemsToMainData = useCallback(
    (
      forForm: DerivationBranchData,
      morphemes: number[],
      ranges: MorphemeRange[]
    ) => {
      const newForm = JSON.parse(
        JSON.stringify(forForm)
      ) as DerivationBranchData;
      newForm.freeMorphemeIds = morphemes
        .map((mrpId) => {
          return mrpId ? morphemesQuery.find((f) => f.mrpId === mrpId) : null;
        })
        .filter(
          (f, index): f is Morpheme =>
            !!f && ranges[index].mrBaseNom === null && !!f.mrpNom
        )
        .map((m) => m.mrpId);
      return newForm;
    },
    [morphemesQuery]
  );

  //დერივაციის ფორმულის მიხედვით: მორფემების ჯგუფის ავტომატური ფონეტიკა და ფორმულაში მონაწილე რანგები,
  //ან შეცდომა, თუ რომელიმე საჭირო ობიექტი ვერ მოიძებნა; undefined, თუ საჭირო ცხრილები ჯერ ჩატვირთული არ არის
  const getFormulaRanges = useCallback(
    (
      derivationFormulaId: number
    ):
      | { autoPhonetics: boolean; rangesInGroup: MorphemeRange[] }
      | Err
      | undefined => {
      //თუ საჭირო ინფორმაცია ჯერ ჩატვირთული არ არის, მაშინ გაგრძელებას აზრი არ აქვს
      if (
        !derivationTypes ||
        !morphemeRanges ||
        !morphemesQuery ||
        !morphemeRangesByDerivationTypes ||
        !derivationFormulas ||
        !morphemeGroups
      )
        return undefined;

      //დერივაციის ფორმულის იდენტიფიკატორის მიხედვით მოხდეს დერივაციის ფორმულის პოვნა
      const derivationFormula = derivationFormulas.find(
        (f) => f.dfId === derivationFormulaId
      );
      if (!derivationFormula)
        return {
          errorCode: "FormulaNotFound",
          errorMessage: "ფორმულა ვერ მოიძებნა",
        } as Err;

      //დერივაციის ტიპის პოვნას აზრი აქვს მხოლოდ იმ შემთხვევაში, თუ დერივაციიც ტიპების ცხრილი ჩატვირთულია
      //მოვძებნოთ დერივაციის ტიპის შესაბამისი ობიექტი
      const derivType = derivationTypes.find(
        (f) => f.drtId === derivationFormula.derivationTypeId
      );
      if (!derivType)
        return {
          errorCode: "DerivationTypeNotFound",
          errorMessage: "დერივაციის ტიპი ვერ მოიძებნა",
        } as Err;

      //დერივაციის ტიპის მიხედვით დადგინდეს მორფემების ჯგუფი
      const morphemeGroup = morphemeGroups.find(
        (mog) => mog.mogId === derivType.morphemeGroupId
      );
      if (!morphemeGroup)
        return {
          errorCode: "MorphemeGroupNotFound",
          errorMessage: "მორფემების ჯგუფი ვერ მოიძებნა",
        } as Err;

      interface MorfemeAndRange {
        morpheme: Morpheme;
        range: MorphemeRange;
      }

      //დავადგინოთ ფორმულაში არსებული მორფემების რანგები და ამოვარჩიოთ მათგან მხოლოდ ისინი,
      //რომლებიც არჩევითია და მითითებულია (-1) , ან ფუძეა და მითითებულია (1)
      const selectableRangeIds = derivationFormula.derivationFormulaDetails
        .map((m) => {
          const morpheme = morphemesQuery.find((f) => f.mrpId === m); //აქ იყო m.morphemeId თუ მარტო ეს ერთი რიცხვია დეტალებში, ასე უნდა დარჩერს
          const range = morphemeRanges.find(
            (f) => f.mrId === morpheme?.morphemeRangeId
          );
          return { morpheme, range } as MorfemeAndRange;
        })
        .filter(
          (f) =>
            f.range.morphemeGroupId === morphemeGroup.mogId &&
            ((f.range.mrSelectable && f.morpheme.mrpNom === -1) ||
              (f.range.mrBaseNom !== null && f.morpheme.mrpNom === 1))
        )
        .map((m) => m.range.mrId);

      //ამოვკრიბოთ იმ რანგების შესახებ ინფორმაცია, რომლებიც მონაწილეობენ ამ ტიპის დერივაციის ფორმირებაში
      const morphemeRangeIdsByDT = morphemeRangesByDerivationTypes
        .filter(
          (f) => f.derivationTypeId === derivationFormula.derivationTypeId
        )
        .map((m) => m.morphemeRangeId);

      //დერივაციის ტიპში მითითებული ჯგუფის მიხედვით ამოვკრიბოთ რანგების შესაბამისი ობიექტები
      //თან გავითვალისწინოთ რომ ამ დერივაციის ტიპში ეს რანგი უნდა მონაწილეობდეს თუ არა
      const rangesInGroup = morphemeRanges
        .filter(
          (f) =>
            f.morphemeGroupId === derivType.morphemeGroupId &&
            (f.mrBaseNom !== null || f.mrSelectable) &&
            morphemeRangeIdsByDT.includes(f.mrId) &&
            selectableRangeIds.includes(f.mrId)
        )
        .sort((a, b) => a.mrPosition - b.mrPosition);

      return { autoPhonetics: morphemeGroup.mogAutoPhonetics, rangesInGroup };
    },
    [
      derivationTypes,
      morphemeGroups,
      morphemeRanges,
      morphemesQuery,
      morphemeRangesByDerivationTypes,
      derivationFormulas,
    ]
  );

  //ფორმის ახალი ობიექტი მითითებული დერივაციის ფორმულით და მის რანგებზე გადანაწილებული თავისუფალი მორფემებით
  const setderivationFormula = useCallback(
    (
      curForm: DerivationBranchData,
      newderivationFormulaId: number
    ): DerivationBranchData | undefined => {
      const formulaRanges = getFormulaRanges(newderivationFormulaId);
      //თუ საჭირო ინფორმაცია ჯერ ჩატვირთული არ არის, მაშინ გაგრძელებას აზრი არ აქვს
      if (!formulaRanges) return curForm;

      //დავამზადოთ ფორმის ახალი ობიექტი
      const newForm = JSON.parse(
        JSON.stringify(curForm)
      ) as DerivationBranchData; // { ...curForm } as InflectionData;

      if ("errorCode" in formulaRanges) {
        dispatch(setAlertClientRunTimeError(formulaRanges));
        return newForm;
      }

      //დავაფიქსიროთ დერივაციის ტიპი
      newForm.derivationBranch.derivationFormulaId = newderivationFormulaId;
      const formulaFormDataType = createFormulaFormData(
        [],
        [],
        formulaRanges.rangesInGroup,
        newForm.freeMorphemeIds,
        morphemesQuery,
        true
      );

      if (formulaFormDataType.error)
        dispatch(setAlertClientRunTimeError(formulaFormDataType.error));

      return copyMorphemsToMainData(
        newForm,
        formulaFormDataType.morphemes,
        formulaFormDataType.ranges
      );
    },
    [getFormulaRanges, morphemesQuery, copyMorphemsToMainData, dispatch]
  );

  //ფორმულის რანგები, მათში მორფემები და ავტომატური ფონეტიკა ფორმის მიმდინარე მონაცემებიდან გამოითვლება
  const { curRanges, curMorphemes, autoPhonetics } = useMemo(() => {
    const notReady = {
      curRanges: [] as MorphemeRange[],
      curMorphemes: [] as number[],
      autoPhonetics: false,
    };
    if (!frm || !frm.derivationBranch || !frm.freeMorphemeIds || !morphemesQuery)
      return notReady;
    const formulaRanges = getFormulaRanges(
      frm.derivationBranch.derivationFormulaId
    );
    if (!formulaRanges || "errorCode" in formulaRanges) return notReady;
    const formulaFormDataType = createFormulaFormData(
      [],
      [],
      formulaRanges.rangesInGroup,
      frm.freeMorphemeIds,
      morphemesQuery,
      true
    );
    return {
      curRanges: formulaFormDataType.ranges,
      curMorphemes: formulaFormDataType.morphemes,
      autoPhonetics: formulaRanges.autoPhonetics,
    };
  }, [frm, getFormulaRanges, morphemesQuery]);

  const [getOneDerivationBranchById, { isLoading: loadingDerivationBranch }] =
    useLazyGetOneDerivationBranchByIdQuery();
  const [checkLoadRootsByBranchId] = useCheckLoadRootsByBranchId();

  //7. იდენტიფიკატორის ეფექტი
  useEffect(() => {
    //ვამოწმებთ მისამართში შეიცვალა თუ არა იდენტიფიკატორი
    if (loadedIdRef.current !== curDbrIdVal) {
      //შეცვლილა

      //გავასუფთავოთ შეცდომები, სანამ ახლების დაგროვებას დავიწყებთ
      dispatch(clearAllAlerts());

      //დავიმახსოვროთ შეცვლილი იდენტიფიკატორი
      loadedIdRef.current = curDbrIdVal;
      if (curDbrIdVal) {
        //თუ იდენტიფიკატორი კარგია, ჩავტვირთოთ ბაზიდან ინფორმაცია
        getOneDerivationBranchById(curDbrIdVal);
        checkLoadRootsByBranchId(curDbrIdVal);
        //თუ ეს ჩანაწერი უკვე ჩატვირთულია, ფორმა ქვემოთვე შეივსება
      } else {
        //ახალი სარედაქტირებელი ობიექტის შექმნა
        clearToDefaults();
        return;
      }
    }

    //აქ თუ მოვედით, ესეიგი იდენტიფიკატორი იგივეა და კომპონენტის თვისებები შეიცვალა
    //ანუ სავარაუდოდ ჩატვირთვა დამთავრდა
    //თუმცა მაინც უნდა დავრწმუნდეთ
    //ან თუ ახალი ჩანაწერი იქნება, ჩატვირთვას არ ველოდებით
    //ან თუ ჩატვირთვა კი დასრულდა, მაგრამ ჩატვირთულიობიექტი მაინც შევამოწმოთ
    if (
      loadingDerivationBranch ||
      !fromParamsDbrId ||
      !derivationBranchForEdit ||
      //ჩატვირთული ჩანაწერი სხვა (წინა) დერივაციისაა
      derivationBranchForEdit.derivationBranch.dbrId !== curDbrIdVal ||
      mdWorkingOnLoad ||
      Object.values(mdWorkingOnLoadingTables).some((s: boolean) => s) ||
      !derivationTypes ||
      !morphemeGroups ||
      !morphemeRanges ||
      !classifiers ||
      !morphemesQuery ||
      !morphemeRangesByDerivationTypes ||
      derivFormulasLoading ||
      !derivationFormulas ||
      rootLoading
    )
      return;

    const newForm = setderivationFormula(
      derivationBranchForEdit,
      derivationBranchForEdit.derivationBranch.derivationFormulaId
    );
    if (newForm) setFormData(newForm);
  }, [
    curDbrIdVal,
    fromParamsRootId,
    fromParamsDbrId,
    loadingDerivationBranch,
    derivationBranchForEdit,
    derivationTypes,
    morphemeGroups,
    morphemeRanges,
    classifiers,
    morphemeRangesByDerivationTypes,
    morphemesQuery,
    derivFormulasLoading,
    derivationFormulas,
    mdWorkingOnLoad,
    mdWorkingOnLoadingTables,
    rootLoading,
  ]);

  const [ApiLoadHaveErrors] = useAlert(EAlertKind.ApiLoad);

  if (ApiLoadHaveErrors)
    return (
      <div>
        <h5>ჩატვირთვის პრობლემა</h5>
        <AlertMessages alertKind={EAlertKind.ApiLoad} />
      </div>
    );

  if (
    loadingDerivationBranch ||
    mdWorkingOnLoad ||
    Object.values(mdWorkingOnLoadingTables).some((s: boolean) => s) ||
    derivFormulasLoading ||
    rootLoading
  )
    //თუ ინფორმაციის ჩატვირთვა ჯერ კიდევ მიმდინარეობა
    return <WaitPage />;
  // console.log("DerivationEdit Check mdRepo=", mdRepo);

  // console.log("DerivationEdit Check Load", {
  //   curDbrIdVal,
  //   derivationBranchForEdit,
  //   derivationFormulasQuery,
  //   morphemeRanges,
  //   classifiers,
  //   morphemeGroups,
  //   derivationTypes,
  //   morphemesQuery,
  //   morphemeRangesByDerivationTypes,
  //   phoneticsChangesQuery,
  //   phoneticsTypes,
  //   derivationFormulas,
  //   frm,
  // });

  //8. ჩატვირთვის შემოწმება
  //თუ იდენტიფიკატორი წესიერია და ჩატვირთული ობიექტი ჯერ არ არის, ან საჭირო ცხრილები ჩატვირთული არ არის

  if (
    (curDbrIdVal && !derivationBranchForEdit) ||
    !derivationFormulasQuery ||
    !morphemeRanges ||
    !classifiers ||
    !morphemeGroups ||
    !derivationTypes ||
    !morphemesQuery ||
    !morphemeRangesByDerivationTypes ||
    !phoneticsChangesQuery ||
    !phoneticsTypes ||
    !derivationFormulas ||
    !frm ||
    !frm.derivationBranch
  ) {
    return (
      <div>
        <h5>ინფორმაციის ჩატვირთვის პრობლემა!</h5>
        <AlertMessages alertKind={EAlertKind.ApiLoad} />
      </div>
    );
  }

  //9. შეცდომების შესახებ ინფორმაცია გამოიყენება საბმიტის ფუნქციაში
  const allErrors = getAllErrors();
  const haveErrors = allErrors !== "";

  //10. საბმიტის ფუნქცია
  function handleSubmit(e: React.SyntheticEvent) {
    e.preventDefault();
    dispatch(clearAllAlerts());
    if (haveErrors) return;

    //გადავიტანოთ ფორმის მონაცემები ძირითად მონაცემებში
    //წავშალოთ ფორმის ინფორმაცია, რადგან ის საჭირო არ არის შენახვისას
    const currentForm = JSON.parse(JSON.stringify(frm)) as DerivationBranchData;

    currentForm.derivationPredecessors.forEach((pred, index, arr) => {
      if (pred.phoneticsChangeId === 0) arr[index].phoneticsChangeId = null;
    });

    //გასუფთავება ფორმას საწყის მნიშვნელობებზე აბრუნებს, ამიტომ მხოლოდ წარმატებული შენახვის შემდეგ ხდება
    createOrUpdateDerivationBranch(currentRootId, currentForm, clearUsedTables);
  }

  const derivationBranchResultName =
    frm && frm.derivationBranch && frm.derivationBranch.dbrBaseName
      ? frm.derivationBranch.dbrBaseName
      : "";
  const userHasConfirmRight =
    user?.appClaims.some((s) => s === "Confirm") ?? false;

  const allowEditAndDelete = isAllowEditAndDelete(
    curDbrIdVal,
    user?.userName,
    frm.derivationBranch.creator,
    frm.derivationBranch.recordStatusId,
    userHasConfirmRight
  );

  // const allowEditAndDelete =
  //   (userHasConfirmRight &&
  //     frm.derivationBranch &&
  //     frm.derivationBranch.recordStatusId !== 1 &&
  //     frm.derivationBranch.recordStatusId !== 0) ||
  //   (!userHasConfirmRight && frm.derivationBranch.recordStatusId !== 1);

  return (
    <Row>
      <Col md="6">
        <AlertMessages alertKind={EAlertKind.ClientRunTime} />
        <Form onSubmit={handleSubmit}>
          <EditorHeader
            //ახალ ჩანაწერს EditorHeader undefined-ით ცნობს, აქ კი ახალი ჩანაწერის იდენტიფიკატორი 0-ია
            curIdVal={curDbrIdVal || undefined}
            EditorName="დერივაცია"
            EditorNameGenitive="დერივაციის"
            EditedObjectName={derivationBranchResultName}
            workingOnDelete={workingOnDeleteDerivationBranch}
            DeleteFailure={DeleteFailure}
            onDelete={() => {
              deleteDerivation(curDbrIdVal, currentRootId, clearUsedTables);
            }}
            onClearDeletingFailure={() => {
              dispatch(setDeleteFailureDerivation(false));
            }}
            allowDelete={allowEditAndDelete}
          />

          {!!curDbrIdVal &&
            userHasConfirmRight &&
            frm.derivationBranch.recordStatusId !== undefined &&
            frm.derivationBranch.recordStatusId !== 2 && (
              <StatusConfirmRejectPart
                recordStatusId={frm.derivationBranch.recordStatusId}
                creator={frm.derivationBranch.creator}
                applier={frm.derivationBranch.applier}
                workingOnConfirmReject={workingOnConfirmRejectDerivationBranch}
                confirmRejectFailure={confirmRejectFailure}
                onConfirmRejectClick={(confirm, withAllDescendants) => {
                  confirmRejectDerivation(
                    curDbrIdVal,
                    currentRootId,
                    confirm,
                    withAllDescendants,
                    clearUsedTables
                  );
                }}
                onClearConfirmRejectFailure={() => {
                  clearConfirmRejectFailure();
                }}
              />
            )}

          <OnePlaintextRow
            controlId="result"
            label="შედეგი"
            text={derivationBranchResultName}
          />
          <OneStrongLabel
            controlId="mainParametersLabel"
            label="მთავარი პარამეტრები"
          />

          <OneComboBoxControl
            controlId="derivationBranch.classifierId"
            label="კლასიფიკატორი"
            value={frm.derivationBranch.classifierId}
            dataMember={classifiers}
            firstItem={{ id: 0, name: "არცერთი" }}
            valueMember="id"
            displayMember="name"
            sortByDisplayMember={true}
            getError={getError}
            firstItemIsSelectable
            onChangeValue={changeField}
          />

          <OneComboBoxControl
            controlId="derivationBranch.derivationFormulaId"
            label="დერივაციის მოდელი"
            value={frm.derivationBranch.derivationFormulaId}
            dataMember={derivationFormulasQuery}
            firstItem={{ id: 0, name: "აირჩიე დერივაციის მოდელი" }}
            valueMember="id"
            displayMember="name"
            sortByDisplayMember={true}
            getError={getError}
            onChangeValue={(_, value) => {
              const newForm = setderivationFormula(frm, value);
              if (newForm) setFormData(newForm);
            }}
          />

          {!!frm.derivationBranch.derivationFormulaId && (
            <div>
              <BasesAndFreeMorphemes
                ranges={curRanges}
                morphemes={curMorphemes}
                morphemesQuery={morphemesQuery}
                phoneticsTypes={phoneticsTypes}
                phoneticsChangesQuery={phoneticsChangesQuery}
                morphemesdPath="morphemes"
                getError={getError}
                selectPhoneticsType={false}
                autoPhonetics={autoPhonetics}
                predecessors={frm.derivationPredecessors}
                onMorphemeChange={(index, value) => {
                  const newMorphemes = [...curMorphemes];
                  newMorphemes[index] = value;
                  //გავუგზავნოთ ახალი ფორმა ფორმის მენეჯერს.
                  setFormData(
                    copyMorphemsToMainData(frm, newMorphemes, curRanges)
                  );
                }}
                onPredecessorChange={(baseNom, item) => {
                  //console.log("DerivationEdit.js BasesAndFreeMorphemes onPredecessorChange {baseNom, item}=", {baseNom, item})
                  const newForm = JSON.parse(
                    JSON.stringify(frm)
                  ) as DerivationBranchData;

                  let predByBase = newForm.derivationPredecessors.find(
                    (pred) => pred.baseNom === baseNom
                  );
                  if (item) {
                    if (!predByBase) {
                      predByBase = {} as DerivationPredecessorModel;
                      predByBase.baseNom = baseNom;
                      predByBase.parentBranchId = item.itemId;
                      predByBase.phoneticsChangeId = null;
                      newForm.derivationPredecessors.push(predByBase);
                    } else {
                      predByBase.parentBranchId = item.itemId;
                    }
                  } else {
                    if (predByBase) {
                      newForm.derivationPredecessors =
                        newForm.derivationPredecessors.filter(
                          (pred) => pred.baseNom !== baseNom
                        );
                    }
                  }
                  setFormData(newForm);
                }}
                onPredecessorPhoneticsTypeChange={(baseNom, value) => {
                  const newForm = JSON.parse(
                    JSON.stringify(frm)
                  ) as DerivationBranchData;

                  const predByBase = newForm.derivationPredecessors.find(
                    (pred) => pred.baseNom === baseNom
                  );
                  if (!predByBase) return;
                  predByBase.phoneticsChangeId = value;
                  setFormData(newForm);
                }}
              />

              {/* <PhoneticsCombEditor
                                controlGroupId="basePhoneticsCombDetails"
                                label="შედეგის ფონეტიკური შესაძლებლობები"
                                basePhoneticsChanges={
                                    frm.basePhoneticsCombDetails
                                }
                                phoneticsChangesQuery={phoneticsChangesQuery}
                                getError={getError}
                                onChangeValue={changeField}
                                onTrashButtonClick={(index) => {
                                    const newFrm = JSON.parse(
                                        JSON.stringify(frm)
                                    ) as DerivationBranchData;

                                    newFrm.basePhoneticsCombDetails.splice(
                                        index,
                                        1
                                    );
                                    setFormData(newFrm);
                                }}
                                onPlusButtonClick={() => {
                                    const newFrm = JSON.parse(
                                        JSON.stringify(frm)
                                    ) as DerivationBranchData;

                                    newFrm.basePhoneticsCombDetails.push(0);
                                    setFormData(newFrm);
                                }}
                            /> */}

              <MultiCombEditor
                controlGroupId="basePhoneticsCombDetails"
                label="შედეგის ფონეტიკური შესაძლებლობები"
                IntValueList={frm.basePhoneticsCombDetails}
                dataMember={phoneticsChangesQuery.filter(
                  (fc) => !fc.onlyPhoneticsType
                )}
                firstItem={{
                  id: 0,
                  name: "აირჩიე ფონეტიკური ცვლილება",
                }}
                valueMember="phcId"
                displayMember="phcName"
                getError={getError}
                onChangeComboValue={(fieldPath, _index, value) =>
                  changeField(fieldPath, value)
                }
                onTrashButtonClick={(index) => {
                  const newFrm = JSON.parse(
                    JSON.stringify(frm)
                  ) as DerivationBranchData;
                  newFrm.basePhoneticsCombDetails.splice(index, 1);
                  setFormData(newFrm);
                }}
                onPlusButtonClick={() => {
                  const newFrm = JSON.parse(
                    JSON.stringify(frm)
                  ) as DerivationBranchData;

                  newFrm.basePhoneticsCombDetails.push(0);
                  setFormData(newFrm);
                }}
              />
            </div>
          )}
          <OneSaveCancelButtons
            curIdVal={curDbrIdVal}
            haveErrors={haveErrors}
            savingNow={creatingOrupdatingDerivationBranch}
            onCloseClick={() => {
              dispatch(clearAllAlerts());
              navigate(-1); //goBack
            }}
            allowEdit={allowEditAndDelete}
          />
          <OneErrorRow allErrors={allErrors} />
          {/* სერვერის უარი შენახვის ღილაკთან, რომ გრძელ ფორმაშიც გამოჩნდეს */}
          <AlertMessages alertKind={EAlertKind.ApiMutation} />
        </Form>
      </Col>
    </Row>
  );
};

export default DerivationEdit;
