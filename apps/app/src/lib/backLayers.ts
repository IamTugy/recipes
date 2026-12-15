// System back (Android's back button and gesture, the browser's back) closes what is open over the screen before it
// leaves the screen. Every sheet, dialog and full-screen layer adds one history entry while it is open, so the Android
// shell's back (the WebView going back in history) lands on that entry first: the layer closes and the screen stays.
//
// Entries carry the layer's id in history.state next to the router's own keys; going back to an entry closes every
// layer opened after it. A layer closed some other way (its close button, a swipe) takes its entry back off.

type Layer = { id: number; close: () => void }

const layers: Layer[] = []
let nextId = 1
let listening = false

const layerOf = (state: unknown): number => {
  if (typeof state !== 'object' || state === null || !('backLayer' in state)) return 0
  return typeof state.backLayer === 'number' ? state.backLayer : 0
}

function onPopState(event: PopStateEvent) {
  const kept = layerOf(event.state)
  // Newest first, so a sheet over a sheet closes before the one under it.
  for (const layer of layers.filter(layer => layer.id > kept).reverse()) {
    layers.splice(layers.indexOf(layer), 1)
    layer.close()
  }
}

// Opens a layer: returns its id, for closeBackLayer.
export function openBackLayer({ close }: { close: () => void }): number {
  if (!listening) {
    window.addEventListener('popstate', onPopState)
    listening = true
  }
  const id = nextId++
  layers.push({ id, close })
  window.history.pushState({ ...window.history.state, backLayer: id }, '', window.location.href)
  return id
}

// The layer closed (or unmounted). Its history entry goes too, unless back already took it or the app has moved on
// to another screen since (a link inside a sheet): going back then would undo that navigation.
export function closeBackLayer({ id }: { id: number }) {
  const index = layers.findIndex(layer => layer.id === id)
  if (index === -1) return
  layers.splice(index, 1)
  // Checked a task later: a menu item that closes its layer and navigates in one click (Edit in the recipe menu) has
  // the router queue its pushState in a microtask, so right now history still shows the layer's entry, and going back
  // here would undo that navigation.
  setTimeout(() => {
    if (layerOf(window.history.state) === id) window.history.back()
  })
}
