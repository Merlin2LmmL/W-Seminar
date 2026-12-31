# Unsicherheitsgesteuerte Navigation eines Mars-Rovers mittels LiDAR-SLAM

W-Seminar Physik, Merlin Ortner, Dietrich-Bonhoeffer-Gymnasium Oberasbach, Abgabe November 2027

Ein Funksignal zum Mars braucht 3 bis 22 Minuten, ein Rover muss dort also selbst fahren. Seine Position kann er nur schätzen, und mit jedem Meter wird die Schätzung unsicherer. Die Arbeit untersucht, ob ein Rover genauer navigiert, wenn er sein Fahrverhalten an dieser Unsicherheit ausrichtet: langsamer fährt, zusätzlich misst oder ausweicht.

[![Fahrt über echtes Marsgelände](Vortrag/animationen/marsgelaende/vorschau.jpg)](Vortrag/animationen/marsgelaende/marsgelaende.mp4)

## Inhalt

| Ordner | Inhalt |
|---|---|
| [Thema](Thema/README.md) | Forschungsfrage, Vorgehen, geplante Versuche, Gliederung, Zeitplan |
| [Grundlagen](Grundlagen/README.md) | SLAM, Kalman-Filter, ICP und Unsicherheitsmaße mit allen Gleichungen |
| [Roboter](Roboter/README.md) | LümmelBot: technische Daten, eigener Anteil |
| [Simulation](Simulation/README.md) | Marsgelände aus Höhendaten, Gazebo, Grenzen |
| [Vortrag](Vortrag/README.md) | Themenvorstellung und drei Animationen mit Rechnung |
| [Quellen](Quellen/README.md) | Literatur, Daten, Software |

## Stand Januar 2027

| Teil | Stand |
|---|---|
| Terrain-Generator | Version 0.6.0 veröffentlicht, Relief mit HiRISE-Daten verglichen |
| Roboter | Konstruktion veröffentlicht, Variante mit LiDAR für diese Arbeit im CAD |
| Simulation | Rover fährt in Gazebo auf erzeugtem Gelände, erster Probelauf mit SLAM |
| Animationen | Signallaufzeit, Unsicherheit, Fahrt über Marsgelände |
| Kalman-Filter und Regelung auf dem Roboter | geplant |
| Versuche und Auswertung | geplant |

## Zugehörige Projekte

| Projekt | |
|---|---|
| [Mars Terrain Generator](https://github.com/Merlin2LmmL/mars-terrain-generator) | Marsgelände für Simulationen, [im Browser](https://merlin2lmml.github.io/mars-terrain-generator/) |
| [LuemmelBot](https://github.com/DBG-Robots/LuemmelBot) | Konstruktion, Elektronik und Stückliste des Roboters |
| [LuemmelBot-Software](https://github.com/DBG-Robots/LuemmelBot-Software) | ROS-2-Software des Roboters |
| [LiDAR-Sim](https://dbg-robotik.gym-oberasbach.de/ausprobieren/demo/?id=lidar-sim) | SLAM im Browser ausprobieren |
