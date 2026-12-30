# Roboter: LümmelBot

Quelle: https://github.com/DBG-Robots/LuemmelBot (Stand 27.12.2026). Werte aus CAD oder Rechnung sind nicht gemessen.

| Eigenschaft | Wert |
|---|---|
| Maße (CAD, Arm eingeklappt) | 286 × 412 × 263 mm, Bodenfreiheit 14,5 mm |
| Masse (CAD-Schätzung) | etwa 6 kg |
| Antrieb | 6 × Faulhaber 2232U024SR mit Getriebe 22GPT, Skid-Steering |
| Räder | 112 × 43 mm |
| Fahrwerk | Doppelquerlenker je Rad, 2 Öldämpfer 70 mm, Federweg am Dämpfer 20 mm, Übersetzung etwa 0,4 |
| Federkraft nahe Block | 15 bis 17 N je Dämpfer (grob gemessen) |
| Arm | 5 Achsen und Parallelgreifer, Feetech STS3215 |
| Rechner | Raspberry Pi 5, EduArt Kinematics Kit, ROS 2 |
| Sensoren | Livox Mid-360S (−7° bis +52°), 4 × TMF8829, 2 USB-Kameras |
| LiDAR Wettbewerb | 10° nach vorn geneigt |
| LiDAR W-Seminar | kopfüber, 30 cm über dem Boden (Sichtfeld −52° bis +7°), laut Livox-Support zulässig |

## Eigener Anteil (vor der Abgabe prüfen)

- Selbst: Chassis, Elektronik, Software, Simulation
- Zusammenbau mit Boris
- Fremd: Motoren und Elektronik von EduArt, Treiber als Fork von EduArt-Robotik/edu_drive_ros2 (BSD-3-Clause), Räder und Kaufteile
- Die Repo-Beschreibung nennt den Robotik-Kurs als Erbauer. In der Arbeit ausdrücklich schreiben, was davon von dir ist.

## Abweichungen zum Themenkonzept

| Konzept | Stand Repo | Zu tun |
|---|---|---|
| Mid-360 | Mid-360S | Bezeichnung und technische Daten anpassen |
| LiDAR 25° geneigt | 10° (Wettbewerb), kopfüber (W-Seminar) | Blindbereich neu beschreiben |
| Montagehöhe mindestens 0,5 m | 30 cm, vom Support bestätigt | Antwort des Supports mit Datum aufheben |
| Federübersetzung 0,29 in Generator und Simulation (132 N/m je Rad) | etwa 0,4 laut Repo, damit grob 250 N/m | am Roboter nachmessen, Simulation anpassen |
| Höchste Stufe 7 cm, Neigung 20° (Werte von Mars-Rovern) | Bodenfreiheit 14,5 mm | am Roboter messen und in der Simulation eintragen |
