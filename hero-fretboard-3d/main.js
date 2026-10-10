import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import GUI from 'lil-gui'

// ────────────────────────────────────────────────────────────
// Fretboard 3D · v0.3 · live controls
// Scale: 1 scene unit = 10 mm
// ────────────────────────────────────────────────────────────

const COLORS = {
  background: '#0d0a08',
  fingerboard: '#2a1d12',
  neckBack: '#5c3a1f',
  fret: '#cbb88a',
  string: '#e7e5e4',
  nut: '#f5f5f4',
  inlay: '#e7e5e4',
  headstock: '#1a120c'
}

// State (live-editable)
const state = {
  // Dimensions
  scaleLengthMm: 648,
  fretsToShow: 12,
  fingerboardLength: 34.0,
  nutWidth: 4.2,
  endWidth: 5.2,
  fingerboardThickness: 0.6,

  // Component vertical positions (independent — useful for fixing alignment)
  fingerboardYOffset: 0.0,
  neckBackYOffset: 0.6,

  // Neck back
  neckBackDepthAtNut: 1.9,
  neckBackDepthAtHeel: 2.1,
  neckBackWidthPad: 0.05,
  closeNeckBackTop: true,       // close the open top of the half-tube (covers any gap)
  neckBackTopYOffset: 0.0,      // independent Y offset for the flat top strip

  // Frets
  fretCrownHeight: 0.135,
  fretCrownWidthAcross: 0.24,   // fret crown thickness along the neck length (in X)
  fretOverhang: 0.01,           // how much past fingerboard edge each fret extends
  fretYOffset: -0.03,           // raise/lower fret cylinder center vs fingerboard top
  showFrets: true,

  // Inlays
  inlayRadius: 0.28,
  inlayYOffset: 0.005,          // raise dots slightly above board to prevent z-fighting
  inlayColor: COLORS.inlay,
  showInlays: true,

  // Strings
  showStrings: true,
  stringHeightAboveBoard: 0.33,
  stringSpacingNut: 0.7,
  stringSpacingEnd: 0.86,
  stringRadiusBase: 0.030,
  stringRadiusStep: 0.012,      // each lower string is this much thicker than the previous
  stringOvershoot: 0.1,

  // Nut
  showNut: true,
  nutWidthPad: 0.15,
  nutHeight: 0.28,
  nutDepthAlongX: 0.18,

  // Headstock block (headless-style, extends past the nut in -X)
  showHeadstock: true,
  headstockLength: 4.55,        // 45.5mm extension past the nut
  headstockWidthAtBase: 4.4,    // slightly wider than nut at the joining edge
  headstockWidthAtTip: 3.2,     // tapers narrower at the tip (pointed shape)
  headstockThickness: 1.35,     // 13.5mm thick block
  headstockYOffset: 0.0,        // vertical offset relative to fingerboard top
  headstockColor: COLORS.headstock,

  // Headstock logo (decal on top face of headstock)
  showHeadstockLogo: true,
  headstockLogoOpacity: 0.3,
  headstockLogoScale: 0.46,     // fraction of available headstock area
  headstockLogoYLift: 0.012,    // raise above top face to avoid z-fighting

  // Rendering
  envIntensity: 0.35,           // PBR environment reflection strength
  toneMappingExposure: 1.0,     // ACES filmic exposure

  // Visibility
  showFingerboard: true,
  showNeckBack: true,

  // Actions
  resetView: () => {
    camera.position.copy(DEFAULT_CAMERA_POS)
    controls.target.copy(DEFAULT_TARGET)
  },
  resetDefaults: () => { Object.assign(state, defaultsSnapshot); applyRendering(); rebuildAll(); refreshGUI() }
}

const FRET_DOTS_SINGLE = [3, 5, 7, 9, 15, 17, 19, 21]
const FRET_DOTS_DOUBLE = [12]

// snapshot defaults for the reset button
const defaultsSnapshot = JSON.parse(JSON.stringify({ ...state, resetView: undefined, resetDefaults: undefined }))

