# Praat Phonetics Studio

Open outputs/Praat.html in desktop Chrome. The page includes the Praat engine and works offline. It starts with a two-second synthesized vowel sequence. Audio and scripts stay in the browser. Use Save session before closing or reloading. Open files accepts the resulting .praatweb session and adds its objects to the current list.

## Working with sounds

For manual gain, turn off automatic gain and enable **Check levels before recording**. See [Microphone gain](../Desktop-guide.md#microphone-gain) for browser controls, stereo meters and the optional Windows hardware tool.

Use **Log only** or **Ctrl+Alt+L** to collect measurements while labeling. Open **Measurements** for CSV export. Sessions and recovery include the log. See [Repeated measurements](../Desktop-guide.md#repeated-measurements) for annotation context, boundary playback and analysis presets.

Open or drop a WAV, or use Record and allow microphone access. The recording controls allow cancellation or saving a WAV. Use headphones during recording. Microphone availability depends on the browser, the security context, OS settings and input device. If a browser refuses capture from a local file, serve the outputs directory on localhost.

Open **Recording settings…** beside Record to select the input, set a naming pattern, request microphone processing options and choose a peak warning threshold. Defaults are mono mix, browser rate and 16-bit PCM. You can select 24-bit PCM, an output rate or routing from a verified stereo input. The dialog displays requested and reported settings separately from the WAV format. The browser may convert the device rate to the audio context rate. Enable the optional level check to monitor silently before capture. Stop adds a take to Objects. Save downloads it. See the [recording guide](../Desktop-guide.md#recording-takes).

Click for a cursor or drag four pixels for a selection. Shift-drag selects smaller intervals. **Cursor at midpoint** collapses the selected range. Space toggles playback outside form controls. Zoom selection and the horizontal slider control the view. Measure queries Praat for pitch, intensity and formants. An interval also gives RMS. The sound editing controls produce new 16-bit PCM WAVs. The original stays in Objects. Waveform and spectrogram display channel one.

Select a Sound and TextGrid and choose **Pair & edit** to link different filenames. In the label field, Ctrl+Enter advances, Ctrl+Shift+Enter goes back. **Restore removed** recovers the most recently removed objects until reload or close. The bin is excluded from saved sessions and recovery.

A fast Hann FFT preview is replaced by the Gaussian spectrogram from Praat when available. The status beside Recalculate identifies the current renderer. The spectrogram uses 6 dB/octave pre-emphasis and 0.2 dynamic compression. The blue pitch scale appears at right. The left scale applies to the spectrogram and red formants. The green intensity scale spans 30 to 100 dB. The cursor readout uses sampled tracks. Use Measure selection for direct engine queries. Change analysis parameters and press Recalculate to refresh tracks. For sounds over 90 seconds, start the track computation manually.

## Objects and analyses

Choose Analyse, select a method and click Run analysis. Most methods use the full current sound. Extract selection first for an independent segment. The voice report and voice measures honor the time selection. The Spectrum tab analyzes a slice and exports SVG or tabular values. Click an analysis object for data and native file conversion. Pitch, Formant, PointProcess, Harmonicity and Intensity have dedicated plots. Other classes can be queried in Script. Save keeps the object's existing bytes. Native binary analysis files may have a .Praat suffix.

The active waveform stays available when an analysis object is selected. Ctrl, Command or Shift toggles objects for scripting. Keep track of which sound and grid are paired, especially with files of unequal durations.

## Annotation, figures and synthesis

Create a TextGrid, click the waveform and choose **Add boundary** or **Add point**. Type a label and use the arrows beside it to switch items. Moving the cursor updates the active interval. Labeling, deletion and snapping are disabled when the selection spans intervals or misses a point. Drag boundaries or points. Select a tier by clicking its name. The annotation table supports filtering, CSV export and extraction of labeled intervals. Long and short text formats are available.

Picture exports the visible range, layers and displayed tiers. Wait for the Praat Gaussian indicator before exporting a native spectrogram. The SVG includes raster spectrogram data and vector paths, markers and labels. PNG is 3000 pixels wide. Print uses the browser's print dialog.

In Manipulate & synthesize, load a pitch track and edit points, transpose, or set duration ratios. Keep Manipulation & tiers saves the edited native objects into the list. Resynthesize WAV makes a new sound using overlap-add. Switching sounds clears uncommitted tier edits. Long pitch tiers display a subset of points. The original intervening points are retained in resynthesis. Voice change, filtering and generation have separate controls.

## Scripts and limitations

Only run trusted scripts. Each run uses a fresh Praat instance. Selected objects load in list order before execution when enabled. Their Praat IDs are local to that run. Use selected("Sound") and similar functions instead of relying on the sidebar numbers. Inputs are available at /in/filename and files written directly to /out/ become objects. The default option collects new objects too, so explicit saves can produce two outputs. Enable copies to preserve edited input objects. The editor also runs highlighted lines.

This is an independent browser interface built around the existing headless WASM engine. The desktop GUI, plugins, operating system commands, native windows, script-driven Picture drawing and every specialized editor are not reproduced. Browser memory limits large files. Session archives contain object bytes, current script, active object references and the timeline view. They do not contain every control setting or unsaved manipulation edits. The demo is synthetic, not a calibrated speech sample.

## Rebuild and verify

With Node.js installed, open the extracted source root and run the following commands.

    cd work
    node bundle.cjs
    cd ..

The build embeds the included Praat 7.0.04beta1 (WASM) distribution from work/package/dist. No network or npm install is required for bundling. To run the integration tests, install Chrome and run the following from the source root.

    npm install --no-save playwright-core@1.66.1
    node work/test-studio.cjs
    node work/test-annotation.cjs
    node work/test-analyses.cjs
    node work/test-integration-synth.cjs

The recording test uses Chrome's simulated microphone. Tests write temporary files under work.

## Source and licensing

GPL version 3 or later. See COPYING. Praat is by Paul Boersma and David Weenink and contributors. The upstream checkout inspected was https://github.com/praat/praat at 2b019f513cf571d8115ffe1c52441c2eac5cbadf. The binary used here comes from our Praat 7.0.04beta1 WebAssembly build at commit 673b68b3a2633b7eefce1dd56a7961324260113c in https://github.com/Koooper/praat.github.io. See Makefile.wasm in that tree for the Emscripten build. The browser build adjusts the module loader for a classic inline worker and embeds the unmodified WASM binary. The studio's JavaScript, HTML and tests are included in work. Third-party code retains its own notices and licensing terms.
