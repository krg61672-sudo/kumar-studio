# Finger only touch QA

Run date: 2026-11-30

## Acceptance checks

| Area | Expected behavior | Browser observation |
|---|---|---|
| Joystick and virtual mouse removal | No mounted controls, style sheet, or global control API | Local source audit plus runtime DOM/API assertions passed |
| Component and object selection | Sphere and Cube vertex, edge, triangle, polygon, and object selections stay selected through touch drags and workspace changes | Actual Three.js geometry and selection markers verified in Chromium |
| Component transforms | Move, Rotate, and Scale modify geometry while preserving the selected edge | Repeated transform assertions passed |
| Camera gestures | One finger does not orbit; two fingers rotate; pinch zooms; lock blocks motion; unlock restores it | Chromium touch-pointer gestures passed in Modeling and after switching to Animation |
| Sculpting | Grab, Smooth, Clay, Draw, Crease, Inflate, Deflate, Flatten, and Pinch change mesh positions; stroke does not move the camera | All nine brushes changed a real Sphere mesh; Undo and Redo restored/reapplied the last stroke |
| Project recovery | A saved project and shot survive a browser reload | Local storage auto-save and reload restoration passed |
| Responsive layout | Tool rail, viewport, and inspector columns do not overlap | Rectangle intersection assertion passed at each tested viewport |
| Existing rig and animation path | Joint transform/reset and imported BVH playback/restore continue to work | MakeHuman fixture: 163 bones, 19,158 vertices; joint reset and BVH scrub/play/restore passed |

## Local browser runs

`tests/finger-touch.cjs` launches Chromium with software WebGL, uses the Studio's Three.js scene, and performs pointer/touch interactions on the real Sphere and Cube geometries. It passed for phone (412×915), tablet (820×1180), landscape (915×412), and desktop (1480×1000) viewports. These are browser viewport profiles, not physical device tests.

`tests/natural-movement.cjs` passed with the public MakeHuman rig and BVH fixture. Blender 4.3.2 smoke render and the existing Dhruv prototype export also completed locally.

## Release verification

- Finger-only browser QA and natural-movement jobs passed on GitHub Actions run [46386445998](https://github.com/krg61672-sudo/kumar-studio/actions/runs/46386445998).
- Animation and Blender workflow passed on GitHub Actions run [46386446045](https://github.com/krg61672-sudo/kumar-studio/actions/runs/46386446045).
- GitHub Pages build and deploy succeeded on run [46386445969](https://github.com/krg61672-sudo/kumar-studio/actions/runs/46386445969). The deployed page serves the `finger-touch-20261130` modeling module and the corrected touch hint.
- The cloud browser could not initialize WebGL, so it verified the deployed shell and bundle URL, not live geometry interactions.
- Physical iPad Air 4 Safari and Android Chrome verification is unavailable in this environment. No physical-device GREEN is claimed.
