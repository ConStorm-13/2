import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_SHAPES } from '../data/buildingGraph';
import { INITIAL_STANDS } from '../data/stands';
import {
  FLOOR_ZONE_BANNERS,
  getFriendlyRoomSubtitle,
  getFriendlyStandShortName,
  matchesMapFilter,
} from './mapLabels';

test('getFriendlyStandShortName maps bazaar stands to crisp kid-friendly labels', () => {
  const waffeln = INITIAL_STANDS.find((s) => s.nodeId === 'EG-195')!;
  const punsch = INITIAL_STANDS.find((s) => s.nodeId === 'EG-117')!;
  const flohmarkt = INITIAL_STANDS.find((s) => s.nodeId === 'EG-128')!;
  const tombola = INITIAL_STANDS.find((s) => s.nodeId === 'EG-129')!;
  const cafe = INITIAL_STANDS.find((s) => s.nodeId === 'EG-183')!;
  const info = INITIAL_STANDS.find((s) => s.nodeId === 'EG-135')!;
  const basteln = INITIAL_STANDS.find((s) => s.nodeId === 'OG-238')!;
  const kraenze = INITIAL_STANDS.find((s) => s.nodeId === 'OG-209')!;
  const lebkuchen = INITIAL_STANDS.find((s) => s.nodeId === 'OG-221')!;
  const theater = INITIAL_STANDS.find((s) => s.nodeId === 'OG-208')!;
  const wcOg = INITIAL_STANDS.find((s) => s.nodeId === 'OG-231')!;
  const musik = INITIAL_STANDS.find((s) => s.nodeId === 'DG-300')!;

  assert.equal(getFriendlyStandShortName(waffeln), 'Waffeln');
  assert.equal(getFriendlyStandShortName(punsch), 'Punsch');
  assert.equal(getFriendlyStandShortName(flohmarkt), 'Flohmarkt');
  assert.equal(getFriendlyStandShortName(tombola), 'Tombola');
  assert.equal(getFriendlyStandShortName(cafe), 'Café');
  assert.equal(getFriendlyStandShortName(info), 'Info');
  assert.equal(getFriendlyStandShortName(basteln), 'Basteln');
  assert.equal(getFriendlyStandShortName(kraenze), 'Kränze');
  assert.equal(getFriendlyStandShortName(lebkuchen), 'Lebkuchen');
  assert.equal(getFriendlyStandShortName(theater), 'Theater');
  assert.equal(getFriendlyStandShortName(wcOg), 'WC');
  assert.equal(getFriendlyStandShortName(musik), 'Musik');

  // Handles arbitrary admin-created stands safely
  assert.equal(
    getFriendlyStandShortName({
      ...waffeln,
      name: 'Zauber-Schminkstation',
    }),
    'Zauber',
  );
});

test('matchesMapFilter highlights food, WC/info, and elevator/stairs cleanly', () => {
  const standByNode = new Map(INITIAL_STANDS.map((s) => [s.nodeId, s]));
  const rWaffeln = ROOM_SHAPES.find((r) => r.nodeId === 'EG-195')!;
  const rWc = ROOM_SHAPES.find((r) => r.nodeId === 'EG-186')!;
  const rElevator = ROOM_SHAPES.find((r) => r.nodeId === 'EG-AUFZUG')!;
  const rEmptyClass = ROOM_SHAPES.find((r) => r.nodeId === 'EG-124')!;

  assert.equal(matchesMapFilter(rWaffeln, standByNode.get(rWaffeln.nodeId), 'essen'), true);
  assert.equal(matchesMapFilter(rEmptyClass, undefined, 'essen'), false);

  assert.equal(matchesMapFilter(rWc, standByNode.get(rWc.nodeId), 'wc-info'), true);
  assert.equal(matchesMapFilter(rWaffeln, standByNode.get(rWaffeln.nodeId), 'wc-info'), false);

  assert.equal(matchesMapFilter(rElevator, undefined, 'wege'), true);
  assert.equal(matchesMapFilter(rEmptyClass, undefined, 'wege'), false);
});

test('every floor has orientation zone banners and readable room subtitles', () => {
  assert.ok(FLOOR_ZONE_BANNERS.some((z) => z.floor === 'EG'));
  assert.ok(FLOOR_ZONE_BANNERS.some((z) => z.floor === 'OG'));
  assert.ok(FLOOR_ZONE_BANNERS.some((z) => z.floor === 'DG'));

  const rElevator = ROOM_SHAPES.find((r) => r.nodeId === 'EG-AUFZUG')!;
  const rWc = ROOM_SHAPES.find((r) => r.nodeId === 'EG-184')!;
  assert.match(getFriendlyRoomSubtitle(rElevator), /Aufzug/i);
  assert.match(getFriendlyRoomSubtitle(rWc), /Toiletten/i);
});
