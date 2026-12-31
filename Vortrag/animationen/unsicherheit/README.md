# Animation: geschätzte Position und Unsicherheit

[unsicherheit.mp4](unsicherheit.mp4), 1920 × 1080, 60 Bilder/s, 26 s, als Endlosschleife abspielbar.

| Zeit im Video | Inhalt |
|---|---|
| 0 bis 3 s | Rover am Start, erste Messung |
| 3 bis 7 s | 2 m Fahrt, danach Messung |
| 7 bis 21 s | vier weitere Abschnitte bis zurück zum Start |
| 21 bis 26 s | Abweichung nach 10 m mit und ohne LiDAR |

Beim Fahren kennt der Rover nur seine Radumdrehungen, die Unsicherheit wächst. Beim Messen erkennt er Steine wieder, die schon in der Karte stehen, die Unsicherheit sinkt. Die Zahl hinter ± ist die große Halbachse der 95-%-Ellipse.

## Rechnung

Alles in der Animation stammt aus einer Simulation mit einem erweiterten Kalman-Filter (EKF-SLAM), nichts ist von Hand gesetzt. Der Zustand $x$ enthält die Lage des Rovers und die Mittelpunkte aller bisher gesehenen Steine.

### 1. Fahren

$\hat{x}^-_k = \hat{x}_{k-1} + (d \cos\theta, \; d \sin\theta, \; \Delta\theta)^T$

> **In Worten:** die neue Position ist die alte plus das Wegstück, das die Räder melden.
>
> - $\hat{x}^-_k$: geschätzte Lage nach dem Fahren, vor der Messung
> - $\hat{x}_{k-1}$: geschätzte Lage davor
> - $d$: gefahrene Strecke, hier 1 cm je Schritt
> - $\theta$: Fahrtrichtung in der Mitte des Schritts
> - $\Delta\theta$: Drehung im Schritt

$P^-_k = F P_{k-1} F^T + J Q J^T$

> **In Worten:** die alte Unsicherheit wird mitgenommen, der Schlupf der Räder kommt dazu. Deshalb wächst die Ellipse.
>
> - $P$: Kovarianzmatrix, sie beschreibt die Unsicherheit
> - $F$: Ableitung der Bewegung nach der Lage
> - $J$: Ableitung der Bewegung nach dem Schlupf
> - $Q$: Streuung des Schlupfs

### 2. Messen

$h(x) = \left(\sqrt{\Delta x^2 + \Delta y^2}, \; \arctan\frac{\Delta y}{\Delta x} - \theta\right)^T$

> **In Worten:** diesen Abstand und diesen Winkel müsste der LiDAR zu einem Stein messen, wenn die Schätzung stimmt.
>
> - $\Delta x, \Delta y$: Abstand von Rover und Stein in der Karte

$K = P^- H^T (H P^- H^T + R)^{-1}$

> **In Worten:** die Kalman-Verstärkung legt fest, wie stark die Messung zählt. Ist der Rover unsicher und die Messung genau, zählt sie viel.
>
> - $K$: Kalman-Verstärkung
> - $H$: Ableitung von $h$ nach dem Zustand
> - $R$: Streuung der Messung

$\hat{x} = \hat{x}^- + K (z - h(\hat{x}^-))$

> **In Worten:** die Schätzung wird um einen Teil des Unterschieds zwischen Messung und Erwartung verschoben. Im Bild sind das die Knicke der blauen Linie.
>
> - $z$: gemessener Abstand und Winkel

$P = (I - K H) P^- (I - K H)^T + K R K^T$

> **In Worten:** nach der Messung ist die Unsicherheit kleiner. Deshalb schrumpft die Ellipse.
>
> - $I$: Einheitsmatrix

### 3. Ellipse

$(p - \hat{p})^T P_{xy}^{-1} (p - \hat{p}) = 5{,}991$

> **In Worten:** alle Punkte auf diesem Rand sind gleich wahrscheinlich, und mit 95 % Wahrscheinlichkeit liegt der Rover innerhalb.
>
> - $p$: Punkt auf dem Rand
> - $\hat{p}$: geschätzte Position
> - $P_{xy}$: Teil der Kovarianzmatrix für die Position
> - $5{,}991$: 95-%-Wert der Chi-Quadrat-Verteilung mit zwei Freiheitsgraden

$a = \sqrt{5{,}991 \cdot \lambda_1}, \qquad b = \sqrt{5{,}991 \cdot \lambda_2}$

> **In Worten:** die Halbachsen folgen aus der größten und der kleinsten Streuung.
>
> - $a, b$: große und kleine Halbachse
> - $\lambda_1, \lambda_2$: Eigenwerte von $P_{xy}$

### 4. Karte

$l_{neu} = l_{alt} + \Delta l, \qquad p = \frac{1}{1 + e^{-l}}$

> **In Worten:** jede Zelle sammelt Hinweise. Geht ein Laserstrahl durch sie hindurch, wird ein Hindernis unwahrscheinlicher, endet er in ihr, wird es wahrscheinlicher.
>
> - $l$: logarithmische Chance, dass die Zelle belegt ist, am Anfang 0
> - $\Delta l$: $-0{,}9$ für durchquerte Zellen, $+2{,}2$ für getroffene, begrenzt auf $\pm 4$
> - $p$: Wahrscheinlichkeit für ein Hindernis

