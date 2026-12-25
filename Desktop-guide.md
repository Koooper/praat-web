# Praat browser desktop

Open Praat.html in desktop Chrome. The engine and interface are embedded and work offline. If you already have the old page open, save your session before refreshing. The earlier layout remains available as Praat-Studio.html.

## Local recovery and computation

Autosave stores a recovery draft in this browser’s IndexedDB, including audio, TextGrids, other objects, the script, selection and time view. Look for **Recovery saved locally** before closing. On reload, **Restore** brings back the draft and **Discard** lets you start over. The page pauses automatic writes while that decision is pending. Expand the recovery indicator to disable saving or clear the stored copy. Clearing also disables autosave. Use Save session for a portable backup. Clearing site data, private browsing or browser storage limits can remove drafts. Desktop and Studio keep separate drafts.

The engine bar shows elapsed time and queued tasks. FastTrack reports each ceiling it finishes scoring. Other scripts may run without reporting intermediate results. **Stop task** restarts the worker, keeping later jobs queued. Unsaved results of the interrupted command are lost.

## Windows

Objects and Picture open independently. Drag a title bar, resize from the lower-right corner, double-click the title bar to maximize, or use ↗ for a separate browser window. Allow pop-ups for the local page if needed. Dock returns that window to the main page. Keep the main page open. Closing a panel hides it; the top strip and Windows menu reopen it. Save a session before leaving the page.

## Recording takes

Under **New → Recording settings…**, choose a microphone and preview the next filename. A pattern such as `{speaker}_{session}_{date}_{take}` increments the take number automatically. You can also use `{time}`. The browser remembers these settings, including speaker and session names. Use coded identifiers on shared computers.

The defaults are mono mix, browser sample rate and 16-bit PCM. Choose 24-bit PCM or a specific output rate if needed. Left only, right only and stereo require a verified two-channel input. The recording dialog shows requested and reported device settings separately from the WAV format. The browser may convert the device rate to the audio context rate.

Echo cancellation, noise suppression and automatic gain are requested off by default. Optionally check levels before starting capture. The peak warning defaults to −3 dBFS and does not change microphone gain. Recent peaks lists the last 12 takes in this tab. If the microphone disconnects, audio already captured is retained where available.

**Input details** compares requested settings with what the microphone reports. The WAV format stays visible above the meters. **Stop and add to Objects** keeps the WAV in the workspace. Use Save to download it. **Discard…** asks for confirmation while recording continues. Choose **Keep recording** or press Escape to dismiss that question.

### Microphone gain

Enable **Check levels before recording** and leave **Automatic gain** off. Speak at the loudest level you expect. Stereo takes show separate left and right meters. Choose **Reset peaks** after an adjustment. **Start recording** clears the meters and starts a fresh take. Audio from the level check stays out of the WAV.

**Input volume** appears when the browser reports an adjustable range and a current value. The recorder requests the selected value and reads back the result. The browser cannot confirm whether the adjustment happens in hardware. If the control is unavailable, use your audio interface or system input settings.

On Windows, run `npm run mic:gain` from the project folder to open the [microphone gain panel](tools/MicrophoneGainPanel.ps1). Select your recording device, note its current level and choose a new value in dB. **Apply gain** is available only when the device reports hardware volume support. The panel reads back the actual setting, which may round to the nearest supported step. **Refresh** reloads devices and levels.

For command-line use, run the [PowerShell helper](tools/MicrophoneGain.ps1) from the project folder to list active inputs. Match the microphone by name and copy its full Windows device ID. Browser device IDs are different.

    .\tools\MicrophoneGain.ps1

For a dry run, replace the quoted ID and choose a dB value within the device's reported range. The value below is an example.

    .\tools\MicrophoneGain.ps1 -DeviceId 'paste the full Windows device ID here' -Decibels -12 -WhatIf

Remove `-WhatIf` to apply the change. This changes the Windows capture level for other applications too. Note the original setting so you can restore it. The helper reports the resulting level and refuses software-only endpoints. Windows endpoint dB and the recorder's dBFS peaks use different scales. Recheck the meters before recording.

## Objects and editing

