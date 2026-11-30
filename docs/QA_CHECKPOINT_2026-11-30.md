# Kumar Studio V6.0 QA checkpoint — 2026-11-30

This checkpoint records the latest automated QA rerun. It is not a completion or production-readiness claim. Phase 9 and Phase 11 were excluded as requested.

## Source and CI

- Repository: `krg61672-sudo/kumar-studio`, branch `main`
- Tested source: `f2530d71d759aea938855ec18606c035589c019e` (`Replace stale motion CI with manual rig and BVH verification`)
- Latest `Touch edit browser QA`: run `46295554860`, success. Both `phone-browser` and `natural-movement` jobs completed successfully.
- Latest Pages deployment: run `46295554474`, success.
- Earlier `natural-movement` failure on `145326fd34a56cb5f55dc323fdca29cfea94eca2` was investigated. Its test harness called stale internal hooks (`motionRestore is not defined`; `ksTest.rig is not a function`). The current harness verifies manual rig editing and BVH playback directly. The previous 22-take motion suite is not equivalent coverage; full locomotion and combat review remains open.

## Rerun evidence

Commands were run from the tested checkout with Chromium 158.0.8127.0, software WebGL (SwiftShader), Three.js 0.160.0, and the official MakeHuman mesh, rig, weights, and Three.js BVH sample.

```sh
KUMAR_QA_DEPS=/tmp/ks-deps KUMAR_QA_ASSETS=/tmp/ks-assets node tests/virtual-controls.cjs phone
for device in tablet landscape desktop; do
  KUMAR_QA_DEPS=/tmp/ks-deps KUMAR_QA_ASSETS=/tmp/ks-assets node tests/virtual-controls.cjs "$device"
done
KUMAR_QA_DEPS=/tmp/ks-deps KUMAR_QA_ASSETS=/tmp/ks-assets \
KUMAR_VISUAL_DIR=/tmp/ks-natural-local KUMAR_VISUAL_FRAMES=25 \
node tests/natural-movement.cjs
```

Observed checks that passed:

1. Responsive panel geometry at 412×915, 820×1180, 915×412 and 1480×1000: no page-level horizontal overflow or measured panel overlap; Render & Capture was in the properties inspector.
2. Virtual mouse and independent control visibility; panel bounds and collision checks; left/right/middle click, double click, context menu, zoom and scroll.
3. Precision mode, speed boost, modifiers, dead zone and settings persistence/reset.
4. Vertex, edge, face and polygon selection; multi-pointer touch interaction; component edits kept the camera locked.
5. Left camera joystick orbit/pan/zoom; right editing joystick move/rotate/scale/sculpt; simultaneous mouse and both joysticks; camera lock/unlock.
6. Actual mesh deformation through finger sculpt and right joystick sculpt; geometry Undo/Redo.
7. Bevel, Loop Cut, multi-point Knife, quad retopology and Boolean Union; voxel remesh produced 7,926 vertices and 15,848 triangles, with finite coordinates, zero boundary edges and zero overused edges. Remesh Undo/Redo restored both topology states.
8. Actual MakeHuman rig: 163 bones and 19,158 vertices. Manual joint rotation/reset, BVH import, scrub, play, pause and restore passed; all sampled skinned vertices remained finite. Project planning data survived browser reload.
9. Four actual Studio viewport screenshots were captured (front, side, back and three-quarter) for the restored rig pose. These verify view framing, not natural-motion quality across the animation.
10. No page JavaScript errors in the four `virtual-controls.cjs` runs. The runner reported idle frame samples of 16.0–16.5 ms and JavaScript heap samples of 9.7–15.4 MiB for these short runs only.

## Strict status by phase

