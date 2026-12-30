# Simulation

## Terrain-Generator

https://github.com/Merlin2LmmL/mars-terrain-generator, Version 0.6.0, GPL-2.0, Web-Version https://merlin2lmml.github.io/mars-terrain-generator/

- Maßstab 1:5, Export für Gazebo mit Wahrheitskarte
- Formen ab 4 m aus Höhenmodellen (HiRISE, MOLA/HRSC), kleinere Formen nach veröffentlichten Messungen
- Werte, Begründungen und Quellen: `docs/oberflaeche.md`; Verfahren und Grenzen: `docs/method.md`
- Geprüft: Relief im Vergleich mit zurückgehaltenen HiRISE-Fenstern. Nicht geprüft: Formen unter 4 m gegen Höhendaten eines Ortes.

Für jede Messreihe festhalten: Version oder Commit, Seeds, geänderte Einstellungen, exportierte Ordner.

## Gazebo und SLAM

- Gazebo Harmonic, ROS 2 Jazzy, RTAB-Map. Start: `ws && ros2 launch ~/mars.launch.py`
- Braucht das Paket luemmelbot_sim (Repo privat)
- Ein Probelauf: Radodometrie allein etwa 10° Richtungsfehler beim Drehen, mit Gyro 0,1° und 1,4 cm RMS auf 6 m. Einzelner Lauf, nicht als Ergebnis zitieren.

## Grenzen (in der Arbeit nennen)

Räder sinken nicht ein, keine Steine unter 10 cm (Marsmaßstab), kein Staub, Sensorrauschen nicht mitskaliert. Geeignet zum Vergleich von Verfahren, nicht zur Vorhersage von Erfolgsquoten auf dem Mars.
