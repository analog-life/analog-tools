# Analog Tools

[中文](README.md) | English

Analog Tools is the static utility collection at [Analog Life](https://www.analog-life.com/),
deployed under `https://www.analog-life.com/tools/`. It is plain HTML / CSS / JavaScript
with no build step. Tool calculations run locally in the visitor's browser; tool data is
not sent back to the server.

## Current status

- The r2 site is live with the updated sitemap, light and dark tab icons, and WaveDrom's local network permission feedback.
- The Schematic Editor **Help** button opens `./manual.html` on the current site, including on staging hosts.
- Formal HTTPS verification confirmed that all 52 deployed files match the r2 manifest. Both allowed and denied local network permission flows passed for WaveDrom.
- The sitemap uses `https://www.analog-life.com` as its canonical host, matching the
  existing homepage and Schematic manual links. Confirm the canonical host (bare domain
  versus www) and redirects before publication. The sitemap contains no domain
  placeholders.

## Tools

| Tool | Version | Entry | Manual | Main capabilities |
|---|---|---|---|---|
| S-Parameter Viewer | 1.0.2 | [Open](app/s-parameter-viewer/) | [Manual](app/s-parameter-viewer/manual.html) | Open Touchstone `.sNp`/`.ts` files, compare single-ended and mixed-mode traces, use rulers, export SVG. |
| Schematic Editor | 1.1.1 | [Open](app/schematic/) | [Manual](app/schematic/manual.html) | Draw hierarchical schematics, derive small-signal transfer functions, export SPICE/Spectre netlists. |
| WaveDrom Timing Diagram | 3.8.0 | [Open](app/wavedrom/) | [Manual](app/wavedrom/manual.html) | Write WaveJSON, preview timing diagrams, switch themes and export SVG/2× PNG. |

All three tools support light and dark color schemes. WaveDrom and Schematic Editor
additionally offer optional collaboration with a local Agent; S-Parameter Viewer is a
local file-analysis tool only.

## Local data and the optional local Agent

- Editing, parsing, calculation, plotting and export happen in the browser. The site
  server only serves static files; it does not receive Touchstone files, schematic
  sources, WaveJSON or exported images.
- WaveDrom's **Agent connection** is off by default. Only after the user opens the Agent
  panel, selects **Start connection** and authorizes it does the browser contact a
  connector explicitly started on the loopback interface by the user or a local Agent.
  WaveDrom uses the single fixed-name `agent/connector.mjs` (connector 1.1.0, protocol
  1.1), requires Node.js 20+, and downloads it only after checking the SHA-256 in the
  page prompt. Its default port is 43766.
- Schematic Editor also carries its own versioned local connector
  (`agent/connector-1.1.1.mjs`). The user starts it explicitly from the editor; it has
  its own version and Node.js 22.13+ requirement documented in that tool's manual.
- Pairing codes and session tokens stay in the current tab's memory and the prompt the
  user copies; they are not written to the site server. The prompt does not contain the
  current editor source, SVG or PNG data. Disconnecting, refreshing, closing the tab or
  restarting the connector invalidates old credentials.
- The site does not depend on external CDNs or cloud services. Third-party libraries
  and licenses ship locally under `app/`.

## Project structure

```text
app/                         ← static content deployed as /tools/
├── index.html               ← utility directory homepage
├── sitemap.xml              ← sitemap (deployed as /tools/sitemap.xml)
├── sitemap.html             ← clickable sitemap
├── assets/                  ← shared CSS, JS and icons
├── s-parameter-viewer/      ← S-Parameter Viewer and its manual
├── schematic/               ← Schematic Editor, manual, build assets and licenses
├── wavedrom/                ← WaveDrom, manual, WaveDrom 3.8.0 core and connector
├── dev-server.js            ← local preview only; not deployed
└── package.json             ← local preview script only; not deployed
```

The repository also contains:

- `source/`: snapshots of the independent tool source repositories (S-Parameter Viewer,
  Schematic Editor, WaveDrom). Their Releases and source history remain independent of
  this site package.
- `docs/`: the [WaveDrom local Agent protocol](docs/wavedrom/agent-protocol.md). Handoff notes for independently maintained sources live in the local development workspace.
- `outputs/`: release archives; excluded from the site Git commit.
- `AGENTS.md`: project development constraints; [app/README.md](app/README.md) is the
  Chinese site maintenance guide.

## Local preview

Node.js is required. From the repository root:

```powershell
npm --prefix app run dev
```

The default URL is `http://127.0.0.1:7100/`. You can also run `npm run dev` from inside
`app/`, or serve `app/` with any static server. Local preview treats `app/` as the site
root; production serves the same tree under `/tools/`. Relative paths work in both.

The local preview server `app/dev-server.js` serves `.xml` files as `application/xml`,
so `http://127.0.0.1:7100/sitemap.xml` shows the XML with CSS styling in supporting
browsers. The homepage footer links to `sitemap.html`, which reads the same XML and
provides clickable links.

## Whole-site candidate package

This repository can generate an independent whole-site ZIP:

- File: `outputs/analog-tools-site-candidate-r2.zip` (generated locally; not in Git)
- SHA-256: `cd9ebaf4c8cc39bbb974f9d101bdaf4a1124c5e0e4609732f2552d40e1c15dcd`
- Archive root: `tools/`
- Contents: homepage, sitemap, shared `assets/`, all three tool directories and their
  local resources/licenses
- Excluded: `dev-server.js`, `package.json`, repository READMEs, `source/`, maintenance
  docs, test evidence, temporary directories, credentials and certificates
- Manifest: `.tmp-shots/tools-site-polish/site-manifest.json`
- Member checksums: `.tmp-shots/tools-site-polish/site-members.sha256`

The historical WaveDrom incremental candidate
`outputs/analog-tools-wavedrom-task06-candidate.zip` contains the 14 files under
`tools/wavedrom/`. Use the current whole-site candidate for the updated icons and permission feedback.

The independent Releases under `source/` and historical packages in `outputs/` are
retained separately from this whole-site candidate.

## Deployment and rollback

1. Back up the entire existing `tools/` directory and record its file list and per-file
   SHA-256 values.
2. Extract the whole-site candidate ZIP at the WordPress site root so its `tools/`
   directory becomes `/tools/`. Do not upload `app/dev-server.js`, `app/package.json`
   or repository READMEs.
3. Confirm the server returns `tools/sitemap.xml` as `application/xml` (or `text/xml`).
   The UTF-8 XML contains 7 URLs: the `/tools/` homepage, three tool entries and three
   manuals. Check both sitemap views with the shared styles, in both themes and on mobile.
4. Check the `/tools/` homepage cards, all three tool entries, all three manuals and
   their return links. For WaveDrom, also check SVG/PNG export and local Agent
   collaboration.
5. To roll back, remove the current `tools/` directory and restore the complete backup,
   then compare the file list and hashes. Do not overwrite only same-named files; that
   can leave files added or deleted by the release behind.

After deploying this candidate to an authorized HTTPS target, test WaveDrom with local
network permission both allowed and denied. Once formal HTTPS acceptance passes, commit
WaveDrom first, then commit the rest of the site in batches.

## Versions and licenses

- This site's code is under the [MIT License](LICENSE). Each tool and third-party
  dependency keeps its own license.
- **S-Parameter Viewer 1.0.2**: independent source at
  [analog-life/s-parameter-viewer](https://github.com/analog-life/s-parameter-viewer) (MIT); the bundled Lucide icon license is
  [app/s-parameter-viewer/LICENSE-lucide.txt](app/s-parameter-viewer/LICENSE-lucide.txt) (ISC).
- **Schematic Editor 1.1.1**: based on GmKing Schematic Editor (MIT © RarityBrown);
  independent source at [analog-life/GmKing-schematic-editor](https://github.com/analog-life/GmKing-schematic-editor)
  (MIT). The site build includes
  JointJS (MPL-2.0) and local MathJax 4.1.3 (Apache-2.0); see
  [app/schematic/LICENSE](app/schematic/LICENSE) and
  [app/schematic/THIRD_PARTY_LICENSES.txt](app/schematic/THIRD_PARTY_LICENSES.txt).
- **WaveDrom 3.8.0**: MIT © 2011-2026 Aliaksei Chapyzhenka, upstream
  <https://github.com/wavedrom/wavedrom>; local core and license at
  [app/wavedrom/vendor](app/wavedrom/vendor/LICENSE-wavedrom).
- Tool footers, manuals and `app/README.md` retain the relevant open-source credits and
  privacy statements. The shared footer component owns copyright and registration info.

## Related documentation

- [Site maintenance guide](app/README.md) (Chinese)
- [Project development constraints](AGENTS.md)
- [WaveDrom local Agent protocol](docs/wavedrom/agent-protocol.md)
- [Independent source repositories](source/README.md)
- Tool manuals: [S-Parameter Viewer](app/s-parameter-viewer/manual.html),
  [Schematic Editor](app/schematic/manual.html), [WaveDrom](app/wavedrom/manual.html)