| Phase | Status | Verified scope and remaining work |
|---|---|---|
| 1 — UI & touch | **PARTIAL** | Automated Chromium touch emulation passed across four layouts. Physical iPad Safari and Android-device testing, browser-native text selection/copy menu, all long-press/dropdown paths, and full Beginner/Professional audit remain unverified. |
| 2 — Modeling & modifiers | **PARTIAL** | Bevel, Loop Cut, Knife, quad retopology, Boolean Union, voxel remesh and a new Mirror X/Linear Subdivision stack passed on actual geometry. Remaining professional modifiers, mirror seam welding, full modifier parameters, and the rest of the modeling/topology audit remain open. |
| 3 — Sculpting | **PARTIAL** | Visible mesh deformation passed for finger and joystick sculpt input. Full brush suite, pressure, dynamic topology, edge flipping, symmetry and high-density limits were not verified. |
| 4 — Multires & baking | **NOT TESTED** | No multiresolution/detail bake/save-reload test was run. |
| 5 — Rigging | **PARTIAL** | One official 163-bone humanoid rig, manual joint edit/reset and existing grip/control workflows passed. Arbitrary skeleton creation, skinning/weight normalization, joint limits, IK/FK, deformation quality and rig persistence were not fully tested. |
| 6 — Animation | **PARTIAL** | BVH playback basics and existing action-sequencer workflow passed. The four-view screenshots show a restored pose only; locomotion root travel, foot contact/sliding, turns, combat, transitions, face, breathing and lip-sync remain unverified. |
| 7 — UV, textures & recovery | **PARTIAL** | Pre-production project data survived a reload. UV authoring, texture painting, image/material assignment, crash recovery, version recovery and character/rig/animation import-export round trips remain unverified. |
| 8 — Physics, cloth & hair | **NOT TESTED** | No simulation workflow was exercised. |
| 10 — Remaining professional capabilities | **NOT TESTED** | Comparative Blender capability audit and browser-feasibility implementation have not started. |

## Environment and device limits

- The live URL loaded in the cloud browser, but that browser reported WebGL unavailable. Its viewport could not run geometry tests. This is separate from the local software-WebGL tests above and does not establish a live-site product defect.
- No physical iPad Air 4 Safari or Realme 11x Android device was connected. Chromium emulation and synthetic touch events are not physical-device evidence.
- At the time this initial checkpoint was written, no app-code defect had been reproduced and no product-code change had been made. See the follow-up implementation below.

## Next executable work

1. Complete the Phase 1 Safari/device matrix and text-selection/copy checks on actual hardware.
2. Continue Phase 2: add the remaining feasible modifiers, seam welding and project-level persistence coverage.
3. Keep Phases 3–8 and 10 at their recorded statuses until their actual behaviors have been exercised; do not infer completion from the current CI success.

## Follow-up implementation — 2026-11-30

Added a non-destructive stack for **Mirror X** and **Linear Subdivision** in the modeling tools. The source mesh and enabled/order metadata live in mesh `userData`; the displayed geometry is rebuilt from the source. The stack supports toggle, reorder, remove, apply and modeling Undo/Redo. Component mode returns to Object while a stack is live, joystick/finger sculpt is blocked until Apply, and destructive topology tools bake the current result before continuing.

The focused desktop Chromium software-WebGL regression passed against the actual mesh. It verified output triangle counts, GLB export and the Studio's GLB import path (including transformed source metadata), toggle/reorder/remove/apply, Undo/Redo, and a 50,000-triangle boundary: an over-limit subdivision left both the mesh and stack unchanged. The expanded desktop `virtual-controls.cjs` run also passed modeling, voxel remesh, rig, BVH and project reload checks. Phone, tablet and landscape `virtual-controls.cjs` runs passed after the UI changes. `node --check` passed for the changed JavaScript files and `git diff --check` was clean.

**Remaining modifier limits:** only Mirror X and linear triangle subdivision are available in this stack. Mirror seam welding, Catmull–Clark smoothing, user parameters, multi-material/group meshes and browser-reload recovery of a complete modeling scene are not implemented or verified. Do not mark Phase 2 GREEN.
