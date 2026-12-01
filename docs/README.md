# CIRCLEUP documentation

CIRCLEUP combines behaviour-change challenges, habit tracking, learning resources,
self-reported life-cycle assessment (LCA) savings and household SmartBin measurements.

- [System architecture](architecture.md): application components and the relationship between challenges, habits, LCA and SmartBins.
- [SmartBin guide](smartbins/README.md): hardware revisions and where to start.
- [Hardware and assembly](smartbins/hardware.md): construction approach, components and validation.
- [Setup and operation](smartbins/operation.md): calibration, networking and everyday use.
- [Cloud and application integration](smartbins/cloud-integration.md): telemetry format, AWS resources and charts.
- [Reproduction status](smartbins/reproduction-status.md): available evidence and the files still needed for a repeatable build.
- [Sources](smartbins/sources.md): project documents, code references and manufacturer documentation.

For an independent application installation, first read
[Service configuration](../PUBLIC-SERVICE-CONFIG.md) and the [project README](../README.md).
The SmartBin telemetry infrastructure requires additional setup.

These pages describe the supplied project documentation and repository source as
reviewed on 1 December 2026. They do not establish the configuration of a running
AWS account. Hardware procedures are explicitly labelled by revision.

To make this guide easy to find, add this line to the repository's root README:

```markdown
See the [system architecture and SmartBin documentation](docs/README.md).
```
