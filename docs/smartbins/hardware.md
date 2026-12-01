# Hardware and assembly

[SmartBin guide](README.md) · [Reproduction status](reproduction-status.md)

## Measurement principle

The bin rests on a load-sensing structure. Load cells produce a small electrical
signal; an analogue-to-digital converter makes it readable by the ESP32. Firmware
uses a tare offset and calibration factor to convert the signal into weight.

Stable mechanical support matters: the load must pass through the sensors rather
than an unintended contact with a cabinet, floor or cable. A device category in the
app labels the bin; the scale does not identify food, textiles or other materials.

## Components

This is a functional bill of materials, not a purchasing list with verified part
numbers, tolerances or load ratings.

| Component | Purpose and available evidence |
| --- | --- |
| Waste bin and support | SB1100 uses a modified commercial IKEA enclosure. The older prototype specifies a HÅLLBAR pull-out frame with one 22 L bin or two 10 L bins. |
| Load cells and mounts | Convert the supported load to an electrical signal. The older design uses four cells connected as a full bridge. Exact later-production sensor parts and ratings require confirmation. |
| Load-cell ADC | The older design uses HX711, channel A, gain 128. The SB1100 schematic overview also labels a load-cell subsheet, but the complete native design and subsheets are needed to verify the circuit. |
| ESP32 controller | Reads the ADC, stores settings and communicates over 2.4 GHz Wi-Fi. SB1100 uses a custom PCBA with an ESP32 WROOM module. |
| Power supply and cable | SB1100 label specifies 5 V DC, 1 A. Use a suitable enclosed supply and the correct connector/polarity for the actual board. |
| Buttons, indicators and wiring | Setup/wake/reset functions depend on the board and firmware revision. |
| Electronics enclosure | Protects the board and connections, mechanically secured to the base. |
| Mechanical parts and fasteners | The SB1100 assembly description includes 3D-printed and CNC-machined parts. Drawings and dimensions were not supplied. |
| Calibration mass | A verified known mass within the rated capacity of the completed assembly. |

Do not infer a maximum weighing capacity or accuracy from the bin's volume.
Select and validate the load cells, mounts and structure as one assembly.

## Assembly workflow

1. **Freeze the revision.** Obtain the matching PCB design, sensor specification,
   mechanical files, wiring map and firmware. Do not mix the older pin assignment
   with the later board by assumption.
2. **Prepare the support.** Modify or fabricate the base and sensor mounts from
   approved drawings. Ensure that the loaded bin is stable and the sensors carry
   the intended load without binding.
3. **Fit the electronics compartment.** Mount the PCBA and protect it from waste,
   moisture and mechanical strain. Provide cable strain relief and avoid pinching
   wires when closing the enclosure.
4. **Wire the low-voltage circuit.** With power disconnected, check supply polarity,
   ground, sensor excitation/signals and the board-specific ADC/button connections.
   Verify the full schematic before applying power.
5. **Program and provision.** Use firmware for that board and independent device
   credentials. The later technical file describes USB updates; the exact v11
   build and flashing procedure still need to be supplied.
6. **Calibrate the assembled unit.** Tare the empty bin in its intended configuration
   and calibrate with a known mass. Check repeatability, off-centre loading and
   return to zero.
7. **Verify the complete path.** Confirm a known weight in the firmware, raw cloud
   record and application. Record the device ID, hardware revision, firmware
   version, calibration and checks without publishing household assignments.

## Historical wiring reference

For the older document's `Scale.h` only:

| Connection | Documented older design |
| --- | --- |
| HX711 supply | ESP32 3.3 V and common ground |
| Bridge excitation | HX711 E+ and E− |
| Bridge signal | HX711 A+ and A− |
| HX711 DOUT | ESP32 GPIO16 |
| HX711 SCK | ESP32 GPIO4 |

These are not a universal SB1100 pinout. The later overview schematic shows a
different signal mapping; use its complete design and matching firmware.

The older button prose describes a connection involving 5 V and a GPIO. Do not use
that sentence as a wiring instruction. ESP32 GPIO signals must respect the chip's
3.3 V-domain limits; a board's 5 V power input does not make its GPIO 5 V tolerant.
Confirm the button circuit, pull resistors and any protection/level shifting against
the actual schematic and the [Espressif datasheet](https://documentation.espressif.com/esp32_datasheet_en.pdf).

## Handling and validation

The technical file describes indoor household use, no battery, and exclusion of
hazardous or industrial waste. Keep liquids away from electronics; do not immerse
the assembly. Its risk table states splash-protection targets, not a verified IP
rating for arbitrary replicas.

The technical file reports prototype testing and references further conformity
records. Those referenced records are not all present in the supplied materials.
New builds need their own electrical, mechanical, radio and environmental
validation; this guide does not certify them.
