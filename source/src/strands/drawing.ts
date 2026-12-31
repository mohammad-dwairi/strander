import { FRAGMENT, POINTS, SIDES, STRANDS, VERTEX } from './shaders'

/** The window, and where it is in the picture, which is higher. */
export interface View {
  readonly width: number
  readonly height: number
  /** How far the top of the window is below that of the picture. */
  readonly below: number
}

export interface Drawing {
  /** The points of all strands, four numbers for each: its place, and the length of the strand up to it. */
  readonly points: Float32Array
  /** For each strand how thick it is, how bright, how much of it is there, and where its glint is. */
  readonly looks: Float32Array
  /** Empties the picture and gives it the size of the window. */
  readonly begin: (view: View) => void
  readonly draw: () => void
}

const shaderOf = (gl: WebGL2RenderingContext, kind: number, source: string) => {
  const shader = gl.createShader(kind)
  if (!shader) {
    throw new Error('No shader.')
  }
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

const cornersOf = () => {
  const corners: number[] = []
  const ring = SIDES + 1
  for (let point = 0; point < POINTS - 1; point++) {
    for (let side = 0; side < SIDES; side++) {
      const here = point * ring + side
      corners.push(here, here + ring, here + 1, here + 1, here + ring, here + ring + 1)
    }
  }
  return new Uint16Array(corners)
}

const channels = (colour: string) => [1, 3, 5].map((from) => parseInt(colour.slice(from, from + 2), 16) / 255)

/** What draws the strands, or nothing in a browser that cannot. The page is whole without them. */
export const startDrawing = (canvas: HTMLCanvasElement, colours: readonly string[], ground: string): Drawing | null => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
  const program = gl?.createProgram()
  if (!gl || !program) {
    return null
  }
  gl.attachShader(program, shaderOf(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, shaderOf(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return null
  }
  gl.useProgram(program)
  gl.bindVertexArray(gl.createVertexArray())
  const corners = cornersOf()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.enable(gl.DEPTH_TEST)
  gl.uniform3fv(gl.getUniformLocation(program, 'colours'), colours.flatMap(channels))
  gl.uniform3fv(gl.getUniformLocation(program, 'ground'), channels(ground))
  const view = gl.getUniformLocation(program, 'view')
  const look = gl.getUniformLocation(program, 'looks')
  const points = new Float32Array(STRANDS * POINTS * 4)
  const looks = new Float32Array(STRANDS * 4)

  const begin = ({ width, height, below }: View) => {
    const density = Math.min(window.devicePixelRatio, 2)
    const [across, down] = [Math.round(width * density), Math.round(canvas.clientHeight * density)]
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across
      canvas.height = down
    }
    gl.viewport(0, 0, across, down)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform4f(view, width, height, canvas.clientHeight, below)
  }
  const draw = () => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, POINTS, STRANDS, 0, gl.RGBA, gl.FLOAT, points)
    gl.uniform4fv(look, looks)
    gl.drawElementsInstanced(gl.TRIANGLES, corners.length, gl.UNSIGNED_SHORT, 0, STRANDS)
  }
  return { points, looks, begin, draw }
}
