"use client"
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react"
import type {
  ProductAttributeField,
  ProductTypePayload,
  ProductTypeRecord,
} from "../models/productTypes"

interface UseProductTypeFormDialogOptions {
  isOpen: boolean
  initialItem: ProductTypeRecord | null
  onClose: () => void
  onSaved: (saved: ProductTypeRecord, isEdit: boolean) => void
}

const EMPTY_FIELD = (): ProductAttributeField => ({
  key: "",
  label: "",
  type: "text",
  required: false,
  searchable: false,
  options: [],
})

export function useProductTypeFormDialog({
  isOpen,
  initialItem,
  onClose,
  onSaved,
}: UseProductTypeFormDialogOptions) {
  const isEdit = Boolean(initialItem)
  const isSystem = Boolean(initialItem?.IsSystem)

  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [defaultUnit, setDefaultUnit] = useState("Nos")
  const [trackStock, setTrackStock] = useState(true)
  const [trackBatch, setTrackBatch] = useState(false)
  const [trackExpiry, setTrackExpiry] = useState(false)
  const [trackWarranty, setTrackWarranty] = useState(false)
  const [trackRecharge, setTrackRecharge] = useState(false)
  const [supportsDag, setSupportsDag] = useState(false)
  const [allowDiscount, setAllowDiscount] = useState(true)
  const [isActive, setIsActive] = useState(true)
  const [fields, setFields] = useState<ProductAttributeField[]>([])
  const [optionsTextByIndex, setOptionsTextByIndex] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (initialItem) {
      setCode(initialItem.Code)
      setName(initialItem.Name)
      setDescription(initialItem.Description || "")
      setDefaultUnit(initialItem.DefaultUnit || "Nos")
      setTrackStock(initialItem.TrackStock)
      setTrackBatch(initialItem.TrackBatch)
      setTrackExpiry(initialItem.TrackExpiry)
      setTrackWarranty(initialItem.TrackWarranty)
      setTrackRecharge(initialItem.TrackRecharge)
      setSupportsDag(initialItem.SupportsDag)
      setAllowDiscount(initialItem.AllowDiscount)
      setIsActive(initialItem.IsActive)
      const schema = Array.isArray(initialItem.AttributeSchema) ? initialItem.AttributeSchema : []
      setFields(schema.map((f) => ({ ...f })))
      const optMap: Record<number, string> = {}
      schema.forEach((f, idx) => {
        if (Array.isArray(f.options)) {
          optMap[idx] = f.options.join(", ")
        }
      })
      setOptionsTextByIndex(optMap)
    } else {
      setCode("")
      setName("")
      setDescription("")
      setDefaultUnit("Nos")
      setTrackStock(true)
      setTrackBatch(false)
      setTrackExpiry(false)
      setTrackWarranty(false)
      setTrackRecharge(false)
      setSupportsDag(false)
      setAllowDiscount(true)
      setIsActive(true)
      setFields([])
      setOptionsTextByIndex({})
    }
  }, [isOpen, initialItem])

  const handleAddField = useCallback(() => {
    setFields((prev) => [...prev, EMPTY_FIELD()])
  }, [])

  const handleRemoveField = useCallback((index: number) => {
    setFields((prev) => prev.filter((_, idx) => idx !== index))
    setOptionsTextByIndex((prev) => {
      const next: Record<number, string> = {}
      Object.entries(prev).forEach(([k, v]) => {
        const idx = Number(k)
        if (idx < index) next[idx] = v
        if (idx > index) next[idx - 1] = v
      })
      return next
    })
  }, [])

  const handleFieldChange = useCallback(
    (index: number, patch: Partial<ProductAttributeField>) => {
      setFields((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)))
    },
    [],
  )

  const handleOptionsTextChange = useCallback((index: number, value: string) => {
    setOptionsTextByIndex((prev) => ({ ...prev, [index]: value }))
    const options = value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    setFields((prev) => prev.map((item, idx) => (idx === index ? { ...item, options } : item)))
  }, [])

  const handleCodeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setCode(e.target.value.toUpperCase())
  }, [])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSaving(true)
      setError(null)
      try {
        const payload: ProductTypePayload = {
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || null,
          defaultUnit: defaultUnit.trim() || "Nos",
          trackStock,
          trackBatch,
          trackExpiry,
          trackWarranty,
          trackRecharge,
          supportsDag,
          allowDiscount,
          isActive,
          attributeSchema: fields.map((f, idx) => ({
            ...f,
            key: f.key.trim(),
            label: f.label.trim(),
            options:
              f.type === "select"
                ? (optionsTextByIndex[idx] ?? (f.options || []).join(","))
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : undefined,
          })),
        }

        const saved = isEdit && initialItem
          ? await window.api.productTypes.update(initialItem.Id, payload)
          : await window.api.productTypes.create(payload)

        onSaved(saved, isEdit)
        onClose()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save product type")
      } finally {
        setSaving(false)
      }
    },
    [
      allowDiscount,
      code,
      defaultUnit,
      description,
      fields,
      initialItem,
      isActive,
      isEdit,
      name,
      onClose,
      onSaved,
      optionsTextByIndex,
      supportsDag,
      trackBatch,
      trackExpiry,
      trackRecharge,
      trackStock,
      trackWarranty,
    ],
  )

  return {
    isEdit,
    isSystem,
    code,
    name,
    setName,
    description,
    setDescription,
    defaultUnit,
    setDefaultUnit,
    trackStock,
    setTrackStock,
    trackBatch,
    setTrackBatch,
    trackExpiry,
    setTrackExpiry,
    trackWarranty,
    setTrackWarranty,
    trackRecharge,
    setTrackRecharge,
    supportsDag,
    setSupportsDag,
    allowDiscount,
    setAllowDiscount,
    isActive,
    setIsActive,
    fields,
    optionsTextByIndex,
    saving,
    error,
    handleAddField,
    handleRemoveField,
    handleFieldChange,
    handleOptionsTextChange,
    handleCodeChange,
    handleSubmit,
  }
}
