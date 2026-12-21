import { describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe("Unified Products (Phase 1)", () => {
  it("seeds TYRE and BATTERY system types, supports custom types, paginated catalog, batch getByIds, and suppliers", async () => {
    resetBackendModules()
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    // 1. Verify system types seeded idempotently
    const typesRes = await backend.invoke("productTypes:list", { page: 1, limit: 50 })
    const codes = typesRes.items.map((t: any) => t.Code)
    expect(codes).toContain("TYRE")
    expect(codes).toContain("BATTERY")

    const tyreType = typesRes.items.find((t: any) => t.Code === "TYRE")
    expect(tyreType.IsSystem).toBe(true)
    await expect(backend.invoke("productTypes:setActive", tyreType.Id, false)).rejects.toThrow(/cannot be deactivated/)

    // 2. Create custom product type with dynamic schema
    const lubType = await backend.invoke("productTypes:create", {
      code: "lubricant",
      name: "Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      trackBatch: true,
      attributeSchema: [
        { key: "viscosity", label: "Viscosity", type: "select", required: true, searchable: true, options: ["5W-30", "10W-40"] },
        { key: "volumeLiters", label: "Volume (L)", type: "number", required: true, searchable: false },
      ],
    })
    expect(lubType.Code).toBe("LUBRICANT")
    expect(lubType.IsSystem).toBe(false)

    // 3. Create products under custom type + verify validation
    await expect(
      backend.invoke("products:create", {
        productTypeId: lubType.Id,
        code: "LUB-BAD",
        name: "Missing Required Attr",
        attributes: { viscosity: "5W-30" },
      }),
    ).rejects.toThrow(/required/)

    const lub1 = await backend.invoke("products:create", {
      productTypeId: lubType.Id,
      code: "lub-101",
      name: "Shell Helix Ultra",
      brand: "Shell",
      model: "Helix",
      unitPrice: 8500,
      costPrice: 6800,
      attributes: { viscosity: "5W-30", volumeLiters: 4 },
    })
    expect(lub1.Code).toBe("LUB-101")
    expect(lub1.Attributes.viscosity).toBe("5W-30")

    const updatedLub1 = await backend.invoke("products:update", lub1.Id, {
      unitPrice: 8900,
    })
    expect(updatedLub1.UnitPrice).toBe(8900)

    const typeAuditRows = backend.db
      .prepare("SELECT Action, EntityType, EntityId FROM MasterDataAuditLog WHERE EntityType = 'Product Type' AND EntityId = ?")
      .all(lubType.Id)
    expect(typeAuditRows).toHaveLength(1)
    expect(typeAuditRows[0].Action).toBe("CREATE")

    const productAuditRows = backend.db
      .prepare("SELECT Action, EntityType, EntityId FROM MasterDataAuditLog WHERE EntityType = 'Product' AND EntityId = ? ORDER BY Id ASC")
      .all(lub1.Id)
    expect(productAuditRows.map((r: any) => r.Action)).toEqual(["CREATE", "UPDATE"])

    // 4. Paginated getPaged + search + batch getByIds
    const pagedLub = await backend.invoke("products:getPaged", {
      page: 1,
      limit: 10,
      productTypeId: lubType.Id,
      search: "5w-30",
      activeOnly: true,
    })
    expect(pagedLub.total).toBe(1)
    expect(pagedLub.items[0].Id).toBe(lub1.Id)

    const searchRes = await backend.invoke("products:search", {
      query: "helix",
      productTypeId: lubType.Id,
      limit: 10,
    })
    expect(searchRes).toHaveLength(1)
    expect(searchRes[0].Id).toBe(lub1.Id)

    const allPaged = await backend.invoke("products:getPaged", { page: 1, limit: 5 })
    expect(allPaged.items.length).toBeGreaterThan(1)
    const batchIds = allPaged.items.slice(0, 3).map((p: any) => p.Id)
    const batch = await backend.invoke("products:getByIds", batchIds)
    expect(batch).toHaveLength(batchIds.length)

    // 5. ProductSupplier upsert + preferred toggle
    const suppliers = await backend.invoke("suppliers:getAll")
    expect(suppliers.length).toBeGreaterThanOrEqual(2)
    const supA = suppliers[0]
    const supB = suppliers[1]

    await backend.invoke("productSuppliers:upsert", {
      productId: lub1.Id,
      supplierId: supA.SupplierID,
      supplierSku: "SH-A1",
      lastCostPrice: 6700,
      isPreferred: true,
    })
    await backend.invoke("productSuppliers:upsert", {
      productId: lub1.Id,
      supplierId: supB.SupplierID,
      supplierSku: "SH-B1",
      lastCostPrice: 6600,
      isPreferred: true,
    })

    const linked = await backend.invoke("productSuppliers:listByProduct", lub1.Id, { page: 1, limit: 10 })
    expect(linked.total).toBe(2)
    const linkA = linked.items.find((l: any) => l.SupplierId === supA.SupplierID)
    const linkB = linked.items.find((l: any) => l.SupplierId === supB.SupplierID)
    expect(linkA.IsPreferred).toBe(false)
    expect(linkB.IsPreferred).toBe(true)

    // 6. RBAC enforcement: SalesRep can view/search but cannot create types or products
    const salesRep = await backend.invoke("admin:createUser", {
      username: "salesrep_u1",
      password: "Password123!",
      displayName: "Sales Rep U1",
      roleIds: [4],
    })
    expect(salesRep.id).toBeGreaterThan(0)
    await backend.login("salesrep_u1", "Password123!")

    const repSearch = await backend.invoke("products:search", { query: "helix", limit: 5 })
    expect(repSearch).toHaveLength(1)

    await expect(
      backend.invoke("productTypes:create", { code: "NOPE", name: "Nope" }),
    ).rejects.toThrow(/permission/)

    await expect(
      backend.invoke("products:create", { productTypeId: lubType.Id, code: "NOPE-1", name: "Nope" }),
    ).rejects.toThrow(/permission/)
  })
})
