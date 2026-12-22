<script setup lang="ts">
import { welcomeDocument } from '~/editor/welcomeDocument'

const { theme, toggle: toggleTheme } = useTheme()
const { root, error, busy, isSupported, openFolder, restoreLastFolder, openDroppedFiles } =
  useWorkspace()
const { activeDocument, edit } = useDocument()

const config = useRuntimeConfig()
const logoSrc = `${config.app.baseURL}logo.svg`
const { repoUrl, coffeeUrl } = config.public

const tour = ref<{ start: () => void } | null>(null)

// The tab says which file it holds; with none open, the app's own title stands.
useHead({
  title: computed(() => (activeDocument.value ? `${activeDocument.value.file.name} — HAMDE` : undefined)),
})

/** Set by the welcome modal while it points at the sidebar links. */
const highlightLinks = ref(false)

const COLLAPSED_KEY = 'hamde.sidebarCollapsed'

const sidebarCollapsed = ref(false)

/**
 * On a narrow screen the sidebar would leave no room to write, so it starts as the
 * rail and opens over the editor. That is not remembered, nor does it touch the
 * choice made on a wide screen.
 */
const narrow = ref(false)
const drawerOpen = ref(false)
const narrowQuery = window.matchMedia('(max-width: 720px)')

function onNarrowChange(): void {
  narrow.value = narrowQuery.matches
  drawerOpen.value = false
}

onMounted(() => {
  onNarrowChange()
  narrowQuery.addEventListener('change', onNarrowChange)
})
onBeforeUnmount(() => narrowQuery.removeEventListener('change', onNarrowChange))

/** The links live in the expanded sidebar, so it stays open while they are pointed at. */
const collapsed = computed(
  () => (narrow.value ? !drawerOpen.value : sidebarCollapsed.value) && !highlightLinks.value,
)
const drawer = computed(() => narrow.value && !collapsed.value)

// Opening a file is what the drawer was opened for. An error is shown in it, so it stays.
watch(
  () => activeDocument.value?.file,
  (file) => {
    if (file && error.value === null) drawerOpen.value = false
  },
)

// A convenience only: storage can be blocked or empty, and expanded is a fine default.
onMounted(() => {
  try {
    sidebarCollapsed.value = localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    // ignore
  }
})

/**
 * Hovering the collapsed rail shows the full panel over the editor for a while.
 * 'closing' keeps the full layout on screen while it slides back into the rail.
 */
const peek = ref<'off' | 'open' | 'closing'>('off')
const PEEK_OPEN_DELAY = 120
const PEEK_CLOSE_DURATION = 200

/** Set by the toggle so the panel just collapsed under the pointer does not pop back out. */
let peekSuppressed = false
let peekTimer: ReturnType<typeof setTimeout> | undefined

function clearPeekTimer(): void {
  clearTimeout(peekTimer)
  peekTimer = undefined
}

function onExplorerEnter(event: PointerEvent): void {
  // Touch and pen taps would leave the panel stuck open; the button covers them.
  if (event.pointerType !== 'mouse' || !collapsed.value || peekSuppressed) return
  clearPeekTimer()
  if (peek.value === 'closing') {
    peek.value = 'open'
    return
  }
  peekTimer = setTimeout(() => {
    peek.value = 'open'
  }, PEEK_OPEN_DELAY)
}

const explorer = ref<HTMLElement | null>(null)

/** A file is being named in the panel: closing it would throw the name away. */
function isNaming(): boolean {
  return document.activeElement instanceof HTMLInputElement && explorer.value?.contains(document.activeElement) === true
}

/** The naming is over; if the pointer left meanwhile, the panel follows it now. */
function onExplorerFocusOut(): void {
  setTimeout(() => {
    if (explorer.value?.matches(':hover') === false) onExplorerLeave()
  })
}

function onExplorerLeave(): void {
  peekSuppressed = false
  clearPeekTimer()
  if (isNaming()) return
  if (peek.value !== 'open') return
  peek.value = 'closing'
  peekTimer = setTimeout(() => {
    peek.value = 'off'
  }, PEEK_CLOSE_DURATION)
}

onBeforeUnmount(clearPeekTimer)

function toggleSidebar(): void {
  clearPeekTimer()
  peek.value = 'off'
  if (narrow.value) {
    drawerOpen.value = !drawerOpen.value
    peekSuppressed = !drawerOpen.value
    return
  }
  sidebarCollapsed.value = !sidebarCollapsed.value
  peekSuppressed = sidebarCollapsed.value
  try {
    localStorage.setItem(COLLAPSED_KEY, sidebarCollapsed.value ? '1' : '0')
  } catch {
    // ignore
  }
}

// Reopen the last folder; every failure is silent and leaves the default document.
onMounted(() => {
  void restoreLastFolder()
})

// Ctrl+S, save on blur, save before the page closes.
useAutoSave()

/**
 * Dropping a Markdown file anywhere on the page opens it.
 *
 * The listeners are on the window, in the capture phase, so they run before the
 * editor's own: CodeMirror would otherwise paste the dropped file's text into the
 * open document. Only drags that carry files are taken; dragging selected text
 * inside the editor still moves it as before.
 */
const dragging = ref(false)
/** dragenter and dragleave fire for every element crossed; the count says when the page is left. */
let dragDepth = 0

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') === true
}

function onDragEnter(event: DragEvent): void {
  if (!carriesFiles(event)) return
  event.preventDefault()
  dragDepth += 1
  dragging.value = true
}

