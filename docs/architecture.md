# System architecture

[Documentation index](README.md)

CIRCLEUP has two connected areas: a web application for household participation and
a SmartBin measurement system. The application stores challenge and habit activity;
SmartBins supply a separate time series of measured waste weight.

## Web application

The frontend uses React, TypeScript and Vite. TanStack Router handles navigation,
TanStack Query manages server-state queries, and i18next supplies the English,
Latvian, German and Norwegian interfaces. AWS Amplify Gen 2 defines application
backend resources. Firebase supports browser messaging and analytics.

```mermaid
flowchart TD
  Web["React web application"] -->|"Sign-in"| Auth["Amazon Cognito"]
  Web -->|"Authenticated data operations"| API["Amplify Data / AppSync"]
  Web -->|"File access with AWS credentials"| Files["Amazon S3"]
  Web --> Push["Firebase messaging and analytics"]
  API --> Models["Application models in DynamoDB"]
  API --> Functions["Lambda business logic"]
  Functions --> Models
  Functions --> Services["External services and telemetry storage"]
```

This is a component diagram, not a complete list of deployment resources or access
rules. See [amplify/backend.ts](../amplify/backend.ts),
[the data schema](../amplify/data/resource.ts) and
[the frontend entry point](../src/main.tsx).

| Area | Responsibility |
| --- | --- |
| Accounts and households | Cognito sign-in, application profiles, household membership and administration. |
| Challenge engine | Challenge nodes, stage progression, tasks, quizzes, habit selection and completion state. |
| Habit tracker | A history of individual habit check-ins, with occurrence times and optional savings reports. |
| LCA | Product/material entries and estimated environmental savings associated with an activity. |
| Learning resources | Articles, interactive learning environments and domain filters. |
| SmartBins | Household device registry and charts calculated from weight measurements. |
| Administration and exports | Content management, participant administration and structured data downloads. |

## Challenge, habit and LCA records

Ordinary task answers remain in the challenge's task/request context. A habit
check-in is a separate occurrence: it has its own date/time and savings report.
Challenges can associate their behaviour-completion slots with those occurrences.

```mermaid
flowchart TD
  Challenge["Participant's challenge"] --> Regular["Ordinary task LCA context"]
  Challenge --> Slots["Behaviour completion slots"]
  Slots -->|"Reference check-in IDs"| CheckIn["HabitCheckIn occurrences"]
  Tracker["Habit tracker"] --> CheckIn
  CheckIn --> Savings["Savings report for each occurrence"]
```

The schema includes `UserChallengeData.habitSlots`, `HabitCheckIn.savingsEntries`
and `HabitSavingsLink`. The occurrence's savings should remain canonical when it
is displayed or edited through a challenge. Sharing a check-in across challenges
must not turn it into additional physical savings events. Global totals and
exports must deduplicate shared occurrences rather than add overlapping challenge
totals. This describes the data model and required counting semantics; it is not
an independent audit of every total or exported workbook.

See the [data schema](../amplify/data/resource.ts),
[habit savings logic](../amplify/shared/habit-savings.ts) and
[tutorial check-in linking](../amplify/shared/select-tutorial-check-in.ts).

## SmartBin integration

The sensor system measures weight. A participant registers a device against a
household; the application looks up that device's measurements and calculates chart
buckets. Device authentication is separate from participant authentication.

```mermaid
flowchart TD
  Load["Load sensors and ADC"] --> MCU["ESP32 firmware"]
  MCU -->|"Wi-Fi; MQTT over TLS"| IoT["AWS IoT Core"]
  IoT -.->|"External ingestion configuration"| Raw["Measurement DynamoDB table"]
  API["Application metrics Lambda"] -->|"Query by binID and time"| Raw
  Web["SmartBin charts"] -->|"Amplify Data request"| API
  Registry["Household SmartBin registry"] -->|"Matching device ID"| Web
```

The project documents describe device-to-cloud reporting, and the repository
contains the registry and measurement-reading functions. The dashed connection
requires external IoT ingestion infrastructure whose deployed configuration was
not supplied. An IoT rule or validation service can implement it; see
[cloud integration](smartbins/cloud-integration.md).

The `SmartBin` application model stores metadata such as name, category and
household. Raw measurements are in a different, externally provisioned table.
Creating a registry record neither creates that table nor provisions a device
certificate.

SmartBin weight and LCA savings are different datasets. The reviewed integration
does not automatically translate a weight change into avoided CO₂, a completed
habit, or an LCA answer. Doing so would require an explicit attribution and
calculation method.

## Independent deployments

The public source must be configured for the adopter's own AWS and Firebase
resources. In particular, `referenceAuth` references Cognito resources; it does not
create a fresh user pool automatically. The telemetry handlers currently select
`eu-central-1` explicitly, so changing only the application's deployment region is
insufficient to move the measurement integration.

Read [service configuration](../PUBLIC-SERVICE-CONFIG.md), replace placeholders,
and review the regions, IAM permissions and external dependencies together.
Documentation publication does not deploy resources or connect a new installation
to the original project's cloud services.

Authorization needs review before an independent deployment. The metrics handler
must verify access to the requested household device; registry checks alone do not
protect every read path. Also review the repository's storage access, progress
update rules and notification permissions. Secret removal is separate from access
control validation.