// ────────────────────────────────────────────────────────────
// Renderer / Scene / Camera
// ────────────────────────────────────────────────────────────
const canvas = document.getElementById('app')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setClearColor(COLORS.background)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = state.toneMappingExposure

const scene = new THREE.Scene()
scene.fog = new THREE.Fog(COLORS.background, 80, 220)

// PBR environment — RoomEnvironment baked through PMREMGenerator gives metals
// something to reflect. Intensity is subtle by default so the dark mood holds.
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
pmrem.dispose()

function applyRendering() {
  scene.environmentIntensity = state.envIntensity
  renderer.toneMappingExposure = state.toneMappingExposure
}
applyRendering()

const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.5, 500)
const DEFAULT_CAMERA_POS = new THREE.Vector3(28, 22, 42)
const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0)
camera.position.copy(DEFAULT_CAMERA_POS)
camera.lookAt(DEFAULT_TARGET)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.08
controls.target.copy(DEFAULT_TARGET)
controls.minDistance = 6
controls.maxDistance = 120

// ────────────────────────────────────────────────────────────
// Lighting
// ────────────────────────────────────────────────────────────
scene.add(new THREE.AmbientLight('#3a2a1c', 0.55))

const key = new THREE.DirectionalLight('#fde68a', 1.6)
key.position.set(25, 40, 18)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
const sc = 35
Object.assign(key.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 0.5, far: 120 })
key.shadow.bias = -0.0005
scene.add(key)

const fill = new THREE.DirectionalLight('#f59e0b', 0.4)
fill.position.set(-20, 12, 10)
scene.add(fill)

const rim = new THREE.DirectionalLight('#fde68a', 0.7)
rim.position.set(-15, 8, -20)
scene.add(rim)

// ────────────────────────────────────────────────────────────
// Materials
// ────────────────────────────────────────────────────────────
const fingerboardMat = new THREE.MeshStandardMaterial({ color: COLORS.fingerboard, roughness: 0.75, metalness: 0.04 })
const neckBackMat    = new THREE.MeshStandardMaterial({ color: COLORS.neckBack,    roughness: 0.55, metalness: 0.02 })
const fretMat        = new THREE.MeshStandardMaterial({ color: COLORS.fret,         roughness: 0.22, metalness: 0.92 })
const stringMat      = new THREE.MeshStandardMaterial({ color: COLORS.string,       roughness: 0.18, metalness: 0.95 })
const nutMat         = new THREE.MeshStandardMaterial({ color: COLORS.nut,          roughness: 0.45, metalness: 0.08 })
const inlayMat       = new THREE.MeshStandardMaterial({ color: COLORS.inlay,        roughness: 0.35, metalness: 0.15 })
const headstockMat   = new THREE.MeshStandardMaterial({ color: COLORS.headstock,    roughness: 0.55, metalness: 0.10 })

// Logo decal for headstock top face — basic material so it reads like printed ink, not lit cardboard.
const logoMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: state.headstockLogoOpacity, depthWrite: false })
const logoTex = new THREE.TextureLoader().load('./assets/logo-white.png', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy?.() || 8
  logoMat.map = tex
  logoMat.needsUpdate = true
  if (typeof rebuildAll === 'function') rebuildAll()
})

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────
const lerp = (a, b, t) => a + (b - a) * t
const fretPosition = (n, scale) => scale * (1 - Math.pow(2, -n / 12))
function widthAt(x) {
  const t = x / state.fingerboardLength
  return lerp(state.nutWidth, state.endWidth, t)
}
function neckBackDepthAt(x) {
  const t = x / state.fingerboardLength
  return lerp(state.neckBackDepthAtNut, state.neckBackDepthAtHeel, t)
}

// ────────────────────────────────────────────────────────────
// Scene graph: everything under a pivot so we can recenter on rebuild
// ────────────────────────────────────────────────────────────
const neckPivot = new THREE.Group()
scene.add(neckPivot)

