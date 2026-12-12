import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import S from '../lib.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const libSource = readFileSync(new URL('../lib.js', import.meta.url), 'utf8');

function close(actual, expected, tolerance, what) {
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * tolerance,
    `${what}: expected about ${expected}, got ${actual}`);
}

test('the thermistor resistance against temperature', () => {
  const r = S.thermistorResistance({ r0Ohm: 10000, t0C: 25, betaK: 3500, tC: 50 });
  close(r.resistanceOhm, 4032.6, 1e-3, 'at fifty degrees');
  close(r.resistanceKilo, 4.0326, 1e-3, 'in kilo ohms');
  const atReference = S.thermistorResistance({ r0Ohm: 10000, t0C: 25, betaK: 3500, tC: 25 });
  close(atReference.resistanceOhm, 10000, 1e-9, 'the reference point gives the reference resistance');
  const cold = S.thermistorResistance({ r0Ohm: 10000, t0C: 25, betaK: 3500, tC: 0 });
  assert.ok(cold.resistanceOhm > 20000, 'a cold thermistor has a higher resistance');
});

test('the temperature back from a measured resistance', () => {
  const t = S.thermistorTemperature({ r0Ohm: 10000, t0C: 25, betaK: 3500, resistanceOhm: 4032.6 });
  close(t.tC, 50, 1e-3, 'fifty degrees');
  close(t.kelvin, 323.15, 1e-6, 'in kelvin');
  const round = S.thermistorTemperature({ r0Ohm: 10000, t0C: 25, betaK: 3500, resistanceOhm: 10000 });
  close(round.tC, 25, 1e-9, 'and the reference resistance gives the reference temperature');
});

test('the LDR exponent from two calibration points', () => {
  const g = S.ldrGamma({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 10 });
  close(g.gamma, 1, 1e-9, 'a decade of light for a decade of resistance');
  assert.equal(g.darker, true, 'ten times less light gives ten times more resistance');
  const steeper = S.ldrGamma({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 100000, e2Lux: 10 });
  close(steeper.gamma, 2, 1e-9, 'a hundred times the resistance is twice the exponent');
});

test('the LDR resistance at a light level', () => {
  const r = S.ldrResistance({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 10, lux: 50 });
  close(r.resistanceOhm, 2000, 1e-9, 'half the light of the first point, twice the resistance');
  const bright = S.ldrResistance({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 10, lux: 1000 });
  close(bright.resistanceOhm, 100, 1e-9, 'ten times the light of the first point, a tenth of the resistance');
});

test('the divider built round the sensor', () => {
  const d = S.divider({ supplyV: 5, sensorOhm: 4032.6, fixedOhm: 10000 });
  close(d.outputV, 1.4369, 1e-4, 'the output across the sensor');
  close(d.currentA * 1000, 0.356313, 1e-5, 'the current in milliamps');
  const equal = S.divider({ supplyV: 5, sensorOhm: 10000, fixedOhm: 10000 });
  close(equal.outputV, 2.5, 1e-12, 'equal resistors split the supply in half');
  const swapped = S.divider({ supplyV: 5, sensorOhm: 10000, fixedOhm: 4032.6 });
  close(swapped.outputV + d.outputV, 5, 1e-9, 'swapping the two gives the rest of the supply');
});

test('the sensitivity and the table', () => {
  const s = S.sensitivity({ r0Ohm: 10000, t0C: 25, betaK: 3500, supplyV: 5, fixedOhm: 10000, tC: 25 });
  close(s.voltsPerDegree, -0.04921, 1e-3, 'the output falls about fifty millivolts per degree');
  assert.ok(s.voltsPerDegree < 0, 'a hotter thermistor gives a lower output');
  const rows = S.table({ r0Ohm: 10000, t0C: 25, betaK: 3500, supplyV: 5, fixedOhm: 10000, fromC: 0, toC: 100, stepC: 10 });
  assert.equal(rows.length, 11);
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i].resistanceOhm < rows[i - 1].resistanceOhm, 'the resistance falls with temperature');
    assert.ok(rows[i].outputV < rows[i - 1].outputV, 'and so does the output');
  }
});

