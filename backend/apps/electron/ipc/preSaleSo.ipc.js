const preSaleSoService = require("../../../packages/services/preSaleSoService")
const { registerServiceHandler } = require("./errorMiddleware")

registerServiceHandler(
  "preSaleSo:getByPreSaleId",
  { permission: "so.view" },
  preSaleSoService,
  "getLinkedSosByPreSaleId"
)

registerServiceHandler(
  "preSaleSo:getBySoId",
  { permission: "so.view" },
  preSaleSoService,
  "getLinkedPreSalesBySoId"
)

registerServiceHandler(
  "preSaleSo:link",
  { permission: "so.edit" },
  preSaleSoService,
  "linkPreSaleToSo"
)

registerServiceHandler(
  "preSaleSo:unlink",
  { permission: "so.edit" },
  preSaleSoService,
  "unlinkPreSaleFromSo"
)

registerServiceHandler(
  "preSaleSo:getConversionLines",
  { permission: "so.view" },
  preSaleSoService,
  "getConversionLinesForPreSale"
)