let fingerboardMesh, neckBackMesh, neckBackTopMesh, nutMesh, headstockMesh, headstockLogoMesh
const fretsGroup = new THREE.Group()
const inlaysGroup = new THREE.Group()
const stringsGroup = new THREE.Group()
neckPivot.add(fretsGroup, inlaysGroup, stringsGroup)

function disposeMesh(m) {
  if (!m) return
  m.geometry?.dispose()
  m.parent?.remove(m)
}
function clearGroup(g) {
  while (g.children.length) {
    const c = g.children.pop()
    c.geometry?.dispose()
  }
}

// ────────────────────────────────────────────────────────────
// Geometry builders
// ────────────────────────────────────────────────────────────
function buildFingerboardGeo() {
  const t = state.fingerboardThickness
  const L = state.fingerboardLength
  const nw = state.nutWidth / 2
  const ew = state.endWidth / 2

  const v = [
    0,  0, -nw,  L,  0, -ew,  L,  0,  ew,  0,  0,  nw,   // top
    0, -t, -nw,  L, -t, -ew,  L, -t,  ew,  0, -t,  nw    // bottom
  ]
  // Faces: top, (no bottom — covered by neck-back top strip), sides, nut end, heel end
  const faces = [
    [0,1,2,3],   // top  +Y
    [4,5,1,0],   // side -Z
    [3,2,6,7],   // side +Z
    [4,0,3,7],   // nut end
    [1,5,6,2]    // heel end
  ]
  const positions = [], indices = []
  for (const [a,b,c,d] of faces) {
    const base = positions.length / 3
    positions.push(v[a*3],v[a*3+1],v[a*3+2], v[b*3],v[b*3+1],v[b*3+2],
                   v[c*3],v[c*3+1],v[c*3+2], v[d*3],v[d*3+1],v[d*3+2])
    indices.push(base, base+1, base+2, base, base+2, base+3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildNeckBackGeo() {
  const segmentsAlong = 60
  const radialSegments = 24
  const ringSize = radialSegments + 1
  const positions = [], indices = []
  const fbThick = state.fingerboardThickness

  for (let i = 0; i <= segmentsAlong; i++) {
    const t = i / segmentsAlong
    const x = t * state.fingerboardLength
    const w = (widthAt(x) / 2) + state.neckBackWidthPad
    const d = neckBackDepthAt(x)
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI
      const z = -Math.cos(a) * w
      const y = -fbThick - Math.sin(a) * d
      positions.push(x, y, z)
    }
  }
  for (let i = 0; i < segmentsAlong; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const aIdx = i * ringSize + j
      const bIdx = aIdx + 1
      const cIdx = aIdx + ringSize
      const dIdx = cIdx + 1
      indices.push(aIdx, cIdx, bIdx)
      indices.push(bIdx, cIdx, dIdx)
    }
  }
  function addCap(ringStartIdx, reverse) {
    const centerIdx = positions.length / 3
    const xFirst = positions[ringStartIdx * 3]
    positions.push(xFirst, -fbThick, 0)
    for (let j = 0; j < radialSegments; j++) {
      const a = ringStartIdx + j
      const b = ringStartIdx + j + 1
      if (reverse) indices.push(centerIdx, b, a); else indices.push(centerIdx, a, b)
    }
  }
  // Note: reverse flags chosen so cap normals face outward (-X at nut, +X at heel)
  addCap(0, false)
  addCap(segmentsAlong * ringSize, true)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Separate geometry: the flat strip that closes the top of the neck back half-tube.
// Built as its own mesh so the user can offset it independently.
function buildNeckBackTopGeo() {
  const segmentsAlong = 60
  const positions = []
  const indices = []
  const fbThick = state.fingerboardThickness

  for (let i = 0; i <= segmentsAlong; i++) {
    const t = i / segmentsAlong
    const x = t * state.fingerboardLength
    const w = (widthAt(x) / 2) + state.neckBackWidthPad
    positions.push(x, -fbThick, -w)
    positions.push(x, -fbThick,  w)
  }
  for (let i = 0; i < segmentsAlong; i++) {
    const a = i * 2
    const b = i * 2 + 1
    const c = (i + 1) * 2
    const d = (i + 1) * 2 + 1
    indices.push(a, b, c, b, d, c)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildFretGeo(lengthAcross) {
  // Cylinder along Z; bottom half hides inside fingerboard so we get a clean half-cylinder crown
  const r = state.fretCrownHeight
  const g = new THREE.CylinderGeometry(r, r, lengthAcross, 20)
  g.rotateX(Math.PI / 2) // axis Y → Z
  // Make it slim along X (fret thickness is small):
  g.scale(state.fretCrownWidthAcross / (r * 2), 1, 1)
  return g
}

// ────────────────────────────────────────────────────────────
// Rebuild functions
// ────────────────────────────────────────────────────────────
function rebuildFingerboard() {
  disposeMesh(fingerboardMesh)
  if (!state.showFingerboard) { fingerboardMesh = null; return }
  fingerboardMesh = new THREE.Mesh(buildFingerboardGeo(), fingerboardMat)
  fingerboardMesh.position.y = state.fingerboardYOffset
  fingerboardMesh.castShadow = true
  fingerboardMesh.receiveShadow = true
  neckPivot.add(fingerboardMesh)
}

function rebuildNeckBack() {
  disposeMesh(neckBackMesh)
  disposeMesh(neckBackTopMesh)
  neckBackMesh = null
  neckBackTopMesh = null
  if (!state.showNeckBack) return

  neckBackMesh = new THREE.Mesh(buildNeckBackGeo(), neckBackMat)
  neckBackMesh.position.y = state.neckBackYOffset
  neckBackMesh.castShadow = true
  neckBackMesh.receiveShadow = true
  neckPivot.add(neckBackMesh)

  if (state.closeNeckBackTop) {
    neckBackTopMesh = new THREE.Mesh(buildNeckBackTopGeo(), neckBackMat)
    // Top strip moves with the neck back, plus its own independent offset
    neckBackTopMesh.position.y = state.neckBackYOffset + state.neckBackTopYOffset
    neckBackTopMesh.castShadow = true
    neckBackTopMesh.receiveShadow = true
    neckPivot.add(neckBackTopMesh)
  }
}

function buildHeadstockGeo() {
  // Tapered box extending from x=0 (nut side) to x=-L (tip side).
  // Top at y=0, bottom at y=-thickness. Width tapers base → tip.
  const L = state.headstockLength
  const t = state.headstockThickness
  const wB = state.headstockWidthAtBase / 2
  const wT = state.headstockWidthAtTip / 2
  const v = [
    0,    0,  -wB,   // 0 top
    -L,   0,  -wT,   // 1
    -L,   0,   wT,   // 2
    0,    0,   wB,   // 3
    0,   -t,  -wB,   // 4 bottom
    -L,  -t,  -wT,   // 5
    -L,  -t,   wT,   // 6
    0,   -t,   wB    // 7
  ]
  // No face at x=0 (nut-side end) — fingerboard/nut occupy that region
  const faces = [
    [0,1,2,3],   // top  +Y
    [7,6,5,4],   // bottom -Y
    [4,5,1,0],   // side -Z
    [3,2,6,7],   // side +Z
    [1,5,6,2]    // tip face (x = -L)
  ]
  const positions = [], indices = []
  for (const [a,b,c,d] of faces) {
    const base = positions.length / 3
    positions.push(v[a*3],v[a*3+1],v[a*3+2], v[b*3],v[b*3+1],v[b*3+2],
                   v[c*3],v[c*3+1],v[c*3+2], v[d*3],v[d*3+1],v[d*3+2])
    indices.push(base, base+1, base+2, base, base+2, base+3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function rebuildHeadstock() {
  disposeMesh(headstockMesh)
  if (!state.showHeadstock) { headstockMesh = null; return }
  headstockMat.color.set(state.headstockColor)
  headstockMesh = new THREE.Mesh(buildHeadstockGeo(), headstockMat)
  headstockMesh.position.y = state.fingerboardYOffset + state.headstockYOffset
  headstockMesh.castShadow = true
  headstockMesh.receiveShadow = true
  neckPivot.add(headstockMesh)
}

function rebuildHeadstockLogo() {
  disposeMesh(headstockLogoMesh)
  headstockLogoMesh = null
  if (!state.showHeadstock || !state.showHeadstockLogo) return
  // Image aspect (w/h). Portrait logo → ratio < 1. Default guess if texture not yet loaded.
  const img = logoTex.image
  const imgW = img?.width || 1
  const imgH = img?.height || 1
  // PlaneGeometry(planeX, planeY) → after rotateX(-π/2) + rotateY(π/2):
  //   plane Y axis (V / image height) aligns with world -X (headstock length direction)
  //   plane X axis (U / image width)  aligns with world -Z (across neck width)
  // So fit planeY ≤ headstockLength and planeX ≤ minHeadstockWidth, preserving aspect.
  const L = state.headstockLength
  const minW = Math.min(state.headstockWidthAtBase, state.headstockWidthAtTip)
  const s = state.headstockLogoScale
  let planeY = L * s
  let planeX = planeY * (imgW / imgH)
  if (planeX > minW * s) {
    planeX = minW * s
    planeY = planeX * (imgH / imgW)
  }
  const geo = new THREE.PlaneGeometry(planeX, planeY)
  geo.rotateX(-Math.PI / 2)
  geo.rotateY(Math.PI / 2)
  logoMat.opacity = state.headstockLogoOpacity
  headstockLogoMesh = new THREE.Mesh(geo, logoMat)
  const topY = state.fingerboardYOffset + state.headstockYOffset + state.headstockLogoYLift
  headstockLogoMesh.position.set(-L / 2, topY, 0)
  headstockLogoMesh.renderOrder = 3
  neckPivot.add(headstockLogoMesh)
}

function rebuildNut() {
  disposeMesh(nutMesh)
  if (!state.showNut) { nutMesh = null; return }
  const w = state.nutWidth + state.nutWidthPad
  const nutGeo = new THREE.BoxGeometry(state.nutDepthAlongX, state.nutHeight, w)
  nutMesh = new THREE.Mesh(nutGeo, nutMat)
  nutMesh.position.set(0, state.fingerboardYOffset + state.nutHeight / 2, 0)
  nutMesh.castShadow = true
  neckPivot.add(nutMesh)
}

function rebuildFrets() {
  clearGroup(fretsGroup)
  if (!state.showFrets) return
  const scaleScene = state.scaleLengthMm / 10
  for (let n = 1; n <= state.fretsToShow; n++) {
    const x = fretPosition(n, scaleScene)
    if (x > state.fingerboardLength) break
    const across = widthAt(x) + state.fretOverhang * 2
    const geo = buildFretGeo(across)
    const fret = new THREE.Mesh(geo, fretMat)
    // Cylinder center positioned so that top of crown sits above board
    // Default: cylinder center at y = 0 → visible half = top, hidden = bottom (in fingerboard)
    fret.position.set(x, state.fingerboardYOffset + state.fretYOffset, 0)
    fret.castShadow = true
    fret.receiveShadow = true
    fretsGroup.add(fret)
  }
}

function rebuildInlays() {
  clearGroup(inlaysGroup)
  if (!state.showInlays) return
  inlayMat.color.set(state.inlayColor)
  const scaleScene = state.scaleLengthMm / 10
  function placeAt(n, zOffset = 0) {
    // Skip inlays past the board end or past the visible fret count
    if (n > state.fretsToShow) return
    const xEnd = fretPosition(n, scaleScene)
    const xStart = fretPosition(n - 1, scaleScene)
    if (xEnd > state.fingerboardLength) return
    const x = (xStart + xEnd) / 2
    const dotGeo = new THREE.CircleGeometry(state.inlayRadius, 40)
    const dot = new THREE.Mesh(dotGeo, inlayMat)
    dot.rotation.x = -Math.PI / 2
    dot.position.set(x, state.fingerboardYOffset + state.inlayYOffset, zOffset)
    inlaysGroup.add(dot)
  }
  FRET_DOTS_SINGLE.forEach(n => placeAt(n, 0))
  FRET_DOTS_DOUBLE.forEach(n => {
    const w = widthAt(fretPosition(n, scaleScene))
    placeAt(n, -w * 0.25)
    placeAt(n,  w * 0.25)
  })
}

function rebuildStrings() {
  clearGroup(stringsGroup)
  if (!state.showStrings) return
  const y = state.fingerboardYOffset + state.stringHeightAboveBoard
  const L = state.fingerboardLength
  const overshoot = state.stringOvershoot
  const totalLen = L + overshoot * 2

  for (let s = 0; s < 6; s++) {
    const r = state.stringRadiusBase + s * state.stringRadiusStep
    const zNut = (s - 2.5) * state.stringSpacingNut
    const zEnd = (s - 2.5) * state.stringSpacingEnd

    // Tapered cylinder: build a custom geometry that linearly interpolates z position
    const segments = 24
    const radial = 12
    const positions = [], indices = []
    const ringSize = radial + 1
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const x = lerp(-overshoot, L + overshoot, t)
      const z = lerp(zNut, zEnd, t)
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2
        positions.push(x, y + Math.cos(a) * r, z + Math.sin(a) * r)
      }
    }
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < radial; j++) {
        const aIdx = i * ringSize + j
        const bIdx = aIdx + 1
        const cIdx = aIdx + ringSize
        const dIdx = cIdx + 1
        // Winding (a,b,c),(b,d,c) gives outward-facing normals — without this
        // the cylinder's front faces point inward and backface culling hides
        // everything except the inside seen from underneath.
        indices.push(aIdx, bIdx, cIdx, bIdx, dIdx, cIdx)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const string = new THREE.Mesh(geo, stringMat)
    string.castShadow = true
    string.receiveShadow = false
    string.renderOrder = 2
    stringsGroup.add(string)
  }
}

function recenter() {
  neckPivot.position.x = -state.fingerboardLength / 2
}

function rebuildAll() {
  rebuildFingerboard()
  rebuildNeckBack()
  rebuildHeadstock()
  rebuildHeadstockLogo()
  rebuildNut()
  rebuildFrets()
  rebuildInlays()
  rebuildStrings()
  recenter()
}

// ────────────────────────────────────────────────────────────
// Shadow catcher floor
// ────────────────────────────────────────────────────────────
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.ShadowMaterial({ opacity: 0.45 })
)
ground.rotation.x = -Math.PI / 2
ground.position.y = -8
ground.receiveShadow = true
scene.add(ground)

// ────────────────────────────────────────────────────────────
// GUI
// ────────────────────────────────────────────────────────────
const gui = new GUI({ title: 'Fretboard Controls', width: 300 })

const fDim = gui.addFolder('Dimensions')
fDim.add(state, 'fingerboardLength', 20, 100, 0.1).onChange(rebuildAll)
fDim.add(state, 'fretsToShow', 1, 24, 1).onChange(rebuildAll)
fDim.add(state, 'nutWidth', 2.0, 6.0, 0.05).onChange(rebuildAll)
fDim.add(state, 'endWidth', 3.0, 8.0, 0.05).onChange(rebuildAll)
fDim.add(state, 'fingerboardThickness', 0.2, 1.5, 0.05).onChange(rebuildAll)
fDim.add(state, 'scaleLengthMm', 500, 800, 1).onChange(rebuildAll)

const fAlign = gui.addFolder('Alignment (Y offsets)')
fAlign.add(state, 'fingerboardYOffset', -3, 3, 0.01).name('fingerboard Y (moves frets/inlays/strings too)').onChange(rebuildAll)
fAlign.add(state, 'neckBackYOffset', -3, 3, 0.01).name('neck back Y (curve)').onChange(rebuildAll)
fAlign.add(state, 'neckBackTopYOffset', -3, 3, 0.01).name('neck back top strip Y').onChange(rebuildAll)
fAlign.open()

const fNeck = gui.addFolder('Neck back')
fNeck.add(state, 'neckBackDepthAtNut', 0.5, 6.0, 0.05).onChange(rebuildAll)
fNeck.add(state, 'neckBackDepthAtHeel', 0.5, 6.0, 0.05).onChange(rebuildAll)
fNeck.add(state, 'neckBackWidthPad', 0, 0.6, 0.01).onChange(rebuildAll)
fNeck.add(state, 'closeNeckBackTop').name('close top (cap)').onChange(rebuildAll)

const fFrets = gui.addFolder('Frets')
fFrets.add(state, 'showFrets').onChange(rebuildAll)
fFrets.add(state, 'fretCrownHeight', 0.02, 0.30, 0.005).name('crown height').onChange(rebuildAll)
fFrets.add(state, 'fretCrownWidthAcross', 0.05, 0.5, 0.01).name('crown width').onChange(rebuildAll)
fFrets.add(state, 'fretOverhang', 0, 0.3, 0.01).name('side overhang').onChange(rebuildAll)
fFrets.add(state, 'fretYOffset', -1.5, 1.5, 0.005).name('Y offset (relative)').onChange(rebuildAll)

const fInlays = gui.addFolder('Inlays')
fInlays.add(state, 'showInlays').onChange(rebuildAll)
fInlays.add(state, 'inlayRadius', 0.1, 0.6, 0.01).onChange(rebuildAll)
fInlays.add(state, 'inlayYOffset', -0.5, 0.5, 0.005).name('Y offset (relative)').onChange(rebuildAll)
fInlays.addColor(state, 'inlayColor').onChange(rebuildAll)

const fStrings = gui.addFolder('Strings')
fStrings.add(state, 'showStrings').onChange(rebuildAll)
fStrings.add(state, 'stringHeightAboveBoard', 0.05, 2.0, 0.01).name('height above board').onChange(rebuildAll)
fStrings.add(state, 'stringSpacingNut', 0.3, 1.2, 0.01).name('spacing @ nut').onChange(rebuildAll)
fStrings.add(state, 'stringSpacingEnd', 0.3, 1.4, 0.01).name('spacing @ end').onChange(rebuildAll)
fStrings.add(state, 'stringRadiusBase', 0.01, 0.10, 0.002).name('high E radius').onChange(rebuildAll)
fStrings.add(state, 'stringRadiusStep', 0, 0.04, 0.001).name('thickness step').onChange(rebuildAll)
fStrings.add(state, 'stringOvershoot', 0, 5, 0.1).name('past board').onChange(rebuildAll)

const fNut = gui.addFolder('Nut')
fNut.add(state, 'showNut').onChange(rebuildAll)
fNut.add(state, 'nutHeight', 0.05, 0.6, 0.01).onChange(rebuildAll)
fNut.add(state, 'nutDepthAlongX', 0.05, 0.5, 0.01).onChange(rebuildAll)
fNut.add(state, 'nutWidthPad', 0, 0.5, 0.01).onChange(rebuildAll)

const fHead = gui.addFolder('Headstock (headless)')
fHead.add(state, 'showHeadstock').onChange(rebuildAll)
fHead.add(state, 'headstockLength', 0.5, 8.0, 0.05).name('length').onChange(rebuildAll)
fHead.add(state, 'headstockWidthAtBase', 2.0, 8.0, 0.05).name('width @ base').onChange(rebuildAll)
fHead.add(state, 'headstockWidthAtTip', 1.0, 8.0, 0.05).name('width @ tip').onChange(rebuildAll)
fHead.add(state, 'headstockThickness', 0.2, 3.0, 0.05).name('thickness').onChange(rebuildAll)
fHead.add(state, 'headstockYOffset', -2, 2, 0.01).name('Y offset').onChange(rebuildAll)
fHead.addColor(state, 'headstockColor').name('color').onChange(rebuildAll)
fHead.add(state, 'showHeadstockLogo').name('logo · show').onChange(rebuildAll)
fHead.add(state, 'headstockLogoOpacity', 0, 1, 0.02).name('logo · opacity').onChange(rebuildAll)
fHead.add(state, 'headstockLogoScale', 0.1, 1.5, 0.01).name('logo · scale').onChange(rebuildAll)
fHead.add(state, 'headstockLogoYLift', 0, 0.1, 0.001).name('logo · lift').onChange(rebuildAll)

const fRender = gui.addFolder('Rendering')
fRender.add(state, 'envIntensity', 0, 2, 0.01).name('env intensity')
  .onChange(v => { scene.environmentIntensity = v })
fRender.add(state, 'toneMappingExposure', 0, 2, 0.01).name('exposure')
  .onChange(v => { renderer.toneMappingExposure = v })

const fParts = gui.addFolder('Visibility')
fParts.add(state, 'showFingerboard').onChange(rebuildAll)
fParts.add(state, 'showNeckBack').onChange(rebuildAll)
fParts.close()

const fActions = gui.addFolder('Actions')
fActions.add(state, 'resetView').name('reset view (R)')
fActions.add(state, 'resetDefaults').name('reset defaults')
fActions.add({
  copyValues: () => {
    const out = {}
    for (const k of Object.keys(state)) {
      const v = state[k]
      if (typeof v !== 'function') out[k] = v
    }
    const json = JSON.stringify(out, null, 2)
    const flash = (msg, ok = true) => {
      const note = document.createElement('div')
      note.textContent = msg
      note.style.cssText = `
        position: fixed; top: 18px; right: 18px;
        background: ${ok ? '#10b981' : '#ef4444'}; color: white;
        padding: 8px 14px; border-radius: 6px;
        font-family: ui-monospace, monospace; font-size: 11px;
        letter-spacing: 0.05em; z-index: 9999;
        box-shadow: 0 8px 24px rgba(0,0,0,0.4);
      `
      document.body.appendChild(note)
      setTimeout(() => note.remove(), 1800)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(json)
        .then(() => { console.log('[Fretboard] copied values:\n' + json); flash('✓ Copied to clipboard') })
        .catch(err => { console.error(err); console.log(json); flash('Copy failed — JSON logged to console', false) })
    } else {
      console.log('[Fretboard] copy failed — JSON below:\n' + json)
      flash('Clipboard unavailable — JSON in console', false)
    }
  }
}, 'copyValues').name('📋 Copy values to clipboard')

// Collapse less-used folders
fDim.close()
fNeck.close()
fNut.close()

function refreshGUI() {
  gui.controllersRecursive().forEach(c => c.updateDisplay())
}

// ────────────────────────────────────────────────────────────
// Keyboard
// ────────────────────────────────────────────────────────────
let wireframeOn = false
function setWireframe(on) {
  wireframeOn = on
  scene.traverse(obj => {
    if (obj.isMesh && obj.material && 'wireframe' in obj.material) {
      obj.material.wireframe = on
    }
  })
}
window.addEventListener('keydown', e => {
  if (e.key === 'w' || e.key === 'W') setWireframe(!wireframeOn)
  if (e.key === 'r' || e.key === 'R') state.resetView()
  if (e.key === 'h' || e.key === 'H') {
    const el = gui.domElement
    el.style.display = el.style.display === 'none' ? '' : 'none'
  }
})

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

// ────────────────────────────────────────────────────────────
// Initial build & loop
// ────────────────────────────────────────────────────────────
rebuildAll()

function tick() {
  controls.update()
  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}
tick()
