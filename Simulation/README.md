# Simulation

## Terrain-Generator

![Marsgelände aus dem Terrain-Generator](https://raw.githubusercontent.com/Merlin2LmmL/mars-terrain-generator/main/docs/images/landscape.jpg)

https://github.com/Merlin2LmmL/mars-terrain-generator, Version 0.6.0, GPL-2.0, Web-Version https://merlin2lmml.github.io/mars-terrain-generator/

- Maßstab 1:5, Export für Gazebo mit Wahrheitskarte
- Formen ab 4 m aus Höhenmodellen (HiRISE, MOLA/HRSC), kleinere Formen nach veröffentlichten Messungen
- Werte, Begründungen und Quellen: [oberflaeche.md](https://github.com/Merlin2LmmL/mars-terrain-generator/blob/main/docs/oberflaeche.md), Verfahren und Grenzen: [method.md](https://github.com/Merlin2LmmL/mars-terrain-generator/blob/main/docs/method.md)
- Geprüft: Relief im Vergleich mit zurückgehaltenen HiRISE-Fenstern. Nicht geprüft: Formen unter 4 m gegen Höhendaten eines Ortes.

Zu jeder Messreihe werden Version, Seeds und geänderte Einstellungen festgehalten, damit sich das Gelände genau wieder erzeugen lässt.

## Gazebo und SLAM

- Gazebo Harmonic, ROS 2 Jazzy, RTAB-Map, Modell des LümmelBot aus dem CAD
- Erster Probelauf: Radodometrie allein etwa 10° Richtungsfehler beim Drehen, mit Drehratensensor 0,1° und 1,4 cm RMS auf 6 m. Ein einzelner Lauf, noch kein Ergebnis.

## Grenzen

Räder sinken nicht ein, keine Steine unter 10 cm (Marsmaßstab), kein Staub, Sensorrauschen nicht mitskaliert. Geeignet zum Vergleich von Verfahren, nicht zur Vorhersage von Erfolgsquoten auf dem Mars.
