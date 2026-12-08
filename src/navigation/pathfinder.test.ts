import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findNodeByQrCode,
  NAV_NODES,
  NODE_MAP,
  QR_CHECKPOINTS,
  ROOM_SHAPES,
} from '../data/buildingGraph';
import { INITIAL_STANDS } from '../data/stands';
import {
  computeArrowOrientation,
  computeBearingDeg,
  findRoute,
  normalizeAngleDeltaDeg,
  parseImportedStandsJson,
} from './pathfinder';

test('every room, clickable map shape, and bazaar stand across EG, OG, and DG is reachable from Haupteingang 159a', () => {
  for (const node of NAV_NODES) {
    const route = findRoute('EG-159a', node.id);
    assert.ok(route, `Node ${node.id} (${node.label}) must be reachable from EG-159a`);
    assert.equal(route.nodes[0].id, 'EG-159a');
    assert.equal(route.nodes[route.nodes.length - 1].id, node.id);
  }

  for (const shape of ROOM_SHAPES) {
    const node = NODE_MAP.get(shape.nodeId);
    assert.ok(node, `Room shape ${shape.id} (${shape.roomNumber}) must map to a NavNode`);
    const route = findRoute('EG-159a', shape.nodeId);
    assert.ok(route, `Room shape ${shape.roomNumber} (${shape.nodeId}) must be routable`);
  }

  for (const stand of INITIAL_STANDS) {
    const route = findRoute('EG-159a', stand.nodeId);
    assert.ok(route, `Stand "${stand.name}" (${stand.nodeId}) must be reachable`);
  }
});

test('single-floor A* finds clean path from Haupteingang 159a to Raum 195 and Turnhalle 128', () => {
  const to195 = findRoute('EG-159a', 'EG-195');
  assert.ok(to195);
  assert.equal(to195.floorChanges, 0);
  assert.ok(to195.totalDistanceMeters > 20 && to195.totalDistanceMeters < 140);
  assert.ok(to195.steps[to195.steps.length - 1].instruction.includes('195'));

  const to128 = findRoute('EG-159a', 'EG-128');
  assert.ok(to128);
  assert.equal(to128.floorChanges, 0);
  assert.ok(to128.steps.some((s) => s.toNode.id === 'EG-C-158D'));
});

test('EG flat routes follow actual APL156 corridors without detouring through stairs, lightwells, or non-corridor rooms', () => {
  const egTargets = [
    'EG-117',
    'EG-123',
    'EG-177',
    'EG-179',
    'EG-183',
    'EG-186',
    'EG-133',
    'EG-193',
  ];
  for (const targetId of egTargets) {
    const route = findRoute('EG-159a', targetId);
    assert.ok(route, `Route from EG-159a to ${targetId} must exist`);
    assert.equal(route.floorChanges, 0, `Route to ${targetId} must stay on EG`);
    const intermediateNodes = route.nodes.slice(1, -1);
    for (const mid of intermediateNodes) {
      assert.notEqual(
        mid.kind,
        'stairs',
        `Flat EG route to ${targetId} must not walk through staircase ${mid.id}`,
      );
      assert.notEqual(
        mid.kind,
        'elevator',
        `Flat EG route to ${targetId} must not walk through elevator ${mid.id}`,
      );
    }
  }

  // Westbereich 179 must travel along Westgang + Westflur + 182 (never cut through Innenhof 137 or Raum 181)
  const to179 = findRoute('EG-159a', 'EG-179');
  assert.ok(to179);
  const ids179 = to179.nodes.map((n) => n.id);
  assert.ok(ids179.includes('EG-C-WEST-W'), 'Route to 179 should follow Westgang');
  assert.ok(ids179.includes('EG-182'), 'Route to 179 should enter via Westfoyer 182');
  assert.ok(!ids179.includes('EG-137'), 'Route to 179 must not cut through Innenhof 137');
  assert.ok(!ids179.includes('EG-181'), 'Route to 179 must not cut through Raum 181');

  // Atrium 183 -> OG Westflügel 215 uses direct vertical transition without returning all the way to central stairs
  const atriumToOg = findRoute('EG-183', 'OG-215', { barrierefrei: false });
  assert.ok(atriumToOg);
  assert.equal(atriumToOg.floorChanges, 1);
  assert.ok(
    atriumToOg.nodes.some((n) => n.id === 'EG-183-STAIRS'),
    'Route from Atrium 183 to OG-215 should climb the Atrium staircase',
  );

  // Sporthalle side room 133 enters through Turnhalle 129 (real CAD door)
  const to133 = findRoute('EG-159a', 'EG-133');
  assert.ok(to133);
  assert.ok(to133.nodes.some((n) => n.id === 'EG-129'));
});

