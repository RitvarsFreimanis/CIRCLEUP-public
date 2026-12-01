# Setup and operation

[SmartBin guide](README.md)

## Identify the device first

Read the model/serial label and determine the firmware version. The SB1100 file
specifies v11, 5 V DC / 1 A and a 20-minute reporting interval. Its detailed user
manual is referenced but was not supplied. The following local web-interface
procedure is documented for the **older second prototype**; confirm it on a v11
unit before presenting it as that unit's user manual.

## Older second prototype: first setup

1. Put the empty bin on a stable, level surface, with its normal container and
   liner arrangement in place. Turn on the intended 2.4 GHz Wi-Fi network before
   starting the unit; the older guide describes a network scan at startup.
2. Connect power. The guide suggests allowing approximately 5–10 seconds for setup.
3. Join the unit's setup Wi-Fi, historically named `ESP32AP`, using the setup
   credential issued for that unit. On a new build, use a unique setup password
   rather than distributing a shared firmware default.
4. Open `http://192.168.4.1` in a browser while connected to that network. A phone
   may warn that this local network has no internet access.
5. Calibrate if required, then choose the home Wi-Fi and enter its credentials
   locally. Do not publish those credentials in screenshots, logs or source files.
6. Confirm the interface reports that the device has started. Return the phone
   to its normal network and check that cloud records arrive for the correct bin.

The local setup page described in the older firmware uses HTTP. Keep setup local;
do not expose that interface through router port forwarding. Its access-point name
and address are historical defaults, not credentials or guarantees for every unit.

## Tare and calibration

The older interface labels the actions as follows:

1. Select **Recalibrate Scales** if the unit was already configured.
2. Empty the bin and allow it to settle in its operating position.
3. Press **Set Tare**, then wait for **Tare complete**.
4. Press **Calibrate** and place a known mass in/on the supported bin.
5. Enter that mass in whole **grams**: for example, a 1 kg reference is `1000`.
6. Press **Set Calibration value**, wait for completion and press **Done**.
7. Remove the mass and check the return to zero. Repeat a known-mass measurement.
8. Reconnect/start Wi-Fi reporting. In the older firmware, calibration stops
   readings and disables automatic reconnect until the user reconnects manually.

Tare establishes the empty-bin baseline. Changing the supported container, moving
the assembly or modifying its mounts can change that baseline. Recheck calibration
rather than compensating by changing the measurement units in the app.

## Normal operation and interruptions

| Situation | Expected behaviour or action |
| --- | --- |
| SB1100 scheduled measurement | The technical file specifies reporting every 20 minutes and an on-demand button action. Confirm actual timing on the installed firmware. |
| Older scheduled measurement | The older firmware sleeps between 30-minute cycles. Restarting changes the cycle's timing. |
| Older setup/wake button | Opens setup mode; the guide describes automatic return after one minute if no client connects. This is different from promising an immediate measurement. |
| Power interruption | The older guide describes reuse of saved calibration and Wi-Fi settings when automatic reconnect remains enabled. Verify that new measurements actually resume. |
| Deliberate Disconnect / Forget Wi-Fi | The older interface stops reporting; Forget also removes stored Wi-Fi credentials. Reconnect/configure explicitly. |
| Emptying the bin | Produces a weight decrease. The chart aggregation ignores negative changes; it is not an emptying-event detector. |

Do not assume offline readings are buffered and backfilled: that behaviour has not
been established from the supplied v11 materials.

Use the reset instructions for the exact board/firmware. A full reset on the older
prototype erases calibration and Wi-Fi settings. Do not experiment with unverified
button wiring or use a reset as the first response to an app chart problem.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No setup network | Power, firmware mode and the correct wake/setup procedure for the unit. |
| Cannot open the local page | Connection to the bin's Wi-Fi and the address entered in the browser, rather than a web search. |
| Local scale works but no cloud record | Wi-Fi, clock synchronization, device certificate status, MQTT policy/topic, and ingestion errors. Keep private keys out of support logs. |
| Cloud record exists but app is empty | Matching `binID` and registry ID, household assignment, region/table/index configuration, read authorization and chart date range. |
| Chart does not change immediately | The metrics query has a five-minute stale time and no continuous polling in the reviewed hook. Refresh/refetch after the reporting interval. |
| Unstable or implausible weights | Load path, contact with surrounding objects, cables, sensor wiring, calibration and moisture. Reject invalid readings rather than treating them as real waste. |
| Reading appears 1,000 times too large/small | Raw telemetry and `lastEntry` use grams; grouped metrics use kilograms. Check which interface is being inspected. |

For routine cleaning, disconnect power and keep moisture out of the electronics.
Use the actual unit manufacturer's instructions where available; the supplied
technical file references a separate manual rather than providing a complete
cleaning procedure.
