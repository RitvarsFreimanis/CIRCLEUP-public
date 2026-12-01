# Cloud and application integration

[SmartBin guide](README.md) · [System architecture](../architecture.md)

## Two separate stores

| Store | Contents | Managed here? |
| --- | --- | --- |
| Application `SmartBin` model | Device ID, household association, name, category and timestamps | Defined in the Amplify data schema. Registry operations use `manageSmartbins`. |
| Measurement table | Individual readings: `id`, `binID`, `createdAt`, `Weight` | External table referenced by metrics and cleanup functions; creation and IoT ingestion are not defined by the reviewed backend. |

Use your own AWS account and resources. The public source uses
`YOUR_SMARTBIN_DATA_TABLE` as a placeholder. Update table references and IAM
resources in [backend.ts](../../amplify/backend.ts),
[the metrics handler](../../amplify/functions/get-smartbin-metrics/handler.ts) and
[the cleanup handler](../../amplify/functions/cleanup-smartbin-data/handler.ts).
Both handlers explicitly select `eu-central-1`; align this with your chosen table
region. See [service configuration](../../PUBLIC-SERVICE-CONFIG.md).

## Device-to-cloud transport

The supplied documents describe MQTT over TLS with device X.509 authentication.
The older firmware connects to an AWS IoT endpoint on port `8883`. This is a
supported [AWS IoT connection option](https://docs.aws.amazon.com/iot/latest/developerguide/protocols.html).
An independent installation needs its own endpoint, device credentials and policy.

For a new deployment, a topic such as
`smartbins/example-bin-001/measurements` is a possible naming convention, **not a
claim about the existing deployment**. Firmware and ingestion must agree on it.
The older listing's test topics are historical examples, not a fleet configuration.

Recommended provisioning controls, separate from the current source's guarantees:

- Give each device its own identity and private key, and restrict its allowed MQTT
  client ID and topics. Do not share one embedded private key across a fleet.
- Validate the server certificate and maintain a usable device clock.
- Bind the accepted `binID` to the authenticated device identity/topic; do not trust
  an arbitrary JSON identity field on its own.
- Keep device private keys, Wi-Fi credentials, provisioning exports and participant
  assignments outside the public repository. Prefer protected local provisioning
  over credentials compiled into publicly distributed source or binaries.
- Define certificate revocation, replacement and ownership-transfer procedures.

See [AWS IoT security guidance](https://docs.aws.amazon.com/iot/latest/developerguide/security-best-practices.html).

## Measurement contract

[measurement.json](examples/measurement.json) is a synthetic example:

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "binID": "example-bin-001",
  "createdAt": "2026-01-01T12:00:00.000Z",
  "Weight": 1250
}
```

| Field | Contract used by the integration |
| --- | --- |
| `id` | Unique string for the measurement. The cleanup worker deletes by this primary key. Use a real unique ID generator, not the fixed example ID. |
| `binID` | String matching the application's `SmartBin.id` exactly; case-sensitive. |
| `createdAt` | UTC ISO 8601 timestamp, consistently formatted for chronological string sorting. |
| `Weight` | Finite numeric weight in **grams**, relative to the calibrated tare; e.g. `1250` = 1.25 kg. |

The older firmware also emits `Date`, `updatedAt` and `__typename`. The reviewed
metrics function does not require these fields. The supplied v11 technical file
does not include its exact payload; verify actual firmware output against this
contract before connecting a unit.

Reject or quarantine invalid/out-of-range samples; never manufacture a weight
when acquisition fails. Preserve a stable measurement ID across a retry of the
same sample so retransmission does not create a new logical event. These are
integration requirements for a new ingestion path, not behaviour verified in v11.

## Required measurement table and ingestion

A compatible table needs:

| Setting | Required shape |
| --- | --- |
| Primary partition key | `id`, string; no table sort key expected by the cleanup worker |
| Global secondary index | Name exactly `binID-createdAt-index` |
| GSI partition key | `binID`, string |
| GSI sort key | `createdAt`, string |
| GSI projection | Must make `Weight` available, e.g. ALL projection or an appropriate INCLUDE projection |

One possible independent implementation uses AWS IoT Core Rules to write a
validated message into DynamoDB. The
[DynamoDBv2 rule action](https://docs.aws.amazon.com/iot/latest/developerguide/dynamodb-v2-rule-action.html)
requires a table-compatible payload and an IAM role allowed to write to the table.
A validation Lambda is another option when identity binding, range checks or
schema conversion need more logic. This guide supplies neither deployed rule
configuration nor an infrastructure template for that missing path.

Before enabling devices, test topic permissions, identity binding, unit conversion,
invalid samples, duplicate delivery, UTC timestamps, and error monitoring. Keep
participant/household data out of device messages where it is not required.

## Register a bin in CIRCLEUP

Device credentials and household registration are separate steps:

1. Provision and verify the device's cloud connection in your own infrastructure.
2. Create a SmartBin registry record for the intended household using the
   authorised application workflow.
3. Ensure its application `id` is the identifier emitted as telemetry `binID`.
   Creating a different generated ID does not automatically alias the device.
4. Check a known measurement in the raw table, then request the app's metrics.

The `manageSmartbins` handler checks the caller's household for registry operations.
A supplied device ID/QR code is an identifier, not proof of ownership; an independent
release should enforce a device-claiming process. The reviewed metrics handler
also needs its own household/device access check before production use.

## What the charts calculate

The current metrics handler processes readings in ascending timestamp order:

```text
current = max(0, Weight)
delta = max(0, current - previous)
previous = current
```

It starts `previous` at zero and sums positive deltas into calendar buckets,
dividing by 1,000 to return kilograms. Negative changes from emptying are ignored.
For readings `1000 → 1300 → 100 → 250` grams, the current calculation returns
`1000 + 300 + 0 + 150 = 1450` grams, or **1.45 kg**.

This estimates additions observed between samples. It is not simply the latest
contents weight, and it does not calculate avoided CO₂. It also has limitations:

- The first reading in a queried window is counted from zero, even if its contents
  were already present before that window. Totals can depend on the date range.
- Additions and emptying between scheduled samples can go unobserved.
- The normal metrics query does not paginate DynamoDB results; larger histories
  can be incomplete. An `all` request is not a completeness guarantee.
- Daily buckets use UTC date strings, while some weekly/monthly date handling uses
  JavaScript local-time methods. Verify intended reporting time zones.
- No accuracy or material classification can be inferred from these charts alone.

| `timeRange` | Current request/response behaviour |
| --- | --- |
| `daily` | Queries approximately the last 7 days and groups by day. |
| `weekly` | Queries approximately the last 56 days and groups by week. |
| `monthly` | Queries approximately the last 180 days and groups by month. |
| `all` | Queries from the handler's 2020 baseline and groups by week. |
| `lastEntry` | Returns the latest clamped reading in **grams**, unlike the kilogram aggregates. |

The [frontend hook](../../src/hooks/useSmartbin.ts) uses a five-minute stale time
for metrics and does not continuously poll. A new measurement therefore need not
appear immediately on an already-open chart.

## Retention and deletion

Registry deletion and measurement deletion are different operations. Registry
removal can retain history unless data deletion is requested. Cleanup requests
are queued through SQS and processed asynchronously by
[cleanup-smartbin-data](../../amplify/functions/cleanup-smartbin-data/handler.ts).
The worker queries the device's measurement index and deletes matching records.
Define retention and consent rules for an independent deployment; do not use a
production table to test cleanup.
