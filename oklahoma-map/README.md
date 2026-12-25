# Oklahoma public safety radio map

https://megahertzok.github.io/apx-codeplug-studio/oklahoma-map/

An interactive map of Oklahoma police, sheriff, fire, EMS and state departments, the repeaters and base stations licensed to them, estimated range, licensed operating area, and which signal types each license allows (analog FM, P25, DMR, NXDN).

## Sources
- FCC Universal Licensing System, private land mobile weekly file, December 20, 2026 (public domain)
- USGS National Structures Dataset and USGS National Map tiles (public domain)
- U.S. Census Bureau county boundaries (public domain)
- Leaflet 1.9.4 (BSD 2-Clause, see `LICENSE-leaflet.txt`)

## Limits
- Signal type comes from FCC emission designators. It shows what a license allows, not what is on the air.
- Estimated range is a Hata / ITU-R P.529 calculation from licensed power, antenna height and frequency. It ignores terrain.
- Departments are matched to licenses by name, so some matches can be wrong.
- Highway Patrol troops are marked at their town, not their building.
