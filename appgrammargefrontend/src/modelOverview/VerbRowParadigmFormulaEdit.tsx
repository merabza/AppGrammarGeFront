//VerbRowParadigmFormulaEdit.tsx

import { useEffect, useCallback, useMemo, useRef, type FC } from "react";
import { Form, Row, Col } from "react-bootstrap";
import { useAppDispatch, useAppSelector } from "../appcarcass/redux/hooks";
import type {
  InflectionBlock,
  InflectionType,
  Morpheme,
  MorphemeRangeByInflectionBlock,
  VerbParadigm,
  VerbRow,
  VerbType,
} from "../masterData/mdTypes";
import type { DataTypeFfModel } from "../appcarcass/redux/types/dataTypesTypes";
import type { VerbPersonMarkerParadigm } from "../redux/types/formulasTypes";
import { useCheckLoadMdTables } from "../appcarcass/masterdata/masterDataHooks/useCheckLoadMdTables";
import { useForman } from "../appcarcass/hooks/useForman";
import {
  type VerbParadigmFormulaFormData,
  VerbParadigmFormulaFormDataSchema,
} from "./VerbParadigmFormulaData";
import { useClearTablesFromRepo } from "../appcarcass/masterdata/masterDataHooks/useClearTablesFromRepo";
import { clearVerbParadigmFormulas } from "../redux/slices/modelDataSlice";
import {
  createFormulaFormData,
  getInflectionBlockRanges,
} from "../derivationTreeEditor/FormulasModule";
import { NzInt } from "../appcarcass/common/myFunctions";
import { useNavigate, useParams } from "react-router-dom";
import {
  useCreateVerbParadigmFormulaMutation,
  useDeleteVerbParadigmFormulaMutation,
  useLazyGetOneVerbParadigmFormulaByIdQuery,
  useUpdateVerbParadigmFormulaMutation,
} from "../redux/api/verbParadigmFormulasCrudApi";
import { useAlert } from "../appcarcass/hooks/useAlert";
import {
  EAlertKind,
  clearAllAlerts,
} from "../appcarcass/redux/slices/alertSlice";
import AlertMessages from "../appcarcass/common/AlertMessages";
import WaitPage from "../appcarcass/common/WaitPage";
import EditorHeader from "../appcarcass/editorParts/EditorHeader";
import OnePlaintextRow from "../appcarcass/editorParts/OnePlaintextRow";
import { getFormulaVisual2 } from "./FormulasModule";
import OneStrongLabel from "../appcarcass/editorParts/OneStrongLabel";
import OneComboBoxControl from "../appcarcass/editorParts/OneComboBoxControl";
import OneSaveCancelButtons from "../appcarcass/editorParts/OneSaveCancelButtons";
import OneErrorRow from "../appcarcass/editorParts/OneErrorRow";
import { ETableName } from "../masterData/tableNames";
import { useMorphemeRanges } from "../masterData/useMorphemeRanges";

