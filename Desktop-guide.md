# Praat browser desktop

Open Praat.html in desktop Chrome. The engine and interface are embedded and work offline. If you already have the old page open, save your session before refreshing. The earlier layout remains available as Praat-Studio.html.

## Windows

Objects and Picture open independently. Drag a title bar, resize from the lower-right corner, double-click the title bar to maximize, or use ↗ for a separate browser window. Allow pop-ups for the local page if needed. Dock returns that window to the main page. Keep the main page open. Closing a panel hides it; the top strip and Windows menu reopen it. Save a session before leaving the page.

## Objects and editing

Use Open to import audio, annotation files, scripts, native analysis objects or a .praatweb session. Demo sound provides a quick test. Select an object and use the right-hand actions. Double-click to open it. Ctrl-click a Sound and TextGrid together and use View & Edit. One shared time editor follows the active sound and grid. Save individual files with Save. Cut, paste, reverse and silence in the Edit menu modify the in-memory Sound with undo. Edits use 16-bit WAV when saved. Duration-changing edits require the Sound to be open without a grid.

Analysis commands open a parameter form. Run analysis creates objects and displays results in Info. Inspect shows graphs for the core acoustic classes and tiers. For other readable classes the inspector shows searchable native fields. The Query menu exposes the serialized data. The browser does not duplicate every specialized native class editor.

## Picture

Select one or more objects and choose **Create figure…**, or use **File → Create figure…** in the editor. Adjust the time range, panel names, title and style in the live preview. Use the 3.5 or 7 inch preset and save SVG or a 300 or 600 dpi PNG. Sound, TextGrid, Pitch, Formant, Intensity, Harmonicity and PointProcess share a time axis across up to six panels. Waveforms and spectrograms use channel 1. SVG embeds the spectrogram as a raster. Continuous analysis panels sample 501 time points.

Choose **Classic** to return to the manual drawing tools. Use Draw from Objects or the editor File menu. Drag on the Picture sheet to set the viewport, then draw another plot to combine panels. The Picture menus control viewport selection, fonts, pen, margins, world coordinates, drawing commands and export. Save as SVG or PNG crops to the viewport. Undo removes the latest picture layer. Save pictures separately before closing the app.

## Keyboard

Open **Keys** and pick Praat or Modern. Choose **Assign** and press a shortcut, or click the capture area with the mouse button you want to use. Clear conflicting assignments first. Changes are stored in this browser per profile. Some browser and system commands cannot be intercepted. If a mouse button performs browser navigation, try a modifier with it. Text editing fields retain ordinary typing, selection and clipboard commands. Praat uses Tab for playback, Shift+Tab for the visible window, Ctrl+I and Ctrl+O for zoom, Ctrl+N for the selection and Ctrl+A to show all. Modern uses Space, Shift+Space, Ctrl+=, Ctrl+-, Z and Home. Browser or OS shortcuts may take priority. Escape stops playback. In Objects, Enter opens the selection and Ctrl+A selects all. In Script, Ctrl+R runs a trusted script. Native GUI scripts, external programs and arbitrary plugin installation are outside this build.

## FastTrack

Select a vowel in the Sound editor and choose **Formant → FastTrack…**. From Objects, select one Sound and use **Analyse formants → FastTrack…**. Check the interval before starting. The default search compares 20 ceilings from 4700 to 7550 Hz with a 2 ms step. Choose Burg or robust tracking, F1–F3 or F1–F4, and the number of prediction coefficients. Aim for one vowel per run. A single ceiling is chosen for the entire interval.

Review candidate scores, download the CSV and use **View in editor**. The editor shows measured formants within that interval. Measure selection uses the winning Formant. Switch back via **Formant → Use standard Burg overlay**. The editor's figure command offers the FastTrack dots on a spectrogram. Edits to the Sound clear the live overlay. Save the Formant and Table objects or a session to keep the results. The overlay and score comparison are temporary.

The desktop bundle includes Santiago Barreda’s [FastTrack](https://github.com/santiagobarreda/FastTrack/tree/999e3367f47484f7e26e3d8ba7e04b2995384da5) single-sound procedure, regression, scoring and acoustic measurements under the [MIT license](work/fasttrack/LICENSE). Cite Barreda (2021), *Fast Track: fast (nearly) automatic formant-tracking using Praat*, Linguistics Vanguard 7(1). The browser supplies parameters directly and handles charts and exports. Folder tools and interactive plugin windows are excluded.

## IPA

Click at a time and press Enter to add a boundary or point. Type into the field above the waveform. Ctrl+Space toggles the IPA keyboard. Search by Unicode name, symbol or Praat code. Click to insert at the caret or replace the highlighted text. Type a backslash followed by sw for schwa. Alt+arrows move between tiers and intervals. Export long or short TextGrid from the editor.

## Source

From the extracted source root, run Node.js in work with the command below. The packaged WASM runtime needs no installation.

    cd work
    node build-desktop.cjs

For tests install desktop Chrome and playwright-core 1.66.1 in the source root. Run the first three commands from the source root and the final test in work.

    node work/test-picture.cjs
    node work/test-renderers.mjs
    node work/test-annotation.cjs
    cd work
    node test-desktop.cjs

GPL version 3 or later. See COPYING. Praat by Paul Boersma, David Weenink and contributors. This is an independent browser interface using the released praat-wasm 6.4.6200 engine. The matching C++ source is in Praat-engine-source.zip, from https://github.com/reynoldsnlp/praat.github.io at f2da7c33e1ae99cb134251cbd90b5e5fecf2e4cc. See Makefile.wasm in that tree. The bundle adapts the JavaScript loader and embeds the unmodified WASM binary.
