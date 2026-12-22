import { defaultKeymap, history, historyKeymap, redo } from '@codemirror/commands'
import { syntaxHighlighting } from '@codemirror/language'
import { EditorState, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, highlightSpecialChars, keymap } from '@codemirror/view'

import { codeFenceCompletion } from './codeFence'
import { markdownHighlightStyle } from './highlightStyle'
import { imageResolver, type ImageResolver } from './livePreview/images'
import { livePreview } from './livePreview'
import { createMarkdownSupport } from './markdown'
import { printSupport } from './print'
import { editorTheme } from './theme'

/**
 * The editor's extension set.
 *
 * Deliberately assembled by hand instead of using CodeMirror's `basicSetup`: that
 * bundle brings search, autocompletion, bracket matching, code folding and a
 * gutter, none of which belong in a minimal prose editor.
 *
 * Everything the editor needs from its surroundings arrives through these options,
 * so the editor itself knows nothing of the app around it.
 */
export interface EditorOptions {
  /**
   * Turns an image path in a document into something the browser can show.
   *
   * Supplied by the host, which is the part that knows where the files are.
   */
  resolveImage: ImageResolver
  /** Switches between the narrow and wide editor. Bound to Ctrl/Cmd+, when given. */
  toggleWidth?: () => void
}

export function createEditorExtensions(options: EditorOptions): Extension[] {
  const { toggleWidth } = options

  return [
    imageResolver.of(options.resolveImage),
    // Undo/redo. CodeMirror's history is transaction-aware, so it will treat the
    // live-preview decorations (M5) and widget edits (M6) correctly.
    history(),
    keymap.of([
      // historyKeymap binds redo to Mod-y on Windows/Linux and Mod-Shift-z only on
      // macOS. Ctrl+Shift+Z is what users of every other editor reach for, so it is
      // bound everywhere.
      { key: 'Mod-Shift-z', run: redo },
      ...(toggleWidth
        ? [
            {
              key: 'Mod-,',
              run: () => {
                toggleWidth()
                return true
              },
            },
          ]
        : []),
      ...defaultKeymap,
      ...historyKeymap,
    ]),

    EditorState.allowMultipleSelections.of(true),
    drawSelection(),
    // Renders control characters visibly instead of letting them corrupt the view.
    highlightSpecialChars(),
    // Screen readers announce the text box by this name.
    EditorView.contentAttributes.of({ 'aria-label': 'Markdown editor' }),
    // Prose wraps; a Markdown document has no horizontal scroll.
    EditorView.lineWrapping,

    codeFenceCompletion,
    createMarkdownSupport(),
    syntaxHighlighting(markdownHighlightStyle),
    // Renders Markdown in place, revealing the syntax of the line the cursor is on.
    livePreview(),
    printSupport(),
    editorTheme,
  ]
}
