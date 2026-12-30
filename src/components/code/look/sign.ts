/** An icon for a button that CodeMirror draws and React does not. */
export const signOf = (d: string, size = 16) => {
  const sign = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  sign.setAttribute('viewBox', '0 0 16 16')
  sign.setAttribute('width', String(size))
  sign.setAttribute('height', String(size))
  sign.setAttribute('aria-hidden', 'true')
  sign.setAttribute('fill', 'none')
  sign.setAttribute('stroke', 'currentColor')
  sign.setAttribute('stroke-width', '1.25')
  sign.setAttribute('stroke-linecap', 'round')
  sign.setAttribute('stroke-linejoin', 'round')
  const path = document.createElementNS(sign.namespaceURI, 'path')
  path.setAttribute('d', d)
  sign.append(path)
  return sign
}
