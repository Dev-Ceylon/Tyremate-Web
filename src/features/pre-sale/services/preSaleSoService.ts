export const preSaleSoService = {
  getLinkedSosByPreSaleId(preSaleId: number) {
    return window.api.preSaleSo.getByPreSaleId(preSaleId)
  },

  getLinkedPreSalesBySoId(soId: number) {
    return window.api.preSaleSo.getBySoId(soId)
  },

  linkPreSaleToSo(preSaleId: number, soId: number) {
    return window.api.preSaleSo.link(preSaleId, soId)
  },

  unlinkPreSaleFromSo(preSaleId: number, soId: number) {
    return window.api.preSaleSo.unlink(preSaleId, soId)
  },

  getConversionLines(preSaleId: number) {
    return window.api.preSaleSo.getConversionLines(preSaleId)
  },
}
