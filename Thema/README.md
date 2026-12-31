# Thema und Methode

## Forschungsfrage

Verringert ein Rover, der sein Fahrverhalten (Geschwindigkeit, zusätzlicher Scan, Ausweichen) an der Unsicherheit seiner Lokalisierung ausrichtet, die Abweichung zwischen geschätzter und tatsächlicher Trajektorie gegenüber festem Fahrverhalten, und wenn ja, um wie viel?

Verglichen wird dieselbe Hardware mit und ohne Regelung. Ohne Regelung wird die Entropie nur aufgezeichnet.

## Motivation

Die Signallaufzeit zwischen Erde und Mars beträgt je nach Stellung der Planeten etwa 3 bis 22 Minuten je Richtung. Echtzeit-Steuerung ist nicht möglich, die Detailnavigation muss der Rover selbst übernehmen.

## Methodik

- EKF: Fusion von LiDAR-Odometrie, IMU und Radodometrie (Prädiktion, Linearisierung, Kalman-Gain, Update herleiten)
- ICP: Registrierung aufeinanderfolgender Scans, Rotation per SVD (Kabsch) selbst herleiten
- Positionsentropie aus der Kovarianz: $H = \frac{1}{2}\ln\big((2\pi e)^n \det\Sigma\big)$

  > **In Worten:** eine einzige Zahl dafür, wie unsicher der Rover über seine Position ist.
  >
  > - $H$: Entropie der Position
  > - $n$: Zahl der Zustandsgrößen
  > - $\Sigma$: Kovarianzmatrix aus dem EKF

- Kartenentropie aus dem Belegungsgitter, je Zelle $H = -p\log_2 p - (1-p)\log_2(1-p)$, Summe über den sichtbaren Ausschnitt

  > **In Worten:** wie wenig ich weiß, ob an dieser Stelle etwas steht.
  >
  > - $H$: Entropie einer Zelle, 1 bei völliger Unkenntnis, 0 bei Sicherheit
  > - $p$: Wahrscheinlichkeit, dass die Zelle belegt ist

- Überschreitet ein Maß einen Schwellwert, ändert der Rover sein Verhalten
- Zielgröße: Trajektorienabweichung (ATE/RPE nach Zhang und Scaramuzza)
- Auswertung: t-Test, Effektstärke, Konfidenzintervall

## Versuche (geplant)

- Simulation in Gazebo auf erzeugtem Marsgelände, die wahre Position ist dort bekannt
- Testgelände mit Sand oder Kies, 5 bis 10 Konfigurationen, je 8 bis 10 Fahrten mit und ohne Regelung
- Schwellwerte, Zahl der Läufe und Geländeeinstellungen werden vor der Messreihe festgelegt und danach nicht mehr geändert

## Gliederung der Arbeit

1. Einleitung: autonome Navigation auf dem Mars, Forschungsfrage
2. Grundlagen: SLAM, Kalman-Filter, Scan-Matching, Unsicherheitsmaße
3. Robotersystem: Hardware und Software
4. Regelung des Fahrverhaltens nach der Unsicherheit
5. Versuche in Simulation und Testgelände
6. Auswertung und Diskussion
7. Fazit und Ausblick

## Zeitplan (8 Monate)

| Monat | Inhalt |
|---|---|
| 1–2 | Rover, Odometrie, IMU, ICP |
| 3 | EKF |
| 4 | Belegungsgitter und Entropie |
| 5 | Regelung und Testgelände |
| 6 | Gazebo-Abgleich, Testfahrten |
| 7 | Auswertung |
| 8 | Schreiben, Puffer |

| Termin | |
|---|---|
| Bewerbungsseminar | 19. April 2027 |
| Rhetorikseminar | 28. Juni 2027 |
| Abgabe | 1. November 2027 |
