// Amer Karim Thermistor and LDR Sensors - the resistance of a thermistor against temperature, the temperature
// back from a measured resistance, the light dependence of an LDR from two calibration points, and the voltage a
// divider gives when the sensor is one of its two resistors (no DOM)
(function (root) {
  'use strict';

  var KELVIN = 273.15;

  function num(v, name) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(name + ' لازم يكون رقم');
    return n;
  }
  function positive(v, name) {
    var n = num(v, name);
    if (n <= 0) throw new Error(name + ' لازم يكون أكبر من صفر');
    return n;
  }
  function kelvin(c) {
    var k = num(c, 'درجة الحرارة') + KELVIN;
    if (k <= 0) throw new Error('درجة الحرارة لازم تكون أعلى من الصفر المطلق');
    return k;
  }

  // R = R0 exp(B (1/T - 1/T0)), with the temperatures in kelvin
  function thermistorResistance(opts) {
    var o = opts || {};
    var r0 = positive(o.r0Ohm, 'المقاومة عند الحرارة المرجعية');
    var t0 = kelvin(o.t0C === undefined ? 25 : o.t0C);
    var b = positive(o.betaK, 'ثابت المادة B');
    var t = kelvin(o.tC);
    var r = r0 * Math.exp(b * (1 / t - 1 / t0));
    return {
      resistanceOhm: r,
      resistanceKilo: r / 1000,
      tC: num(o.tC, 'درجة الحرارة'),
      kelvin: t
    };
  }

  // the same relation solved for the temperature
  function thermistorTemperature(opts) {
    var o = opts || {};
    var r0 = positive(o.r0Ohm, 'المقاومة عند الحرارة المرجعية');
    var t0 = kelvin(o.t0C === undefined ? 25 : o.t0C);
    var b = positive(o.betaK, 'ثابت المادة B');
    var r = positive(o.resistanceOhm, 'المقاومة المقاسة');
    var invT = 1 / t0 + Math.log(r / r0) / b;
    if (invT <= 0) throw new Error('الأرقام دي بتدي درجة حرارة غير ممكنة');
    var t = 1 / invT;
    return {
      kelvin: t,
      tC: t - KELVIN
    };
  }

  // an LDR follows a power law in the light level: R = R1 (E1 / E)^gamma
  function ldrGamma(opts) {
    var o = opts || {};
    var r1 = positive(o.r1Ohm, 'المقاومة عند الإضاءة الأولى');
    var e1 = positive(o.e1Lux, 'الإضاءة الأولى');
    var r2 = positive(o.r2Ohm, 'المقاومة عند الإضاءة الثانية');
    var e2 = positive(o.e2Lux, 'الإضاءة الثانية');
    if (e1 === e2) throw new Error('مستوى الإضاءة لازم يختلف بين القراءتين');
    if (r1 === r2) throw new Error('المقاومتان متساويتان، فمفيش اعتماد على الإضاءة');
    var gamma = Math.log(r1 / r2) / Math.log(e2 / e1);
    return {
      gamma: gamma,
      r1Ohm: r1,
      e1Lux: e1,
      darker: r2 > r1
    };
  }

  function ldrResistance(opts) {
    var o = opts || {};
    var g = ldrGamma({ r1Ohm: o.r1Ohm, e1Lux: o.e1Lux, r2Ohm: o.r2Ohm, e2Lux: o.e2Lux });
    var e = positive(o.lux, 'مستوى الإضاءة');
    var r = g.r1Ohm * Math.pow(g.e1Lux / e, g.gamma);
    return {
      resistanceOhm: r,
      resistanceKilo: r / 1000,
      gamma: g.gamma,
      lux: e
    };
  }

  // the sensor and a fixed resistor in series across a supply, with the output across the sensor
  function divider(opts) {
    var o = opts || {};
    var vin = positive(o.supplyV, 'جهد المصدر');
    var sensor = positive(o.sensorOhm, 'مقاومة الحساس');
    var fixed = positive(o.fixedOhm, 'المقاومة الثابتة');
    var vout = vin * sensor / (sensor + fixed);
    return {
      supplyV: vin,
      sensorOhm: sensor,
      fixedOhm: fixed,
      outputV: vout,
      currentA: vin / (sensor + fixed),
      sensorShare: sensor / (sensor + fixed)
    };
  }

  // how much the output moves per degree, worked out numerically from the model itself
  function sensitivity(opts) {
    var o = opts || {};
    var t = num(o.tC, 'درجة الحرارة');
    var step = 0.5;
    var at = function (tempC) {
      var r = thermistorResistance({ r0Ohm: o.r0Ohm, t0C: o.t0C, betaK: o.betaK, tC: tempC }).resistanceOhm;
      return divider({ supplyV: o.supplyV, sensorOhm: r, fixedOhm: o.fixedOhm }).outputV;
    };
    var low = at(t - step), high = at(t + step);
    return {
      tC: t,
      voltsPerDegree: (high - low) / (2 * step),
      outputAt: at(t)
    };
  }

  function table(opts) {
    var o = opts || {};
    var from = num(o.fromC === undefined ? 0 : o.fromC, 'من درجة');
    var to = num(o.toC === undefined ? 100 : o.toC, 'إلى درجة');
    var step = positive(o.stepC === undefined ? 10 : o.stepC, 'الخطوة');
    if (to <= from) throw new Error('نهاية الجدول لازم تكون أعلى من بدايته');
    if ((to - from) / step > 40) throw new Error('الجدول طويل جداً، كبّر الخطوة');
    var rows = [], t, r, v;
    for (t = from; t <= to + 1e-9; t += step) {
      r = thermistorResistance({ r0Ohm: o.r0Ohm, t0C: o.t0C, betaK: o.betaK, tC: t }).resistanceOhm;
      v = divider({ supplyV: o.supplyV, sensorOhm: r, fixedOhm: o.fixedOhm }).outputV;
      rows.push({ tC: t, resistanceOhm: r, outputV: v });
    }
    return rows;
  }

  var api = {
    KELVIN: KELVIN,
    thermistorResistance: thermistorResistance,
    thermistorTemperature: thermistorTemperature,
    ldrGamma: ldrGamma,
    ldrResistance: ldrResistance,
    divider: divider,
    sensitivity: sensitivity,
    table: table
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Sensors = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);