test('multi-floor A* navigates EG -> OG (Raum 238) and EG -> DG (Raum 300)', () => {
  const to238 = findRoute('EG-159a', 'OG-238', { barrierefrei: false });
  assert.ok(to238);
  assert.equal(to238.floorChanges, 1);
  assert.ok(
    to238.steps.some((s) => s.turnAction === 'stairs-up'),
    'Standard route to OG-238 should climb stairs',
  );

  const to300 = findRoute('EG-159a', 'DG-300', { barrierefrei: false });
  assert.ok(to300);
  assert.equal(to300.floorChanges, 2);
  assert.equal(to300.nodes[to300.nodes.length - 1].floor, 'DG');
});

test('barrierefrei mode prefers elevator over stairs for multi-floor routes', () => {
  const accessible = findRoute('EG-159a', 'OG-238', { barrierefrei: true });
  assert.ok(accessible);
  assert.equal(accessible.usesElevator, true);
  assert.ok(
    accessible.steps.some((s) => s.turnAction === 'elevator-up'),
    'Accessible route must include elevator-up step',
  );
  assert.ok(
    !accessible.steps.some((s) => s.turnAction === 'stairs-up' || s.turnAction === 'stairs-down'),
    'Accessible route must avoid stairs',
  );

  const accessibleDG = findRoute('EG-159a', 'DG-300', { barrierefrei: true });
  assert.ok(accessibleDG);
  assert.equal(accessibleDG.usesElevator, true);
  assert.equal(accessibleDG.floorChanges, 2);
});

test('compass bearing and 3D AR arrow orientation math are exact', () => {
  assert.equal(Math.round(computeBearingDeg({ x: 0, y: 0 }, { x: 0, y: -10 })), 0); // North
  assert.equal(Math.round(computeBearingDeg({ x: 0, y: 0 }, { x: 10, y: 0 })), 90); // East
  assert.equal(Math.round(computeBearingDeg({ x: 0, y: 0 }, { x: 0, y: 10 })), 180); // South
  assert.equal(Math.round(computeBearingDeg({ x: 0, y: 0 }, { x: -10, y: 0 })), 270); // West

  assert.equal(normalizeAngleDeltaDeg(350), -10);
  assert.equal(normalizeAngleDeltaDeg(-350), 10);

  const up = computeArrowOrientation({
    userHeadingDeg: 90,
    targetBearingDeg: 180,
    floorDelta: 1,
  });
  assert.equal(up.relativeYawDeg, 90);
  assert.equal(up.pitchDeg, 32);

  const down = computeArrowOrientation({
    userHeadingDeg: 10,
    targetBearingDeg: 350,
    floorDelta: -1,
  });
  assert.equal(down.relativeYawDeg, -20);
  assert.equal(down.pitchDeg, -32);
});

test('QR checkpoint lookup resolves prompt checkpoint IDs case-insensitively', () => {
  assert.ok(QR_CHECKPOINTS.length >= 8);
  assert.equal(findNodeByQrCode('SGG-EG-159A')?.id, 'EG-159a');
  assert.equal(findNodeByQrCode('sgg-eg-158e')?.id, 'EG-J-158E');
  assert.equal(findNodeByQrCode('SGG-OG-259')?.id, 'OG-259');
  assert.equal(findNodeByQrCode('SGG-OG-258I')?.id, 'OG-J-258I');
  assert.equal(findNodeByQrCode('UNKNOWN-CODE'), undefined);
});

test('stand JSON import validates valid payloads and rejects malformed data', () => {
  const validJson = JSON.stringify(INITIAL_STANDS.slice(0, 2));
  const ok = parseImportedStandsJson(validJson);
  assert.equal(ok.error, undefined);
  assert.equal(ok.stands?.length, 2);

  const badJson = parseImportedStandsJson('{invalid');
  assert.ok(badJson.error);

  const badNode = parseImportedStandsJson(
    JSON.stringify([{ name: 'Teststand', nodeId: 'NON-EXISTENT', category: 'essen' }]),
  );
  assert.ok(badNode.error);
});
