# Vortrag zum W-Seminarthema

Dauer: 15 Minuten (Vorgabe 10 bis 20 Minuten), mit PowerPoint.

Roter Faden: Der Mars-Rover muss allein fahren, dabei verschätzt er sich. Untersucht wird, ob er besser fährt, wenn er das merkt.

## Folien

| Folie | Inhalt | Veranschaulichung | Zeit |
|---|---|---|---|
| 1 | Titel und Thema | Roboter auf erzeugtem Marsgelände | 0:30 |
| 2 | Warum allein fahren? Signallaufzeit 3 bis 22 min | [Animation 1](animationen/erde-mars/erde-mars.mp4): Laufzeit Erde und Mars | 1:30 |
| 3 | SLAM: Karte bauen und sich darin finden | LiDAR-Punktwolke | 1:30 |
| 4 | Kleine Fehler summieren sich | [Animation 2](animationen/unsicherheit/unsicherheit.mp4), Schlussbild: Abweichung nach 10 m | 1:30 |
| 5 | Unsicherheit messen (Kalman-Filter) | Animation 2: Ellipse wächst beim Fahren, schrumpft beim Messen | 2:00 |
| 6 | Idee und Forschungsfrage | Ablaufbild: unsicher, langsamer, neu scannen | 1:00 |
| 7 | Mein Roboter | Fotos, CAD, Fahrvideo | 1:30 |
| 8 | Mein Terrain-Generator | Bildschirmaufnahme: Ort wählen, Gelände, Fahrt in Gazebo | 1:30 |
| 9 | Versuchsaufbau und Auswertung | Skizze: mit und ohne Regelung, Testfeld, RTK (geplant) | 1:30 |
| 10 | Gliederung der Arbeit | Liste | 1:00 |
| 11 | Zeitplan und offene Punkte | Zeitstrahl | 1:00 |
| 12 | Quellen | wichtigste Quellen, vollständige Liste im Handout | 0:30 |

## Gliederung der Arbeit

1. Einleitung: autonome Navigation auf dem Mars, Forschungsfrage
2. Grundlagen: SLAM, Kalman-Filter, Scan-Matching, Unsicherheitsmaße
3. Robotersystem: Hardware und Software
4. Regelung des Fahrverhaltens nach der Unsicherheit
5. Versuche in Simulation und Testgelände
6. Auswertung und Diskussion
7. Fazit und Ausblick

## Handout

- PowerPoint-Datei
- Gliederung der Arbeit (oben)
- Linkliste: [quellen.md](../quellen.md)
- Zum Ausprobieren: [LiDAR-Sim](https://dbg-robotik.gym-oberasbach.de/ausprobieren/demo/?id=lidar-sim), SLAM im Browser

## Beim Vortrag

- Videos vorher aufnehmen und einbetten, nichts live vorführen.
- Nur Funktionierendes als vorhanden zeigen, Geplantes als geplant kennzeichnen.
- Höchstens eine Formel, auf Folie 5.
