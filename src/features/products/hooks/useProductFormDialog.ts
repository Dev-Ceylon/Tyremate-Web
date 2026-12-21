"use client"
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react"
import type { ProductPayload, ProductRecord, ProductTypeRecord } from "../models/productTypes"

interface UseProductFormDialogOptions {
  isOpen: boolean
  productTypes: ProductTypeRecord[]
  initialItem: ProductRecord | null
  defaultProductTypeId?: number | null
  onClose: () => void
  onSaved: (saved: ProductRecord, isEdit: boolean) => void
}

export function useProductFormDialog({
  isOpen,
  productTypes,
  initialItem,
  defaultProductTypeId = null,
  onClose,
  onSaved,
}: UseProductFormDialogOptions) {
  const isEdit = Boolean(initialItem)

  const [productTypeId, setProductTypeId] = useState<number>(0)
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [brand, setBrand] = useState("")
  const [model, setModel] = useState("")
  const [unit, setUnit] = useState("Nos")
  const [unitPrice, setUnitPrice] = useState("0")
  const [costPrice, setCostPrice] = useState("0")
  const [mrpWithoutVat, setMrpWithoutVat] = useState("0")
  const [mrpWithVat, setMrpWithVat] = useState("0")
  const [maxDiscountPercent, setMaxDiscountPercent] = useState("0")
  const [reorderLevel, setReorderLevel] = useState("0")
  const [warrantyMonths, setWarrantyMonths] = useState("0")
  const [isActive, setIsActive] = useState(true)
  const [attributes, setAttributes] = useState<Record<string, string | number | boolean>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeTypes = useMemo(
    () => productTypes.filter((pt) => pt.IsActive || pt.Id === initialItem?.ProductTypeId),
    [productTypes, initialItem],
  )

  const selectedType = useMemo(
    () => activeTypes.find((pt) => pt.Id === productTypeId) ?? null,
    [activeTypes, productTypeId],
  )

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (initialItem) {
      setProductTypeId(initialItem.ProductTypeId)
      setCode(initialItem.Code)
      setName(initialItem.Name)
      setBrand(initialItem.Brand || "")
      setModel(initialItem.Model || "")
      setUnit(initialItem.Unit || "Nos")
      setUnitPrice(String(initialItem.UnitPrice ?? 0))
      setCostPrice(String(initialItem.CostPrice ?? 0))
      setMrpWithoutVat(String(initialItem.MrpWithoutVat ?? 0))
      setMrpWithVat(String(initialItem.MrpWithVat ?? 0))
      setMaxDiscountPercent(String(initialItem.MaxDiscountPercent ?? 0))
      setReorderLevel(String(initialItem.ReorderLevel ?? 0))
      setWarrantyMonths(String(initialItem.WarrantyMonths ?? 0))
      setIsActive(initialItem.IsActive)
      setAttributes(initialItem.Attributes ? { ...initialItem.Attributes } : {})
    } else {
      const initialType =
        activeTypes.find((t) => t.Id === defaultProductTypeId) ?? activeTypes[0] ?? null
      setProductTypeId(initialType?.Id ?? 0)
      setCode("")
      setName("")
      setBrand("")
      setModel("")
      setUnit(initialType?.DefaultUnit || "Nos")
      setUnitPrice("0")
      setCostPrice("0")
      setMrpWithoutVat("0")
      setMrpWithVat("0")
      setMaxDiscountPercent("0")
      setReorderLevel("0")
      setWarrantyMonths("0")
      setIsActive(true)
      setAttributes({})
    }
  }, [isOpen, initialItem, defaultProductTypeId, activeTypes])

  const handleTypeChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      const nextId = Number(e.target.value)
      setProductTypeId(nextId)
      const nextType = activeTypes.find((t) => t.Id === nextId)
      if (!isEdit && nextType) {
        setUnit(nextType.DefaultUnit || "Nos")
        setAttributes({})
      }
    },
    [activeTypes, isEdit],
  )

  const handleCodeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setCode(e.target.value.toUpperCase())
  }, [])

  const handleAttributeChange = useCallback((key: string, value: string | number | boolean) => {
    setAttributes((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSaving(true)
      setError(null)
      try {
        const payload: ProductPayload = {
          productTypeId,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          brand: brand.trim() || null,
          model: model.trim() || null,
          unit: unit.trim() || "Nos",
          unitPrice: Number(unitPrice || 0),
          costPrice: Number(costPrice || 0),
          mrpWithoutVat: Number(mrpWithoutVat || 0),
          mrpWithVat: Number(mrpWithVat || 0),
          maxDiscountPercent: Number(maxDiscountPercent || 0),
          reorderLevel: Number(reorderLevel || 0),
          warrantyMonths: Number(warrantyMonths || 0),
          attributes,
          isActive,
        }

        const saved = isEdit && initialItem
          ? await window.api.products.update(initialItem.Id, payload)
          : await window.api.products.create(payload)

        onSaved(saved, isEdit)
        onClose()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save product")
      } finally {
        setSaving(false)
      }
    },
    [
      attributes,
      brand,
      code,
      costPrice,
      initialItem,
      isActive,
      isEdit,
      maxDiscountPercent,
      model,
      mrpWithVat,
      mrpWithoutVat,
      name,
      onClose,
      onSaved,
      productTypeId,
      reorderLevel,
      unit,
      unitPrice,
      warrantyMonths,
    ],
  )

  return {
    isEdit,
    activeTypes,
    selectedType,
    productTypeId,
    code,
    name,
    setName,
    brand,
    setBrand,
    model,
    setModel,
    unit,
    setUnit,
    unitPrice,
    setUnitPrice,
    costPrice,
    setCostPrice,
    mrpWithoutVat,
    setMrpWithoutVat,
    mrpWithVat,
    setMrpWithVat,
    maxDiscountPercent,
    setMaxDiscountPercent,
    reorderLevel,
    setReorderLevel,
    warrantyMonths,
    setWarrantyMonths,
    isActive,
    setIsActive,
    attributes,
    saving,
    error,
    handleTypeChange,
    handleCodeChange,
    handleAttributeChange,
    handleSubmit,
  }
}