test('the two directions agree across the whole range', () => {
  for (const tC of [-10, 0, 25, 60, 100]) {
    const r = S.thermistorResistance({ r0Ohm: 10000, t0C: 25, betaK: 3500, tC: tC }).resistanceOhm;
    const back = S.thermistorTemperature({ r0Ohm: 10000, t0C: 25, betaK: 3500, resistanceOhm: r }).tC;
    close(back, tC, 1e-9, `round trip at ${tC} degrees`);
  }
  // the LDR power law must pass through both calibration points and through a third one computed from them
  const g = S.ldrGamma({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 10 });
  const atFirst = S.ldrResistance({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 10, lux: 100 });
  const atSecond = S.ldrResistance({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 10, lux: 10 });
  close(atFirst.resistanceOhm, 1000, 1e-9, 'the first calibration point');
  close(atSecond.resistanceOhm, 10000, 1e-9, 'the second calibration point');
  close(g.gamma, 1, 1e-9, 'and the exponent between them');
});

test('what the tool refuses, and the page wired to the library', () => {
  assert.throws(() => S.thermistorResistance({ r0Ohm: 0, betaK: 3500, tC: 50 }), /أكبر من صفر/);
  assert.throws(() => S.thermistorResistance({ r0Ohm: 10000, betaK: 0, tC: 50 }), /أكبر من صفر/);
  assert.throws(() => S.thermistorResistance({ r0Ohm: 10000, betaK: 3500, tC: 'abc' }), /لازم يكون رقم/);
  assert.throws(() => S.thermistorResistance({ r0Ohm: 10000, betaK: 3500, tC: -300 }), /الصفر المطلق/);
  assert.throws(() => S.thermistorTemperature({ r0Ohm: 10000, betaK: 3500, resistanceOhm: 0 }), /أكبر من صفر/);
  assert.throws(() => S.ldrGamma({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 10000, e2Lux: 100 }), /لازم يختلف/);
  assert.throws(() => S.ldrGamma({ r1Ohm: 1000, e1Lux: 100, r2Ohm: 1000, e2Lux: 10 }), /متساويتان/);
  assert.throws(() => S.divider({ supplyV: 0, sensorOhm: 1000, fixedOhm: 1000 }), /أكبر من صفر/);
  assert.throws(() => S.table({ r0Ohm: 10000, betaK: 3500, supplyV: 5, fixedOhm: 10000, fromC: 100, toC: 0 }), /أعلى من بدايته/);
  assert.throws(() => S.table({ r0Ohm: 10000, betaK: 3500, supplyV: 5, fixedOhm: 10000, fromC: 0, toC: 1000, stepC: 1 }), /طويل/);

  const sandbox = {};
  vm.runInNewContext(libSource, sandbox);
  assert.ok(sandbox.Sensors, 'the global was not defined in a bare context');
  close(sandbox.Sensors.divider({ supplyV: 5, sensorOhm: 4032.6, fixedOhm: 10000 }).outputV, 1.4369, 1e-4, 'the same answer either way');

  assert.match(page, /src="lib\.js"/);
  assert.match(page, /Amer Karim/);
  assert.match(page, /window\.Sensors/);
  assert.match(page, /class="ltr"/);
  assert.match(page, /unicode-bidi/);
  assert.match(page, /dir="rtl"/);
  const used = new Set();
  for (const m of page.matchAll(/\bS\.([A-Za-z]+)\(/g)) used.add(m[1]);
  assert.ok(used.size >= 4, 'the page barely calls the library');
  for (const name of used) {
    assert.equal(typeof S[name], 'function', `the page calls S.${name} and the library has no such function`);
  }
  for (const id of ['thermout', 'ldrout', 'divout', 'tableout']) {
    assert.match(page, new RegExp('id="' + id + '"'), `the page has no ${id} box`);
  }
  assert.match(page, /runThermistor\(\);\s*\n\s*runLdr\(\);\s*\n\s*runDivider\(\);\s*\n\s*runTable\(\);/);
});