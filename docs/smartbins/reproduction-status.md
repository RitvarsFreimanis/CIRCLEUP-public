# Reproduction status and release checklist

[SmartBin guide](README.md)

The public app source and these pages explain how the pieces connect. They do not
yet provide every artefact needed to manufacture and program an SB1100 v11 unit.

## Available and missing material

| Area | Available for this documentation review | Needed for a repeatable release |
| --- | --- | --- |
| App integration | Registry, metrics and cleanup source, schema and frontend hooks | Independent configuration and authorization validation |
| Later hardware | SB1100 technical file, overview schematic/PCB illustrations and assembly description | Native schematic with subsheets, PCB files, Gerbers, verified BoM and component ratings |
| Mechanical assembly | Description of modified enclosure, 3D printing and CNC parts | CAD/STEP/STL files, dimensions, tolerances, fastener list and sensor mounting drawings |
| Later firmware | v11 label and functional description | Matching full source, dependencies/versions, board settings, flashing instructions and release checksum |
| Historical firmware | Older Arduino-style listing inside the second-prototype document | Reviewed standalone release, licence/third-party notices and corrections before reuse |
| Device setup | Detailed older interface/calibration description | Confirmed v11 user manual, button behaviour, status indicators and reset procedure |
| Cloud ingestion | Intended MQTT/TLS path and application-side table contract | IoT provisioning, policies, ingestion configuration, monitoring and reproducible infrastructure definitions |
| Measurement performance | Calibration concept and high-level functional checks | Rated capacity, accuracy/repeatability limits, acceptance tests and calibration records |
| Compliance evidence | Technical file reports testing and references additional records | Complete applicable reports/declarations and assessment for the actual build being distributed |

The original PDF/DOCX are reference inputs, not included in this documentation pack.
Confirm the right to redistribute any later-added source documents, photographs,
CAD files, firmware and third-party material. The application's MIT licence does
not automatically assign licences to those separate assets.

## Revision differences to resolve

- **Reporting:** SB1100 specifies 20 minutes; the older code specifies 30 minutes.
- **Pin mapping:** the older `Scale.h` uses GPIO16/4; the later schematic overview
  shows a different mapping. Neither should be silently applied to the other board.
- **Buttons:** the later file describes on-demand reporting; the older manual
  describes entering setup mode. Confirm each function on installed v11 firmware.
- **Sensor redesign:** the older document proposes future sensor/ADC changes.
  A proposal is not evidence that the later production assembly adopted them.

## Older listing: issues requiring review before reuse

The listing substitutes a random weight when a reading is invalid. Remove that
fallback and distinguish sensor failure from valid measurements. Verify calibration,
units, clock/UTC handling, unique sample IDs, reconnect behaviour and delivery errors
before collecting research data.

The older button description also needs electrical review: do not connect 5 V
directly to an ESP32 GPIO. Replace shared setup credentials with per-unit
provisioning. Keep all private credentials out of source control and distributable
firmware examples. These findings concern the supplied older listing; they are not
a claim that v11 contains the same implementation.

## Suggested acceptance record

For each board/firmware combination, record:

1. Revision, firmware release, BoM revision and inspection result.
2. Tare, known-mass calibration, repeatability, off-centre loading and maximum-load checks against defined limits.
3. Cold start, power loss, Wi-Fi loss/recovery, setup and reset behaviour.
4. Known-mass transmission, units, timestamps and correct device/household mapping.
5. Rejected invalid samples, duplicate retries and unauthorised device/read requests.
6. Matching cloud/application results and intended retention/deletion behaviour.

Keep private device credentials and participant mappings in controlled operational
records. Publish reproducible procedures and anonymised results separately.
