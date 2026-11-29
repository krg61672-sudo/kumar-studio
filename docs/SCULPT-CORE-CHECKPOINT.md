# Sculpt core checkpoint

2026-11-29. Continue on experimental/sculpt-core and keep draft PR #1 isolated until integration and device gates pass. Production rollback reference at audit start: main commit 6f63bf26f9876163a9eeaa80f1d5e4ef656ac9d1. Previous experimental baseline: 0593e5fa79ed8dbb1227516709d1c10e0e78014b, Actions run 46229049753 passed. Its local collapse assertion invokes the geometry API directly.

## This checkpoint

- OpenSubdiv WASM runs in a cancellable worker. Geometry and UV arrays transfer between threads. The thread terminates after completion, cancellation or failure. Mesh preparation and render-buffer construction still run on the calling thread.
- The textured result uses indexed vertices and duplicates geometry corners only where needed for distinct UV indices. Normals are derived across the welded surface and reused at texture seams.
- Preview cancellation happens before history snapshots and visibility changes, so deleting then undoing a previewed object cannot restore it hidden.
- Collapse rejects duplicate surviving triangles, including the tetrahedral edge case.
- Chromium 158 software WebGL, desktop 1280 × 800, checked the worker, textured sphere seam, preview cancellation, deletion/Undo visibility, Apply/Undo/Redo and a real pointer sculpt stroke. Preview completion took 231 ms from the start of the automated click through the UI result, including automation overhead. The pointer stroke changed 720 triangles to 1,358, with exact buffer restoration on Undo and Redo. There were no uncaught page errors. Browser dependencies were pinned local mirrors of the published CDN versions. The workflow captures the actual sphere preview as an artifact.

## Release checklist still open

| Area | Next acceptance gate |
| --- | --- |
| OpenSubdiv | Preserve source polygon connectivity through editing and subdivision; support independent viewport/render levels, persistent modifier stack, boundary options and weighted creases; profile dense geometry and test textured humans and creatures. Current render integration supplies triangles to the kernel. |
| Dyntopo | Test collapse during pointer strokes and validate winding and manifold links. Add edge flipping, detail modes, symmetry-aware topology, masks and hidden-region protection. Profile dense strokes and test UV seams. |
| Sculpt and multires | Verify existing brushes, then complete the missing tools, spacing, stabilization, acceleration, face sets, editable subdivision levels, detail transfer, save/restore and baking. Test manual anatomy and creature sculpting. |
| Modeling and textures | Inventory current edit tools and modifiers, then verify topology, precision, retopology, material assignments, UV editing, painting and map preservation. Use front/side/back references in the manual character workflow. |
| Rigging and animation | Verify arbitrary-rig binding, editable bones, weighting, constraints, IK and shape keys. Validate keyframes, curves, layers, user poses, sound, multiple characters, BVH/GLB round trips and ten-minute scene restoration. Assess only the current manual workflow against the latest request. |
| Physics and rendering | Verify local rigid/soft-body, cloth, hair and particle capabilities, plus simulation baking, lights, cameras, environment, transparent frames, audio and supported video export. |
| Interface and persistence | Retest touch, separate optional controls, layout, storage, recovery, backups and complete legacy-project round trips. Keep desktop, responsive Chromium, WebKit and physical-device observations distinct. |
| Release | Audit retired entry points, run full regressions, check mobile performance and verify production after an approved test-gated merge. Keep the previous main SHA available for rollback. |

The historical production-readiness report includes earlier requirements for automatic motion and Blender integration. The current acceptance scope is manual authoring and local, independent browser operation.