Use Open to import audio, annotation files, scripts, native analysis objects or a .praatweb session. Demo sound provides a quick test. Select an object and use the right-hand actions. Double-click to open it. Ctrl-click a Sound and TextGrid together and use View & Edit. One shared time editor follows the active sound and grid. Save individual files with Save. Cut, paste, reverse and silence in the Edit menu modify the in-memory Sound with undo. Edits use 16-bit WAV when saved. Duration-changing edits require the Sound to be open without a grid.

Analysis commands open a parameter form. Run analysis creates objects and displays results in Info. Inspect shows graphs for the core acoustic classes and tiers. For other readable classes the inspector shows searchable native fields. The Query menu exposes the serialized data. The browser does not duplicate every specialized native class editor.

Rename changes the working filename and future downloads while keeping the extension. **Restore removed** brings back the last removed group. Repeat to restore earlier groups. Removed objects stay in this tab only and are excluded from sessions and recovery. Closing or reloading clears the bin.

Click for a cursor or drag at least four horizontal pixels for an interval. Shift-drag bypasses that threshold. The measurement button shows whether it will measure a cursor or interval means. **Cursor at midpoint** turns a selection into one measurement point. The analysis dialog shows relevant parameters, equivalent milliseconds and whether the analysis uses a selection.

### Native commands

Select one or more objects and choose **Native commands…**. Search by name or group. Use the arrow keys and Enter to choose a command, or press Escape to cancel. For example, select a Sound, search for **To Intensity...**, set the pitch floor and press **Run**. Select the new Intensity object and search for **Get mean...** to choose an averaging method.

Praat supplies the selection rules, labels, choices and declared defaults. Check the script preview before running a form. Some desktop dialogs change their defaults based on the current selection. The browser starts from the declared values each time. Enter numeric values directly. For channel lists use spaces or ranges such as `1:2`.

Queries appear in Info. Conversions and modifications add objects, leaving originals intact. Native Sound results retain their binary samples and time domain for Praat commands and export. The waveform editor uses time relative to the beginning of the recording. Editing samples in that editor produces a WAV.

The list covers scriptable queries, conversions, combinations and modifications. It omits hidden and deprecated aliases, unsupported forms, file commands and GUI actions. A command may have further requirements on the contents of the selected objects. The engine reports those when you run it.

## Picture

Select one or more objects and choose **Create figure…**, or use **File → Create figure…** in the editor. Adjust the time range, panel names, title and style in the live preview. Use the 3.5 or 7 inch preset and save SVG or a 300 or 600 dpi PNG. Sound, TextGrid, Pitch, Formant, Intensity, Harmonicity and PointProcess share a time axis across up to six panels. Waveforms and spectrograms use channel 1. SVG embeds the spectrogram as a raster. Analysis panels use native Praat frames. Dense plots keep peaks and gaps at the chosen output resolution. The inspector’s TSV export keeps all frames, including undefined values as blank cells. PointProcess exports retain the original event times.

Choose **Classic** to return to the manual drawing tools. Use Draw from Objects or the editor File menu. Drag on the Picture sheet to set the viewport, then draw another plot to combine panels. The Picture menus control viewport selection, fonts, pen, margins, world coordinates, drawing commands and export. Save as SVG or PNG crops to the viewport. Undo removes the latest picture layer. Save pictures separately before closing the app.

## Keyboard

Open **Keys** and pick Praat or Modern. Click a displayed shortcut and press a key combination, or click the capture area with the desired mouse button. Double-click a shortcut to clear it. Use Clear or Reset for keyboard access, or Reset profile to restore all defaults. Escape or Tab cancels assignment. Changes are stored in this browser per profile. Clear conflicting assignments first. Some browser and system commands may take priority. Text fields retain ordinary typing, selection and clipboard commands.

The Praat profile uses Ctrl+Alt+Space for playback, Ctrl+Alt+Shift+Space for the visible window, Ctrl+Alt+I and Ctrl+Alt+O for zoom, Ctrl+Alt+N for the selection and Ctrl+Alt+A to show all. Modern uses Space, Shift+Space, Ctrl+Alt+=, Ctrl+Alt+-, Z and Home. Escape stops playback. In Objects, Enter opens the selection and Ctrl+Alt+A selects all. In Script, Ctrl+Alt+R runs a trusted script and Ctrl+Alt+S saves it. Ctrl+Alt+Shift+S saves a session. Native GUI scripts, external programs and arbitrary plugin installation are outside this build.

