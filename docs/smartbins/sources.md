# Sources and scope

[SmartBin guide](README.md)

Prepared from project-supplied documents and the CIRCLEUP public source snapshot,
reviewed on 1 December 2026. No physical unit was built or tested for this guide;
no live AWS account, installed firmware or laboratory record was independently
verified.

## Project documents

**S1 — TECHNICAL FILE: Smart Waste Bin Prototype**, version 1.0, dated
27 March 2026, Riga Technical University. Supplied as `TECHNICAL_FILE-2.pdf`.
The document identifies model SB1100 and a v11 firmware label.

- Sections 1–2: identity, intended use, components and 20-minute reporting.
- Section 3: mechanical/electrical design, schematic/PCB illustrations and generic BoM.
- Sections 5–7: risk assessment and reported verification/testing.
- Sections 8–11: firmware overview, USB updates, labels, power rating and assembly.
- Sections 12–13 refer to additional conformity/user documentation not supplied with the file.

**S2 — 2nd Prototype of SmartBin**, supplied as
`Smartin_2nd_prototype_documentation_v1(4).docx`.
Its revision relationship to SB1100 v11 is not fully established.

- Overview: HÅLLBAR frame, four load cells, HX711, ESP32, power and buttons.
- Manual of the Device: local setup interface, tare, calibration and Wi-Fi behaviour.
- Block Scheme of SmartBin Algorithm: 30-minute cycle and reconnect logic.
- SmartBin Code: historical Arduino-style listing, including `MAIN.ino`, `Scale.h`,
  `WiFiConfig.h` and message generation. It is not treated as the current v11 release.

These documents are identified for provenance; the originals, embedded photographs
and firmware listing are not redistributed in this pack. Verify publication rights
and remove operational/private information before adding originals separately.

## Repository evidence

| Source | Used to describe |
| --- | --- |
| [src/main.tsx](../../src/main.tsx) | Frontend initialization and service clients |
| [amplify/backend.ts](../../amplify/backend.ts) | Application resources, telemetry access and cleanup queue |
| [amplify/auth/resource.ts](../../amplify/auth/resource.ts) | Referenced Cognito resources |
| [amplify/data/resource.ts](../../amplify/data/resource.ts) | SmartBin metadata, custom operations, challenge and habit models |
| [manage-smartbins/handler.ts](../../amplify/functions/manage-smartbins/handler.ts) | Household registry operations and cleanup requests |
| [get-smartbin-metrics/handler.ts](../../amplify/functions/get-smartbin-metrics/handler.ts) | Raw-table query, time ranges, units and positive-delta aggregation |
| [cleanup-smartbin-data/handler.ts](../../amplify/functions/cleanup-smartbin-data/handler.ts) | Queued deletion of measurements |
| [src/hooks/useSmartbin.ts](../../src/hooks/useSmartbin.ts) | Registry mutations, metrics query and cache timing |
| [admin SmartBin page](../../src/routes/admin/smartbin/index.tsx) | Administrative device view and weekly data export |
| [habit-savings.ts](../../amplify/shared/habit-savings.ts) | Habit check-in savings handling |
| [select-tutorial-check-in.ts](../../amplify/shared/select-tutorial-check-in.ts) | Linking challenge behaviour completion to check-ins |
| [PUBLIC-SERVICE-CONFIG.md](../../PUBLIC-SERVICE-CONFIG.md) | Independent cloud/service configuration |

Repository links are relative to the public repository root. Code may evolve;
recheck these pages when payloads, aggregation or firmware change.

## Primary technical references

- [Espressif ESP32 datasheet](https://documentation.espressif.com/esp32_datasheet_en.pdf): electrical limits; use the exact module/board documentation as well.
- [Espressif ESP32 hardware design guidance](https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/schematic-checklist.html): schematic review.
- [AWS IoT protocols](https://docs.aws.amazon.com/iot/latest/developerguide/protocols.html): MQTT/TLS ports and authentication options.
- [AWS IoT security practices](https://docs.aws.amazon.com/iot/latest/developerguide/security-best-practices.html): identities, policies, certificate verification and clocks.
- [AWS IoT DynamoDBv2 rule action](https://docs.aws.amazon.com/iot/latest/developerguide/dynamodb-v2-rule-action.html): one possible ingestion mechanism for an independent deployment.

The proposed topic namespace, validation controls and release checklist are
recommendations for adopters. They are distinguished from functions observed in
the repository and from claims made in S1/S2.
