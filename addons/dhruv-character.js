(() => {
  'use strict';
  const makeCharacter = () => {
    const bridge = window.KumarShapeBridge;
    if (!bridge?.createHumanSculptStarter || !bridge?.edit?.active) throw new Error('The Kumar Studio modeling bridge is not ready.');
    if (bridge.list().length) return { parts: bridge.list().length, alreadyCreated: true };

    bridge.createHumanSculptStarter();
    const baseParts = bridge.list();
    for (let i = 0; i < baseParts.length; i++) {
      bridge.select(i);
      const mesh = bridge.edit.active();
      const part = mesh.userData.humanPart || mesh.name || `Body part ${i + 1}`;
      const hair = /hair|ponytail/i.test(part), skin = /head|neck|hand/i.test(part), footwear = /foot/i.test(part);
      mesh.name = `Dhruv · ${part}`;
      mesh.userData.dhruvPart = part;
      mesh.position.multiplyScalar(.9); mesh.position.y += .04; mesh.scale.multiplyScalar(.9);
      mesh.material.color.set(hair ? 0x171923 : skin ? 0xd2a184 : footwear ? 0x282b33 : 0x343945);
      mesh.material.roughness = hair ? .62 : .82;
    }

    const add = (type, part, position, scale, color, rotation = {}) => {
      bridge.add(type, false);
      const mesh = bridge.edit.active();
      mesh.name = `Dhruv · ${part}`; mesh.userData.dhruvPart = part;
      mesh.material.color.set(color); mesh.material.roughness = .72;
      bridge.transform({ position, scale, rotation });
      mesh.castShadow = true; mesh.receiveShadow = true;
      return mesh;
    };
    const y = value => value * .9 + .04;

    // A youthful charcoal travel tunic with a layered collar, waist sash and small silver pendant.
    add('cylinder', 'Layered tunic', [0, y(1.18), 0], [1.43, .91, .92], 0x303641);
    add('box', 'Waist sash', [0, y(.91), .085], [.78, .095, .52], 0x191d25);
    add('box', 'Silver sash clasp', [0, y(.91), .18], [.12, .10, .035], 0xbfc6cf);
    add('sphere', 'Silver river pendant', [0, y(1.36), .145], [.085, .12, .035], 0xc7ced8);
    add('box', 'Pendant centre', [0, y(1.36), .174], [.035, .045, .012], 0x769bb5);
    add('box', 'Raised collar', [0, y(1.44), .018], [.42, .09, .38], 0x414957);
    add('box', 'Right shoulder trim', [.205, y(1.38), .015], [.08, .16, .34], 0x858b97);
    add('box', 'Left shoulder trim', [-.205, y(1.38), .015], [.08, .16, .34], 0x858b97);
    add('cylinder', 'Right wrist cuff', [.51, y(.86), .005], [.31, .075, .31], 0x858b97);
    add('cylinder', 'Left wrist cuff', [-.51, y(.86), .005], [.31, .075, .31], 0x858b97);

    // Recognizable youthful face, eyes, brows, nose, and mouth, facing the Studio front (+Z).
    for (const side of [-1, 1]) {
      add('sphere', side < 0 ? 'Left eye white' : 'Right eye white', [side * .047, y(1.70), .105], [.075, .052, .035], 0xf2e8dc);
      add('sphere', side < 0 ? 'Left dark-brown iris' : 'Right dark-brown iris', [side * .047, y(1.70), .137], [.040, .043, .018], 0x33251f);
      add('sphere', side < 0 ? 'Left eye catchlight' : 'Right eye catchlight', [side * .055, y(1.716), .153], [.012, .013, .006], 0xffffff);
      add('sphere', side < 0 ? 'Left eyebrow' : 'Right eyebrow', [side * .047, y(1.755), .106], [.095, .022, .018], 0x29242a, { z: side * -.08 });
      add('sphere', side < 0 ? 'Left long fringe' : 'Right long fringe', [side * .105, y(1.67), .065], [.12, .38, .105], 0x171923, { z: side * -.13 });
      add('capsule', side < 0 ? 'Left hand thumb' : 'Right hand thumb', [side * .555, y(.69), .055], [.07, .19, .07], 0xd2a184, { z: side * -.45 });
      for (let finger = 0; finger < 4; finger++) {
        const offset = (finger - 1.5) * .027;
        add('capsule', `${side < 0 ? 'Left' : 'Right'} hand finger ${finger + 1}`,
          [side * .565 + offset, y(.65), .06], [.045, .17, .045], 0xd2a184);
      }
    }
    add('sphere', 'Nose', [0, y(1.665), .13], [.032, .05, .035], 0xd2a184);
    add('sphere', 'Mouth', [0, y(1.615), .119], [.055, .018, .012], 0x8d514e);
    add('sphere', 'Forehead hair lock', [0, y(1.79), .073], [.21, .23, .10], 0x171923, { z: .12 });
    add('sphere', 'Silver hair clasp', [0, y(1.84), -.048], [.085, .04, .025], 0xadb8c6);

    bridge.select(0);
    document.dispatchEvent(new Event('ks-modeling-selection'));
    document.dispatchEvent(new Event('ks-modeling-geometry'));
    return { parts: bridge.list().length, age: 16, name: 'Dhruv', project: 'Anantdhara' };
  };
  window.KumarDhruvCharacter = { create: makeCharacter };
})();
