# Roboter: LümmelBot

![LümmelBot, CAD-Modell der Variante W-Seminar](roboter.jpg)

Konstruktion, Stückliste und CAD-Daten: https://github.com/DBG-Robots/LuemmelBot (Stand 27.12.2026). Werte aus dem CAD sind gerechnet, nicht gemessen.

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

## Eigener Anteil

| Eigen | Fremd |
|---|---|
| Chassis, Elektronik, Software, Simulation | Motoren und Motorelektronik (EduArt) |
| Zusammenbau, gemeinsam mit Boris | Treiber, Fork von [edu_drive_ros2](https://github.com/EduArt-Robotik/edu_drive_ros2) (BSD-3-Clause) |
| | Räder, LiDAR, Kameras und weitere Kaufteile |
