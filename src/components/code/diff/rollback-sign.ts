/** The icon of a rollback, for a button that CodeMirror draws and React does not. */
export const rollbackSign = () => {
  const sign = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  sign.setAttribute('viewBox', '0 0 16 16')
  sign.setAttribute('width', '16')
  sign.setAttribute('height', '16')
  sign.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(sign.namespaceURI, 'path')
  path.setAttribute('d', 'M5.5 3L2.5 6l3 3M2.5 6h7a3.5 3.5 0 0 1 0 7H6')
  sign.append(path)
  return sign
}
