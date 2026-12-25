# Praat Web

An independent browser desktop for phonetics, powered by Praat compiled to WebAssembly. Audio processing runs locally in the browser. No audio server or user account is required.

Open a sound, record from the microphone, annotate a TextGrid, analyze pitch and formants, manipulate speech, run a Praat script, or draw a figure. Save your session before closing. Use **Keys** to rebind controls and **Create figure…** for publication exports. The desktop includes [FastTrack](https://github.com/santiagobarreda/FastTrack/tree/999e3367f47484f7e26e3d8ba7e04b2995384da5) by Santiago Barreda for single-sound formant analysis under its [MIT license](work/fasttrack/LICENSE). Open the editor’s Formant menu to analyse a selection, compare candidates, export measurements and overlay the winning tracks. Arbitrary plugin installation and OS-specific script commands are unsupported.

Select objects in the desktop and choose **Native commands…** to search Praat’s registered actions. The browser builds parameter dialogs from the loaded engine and shows the generated script line. Modifications produce copies. The desktop and Studio inspectors both plot native analysis frames and export the complete data as TSV.

![TextGrid editor and IPA keyboard](docs/Desktop-IPA.png)

Both interfaces offer local IndexedDB recovery and cancellable worker tasks. FastTrack reports completed candidates. To check the formant scores and CSV against a native build, run `node work/test-fasttrack-parity.mjs /path/to/praat_barren` from the repository root. The engine fork runs this comparison on the pinned web revision.

## Recorder controls

The recorder defaults to mono mix, browser rate and 16-bit PCM. It supports left, right and stereo routing with verified two-channel input, selectable output rates and 24-bit PCM. Check levels before a take to see independent stereo meters and adjust input volume where the browser exposes it. The optional [Windows hardware gain tool](Desktop-guide.md#microphone-gain) works locally with compatible capture devices.

## Build

Use Node.js 24 and desktop Chrome. Run these commands from the repository root.

    npm ci
    npm run build
    npm test
    npm run test:studio

Open outputs/Praat.html for the self-contained desktop or studio/outputs/Praat.html for the alternate layout. Serve dist/ as the static web root for the hosted version. Both interfaces share a single WASM download. For local development, run npx wrangler pages dev dist.

[Desktop guide](Desktop-guide.md) · [Studio guide](studio/README.md) · [Picture window](docs/Desktop-Picture.png)

## Cloudflare Pages

Choose one deployment method to avoid duplicate deployments.

### Native Git integration

Connect this repository to Cloudflare Pages, select main as production, choose no framework, set the build command to npm run build and the output directory to dist. Set NODE_VERSION to 24. Leave the GitHub deployment variable unset. Pages handles branch previews.

### GitHub Actions

The [workflow](.github/workflows/pages.yml) builds, checks both interfaces in Chrome and saves the tested Pages artifact. Pull requests only run checks. Deployment stays disabled until the project variable is set.

1. Create a Cloudflare Pages Direct Upload project with main as its production branch.
2. Under GitHub Settings → Secrets and variables → Actions, add repository secrets CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Use a token scoped to the target account with Cloudflare Pages Edit permission.
3. Add the repository variable CLOUDFLARE_PAGES_PROJECT with the existing project name. Run the workflow manually or push a commit.

Main publishes production. Pushes to other branches of this repository create previews. Only trusted maintainers should have branch push access. Fork pull requests do not receive deployment credentials.

## Source and licensing

GPL v3 or later. See [COPYING](COPYING). Praat is by Paul Boersma, David Weenink and contributors. This project uses the forked Praat 7.0.04beta1 (WASM) runtime. The matching [engine source and Makefile.wasm](https://github.com/Koooper/praat.github.io/tree/673b68b3a2633b7eefce1dd56a7961324260113c) are maintained separately. The included engine is unmodified. The build adapts the JavaScript loader to run in a browser worker. Third-party notices and licenses remain applicable.

The desktop sources and tests live in work/. The earlier Studio interface is preserved in studio/work/. The deployment build emits only static site assets into dist/.
