import { useCallback, useEffect, useState, type FormEvent } from "react"
import type { TyreRecord } from "../../tyres/models/tyre"
import { tyreService } from "../../tyres/services/tyreService"
import type { BatteryRecord } from "../../batteries/models/battery"
import { batteryService } from "../../batteries/services/batteryService"
import type { ProductTypeRecord } from "../../../products/models/productTypes"
import { SUPPLIER_TYPE_CODES } from "../constants/supplierTypeConstants"
import type { SupplierPayload, SupplierRecord, SupplierTypeRecord } from "../models/supplier"
import { supplierService } from "../services/supplierService"

const initialFormState: SupplierPayload = {
  SupplierCode: "",
  Name: "",
  TinNo: "",
  VatNo: "",
  SupplierTypeID: null,
  SupplierTypeCode: SUPPLIER_TYPE_CODES.TYRES,
  SupplierTypeName: "Tyres",
  ProductTypeId: null,
  ProductTypeCode: null,
  ProductTypeName: null,
  CreditTermDays: 30,
  CreditLimit: null,
  OpeningBalance: 0,
  OpeningBalanceDate: "",
  CreditNotes: "",
  Contacts: [],
  Emails: [],
  Addresses: [],
  Tyres: [],
  Batteries: [],
  Products: [],
}

type UseSupplierFormOptions = {
  supplierId?: number
  onSuccess?: () => void
  onError?: (message: string) => void
}