function onDragOver(event: DragEvent): void {
  if (!carriesFiles(event)) return
  // Without this the browser refuses the drop, or opens the file in the tab.
  event.preventDefault()
  event.stopPropagation()
  if (event.dataTransfer) event.dataTransfer.dropEffect = isSupported.value ? 'copy' : 'none'
}

function onDragLeave(event: DragEvent): void {
  if (!carriesFiles(event)) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}

function onDrop(event: DragEvent): void {
  if (!carriesFiles(event)) return
  event.preventDefault()
  event.stopPropagation()
  dragDepth = 0
  dragging.value = false
  // Synchronously, inside the event: the browser empties the transfer afterwards.
  if (isSupported.value && event.dataTransfer) void openDroppedFiles(event.dataTransfer)
}

onMounted(() => {
  window.addEventListener('dragenter', onDragEnter, true)
  window.addEventListener('dragover', onDragOver, true)
  window.addEventListener('dragleave', onDragLeave, true)
  window.addEventListener('drop', onDrop, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('dragenter', onDragEnter, true)
  window.removeEventListener('dragover', onDragOver, true)
  window.removeEventListener('dragleave', onDragLeave, true)
  window.removeEventListener('drop', onDrop, true)
})

/** Scratch text, used only while no file is open. Never written to disk. */
const scratch = ref(welcomeDocument)

const documentText = computed(() => activeDocument.value?.text ?? scratch.value)

function onChange(text: string) {
  if (activeDocument.value === null) {
    scratch.value = text
    return
  }
  edit(text)
}
</script>

<template>
  <div
    class="shell"
    :class="{
      'shell--collapsed': collapsed,
      'shell--drawer': drawer,
      'shell--peek': collapsed && peek !== 'off',
      'shell--peek-closing': collapsed && peek === 'closing',
    }"
  >
    <aside
      ref="explorer"
      class="shell__explorer"
      aria-label="Files"
      @pointerenter="onExplorerEnter"
      @pointerleave="onExplorerLeave"
      @focusout="onExplorerFocusOut"
      @keydown.esc="drawerOpen = false"
    >
      <h1 class="shell__title" title="Here's Another Markdown Editor">
        <img class="shell__logo" :src="logoSrc" alt="" width="28" height="28" />
        <span class="shell__name">HAMDE</span>
      </h1>

      <button
        class="icon-button shell__toggle"
        type="button"
        :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :title="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-expanded="!collapsed"
        @click="toggleSidebar()"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
          <path :d="collapsed ? 'm14 10 2 2-2 2' : 'm16 10-2 2 2 2'" />
        </svg>
      </button>

      <button
        v-if="!root"
        class="button button--primary shell__open"
        type="button"
        data-open-folder
        :disabled="busy || !isSupported"
        @click="openFolder()"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        </svg>
        Open Folder
      </button>

      <!-- Errors, announced as they appear. -->
      <p v-if="error?.kind === 'permission-denied'" class="shell__notice" role="alert">
        Permission to read that folder was denied.
      </p>

      <p v-else-if="error?.kind === 'read-failed'" class="shell__notice" role="alert">
        Could not use {{ error.path || 'the folder' }}: {{ error.message }}
      </p>

      <p v-else-if="error?.kind === 'not-markdown'" class="shell__notice" role="alert">
        Only Markdown files can be opened. Skipped {{ error.names.join(', ') }}.
      </p>

      <FileExplorer />

      <ExternalFiles />

      <p class="shell__privacy">Files never leave your device.</p>

      <nav
        class="shell__links"
        :class="{ 'shell__links--highlight': highlightLinks }"
        aria-label="Project links"
      >
        <a
          class="icon-button shell__link"
          :href="repoUrl"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub repository"
          title="GitHub repository"
        >
          <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
          </svg>
        </a>
        <a
          class="icon-button shell__link"
          :href="coffeeUrl"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buy me a coffee"
          title="Buy me a coffee"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M17 8h1a4 4 0 0 1 0 8h-1" />
            <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
            <path d="M6 2v3M10 2v3M14 2v3" />
          </svg>
        </a>
        <button
          class="icon-button shell__link shell__help"
          type="button"
          aria-label="Show the tour"
          title="Show the tour"
          @click="tour?.start()"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
            <path d="M12 17h.01" />
          </svg>
        </button>
        <button
          class="icon-button shell__link shell__theme"
          type="button"
          :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          :title="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="toggleTheme()"
        >
          <svg v-if="theme === 'light'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
          </svg>
        </button>
      </nav>
    </aside>

    <div v-if="drawer" class="shell__scrim" @click="drawerOpen = false" />

    <main class="shell__editor" :inert="drawer">
      <p v-if="!isSupported" class="unsupported" role="status">
        <strong>This browser can't open folders.</strong>
        To edit your own files, use Chrome, Edge, Brave or another Chromium-based browser.
      </p>
      <ConflictBar />
      <ReadOnlyBar />
      <MarkdownEditor :doc="documentText" :read-only="activeDocument?.readOnly" @change="onChange" />
      <SaveStatus />
    </main>

    <div v-if="dragging" class="drop" aria-hidden="true">
      <div class="drop__target">
        <template v-if="isSupported">
          <p class="drop__title">Drop a Markdown file to open it</p>
          <p class="drop__hint">
            {{ root ? `Files from outside ${root.name} are listed apart from it.` : 'It stays on your device.' }}
          </p>
        </template>
        <p v-else class="drop__title">Opening files needs a Chromium-based browser</p>
      </div>
    </div>

    <WelcomeModal @update:highlight="highlightLinks = $event" />
    <ProductTour ref="tour" />
  </div>
</template>
