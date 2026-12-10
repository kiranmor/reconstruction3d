# Parallax Studio

Parallax Studio is a local workspace for organizing source photographs, preparing images, inspecting 2D corner features, and exploring a synthetic point cloud.

![Parallax Studio showing the synthetic Alpine Ridge point cloud in the 3D viewport, alongside the project explorer, image gallery, and properties panel](docs/images/parallax-studio.png)

## Install and run

1. Install [Node.js](https://nodejs.org/) 22.12 or newer and [Rust](https://rustup.rs/) 1.85 or newer. On Windows with the default MSVC toolchain, install the Visual Studio **Desktop development with C++** workload, including the Windows SDK.
2. From the project root, run `npm ci`.
3. Run `npm run dev` and open `http://127.0.0.1:5173`.

Use `npm.cmd` in PowerShell if your execution policy blocks `npm.ps1`. The browser needs WebGL 2 for the viewport. Installing dependencies may require internet access. The studio runs locally after installation.

## Work with images

- Choose **New project** to name a project and **Add images** to import multiple photographs. You can also drag files into the gallery. Supported formats are JPEG, PNG, and WebP, up to 25 MB and 16,777,216 pixels per image.
- Select a thumbnail to preview it and inspect file size, format, original pixel dimensions, and file modification date. Use **Remove image** to remove a photo from the project.
- Choose a maximum edge and click **Resize** to make a smaller preview while preserving aspect ratio. **Grayscale** updates the preview using weighted luminance. Edits apply in order to the preview. **Restore original** resets it.
- Click **Detect corners** to display up to 500 Harris corner responses. The detector uses a working image with a maximum edge of 1600 pixels and maps results back onto the preview.
- Choose **Save project** to download a self-contained `.parallax` file. It includes the original images, processed previews, and detected points. Choose **Open** to load that file. Save after changes to keep them across browser sessions.
- Open **3D Viewport** to inspect the synthetic Alpine Ridge point cloud. Drag to orbit, right-drag to pan, scroll to zoom, and use the viewport toolbar to reset the view. The properties panel controls visibility, grid, axes, and point size.

## Development

| Path | Purpose |
| --- | --- |
| `frontend/` | React and TypeScript workspace, project files, image previews, and Three.js viewport |
| `engine/` | Dependency-free Rust crate and CLI for grayscale, resize, and Harris corner detection |
| `vite.config.ts` | Vite setup and loopback-only adapter that passes decoded pixels to Rust |
| `scripts/engine.mjs` | Cargo wrapper shared by the npm scripts |

Run `npm test` for the Rust algorithm and TypeScript project-format tests. Run `npm run build` to compile the engine, type-check the frontend, and build the frontend bundle. Run `npm run preview` and open `http://127.0.0.1:4173` to try that build with the engine adapter. The built frontend expects the local adapter for image processing.

The Alpine Ridge sample cloud is generated from mathematical functions. Projects and image processing stay on your machine.

Licensed under the MIT License.
