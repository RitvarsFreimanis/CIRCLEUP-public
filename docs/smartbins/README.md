# CIRCLEUP SmartBins

[Documentation index](../README.md) · [System architecture](../architecture.md)

A SmartBin adds load sensing and Wi-Fi reporting to a household waste bin. Its
microcontroller reads the scale, applies calibration and sends measurements to a
cloud service. The CIRCLEUP application associates the device with a household and
shows weight-based charts.

The documentation covers two revisions. The SB1100 technical file is the main
reference for the later prototype; the older second-prototype document supplies
more detailed historical setup instructions and a firmware listing. Those details
must not be assumed to describe firmware v11 exactly.

| Detail | SB1100 technical file | Older second prototype |
| --- | --- | --- |
| Hardware identity | Prototype v1.0; ESP32 WROOM and custom PCBA | Modified HÅLLBAR frame, four load cells, HX711 and ESP32 |
| Firmware | Labelled v11; full source not supplied | Arduino-style source listing in the document |
| Scheduled reporting | Every 20 minutes | Every 30 minutes, with deep sleep between cycles |
| User interaction | Button-triggered reporting; manual USB firmware updates | Local Wi-Fi setup page, calibration and network controls |
| Power | Product label specifies 5 V DC, 1 A; no battery | 5 V USB supply; no battery |
| Build evidence | Assembly description, schematic and PCB illustrations, generic component list | Wiring description, photographs and firmware listing |

## Where to start

- **Understand the system:** read [architecture](../architecture.md) and [cloud integration](cloud-integration.md).
- **Operate an existing unit:** identify its hardware/firmware, then read [setup and operation](operation.md).
- **Build a unit:** read [hardware](hardware.md) and the [reproduction checklist](reproduction-status.md) before ordering parts.
- **Connect an independent deployment:** provide your own device identities, AWS resources, policies and household registry records.

This is a construction overview and integration guide. The supplied materials do
not yet constitute a complete, verified manufacturing and firmware release. They
are sufficient to explain the approach, but not to reproduce SB1100 v11 from this
repository alone.

Examples use fictitious devices and measurements. Original participant data,
network passwords and device private keys are not included.