const VerbRowParadigmFormulaEdit: FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { mdataRepo, mdWorkingOnLoad, mdWorkingOnLoadingTables } =
    useAppSelector((state) => state.masterDataState);

  const morphemeRanges = useMorphemeRanges();
  const morphemesQuery = mdataRepo[ETableName.MorphemesQuery] as Morpheme[];
  const inflectionBlocks = mdataRepo[
    ETableName.InflectionBlocks
  ] as InflectionBlock[];
  const inflectionTypes = mdataRepo[
    ETableName.InflectionTypes
  ] as InflectionType[];
  const verbParadigms = mdataRepo[ETableName.VerbParadigms] as VerbParadigm[];
  const verbTypes = mdataRepo[ETableName.VerbTypes] as VerbType[];
  const verbRows = mdataRepo[ETableName.VerbRows] as VerbRow[];
  const verbPersonMarkerParadigms = mdataRepo[
    ETableName.VerbPersonMarkerParadigms
  ] as VerbPersonMarkerParadigm[];
  const morphemeRangesByInflectionBlocks = mdataRepo[
    ETableName.MorphemeRangesByInflectionBlocks
  ] as MorphemeRangeByInflectionBlock[];

  const dataTypesState = useAppSelector((state) => state.dataTypesState);
  const dataTypes = dataTypesState.dataTypes as Array<DataTypeFfModel>;

  const [
    getOneVerbParadigmFormulaById,
    { isFetching: loadingVerbParadigmFormula },
  ] = useLazyGetOneVerbParadigmFormulaByIdQuery();

  const { verbParadigmFormulaForEdit } = useAppSelector(
    (state) => state.verbParadigmFormulasCrudState
  );

  //ჩატვირთული ფორმულების პარადიგმები, რომელთა ფორმულებიც შენახვის ან წაშლის შემდეგ უნდა გასუფთავდეს
  const paradigmIdsForClearRef = useRef<number[]>([]);

  //რომელი ჩანაწერიდან მომზადდა ფორმა მიმდინარე იდენტიფიკატორისთვის
  const formDataPreparedFromRef = useRef<VerbParadigmFormulaFormData | "new" | null>(
    null
  );

  const [clearTables] = useClearTablesFromRepo();

  //  console.log("VerbRowParadigmFormulaEdit props=", props);

  const [
    createVerbParadigmFormula,
    { isLoading: creatingVerbParadigmFormula },
  ] = useCreateVerbParadigmFormulaMutation();
  const [
    updateVerbParadigmFormula,
    { isLoading: updatingVerbParadigmFormula },
  ] = useUpdateVerbParadigmFormulaMutation();
  const [
    deleteVerbParadigmFormula,
    { isLoading: deletingVerbParadigmFormula, isError: DeleteFailure },
  ] = useDeleteVerbParadigmFormulaMutation();

  //3. ეს არის ის ცხრილები, რომელზეც მოქმედებს ეს კონკრეტული რედაქტორი
  const tableNamesForClear = useMemo(
    () => [ETableName.VerbRowParadigmRows],
    []
  );

  //4. ეს არის ის ცხრილები, რომლებიდანაც ინფორმაცია სჭირდება ამ რედაქტრს
  const tableNamesForLoad = useMemo(
    () => [
      ETableName.MorphemeRanges,
      ETableName.MorphemeRangeNames,
      ETableName.MorphemesQuery,
      ETableName.InflectionBlocks,
      ETableName.InflectionTypes,
      ETableName.MorphemeRangesByInflectionBlocks,
      ETableName.VerbParadigms,
      ETableName.VerbTypes,
      ETableName.VerbRows,
      ETableName.VerbPersonMarkerParadigms,
    ],
    []
  );

  const [checkLoadMdTables] = useCheckLoadMdTables();

  useEffect(() => {
    checkLoadMdTables(tableNamesForLoad);
  }, [tableNamesForLoad]);

  //console.log("VerbRowParadigmFormulaEdit yupSchema=", yupSchema);

  //6. ფორმის მენეჯერი
  const [
    frm,
    changeField,
    getError,
    getAllErrors,
    clearToDefaults,
    setFormData,
  ] = useForman<
    typeof VerbParadigmFormulaFormDataSchema,
    VerbParadigmFormulaFormData
  >(VerbParadigmFormulaFormDataSchema);

  function clearUsedTables() {
    clearTables(tableNamesForClear, tableNamesForLoad);
    dispatch(clearVerbParadigmFormulas(paradigmIdsForClearRef.current));
  }

  const copyMorphemsToMainData = useCallback(
    (forForm: VerbParadigmFormulaFormData, morphemes: number[]) => {
      const newForm = JSON.parse(
        JSON.stringify(forForm)
      ) as VerbParadigmFormulaFormData;

      //console.log("VerbRowParadigmFormulaEdit copyMorphemsToMainData forForm=", forForm);
      //console.log("VerbRowParadigmFormulaEdit copyMorphemsToMainData newForm=", newForm);

      newForm.morphemeIds = morphemes
        .map((mrpId) => {
          return mrpId ? morphemesQuery.find((f) => f.mrpId === mrpId) : null;
        })
        .filter((f): f is Morpheme => !!f && !!f.mrpNom)
        .map((m) => m.mrpId);
      //გავუგზავნოთ ახალი ფორმა ფორმის მენეჯერს.
      setFormData(newForm);
    },
    [morphemesQuery, setFormData]
  );

  const addForClearParadigmId = useCallback((paradigmId: number) => {
    if (paradigmIdsForClearRef.current.includes(paradigmId)) return;
    paradigmIdsForClearRef.current = [
      ...paradigmIdsForClearRef.current,
      paradigmId,
    ];
  }, []);

  //ფლექსიის ბლოკის ფორმირებაში მონაწილე რანგები
  const rangesInGroup = useMemo(
    () =>
      getInflectionBlockRanges(
        "VerbRowsBlock",
        inflectionBlocks,
        inflectionTypes,
        morphemeRangesByInflectionBlocks,
        morphemeRanges
      ),
    [
      inflectionBlocks,
      inflectionTypes,
      morphemeRangesByInflectionBlocks,
      morphemeRanges,
    ]
  );

  //რანგები და მათში მორფემები ფორმის მიმდინარე მონაცემებიდან გამოითვლება
  const formulaFormDataType = useMemo(() => {
    if (!frm || !frm.morphemeIds || !rangesInGroup || !morphemesQuery)
      return undefined;
    return createFormulaFormData(
      [],
      [],
      rangesInGroup,
      frm.morphemeIds,
      morphemesQuery,
      false,
      true
    );
  }, [frm, rangesInGroup, morphemesQuery]);
  const ranges = formulaFormDataType?.ranges ?? [];
  const morphemes = formulaFormDataType?.morphemes ?? [];

  const prepareFormDataForEdit = useCallback(
    (newForm: VerbParadigmFormulaFormData) => {
      if (!rangesInGroup) return;

      const preparedFormulaFormData = createFormulaFormData(
        [],
        [],
        rangesInGroup,
        newForm.morphemeIds,
        morphemesQuery,
        false,
        true
      );

      //გავუგზავნოთ ახალი ფორმა ფორმის მენეჯერს.
      copyMorphemsToMainData(newForm, preparedFormulaFormData.morphemes);
    },
    [rangesInGroup, morphemesQuery, copyMorphemsToMainData]
  );

  const { formulaId: fromParamsformulaId } = useParams<string>();

  //1. იდენტიფიკატორი მისამართიდან
  const curFormulaIdVal = NzInt(fromParamsformulaId);
  //რომელი იდენტიფიკატორისთვის დაიწყო უკვე ჩატვირთვა (ან ახალი ჩანაწერის მომზადება)
  const loadedIdRef = useRef<number | undefined>(undefined);

  //7. იდენტიფიკატორის ეფექტი
  useEffect(() => {
    //ვამოწმებთ მისამართში შეიცვალა თუ არა იდენტიფიკატორი
    if (loadedIdRef.current !== curFormulaIdVal) {
      //შეცვლილა
      //დავიმახსოვროთ შეცვლილი იდენტიფიკატორი
      loadedIdRef.current = curFormulaIdVal;
      formDataPreparedFromRef.current = null;
      paradigmIdsForClearRef.current = [];
      if (curFormulaIdVal) {
        //თუ იდენტიფიკატორი კარგია, ჩავტვირთოთ ბაზიდან ინფორმაცია
        getOneVerbParadigmFormulaById(curFormulaIdVal);
        //ადრე ჩატვირთული ჩანაწერი შეიძლება მოძველებული იყოს, ახლის მოსვლისას ფორმა თავიდან შეივსება
      } else {
        //ახალი სარედაქტირებელი ობიექტის შექმნა
        clearToDefaults();
      }
    }

    //თუ საჭირო ინფორმაცია ჯერ ჩატვირთული არ არის, მაშინ გაგრძელებას აზრი არ აქვს
    if (
      mdWorkingOnLoad ||
      Object.values(mdWorkingOnLoadingTables).some((s: boolean) => s) ||
      !morphemesQuery ||
      !verbParadigms
    )
      return;

    //აქ თუ მოვედით, ესეიგი იდენტიფიკატორი იგივეა და კომპონენტის თვისებები შეიცვალა
    //ანუ სავარაუდოდ ჩატვირთვა დამთავრდა
    //თუმცა მაინც უნდა დავრწმუნდეთ
    //ან თუ ახალი ჩანაწერი იქნება, ჩატვირთვას არ ველოდებით
    //ან თუ ჩატვირთვა კი დასრულდა, მაგრამ ჩატვირთული ობიექტი მაინც შევამოწმოთ

    //დავამზადოთ ფორმის ახალი ობიექტი
    if (curFormulaIdVal) {
      //ტუ ინფომრაცია ჯერ ჩატვირთული არ არის, ვჩერდებით
      if (
        loadingVerbParadigmFormula ||
        !verbParadigmFormulaForEdit ||
        //ჩატვირთული ჩანაწერი სხვა (წინა) იდენტიფიკატორისაა
        verbParadigmFormulaForEdit.verbParadigmFormula.vprId !== curFormulaIdVal
      )
        return;
      addForClearParadigmId(
        verbParadigmFormulaForEdit.verbParadigmFormula.verbParadigmId
      );
      if (formDataPreparedFromRef.current !== verbParadigmFormulaForEdit) {
        formDataPreparedFromRef.current = verbParadigmFormulaForEdit;
        prepareFormDataForEdit(verbParadigmFormulaForEdit);
      }
    } else {
      if (!formDataPreparedFromRef.current) {
        formDataPreparedFromRef.current = "new";
        //ახალი ჩანაწერი ნაგულისხმევი მნიშვნელობებიდან მზადდება (და არა წინა ჩანაწერის frm-იდან)
        prepareFormDataForEdit(
          VerbParadigmFormulaFormDataSchema.getDefault() as unknown as VerbParadigmFormulaFormData
        );
      }
    }
  }, [
    morphemesQuery,
    verbParadigms,
    curFormulaIdVal,
    loadingVerbParadigmFormula,
    mdWorkingOnLoad,
    verbParadigmFormulaForEdit,
  ]);

  const [ApiLoadHaveErrors] = useAlert(EAlertKind.ApiLoad);

  if (ApiLoadHaveErrors)
    return (
      <div>
        <h5>ჩატვირთვის პრობლემა</h5>
        <AlertMessages alertKind={EAlertKind.ApiLoad} />
      </div>
    );

  //8. ჩატვირთვის შემოწმება
  if (
    loadingVerbParadigmFormula ||
    mdWorkingOnLoad ||
    Object.values(mdWorkingOnLoadingTables).some((s: boolean) => s)
  )
    //თუ ინფორმაციის ჩატვირთვა ჯერ კიდევ მიმდინარეობა
    return <WaitPage />;

  //აქ ითვლება, რომ თუ პარადიგმის სახელების დარედაქტირების უფლება აქვს მომხმარებელს
  //მაშინ პარადიგმებზეც უნდა ჰქონდეს.
  //ასე იმიტომ გაკეთდა, რომ არ გამხდარიყო საჭირო პარადიგმების მწკრივის ცხრილის დარეგისტრირება DataType-ებში
  //თუ მომავალში ამ ორი უფლების გამიჯვნა გახდა საჭირო, მოგვიწევს DataType-ებში დავარეგისტრიროთ პარადიგმების მწკრივის ცხრილი
  const dataType = dataTypes.find(
    (f) => f.dtTable === ETableName.VerbParadigms
  );

  //თუ იდენტიფიკატორი წესიერია და ჩატვირთული ობიექტი ჯერ არ არის, ან საჭირო ცხრილები ჩატვირთული არ არის
  if (
    (curFormulaIdVal && !verbParadigmFormulaForEdit) ||
    !morphemeRanges ||
    !morphemesQuery ||
    !inflectionBlocks ||
    !inflectionTypes ||
    !morphemeRangesByInflectionBlocks ||
    !verbParadigms ||
    !verbTypes ||
    !verbRows ||
    !verbPersonMarkerParadigms ||
    !dataTypes ||
    !dataType
  ) {
    return (
      <div>
        <h5>ჩატვირთვის პრობლემა</h5>
        <AlertMessages alertKind={EAlertKind.ApiLoad} />
      </div>
    );
  }

  //console.log("VerbRowParadigmFormulaEdit frm=", frm);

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

    const currentForm = JSON.parse(
      JSON.stringify(frm)
    ) as VerbParadigmFormulaFormData;

    if (curFormulaIdVal)
      updateVerbParadigmFormula({
        verbParadigmFormulaFormData: currentForm,
        navigate,
      });
    else
      createVerbParadigmFormula({
        verbParadigmFormulaFormData: currentForm,
        navigate,
      });
    //ახალი ან სხვა პარადიგმაში გადატანილი ფორმულის პარადიგმის ფორმულების სიაც უნდა განახლდეს
    addForClearParadigmId(currentForm.verbParadigmFormula.verbParadigmId);
    clearUsedTables();
  }

  const verbPersonMarkerParadigmsSorted = verbPersonMarkerParadigms
    .slice()
    .sort((a, b) => a.sortId - b.sortId);

  if (!frm) return <div>ფორმის მონაცემები არ არის</div>;

  return (
    <Row>
      <Col md="6">
        <AlertMessages alertKind={EAlertKind.ClientRunTime} />
        <Form onSubmit={handleSubmit}>
          <EditorHeader
            //ახალ ჩანაწერს EditorHeader undefined-ით ცნობს, აქ კი ახალი ჩანაწერის იდენტიფიკატორი 0-ია
            curIdVal={curFormulaIdVal || undefined}
            EditorName="ზმნის მწკრივის პარადიგმის ფორმულა"
            EditorNameGenitive="ზმნის მწკრივის პარადიგმის ფორმულის"
            EditedObjectName={
              frm &&
              frm.verbParadigmFormula &&
              frm.verbParadigmFormula.vprSample
                ? frm.verbParadigmFormula.vprSample
                : ""
            }
            workingOnDelete={deletingVerbParadigmFormula}
            DeleteFailure={DeleteFailure}
            onDelete={() => {
              if (curFormulaIdVal)
                deleteVerbParadigmFormula({
                  vprId: curFormulaIdVal,
                  //ფორმაში პარადიგმა შეიძლება შეცვლილი იყოს, საჭიროა შენახული
                  paradigmId:
                    verbParadigmFormulaForEdit!.verbParadigmFormula
                      .verbParadigmId,
                  navigate,
                });
              clearUsedTables();
            }}
            allowDelete={dataType.delete}
          />
          <OnePlaintextRow
            controlId="result"
            label="შედეგი"
            text={getFormulaVisual2(frm.morphemeIds, ranges, morphemesQuery)}
          />
          <OneStrongLabel
            controlId="mainParametersLabel"
            label="მთავარი პარამეტრები"
          />
          <OneComboBoxControl
            controlId="verbParadigmFormula.verbParadigmId"
            label="პარადიგმა"
            value={frm.verbParadigmFormula.verbParadigmId}
            dataMember={verbParadigms.map((m) => {
              return {
                id: m.vpnId,
                name: `${m.vpnKey} - ${m.vpnName}`,
              };
            })}
            valueMember="id"
            displayMember="name"
            getError={getError}
            onChangeValue={changeField}
            firstItem={{ id: 0, name: "აირჩიეთ პარადიგმა" }}
          />
          <OneComboBoxControl
            controlId="verbParadigmFormula.verbTypeId"
            label="ზმნის ტიპი"
            value={frm.verbParadigmFormula.verbTypeId}
            dataMember={verbTypes}
            valueMember="vtpId"
            displayMember="vtpName"
            getError={getError}
            onChangeValue={changeField}
            firstItem={{ id: 0, name: "აირჩიეთ ზმნის ტიპი" }}
          />
          <OneComboBoxControl
            controlId="verbParadigmFormula.verbRowId"
            label="მწკრივი"
            value={frm.verbParadigmFormula.verbRowId}
            dataMember={verbRows}
            valueMember="vrwId"
            displayMember="vrwName"
            getError={getError}
            onChangeValue={changeField}
            firstItem={{ id: 0, name: "აირჩიეთ მწკრივი" }}
          />
          <OneComboBoxControl
            controlId="verbParadigmFormula.verbPersonMarkerParadigmId"
            label="პირის ნიშნების პარადიგმა"
            value={frm.verbParadigmFormula.verbPersonMarkerParadigmId}
            dataMember={verbPersonMarkerParadigmsSorted}
            valueMember="vpmpnId"
            displayMember="vpmpnKey"
            getError={getError}
            onChangeValue={changeField}
            sortByDisplayMember={false}
            firstItem={{
              id: 0,
              name: "აირჩიეთ პირის ნიშნების პარადიგმა",
            }}
          />
          <OneStrongLabel
            controlId="morphemes"
            label="მორფემები რანგების მიხედვით"
          />
          {ranges.map((range, index) => {
            return (
              <OneComboBoxControl
                key={index}
                controlId={`frm.formData.morphemes[${index}]`}
                label={`${range.mrPosition + 1}. ${range.mrName}`}
                value={morphemes[index]}
                dataMember={morphemesQuery.filter(
                  (mph) =>
                    mph.morphemeRangeId === range.mrId &&
                    mph.mrpNom >= range.minNom &&
                    mph.mrpNom <= range.maxNom
                )}
                valueMember="mrpId"
                displayMember="mrpName"
                sortByDisplayMember={false}
                getError={getError}
                onChangeValue={(_, value) => {
                  const newMorphemes = [...morphemes];
                  newMorphemes[index] = value;
                  copyMorphemsToMainData(frm, newMorphemes);
                }}
              />
            );
          })}
          <OneSaveCancelButtons
            curIdVal={curFormulaIdVal}
            haveErrors={haveErrors}
            savingNow={
              creatingVerbParadigmFormula || updatingVerbParadigmFormula
            }
            onCloseClick={() => {
              dispatch(clearAllAlerts());
              navigate(
                `/verbRowParadigmFormulas/${frm.verbParadigmFormula.verbParadigmId}/${curFormulaIdVal}`
              );
            }}
            allowEdit={dataType.update}
          />
          <OneErrorRow allErrors={allErrors} />
        </Form>
      </Col>
    </Row>
  );
};

export default VerbRowParadigmFormulaEdit;