Eine Zelle ist 5 cm groß. Eingetragen wird von der geschätzten Lage aus, deshalb sitzen die Zellen teils neben den Steinen.

## Annahmen

Die Werte sind angenommen, nicht am Rover gemessen.

| Größe | Wert |
|---|---|
| Streuung der gefahrenen Strecke | 5 cm nach 1 m, wächst mit der Wurzel der Strecke |
| Streuung der Richtung | 4° nach 1 m, wächst mit der Wurzel der Strecke |
| Länge, auf der der Schlupf gleich bleibt | 25 cm |
| Abstand zur Mitte eines Steins | 3 cm Standardabweichung |
| Winkel zur Mitte eines Steins | 1,5° Standardabweichung |
| Einzelner Laserstrahl | 2 cm Standardabweichung |
| Ausgewertete Reichweite | 2,3 m |

## Kontrolle

Wenn der Filter richtig rechnet, liegt die wahre Position in 95 % aller Fahrten in der Ellipse. Geprüft mit 2000 simulierten Fahrten:

| Messung | in der Ellipse, vorher | in der Ellipse, nachher | mittlere Abweichung, vorher | mittlere Abweichung, nachher |
|---|---|---|---|---|
| 1 | 95,2 % | 94,6 % | 11,8 cm | 3,6 cm |
| 2 | 94,3 % | 94,1 % | 12,6 cm | 6,1 cm |
| 3 | 95,0 % | 95,8 % | 12,8 cm | 3,7 cm |
| 4 | 94,5 % | 94,5 % | 12,4 cm | 3,0 cm |
| 5 | 95,5 % | 94,9 % | 11,4 cm | 2,1 cm |

Nur mit den Radumdrehungen beträgt die Abweichung am Ende im Mittel 44 cm, im Median 40 cm.

Die Animation zeigt Lauf 132 mit 41 cm und 1 cm am Ende. Er wurde aus den ersten 300 Läufen ausgewählt, weil seine Abweichungen nahe am Durchschnitt liegen und die wahre Position durchgehend in der Ellipse bleibt (geprüft alle 10 cm). Das trifft auf 138 der 300 Läufe zu, in den übrigen verlässt sie die Ellipse mindestens einmal.

## Vereinfachungen

- Der Rover misst nur im Stand. Der echte LiDAR misst auch während der Fahrt.
- Gerechnet wird in der Ebene. Die Steine sind Kreise, der LiDAR tastet nur eine waagrechte Schicht ab.
- Jeder Stein wird sicher wiedererkannt, Verwechslungen kommen nicht vor.
- Der Startpunkt ist der Ursprung der Karte, deshalb beginnt die Unsicherheit bei 0 cm.
- Der Rover steuert nach seiner geschätzten Position auf die geplante Strecke zu (Pure Pursuit). Eine Regelung nach der Unsicherheit ist noch nicht enthalten.
- Die Radaufhängung bewegt sich nicht, die Räder drehen sich passend zur Strecke.
- Rover, Steine, Strecken, Ellipse und Karte haben denselben Maßstab.

## Zum Ausprobieren

Im [LiDAR-Sim](https://dbg-robotik.gym-oberasbach.de/ausprobieren/demo/?id=lidar-sim) lässt sich dasselbe Prinzip im Browser selbst fahren: Position nur aus Rädern und Drehratensensor, Kalman-Filter mit wählbaren Sensoren, SLAM und Belegungsgitter. Quelltext: https://github.com/Merlin2LmmL/Robotics-Minigames

## Quellen

- S. Thrun, W. Burgard, D. Fox: Probabilistic Robotics, MIT Press, 2005 (Kalman-Filter, EKF-SLAM, Belegungsgitter).
- H. Durrant-Whyte, T. Bailey: Simultaneous localization and mapping: part I, IEEE Robotics & Automation Magazine 13(2), 99–110, 2006. https://doi.org/10.1109/MRA.2006.1638022
- A. Elfes: Using occupancy grids for mobile robot perception and navigation, Computer 22(6), 46–57, 1989. https://doi.org/10.1109/2.30720
- R. C. Coulter: Implementation of the Pure Pursuit Path Tracking Algorithm, CMU-RI-TR-92-01, Carnegie Mellon University, 1992. https://publications.ri.cmu.edu/implementation-of-the-pure-pursuit-path-tracking-algorithm
- Modell des Rovers: LuemmelBot, Variante W-Seminar, Release in [rover-stand.txt](rover-stand.txt). https://github.com/DBG-Robots/LuemmelBot
- Darstellung: three.js. https://threejs.org

## Neu erzeugen

Benötigt Node, Chrome, ffmpeg, NumPy und die Pakete aus `tools/requirements.txt` des LuemmelBot-Repos, am besten in einer virtuellen Umgebung. Der Befehl holt das Modell aus dem neuesten Release, rechnet und rendert.

```
cd Vortrag/animationen
npm install
npm run unsicherheit
```

Statistik: `python3 unsicherheit/rechnung.py --pruefen`, etwa 4 min.