## Repeated measurements

**Measure** records a row and shows Info. **Log only** or **Ctrl+Alt+L** records the same values without opening Info, even when typing a label. **Hear cursor**, **Hear start** and **Hear end** play 100 ms on either side of a cursor or selection edge without moving it.

Open **Measurements** to review rows, remove the last one or export CSV. The newest row appears first in the table. CSV keeps measurement order and full numeric precision. Blank cells indicate unavailable or undefined values. Each row records the filename, time, measurement mode and analysis settings when you requested it. A selection wholly within one interval includes its tier and label. At a shared boundary the cursor takes the right label. A point tier requires an exact point match.

Sessions and local recovery include the log. Opening a session appends its rows. Renaming or removing an object leaves earlier rows intact. Extracted WAV filenames include the recording stem, interval number, tier, label and start time. Check these names and the log for identifying information before sharing.

In the analysis panel, save a named preset to reuse pitch, formant and time-step values in this browser. Presets cover all six parameters, including fields hidden for the current command. Select **Defaults** to restore the starting values. Use **Recalculate** to refresh existing editor tracks.

## FastTrack

FastTrack starts with the current Sound’s last successful settings or, for a new Sound, the last successful settings saved in this browser. Check the scope each time. **Reset defaults** restores the original form values and clears the shared preference. Result names include the interval, tracking method and winning ceiling.

Outside the active FastTrack range, you can use standard Burg for just one measurement or cancel. The log identifies the method used.

Select a vowel in the Sound editor and choose **Formant → FastTrack…**. From Objects, select one Sound and use **Analyse formants → FastTrack…**. Check the interval before starting. The default search compares 20 ceilings from 4700 to 7550 Hz with a 2 ms step. Choose Burg or robust tracking, F1–F3 or F1–F4, and the number of prediction coefficients. Aim for one vowel per run. A single ceiling is chosen for the entire interval.

Review candidate scores, download the CSV and use **View in editor**. The editor shows measured formants within that interval. Measure selection uses the winning Formant. Switch back via **Formant → Use standard Burg overlay**. The editor's figure command offers the FastTrack dots on a spectrogram. Edits to the Sound clear the live overlay. Save the Formant and Table objects or a session to keep the results. The overlay and score comparison are temporary.

The desktop bundle includes Santiago Barreda’s [FastTrack](https://github.com/santiagobarreda/FastTrack/tree/999e3367f47484f7e26e3d8ba7e04b2995384da5) single-sound procedure, regression, scoring and acoustic measurements under the [MIT license](work/fasttrack/LICENSE). Cite Barreda (2021), *Fast Track: fast (nearly) automatic formant-tracking using Praat*, Linguistics Vanguard 7(1). The browser supplies parameters directly and handles charts and exports. Folder tools and interactive plugin windows are excluded.

## IPA

For automatic pairing, use matching filename stems and time domains. For different names, select one Sound and one TextGrid and choose **Pair & edit**. A grid can also open alone.

Click the waveform, then press Enter or choose **Add boundary** or **Add point**. The label field follows the cursor on the active tier. The arrows beside the label move to the previous or next item. The item number and total appear alongside the tier name. A selection spanning multiple intervals disables labeling, deletion and snapping. On point tiers, select a point to edit it. In the label field use Ctrl+Enter to advance and Ctrl+Shift+Enter to go back. Ctrl+Alt+K toggles the IPA keyboard. Search by Unicode name, symbol or Praat code. Click to insert at the caret or replace the highlighted text. Type a backslash followed by sw for schwa. Outside the field, Shift+arrows move between tiers and intervals. Switching tiers follows the selection start.

Select a boundary directly or choose the interval to its right. Deleting joins both labels in order. **Snap to zero crossing** moves the boundary or point to the nearest usable crossing on channel 1. Undo restores the edit and selection. Export long or short TextGrid from the editor.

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

GPL version 3 or later. See COPYING. Praat by Paul Boersma, David Weenink and contributors. This is an independent browser interface using the forked Praat 7.0.04beta1 (WASM) engine. The matching C++ source is available from https://github.com/Koooper/praat.github.io at 673b68b3a2633b7eefce1dd56a7961324260113c. See Makefile.wasm in that tree. The bundle adapts the JavaScript loader and embeds the unmodified WASM binary.
