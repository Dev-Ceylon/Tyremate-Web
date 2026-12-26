import { useCallback, useEffect, useState, type FormEvent } from "react"
import type { ExpenseCategoryRecord, ExpenseType } from "../models/expense"
import { expenseClient } from "../services/expenseClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

export function useExpenseCategoriesModal(isOpen: boolean) {
  const { showToast } = useToast()
  const [categories, setCategories] = useState<ExpenseCategoryRecord[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const [expenseType, setExpenseType] = useState<ExpenseType>("OPEX")
  const [code, setCode] = useState<string>("")
  const [name, setName] = useState<string>("")
  const [description, setDescription] = useState<string>("")

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await expenseClient.listCategories({ activeOnly: false })
      setCategories(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load categories")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) void reload()
  }, [isOpen, reload])

  const handleCreate = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)
      setSaving(true)
      try {
        await expenseClient.createCategory({
          expenseType,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || null,
        })
        setCode("")
        setName("")
        setDescription("")
        showToast({ title: "Category added", variant: "success" })
        await reload()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create category")
      } finally {
        setSaving(false)
      }
    },
    [expenseType, code, name, description, showToast, reload],
  )

  const handleToggle = useCallback(
    async (cat: ExpenseCategoryRecord) => {
      try {
        await expenseClient.toggleCategory(cat.Id, cat.IsActive !== 1)
        await reload()
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to update category", variant: "error" })
      }
    },
    [reload, showToast],
  )

  return {
    categories,
    loading,
    saving,
    error,
    expenseType,
    setExpenseType,
    code,
    setCode,
    name,
    setName,
    description,
    setDescription,
    handleCreate,
    handleToggle,
  }
}
