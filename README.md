<div align="center">

<img src="docs/screenshots/logo.svg" alt="Randabones" width="300" height="60" />

# Randabones

**A professional, browser-based 2D skeletal bone animation editor - free and open source.**

Rig bones, skin sprites, deform meshes and author animation - entirely in the browser.
No installs. No build step. No runtime dependencies. MIT licensed.

[![Open Source](https://img.shields.io/badge/open%20source-MIT-c9b458?style=flat-square)](LICENSE)
[![Editor version](https://img.shields.io/badge/editor-v0.1.0-8b5cf6?style=flat-square)](https://github.com/kyradais/randabones)
[![License: MIT](https://img.shields.io/badge/License-MIT-c9b458.svg?style=flat-square)](https://github.com/kyradais/randabones/blob/master/LICENSE)
[![Runtime](https://img.shields.io/badge/runtime-v0.7.0-3d7ea3?style=flat-square)](public/runtime/randabones-runtime.js)
[![Dependencies](https://img.shields.io/badge/dependencies-zero-success?style=flat-square)](package.json)
[![Repo size](https://img.shields.io/badge/repo-lightweight-blue?style=flat-square)](#project-structure)
[![DragonBones](https://img.shields.io/badge/io-DragonBones%205.5-ff6f3c?style=flat-square)](https://github.com/DragonBones/DragonBones)

[Features](#features) - [Quick Start](#quick-start) - [Usage](#usage) - [Shortcuts](#keyboard-shortcuts) - [Runtime API](#runtime--api) - [File Formats](#file-formats) - [Compatibility](#compatibility-matrix) - [Roadmap](#roadmap)

</div>

---

<div align="center">

<!-- PREVIEW: upload preview.png ke docs/screenshots/ -->
<a href="https://randabones.netlify.app">
  <img src="docs/screenshots/preview.png" alt="Randabones editor preview" width="900" />
</a>

**[Open the live editor](https://randabones.netlify.app)** - or run it locally with `npm start`

Free and open source (MIT) - [view the source](https://github.com/kyradais/randabones) and [star the repo](https://github.com/kyradais/randabones) if you like it.

</div>

---

## Why Randabones?

Most skeletal animation tools are heavy desktop applications with heavy dependencies. Randabones is a
single-page editor that runs from a static folder - open it in a browser and start rigging.
And it is completely open source under the MIT license: read it, fork it, host it yourself, ship it in
your game - no license keys, no paywalls, no closed runtime.

| | |
| --- | --- |
| **Open source (MIT)** | Every line of the editor and the runtime is public. Fork it, self-host it, contribute to it. |
| **Zero dependencies** | The editor and the runtime are dependency-free vanilla JavaScript. `npm install` is not required to use it. |
| **Two-in-one** | A full authoring editor *and* a standalone, embeddable playback runtime. |
| **Real deformation** | Weighted meshes, auto-generated weights, alpha tracing and triangulation - not just rigid sprite stacks. |
| **Interoperable** | Imports and exports the DragonBones 5.5 format (`_ske.json` / `_tex.json` / `_tex.png`). |
| **Runs anywhere** | Deploy the `public/` folder to any static host (Netlify config included). |

---

## Features

### Rigging

| | |
| --- | --- |
| Skeleton editing | Create, rename, duplicate, delete and re-parent bones. Drag a bone onto another in the Tree to re-parent it, or use the Parent dropdown. |
| Slots & attachments | Bind images to bones through slots, with per-slot draw order, region and mesh attachments. |
| Image import | Drop PNG / JPEG / WebP files onto the viewport, or import them from the Images panel and the File menu. |
| Skins | Multiple skins with per-slot attachment overrides. Swap skins at runtime with `setSkin()`. |
| IK constraints | One-bone or multi-bone inverse kinematics with mix and bend control, solved live while you drag the target. |
| Transform constraints | Follow another bone with independent rotation, scale and translation mixing. |
| Mesh deformation | Weighted meshes with hull editing, auto-triangulation, alpha-boundary tracing, RDP simplification and automatic weight painting. |

### Animation

| | |
| --- | --- |
| Two modes | *Setup* for the rest pose and rig structure, *Animate* for posing and keyframing. |
| Dopesheet | Classic channel timeline with key selection, copy/paste and per-channel visibility. |
| Graph editor | Edit value curves and Bezier handles directly for precise motion. |
| Interpolation | Linear, stepped and Bezier curves plus ready-made easing presets (ease in/out, back, overshoot). |
| Keying | Auto-key mode records every edit; the diamond button sets a key on a single channel or on all channels. |
| Events | Timeline events with integer, float and string payloads, delivered to `skeleton.onEvent`. |

### Workflow

| | |
| --- | --- |
| Undo / redo | Full history with keyboard shortcuts, autosaved to `localStorage` between sessions. |
| Dockable layout | Resizable, collapsible panels with saved layout profiles and a distraction-free focus mode. |
| Texture atlas | Pack every project image into an optimized spritesheet with a JSON descriptor. |
| DragonBones I/O | Import and export the DragonBones 5.5 bundle without leaving the editor. |
| One-click export | Runtime JSON, standalone HTML player, or a self-contained `.rbones` project file. |
| Context menus | Right-click anything - bones, slots, tree rows, keys, graph points - for the action you actually want. |

---

## Quick Start

**Requirements:** Node.js 18+ (only to serve the files - you can also host `public/` on any static server).

```bash
git clone https://github.com/kyradais/randabones.git
cd randabones
npm start
```

Open **http://localhost:3500**.

> There is nothing to install. The editor has zero runtime dependencies, so `npm install` is optional and only
> needed if you plan to work on the tooling. The bundled `server.js` is a ~15-line static file server.

### Use it as a library

The playback runtime is MIT licensed too - drop it into your own project:

```html
<script src="runtime/randabones-runtime.js"></script>
<script>
  var player = Randabones.Player(document.getElementById('stage'), skeletonData);
</script>
```

### Fork and contribute

The whole editor is plain JavaScript with clear module boundaries (`core`, `model`, `anim`, `edit`, `view`,
`ui`, `io`). Issues and pull requests are welcome - see [Contributing](#contributing).

### Deploy

The editor is a static site - publish the `public/` folder to any host:

```bash
# Netlify (netlify.toml is included)
netlify deploy --prod --dir public

# or any static server
npx serve public
```

`netlify.toml` ships sensible security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`)
and allows cross-origin access to `/runtime/*`, so the playback runtime can be hosted separately from your game.

---

## Screenshots

> Upload the screenshots into `docs/screenshots/` - the images below pick them up automatically.

| Animation Mode | Graph Editor |
| --- | --- |
| [![Animation Mode](docs/screenshots/animation-mode.png)](https://randabones.netlify.app) | [![Graph Editor](docs/screenshots/graph-editor.png)](https://randabones.netlify.app) |

| Mesh Editor | Weights Editor |
| --- | --- |
| [![Mesh Editor](docs/screenshots/mesh-editor.png)](https://randabones.netlify.app) | [![Weights Editor](docs/screenshots/weights-editor.png)](https://randabones.netlify.app) |

| Workspace | What it shows |
| --- | --- |
| [Animation Mode](https://randabones.netlify.app) | Pose bones, set keys, auto-key and the dopesheet timeline. |
| [Graph Editor](https://randabones.netlify.app) | Edit animation curves and their Bezier handles frame by frame. |
| [Mesh Editor](https://randabones.netlify.app) | Edit mesh vertices, triangulate hulls and trace the image alpha outline. |
| [Weights Editor](https://randabones.netlify.app) | Paint bone weights per vertex with pie, smooth or heat-map display. |

---

## Usage

### Setup mode

1. **Create bones** with the bone tool (`B`), or `Create -> Bone`.
2. **Re-parent** by dragging a bone onto another bone in the Tree, or with the *Parent* dropdown in the Inspector.
3. **Import images** via `File -> Import images...` or by dropping files onto the viewport.
4. **Create a slot** (`Create -> Slot`) and pick an image in the Inspector to bind it to a bone.
5. **Set draw order** in the *Draw Order* tab to control what renders on top.
6. **Create skins** in the Skins panel to define alternative looks for the same rig.

### Animate mode

1. Switch to **Animate** mode in the toolbar.
2. Move the playhead, select a bone and press the key button next to the property - or `K` for all channels.
3. Enable **Auto key** to record every edit automatically.
4. Refine timing in the **Graph** editor by dragging keys and their Bezier handles.
5. Press `Space` to play, `Left` / `Right` to step frame by frame.

### Constraints

- **IK** - select a bone (or a bone and its parent), press the IK button, then click a target bone or empty space.
  Dragging the target makes the chain follow. In Animate mode, key the *Mix* and *Bend* channels with the key button.
- **Transform constraint** - `Create -> Transform constraint`, then pick the target bone.

### Mesh deformation

1. Select a mesh attachment and enter mesh edit mode.
2. Edit hull vertices directly, or generate the mesh from the image alpha and triangulate it automatically.
3. Enter weight edit mode and paint bone weights, or let **auto weights** do it for you.
4. Smooth, prune and inspect weights in the weight inspector.

### Events

`Events` panel -> `+ New`, then press the key button at the playhead in Animate mode. In your game:

```js
skeleton.onEvent = function (e) {
  console.log(e.name, e.int, e.float, e.string);
};
```

### Layout

Drag the splitters between panels to resize them, double-click a splitter to reset it, and drag one all the
way to the edge to fold that column into a thin rail. `F` toggles focus mode, which hides every panel around
the viewport. Save your arrangement as a named profile with the *Layout* box in the toolbar or
`Window -> Save layout profile`.

---

## Keyboard Shortcuts

### Tools

| Key | Action |
| --- | --- |
| `V` | Select tool |
| `H` | Pan canvas |
| `B` | Create bone |
| `T` | Translate |
| `R` | Rotate |
| `S` | Scale |
| `D` | Shear |
| `G` | Toggle grid snapping |
| `K` | Set key on all channels of the selected bone |
| `Esc` | Cancel IK / transform picking, or exit mesh edit mode |

### Files

| Key | Action |
| --- | --- |
| `Ctrl+S` | Save project JSON |
| `Ctrl+Shift+S` | Save project as `.rbones` |
| `Ctrl+O` | Open project |
| `Ctrl+E` | Export dialog |

### Edit

| Key | Action |
| --- | --- |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |
| `Ctrl+D` | Duplicate bones |
| `Ctrl+A` | Select all bones |
| `Ctrl+C` / `Ctrl+V` | Copy / paste keys |
| `Del` / `Backspace` | Delete bone, slot or keys |

### Timeline

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `Left` / `Right` | Step one frame |
| `Home` | Frame the whole rig in the viewport |

### View

| Key | Action |
| --- | --- |
| `F` | Focus mode (hide / restore all panels) |

---

## Runtime & API

The playback runtime is a single dependency-free file:

```
public/runtime/randabones-runtime.js
```

It exposes `Randabones.Skeleton`, `Randabones.Player` and `Randabones.bezier`, and works both in the browser
(`window.Randabones`) and in Node.js (`require('randabones-runtime.js')`).

### Quick start

```html
<canvas id="stage"></canvas>
<script src="runtime/randabones-runtime.js"></script>
<script>
  fetch('skeleton.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var player = Randabones.Player(document.getElementById('stage'), data);
      player.play('idle', true);
    });
</script>
```

A runnable example lives in [`public/runtime/example.html`](public/runtime/example.html).

### Skeleton API

| Member | Description |
| --- | --- |
| `setAnimation(name, loop)` | Switch to an animation by name and start it. |
| `setSkin(name)` | Activate a single skin. |
| `setSkins([names])` | Activate a combination of skins. |
| `combineSkins(newName, names)` | Bake several skins into a new one. |
| `setAttachment(slot, attachment)` | Swap the attachment shown by a slot. |
| `update(dt)` | Advance the animation by `dt` seconds. |
| `draw(ctx)` | Render the skeleton into a 2D canvas context. |
| `bounds()` | Compute the bounding box of the current pose. |
| `loadImages(cb)` | Load the images referenced by the skeleton, then call `cb`. |
| `onEvent` | Callback fired for every timeline event: `{ name, time, int, float, string }`. |

### Player API

| Member | Description |
| --- | --- |
| `player.skeleton` | The underlying `Skeleton` instance. |
| `player.play(name, loop)` | Play an animation. |
| `player.setSkin(name)` | Switch the active skin. |
| `player.skins()` | List available skin names. |
| `player.animations()` | List available animation names. |
| `player.paused` | Set to `true` to freeze playback. |

### Handling events

```js
skeleton.onEvent = function (e) {
  if (e.name === 'footstep') playFootstepSound(e.float);
};
```

---

## File Formats

| Format | Extension | Contents |
| --- | --- | --- |
| Project file | `.rbones` | ZIP container holding `project.json` plus the project's images. The native, lossless format. |
| Runtime JSON | `.json` | Skeleton, slots, attachments, animations and events without editor metadata. Use this for game engines. |
| Standalone player | `.player.html` | A self-contained HTML page with the runtime embedded. Plays offline in any browser. |
| DragonBones bundle | `_ske.json` + `_tex.json` + `_tex.png` | DragonBones 5.5 skeleton data, atlas descriptor and atlas image. |
| Texture atlas | `.png` + `.json` | Packed spritesheet and its descriptor, produced by `Export -> Pack Atlas`. |

---

## Compatibility Matrix

| | Randabones | DragonBones 5.5 |
| --- | --- | --- |
| Skeleton & bone hierarchy | Native | Import / Export |
| Slots & draw order | Native | Import / Export |
| Region attachments | Native | Import / Export |
| Mesh attachments | Native | Import / Export |
| Mesh weights | Native | Import / Export |
| Animations & keyframes | Native | Import / Export |
| Skins | Native | Import / Export |
| Texture atlas | Native | Import / Export |
| Events | Native | Not mapped |
| IK constraints | Native | Not mapped |
| Transform constraints | Native | Not mapped |

Import a DragonBones bundle with `File -> Import...` and select the three files
(`_ske.json`, `_tex.json`, `_tex.png`) together. Export with `Export -> Export DragonBones`.

---

## Project Structure

```
randabones/
  server.js                    tiny static file server (npm start -> http://localhost:3500)
  netlify.toml                 static-host config with security headers
  package.json                 zero runtime dependencies
  public/
    index.html                 page skeleton + the ordered <script> list
    css/                       styles by area (base, frame, panels, center, overlays)
    js/
      main.js                  boot
      core/                    helpers, math, the state object S, mode guards
      model/                   bones + transform math, serialization, weights, sample rig
      anim/                    interpolation, poses, IK/TC solvers, keys, animations, events
      edit/                    selection, snapping, bone commands, re-parenting, slots, images, skins
      view/                    viewport canvas, pointer input, mesh rendering
      ui/                      Tree, Properties, timeline, graph, menus, keyboard, context menus, layout
      io/                      undo/autosave, file open/save, zip, texture packer, DragonBones I/O
    runtime/                   standalone playback runtime + runnable example
```

The editor is plain JavaScript loaded in dependency order - no bundler, no transpiler.

---

## Roadmap

Planned and currently stubbed in the menus:

- **Path constraints** - constrain a bone to follow a spline path.
- **Atlas viewer** - inspect the packed texture atlas directly in the editor.
- **Preferences dialog** - persistent editor settings.
- **Onion skinning** - ghosted poses across frames.
- **Batch export** - export every animation of a project in one pass.

## Contributing

Contributions are welcome - this project is community driven and everything happens in the open.

1. Fork the repository and create a feature branch.
2. Keep the editor dependency-free - the runtime and the editor must keep working without a bundler.
3. Follow the existing module boundaries: `core`, `model`, `anim`, `edit`, `view`, `ui`, `io`.
4. Open a pull request describing the change and the behaviour it affects.

Issues and feature requests are welcome on the [issue tracker](https://github.com/kyradais/randabones/issues).

## License

Randabones is **free and open source**, released under the [MIT License](https://github.com/kyradais/randabones/blob/master/LICENSE).

Use it commercially, modify it, redistribute it, ship it inside your game - no attribution to a paid tier,
no license keys, no closed-source runtime. If you improve it, contributions back are welcome but never required.

```
MIT License

Copyright (c) 2026 kyradais

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Acknowledgements

- [DragonBones](https://github.com/DragonBones/DragonBones) - for the skeleton, mesh and atlas format
  that Randabones imports and exports.

---

<div align="center">

**Randabones** - a free and open source 2D skeletal animation editor that lives in your browser.

[Live editor](https://randabones.netlify.app) -
[Report a bug](https://github.com/kyradais/randabones/issues) -
[Request a feature](https://github.com/kyradais/randabones/issues) -
[View the source](https://github.com/kyradais/randabones) -
[Fork it](https://github.com/kyradais/randabones/fork)

MIT licensed. No cost, no lock-in.

</div>
