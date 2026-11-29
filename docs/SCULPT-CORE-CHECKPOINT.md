# Sculpt core checkpoint

2026-11-29. Continue on experimental/sculpt-core and keep draft PR #1 isolated until integration and device gates pass. Production rollback reference at audit start: main commit 6f63bf26f9876163a9eeaa80f1d5e4ef656ac9d1. Previous experimental baseline: 0593e5fa79ed8dbb1227516709d1c10e0e78014b, Actions run 46229049753 passed. Its local collapse assertion invokes the geometry API directly.

## This checkpoint

- OpenSubdiv WASM runs in a cancellable worker. Geometry and UV arrays transfer between threads. The thread terminates after completion, cancellation or failure. Mesh preparation and render-buffer construction still run on the calling thread.
- The textured result uses indexed vertices and duplicates geometry corners only where needed for distinct UV indices. Normals are derived across the welded surface and reused at texture seams.
- Preview cancellation happens before history snapshots and visibility changes, so deleting then undoing a previewed object cannot restore it hidden.
- Collapse rejects duplicate surviving triangles, including the tetrahedral edge case.
- Chromium 158 software WebGL, desktop 1280 × 800, checked the worker, textured sphere seam, preview cancellation, deletion/Undo visibility, Apply/Undo/Redo and a real pointer sculpt stroke. Preview completion took 231 ms from the start of the automated click through the UI result, including automation overhead. The pointer stroke changed 720 triangles to 1,358, with exact buffer restoration on Undo and Redo. There were no uncaught page errors. Browser dependencies were pinned local mirrors of the published CDN versions. The workflow captures the actual sphere preview as an artifact.

## Polygon follow-up

The worker rebuilds closed polygon boundaries from the modeling editor's explicit face IDs and uses six quad faces for the built-in box. Refined quads retain IDs for later editing and subdivision. Untagged imports use their triangle topology. Groups with invalid boundaries or internal UV seams are rejected before the source mesh changes.

Chromium 158 confirmed a built-in box produces 24 quads at level 1 and 96 after applying level 1 again. The first-level corner matched the expected Catmull–Clark position. A tagged pentagon produced five quads. The textured-sphere and pointer-stroke regressions passed again with zero uncaught page errors. GitHub Actions run 46229706344 passed the preceding worker commit. The public Studio shell opened, while the cloud browser reported a WebGL initialization failure.

## Dyntopo detail follow-up

Advanced Sculpt exposes brush-radius, constant local-unit and screen-relative target edge lengths. Chromium 158 drove four viewport strokes from the same 720-triangle sphere. The resulting counts were 1,358 (brush), 3,248 (constant), 8,726 (screen-relative) and 708 (constant coarse setting with edge collapse). All four restored exact vertex and index buffers on Undo and Redo. The tested stroke path had six pointer moves and zero uncaught page errors. The experimental case does not establish dense-mesh performance or symmetry, mask and seam compatibility.

## Responsive browser and surface checks

Chromium's emulated touch input refined the same 720-triangle sphere to 1,354 triangles at 412 × 915, to 1,338 at 820 × 1180 and to 1,408 at 915 × 412, with the inspector collapsed. Each configuration had zero page-level horizontal overflow in the measured state and zero uncaught page errors. These were software-WebGL runs. The four desktop stroke results also had paired, oppositely wound edges after positional welding at a tolerance of approximately one millionth of a local unit. Level 3 generated a 69,120-triangle sphere preview in 231 ms on this test machine, timed through preview creation without frame-rate or GPU memory measurement. The level 2 button-to-result measurement was 190 ms in that run.

The published Studio URL returned HTTP 200 and its HTML matched the main branch SHA-256. Its shell was visible in the cloud browser, which could not initialize WebGL. Production 3D verification and certification remain open.

## Sculpt mask interoperability

An ordinary sculpt stroke no longer writes an all-zero mask into the geometry. Clearing the final masked region also removes the empty mask. Chromium verified that an unmasked sphere can be subdivided after a sculpt stroke and that a genuinely masked sphere is rejected while its source geometry stays intact.

Desktop WebKit coverage was added as a separate GitHub Actions job. The local WebKit binary downloaded successfully, but could not launch because the host lacks GTK, Graphene and GLES runtime libraries. GitHub Actions run 46230421182 passed both the WebKit and Chromium/WASM jobs and published screenshot and WASM artifacts. WebKit reported zero uncaught page errors and generated the same 69,120-triangle preview in 331 ms on its runner.

## Manual animation and controls regression

The right joystick now defaults to the manual pose sequencer. Settings saved with the retired Motion Presets timeline load with the manual sequencer selected. The active browser QA workflow replaces legacy automatic-action assertions with current manual pose capture, playback, scrubbing, BVH input and animated GLB checks.

Chromium passed the optional virtual mouse and independent joystick suite at desktop, phone portrait, tablet portrait and phone landscape sizes, including settings persistence and layout. Desktop passed Bevel, Loop Cut, Knife, quad retopology, Boolean Union and voxel remesh with Undo/Redo. The manual pose test used the official 163-joint MakeHuman fixture. A short authored sequence exported a GLB with 163 joints and 326 animation channels. Blender 4.3.2 independently processed that export as one rig, two meshes and one action. The processed animated GLB re-imported and played in Studio. Blender was used only to verify interchange. Arbitrary-mesh binding and ten-minute scene assembly were outside this fixture.

The desktop stress test ran 40 edit/Undo/Redo cycles on a 41,184-triangle mesh. Its GC-sampled JS heap measured 12.2 MiB before and 12.3 MiB after. Desktop software-WebGL p95 frame interval during the edit workload was 150 ms. Physical GPU memory and mobile throughput remain unmeasured.

## Release checklist still open

| Area | Next acceptance gate |
| --- | --- |
| OpenSubdiv | Verify polygon metadata across remaining edit tools, save/restore and supported imports. Add independent viewport/render levels, persistent modifier stack, boundary options and weighted creases. Profile dense geometry and test textured humans and creatures. |
| Dyntopo | Validate winding and manifold links across varied pointer strokes. Add edge flipping, symmetry-aware topology, masks and hidden-region protection. Profile dense strokes and test UV seams. |
| Sculpt and multires | Verify existing brushes, then complete the missing tools, spacing, stabilization, acceleration, face sets, editable subdivision levels, detail transfer, save/restore and baking. Test manual anatomy and creature sculpting. |
| Modeling and textures | Inventory current edit tools and modifiers, then verify topology, precision, retopology, material assignments, UV editing, painting and map preservation. Use front/side/back references in the manual character workflow. |
| Rigging and animation | Verify arbitrary-rig binding, editable bones, weighting, constraints, IK and shape keys. Validate keyframes, curves, layers, user poses, sound, multiple characters, BVH/GLB round trips and ten-minute scene restoration. Assess only the current manual workflow against the latest request. |
| Physics and rendering | Verify local rigid/soft-body, cloth, hair and particle capabilities, plus simulation baking, lights, cameras, environment, transparent frames, audio and supported video export. |
| Interface and persistence | Retest touch, separate optional controls, layout, storage, recovery, backups and complete legacy-project round trips. Keep desktop, responsive Chromium, WebKit and physical-device observations distinct. |
| Release | Audit retired entry points, run full regressions, check mobile performance and verify production after an approved test-gated merge. Keep the previous main SHA available for rollback. |

The historical production-readiness report includes earlier requirements for automatic motion and Blender integration. The current acceptance scope is manual authoring and local, independent browser operation.
