# Amer Karim — Thermistor and LDR Sensors

Two sensors from the electronics part of the course, and the circuit that turns each of them into a voltage: a
thermistor whose resistance falls as it warms, a light-dependent resistor whose resistance falls as the light
rises, and a potential divider built round either of them. Written for the Thanawiya physics course.

Live page: <https://amerkarimhm.github.io/Amer-Karim-Thermistor-and-LDR-Sensors/>

Repo: <https://github.com/amerkarimhm/Amer-Karim-Thermistor-and-LDR-Sensors>

Every number on the page comes from `lib.js`, the same file the test suite runs, so the page and the tests
cannot drift apart.

## What it does

- **The thermistor.** R = R₀ e^(B(1/T − 1/T₀)), with the temperatures in kelvin and B the material constant, so a
  resistance at any temperature, and the temperature back from a resistance the student measured. The tests run
  the two directions against each other from −10 to 100 degrees, which is where a wrong kelvin conversion shows up.
- **The LDR.** Two calibration points give the exponent γ in R = R₁ (E₁ / E)^γ, and any other light level follows.
  A decade of light for a decade of resistance is γ = 1; a hundredfold change over a decade is γ = 2.
- **The divider.** The sensor and a fixed resistor across a supply, with the output across the sensor: the output
  voltage, the current, and the sensor's share of the total resistance. Swapping the two resistors gives exactly the
  rest of the supply, which the suite checks.
- **The table and the sensitivity.** The output every ten degrees from 0 to 100, and how many volts the output moves
  per degree at the temperature of interest, worked out numerically from the model rather than from a memorised
  gradient.

## Why this is not a page about voltage dividers

The divider is one line of this page. What it is really about is the two sensor laws, the kelvin conversion they
need, and what the sensor does to a circuit. The circuits page on another account covers dividers as a topic in
their own right; the keyword search for this page found it and the scope was set to avoid repeating it.

## The relations, written down so the code can be checked against it

| Quantity | Relation |
| --- | --- |
| thermistor resistance | R = R₀ exp(B (1/T − 1/T₀)), T in kelvin |
| thermistor temperature | 1/T = 1/T₀ + ln(R/R₀) / B |
| LDR exponent | γ = ln(R₁/R₂) / ln(E₂/E₁) |
| LDR resistance | R = R₁ (E₁ / E)^γ |
| divider output | V = Vs R / (R + Rf) |
| sensitivity | dV/dT, worked out from the model at the point asked for |

## Tests

```bash
npm test
```

Eight groups, no dependencies:

1. the thermistor resistance against temperature, including the reference point and a cold thermistor
2. the temperature back from a measured resistance, and the reference point in reverse
3. the LDR exponent from two calibration points, including a steeper one
4. the LDR resistance at a light level
5. the divider, including equal resistors and the swap that gives the rest of the supply
6. the sensitivity and the table, with both falling as the temperature rises
7. the two directions agreeing across the whole range, and the LDR law passing through both calibration points
8. what the tool refuses, the library in a bare context with no module, and the page wired to the functions it
   calls and working its defaults on load

CI runs the suite on Node 18, 20 and 22, syntax-checks the library, and checks that the page still loads
`lib.js` and still calls the library.

## Two of my own mistakes the tests caught

The expected current in the divider was written a little off in the fifth figure, which the test caught rather than
the page. And the first draft of the suite had seven groups where the README promised eight; the missing one is now
the round trip across the whole temperature range, which is the check that would catch a kelvin slip.

## Files

- `lib.js` — the two sensor laws, the divider and the sensitivity. No DOM, usable from Node.
- `index.html` — the page. Arabic right to left, every value and unit inside one left-to-right span.
- `test/sensors.test.mjs` — the suite.

## Licence

MIT, Amer Karim, 2026.