export function useSupplierForm(options?: UseSupplierFormOptions) {
  const supplierId = options?.supplierId
  const onSuccess = options?.onSuccess
  const onError = options?.onError
  const [formData, setFormData] = useState<SupplierPayload>(initialFormState)
  const [supplierTypes, setSupplierTypes] = useState<SupplierTypeRecord[]>([])
  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [availableTyres, setAvailableTyres] = useState<TyreRecord[]>([])
  const [tyresLoading, setTyresLoading] = useState(false)
  const [tyresError, setTyresError] = useState<string | null>(null)
  const [hasLoadedTyres, setHasLoadedTyres] = useState(false)
  const [availableBatteries, setAvailableBatteries] = useState<BatteryRecord[]>([])
  const [batteriesLoading, setBatteriesLoading] = useState(false)
  const [batteriesError, setBatteriesError] = useState<string | null>(null)
  const [hasLoadedBatteries, setHasLoadedBatteries] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [initializing, setInitializing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resetForm = useCallback(() => {
    setFormData(initialFormState)
    setError(null)
    setInitializing(false)
  }, [])

  const fetchTyres = useCallback(async () => {
    setTyresLoading(true)
    setTyresError(null)

    try {
      const tyres = await tyreService.getTyres()
      setAvailableTyres(tyres)
      setHasLoadedTyres(true)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load tyres"
      setTyresError(message)
      onError?.(message)
    } finally {
      setTyresLoading(false)
    }
  }, [onError])

  const loadTyresOnDemand = useCallback(async () => {
    if (hasLoadedTyres) {
      return
    }

    await fetchTyres()
  }, [hasLoadedTyres, fetchTyres])

  const reloadTyres = useCallback(async () => {
    await fetchTyres()
  }, [fetchTyres])

  const fetchBatteries = useCallback(async () => {
    setBatteriesLoading(true)
    setBatteriesError(null)

    try {
      const batteries = await batteryService.getBatteries()
      setAvailableBatteries(batteries)
      setHasLoadedBatteries(true)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load batteries"
      setBatteriesError(message)
      onError?.(message)
    } finally {
      setBatteriesLoading(false)
    }
  }, [onError])

  const loadBatteriesOnDemand = useCallback(async () => {
    if (hasLoadedBatteries) {
      return
    }

    await fetchBatteries()
  }, [hasLoadedBatteries, fetchBatteries])

  const reloadBatteries = useCallback(async () => {
    await fetchBatteries()
  }, [fetchBatteries])

  const loadSupplier = useCallback(
    async (currentSupplierId: number, isActive: () => boolean) => {
      setInitializing(true)
      setError(null)

      try {
        const supplier = await supplierService.getSupplierById(currentSupplierId)

        if (!isActive()) {
          return
        }

        setFormData(toFormState(supplier))
      } catch (err) {
        if (!isActive()) {
          return
        }

        const message =
          err instanceof Error ? err.message : "Failed to load supplier"
        setError(message)
        onError?.(message)
      } finally {
        if (isActive()) {
          setInitializing(false)
        }
      }
    },
    [onError]
  )

  useEffect(() => {
    if (!supplierId) {
      resetForm()
      return
    }

    let active = true
    loadSupplier(supplierId, () => active)

    return () => {
      active = false
    }
  }, [supplierId, loadSupplier, resetForm])

  useEffect(() => {
    let active = true
    Promise.all([
      supplierService.getSupplierTypes().catch(() => [] as SupplierTypeRecord[]),
      window.api.productTypes.list({ activeOnly: true, limit: 100 }).then((r) => r.items).catch(() => [] as ProductTypeRecord[]),
    ]).then(([types, ptItems]) => {
      if (!active) return
      setSupplierTypes(types)
      setProductTypes(ptItems)
      setFormData((prev) => {
        let next = prev
        if (!prev.SupplierTypeID && prev.SupplierTypeCode) {
          const matched = types.find((t) => t.TypeCode === prev.SupplierTypeCode)
          if (matched) {
            next = {
              ...next,
              SupplierTypeID: matched.Id,
              SupplierTypeName: matched.TypeName,
            }
          }
        }
        if (!next.ProductTypeId && ptItems.length > 0) {
          const targetPtCode =
            next.SupplierTypeCode === SUPPLIER_TYPE_CODES.TYRES
              ? "TYRE"
              : next.SupplierTypeCode === SUPPLIER_TYPE_CODES.BATTERIES
                ? "BATTERY"
                : null
          const matchedPt = targetPtCode
            ? ptItems.find((pt) => pt.Code.toUpperCase() === targetPtCode)
            : null
          if (matchedPt) {
            next = {
              ...next,
              ProductTypeId: matchedPt.Id,
              ProductTypeCode: matchedPt.Code,
              ProductTypeName: matchedPt.Name,
            }
          }
        }
        return next
      })
    })

    return () => {
      active = false
    }
  }, [])

  const selectTypeOption = useCallback(
    (optionValue: string) => {
      if (optionValue.startsWith("pt:")) {
        const ptId = Number(optionValue.slice(3))
        const pt = productTypes.find((item) => item.Id === ptId)
        if (!pt) return
        const ptCode = String(pt.Code || "").toUpperCase()
        const stCode =
          ptCode === "TYRE"
            ? SUPPLIER_TYPE_CODES.TYRES
            : ptCode === "BATTERY"
              ? SUPPLIER_TYPE_CODES.BATTERIES
              : SUPPLIER_TYPE_CODES.GENERAL
        const matchedSt = supplierTypes.find((t) => t.TypeCode === stCode)
        setFormData((prev) => ({
          ...prev,
          ProductTypeId: pt.Id,
          ProductTypeCode: pt.Code,
          ProductTypeName: pt.Name,
          SupplierTypeCode: stCode,
          SupplierTypeID: matchedSt ? matchedSt.Id : prev.SupplierTypeID,
          SupplierTypeName: matchedSt ? matchedSt.TypeName : prev.SupplierTypeName,
          Products: prev.ProductTypeId === pt.Id ? prev.Products : [],
        }))
        return
      }
      const stCode = optionValue.startsWith("st:") ? optionValue.slice(3) : optionValue
      const matchedSt = supplierTypes.find((t) => t.TypeCode === stCode)
      setFormData((prev) => ({
        ...prev,
        ProductTypeId: null,
        ProductTypeCode: null,
        ProductTypeName: null,
        SupplierTypeCode: stCode,
        SupplierTypeID: matchedSt ? matchedSt.Id : prev.SupplierTypeID,
        SupplierTypeName: matchedSt ? matchedSt.TypeName : prev.SupplierTypeName,
        Products: [],
      }))
    },
    [productTypes, supplierTypes],
  )

  function updateField<K extends keyof SupplierPayload>(
    field: K,
    value: SupplierPayload[K],
  ) {
    if (field === "SupplierTypeCode") {
      const code = value as string
      const matched = supplierTypes.find((t) => t.TypeCode === code)
      setFormData((prev) => ({
        ...prev,
        SupplierTypeCode: code,
        SupplierTypeID: matched ? matched.Id : prev.SupplierTypeID,
        SupplierTypeName: matched ? matched.TypeName : prev.SupplierTypeName,
      }))
      return
    }
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    const normalizedTyres = formData.Tyres?.map((tyre) => ({
      TyreID: tyre.TyreID,
      Price: normalizeNumber(tyre.Price),
    })) ?? []

    const invalidTyre = normalizedTyres.find(
      (tyre) => tyre.Price === null || tyre.Price <= 0,
    )

    if (invalidTyre) {
      const message = `Enter a valid price for tyre ${invalidTyre.TyreID}.`
      setError(message)
      onError?.(message)
      setSubmitting(false)
      return
    }

    const normalizedBatteries = formData.Batteries?.map((battery) => ({
      BatteryID: battery.BatteryID,
      Price: normalizeNumber(battery.Price),
    })) ?? []

    const invalidBattery = normalizedBatteries.find(
      (battery) => battery.Price === null || battery.Price <= 0,
    )

    if (invalidBattery) {
      const message = `Enter a valid price for battery ${invalidBattery.BatteryID}.`
      setError(message)
      onError?.(message)
      setSubmitting(false)
      return
    }

    const payload: SupplierPayload = {
      SupplierCode: formData.SupplierCode.trim(),
      Name: formData.Name.trim(),
      TinNo: formData.TinNo?.trim() || null,
      VatNo: formData.VatNo?.trim() || null,
      SupplierTypeID: formData.SupplierTypeID ?? null,
      SupplierTypeCode: formData.SupplierTypeCode ?? null,
      ProductTypeId: formData.ProductTypeId ?? null,
      CreditTermDays:
        formData.CreditTermDays === undefined || formData.CreditTermDays === null
          ? 30
          : Math.max(0, Math.floor(Number(formData.CreditTermDays) || 0)),
      CreditLimit:
        formData.CreditLimit === undefined || formData.CreditLimit === null
          ? null
          : Math.max(0, Number(formData.CreditLimit) || 0),
      OpeningBalance: Number(formData.OpeningBalance) || 0,
      OpeningBalanceDate: formData.OpeningBalanceDate?.trim() || null,
      CreditNotes: formData.CreditNotes?.trim() || null,
      Contacts: formData.Contacts,
      Emails: formData.Emails,
      Addresses: formData.Addresses,
      Tyres: normalizedTyres,
      Batteries: normalizedBatteries,
      Products: (formData.Products ?? []).map((p) => ({
        ProductId: p.ProductId,
        LastCostPrice: Number(p.LastCostPrice || 0),
        SupplierSku: p.SupplierSku ?? null,
        IsPreferred: Boolean(p.IsPreferred),
      })),
    }

    try {
      if (supplierId) {
        await supplierService.updateSupplier(supplierId, payload)
      } else {
        await supplierService.createSupplier(payload)
      }
      onSuccess?.()
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : supplierId
            ? "Failed to update supplier"
            : "Failed to create supplier"
      setError(message)
      onError?.(message)
    } finally {
      setSubmitting(false)
    }
  }

  return {
    formData,
    supplierTypes,
    productTypes,
    availableTyres,
    tyresLoading,
    tyresError,
    availableBatteries,
    batteriesLoading,
    batteriesError,
    submitting,
    initializing,
    error,
    updateField,
    selectTypeOption,
    handleSubmit,
    loadTyresOnDemand,
    reloadTyres,
    loadBatteriesOnDemand,
    reloadBatteries,
  }
}

function normalizeNumber(value: number | null | undefined) {
  if (value === null || value === undefined || value === 0) {
    return null
  }

  const normalized = Number(value)

  if (!Number.isFinite(normalized)) {
    return null
  }

  return normalized
}

function toFormState(supplier: SupplierRecord): SupplierPayload {
  return {
    SupplierCode: supplier.SupplierCode,
    Name: supplier.Name,
    TinNo: supplier.TinNo ?? "",
    VatNo: supplier.VatNo ?? "",
    SupplierTypeID: supplier.SupplierTypeID ?? null,
    SupplierTypeCode: supplier.SupplierTypeCode ?? SUPPLIER_TYPE_CODES.TYRES,
    SupplierTypeName: supplier.SupplierTypeName ?? "Tyres",
    ProductTypeId: supplier.ProductTypeId ?? null,
    ProductTypeCode: supplier.ProductTypeCode ?? null,
    ProductTypeName: supplier.ProductTypeName ?? null,
    CreditTermDays: supplier.CreditTermDays ?? 30,
    CreditLimit: supplier.CreditLimit ?? null,
    OpeningBalance: supplier.OpeningBalance ?? 0,
    OpeningBalanceDate: supplier.OpeningBalanceDate ?? "",
    CreditNotes: supplier.CreditNotes ?? "",
    Contacts: supplier.Contacts ?? [],
    Emails: supplier.Emails ?? [],
    Addresses: supplier.Addresses ?? [],
    Tyres: (supplier.Tyres ?? []).map((tyre) => ({
      TyreID: tyre.TyreID,
      Price: tyre.Price ?? null,
      Size: tyre.Size ?? null,
      Pattern: tyre.Pattern ?? null,
      LL_SR: tyre.LL_SR ?? null,
      PR: tyre.PR ?? null,
      SideWall: tyre.SideWall ?? null,
    })),
    Batteries: (supplier.Batteries ?? []).map((battery) => ({
      BatteryID: battery.BatteryID,
      Price: battery.Price ?? null,
      Brand: battery.Brand ?? null,
      Model: battery.Model ?? null,
      Series: battery.Series ?? null,
      Voltage: battery.Voltage ?? null,
      Capacity: battery.Capacity ?? null,
      Technology: battery.Technology ?? null,
      Application: battery.Application ?? null,
      WarrantyMonths: battery.WarrantyMonths ?? null,
    })),
    Products: (supplier.Products ?? []).map((p) => ({
      ProductId: p.ProductId,
      LastCostPrice: Number(p.LastCostPrice || 0),
      SupplierSku: p.SupplierSku ?? null,
      IsPreferred: Boolean(p.IsPreferred),
      ProductCode: p.ProductCode ?? null,
      ProductName: p.ProductName ?? null,
      ProductTypeId: p.ProductTypeId ?? null,
      ProductTypeCode: p.ProductTypeCode ?? null,
      ProductTypeName: p.ProductTypeName ?? null,
    })),
  }
}
