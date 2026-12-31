# Animation: Fahrt über echtes Marsgelände

[marsgelaende.mp4](marsgelaende.mp4), 1920 × 1080, 60 Bilder/s, 70,5 s, als Endlosschleife abspielbar.

| Zeit im Video | Inhalt |
|---|---|
| 0 bis 3 s | Rover am Start, erste Messung |
| 3 bis 20 s | erste Etappe in Echtzeit, danach Messung |
| 20 bis 65 s | fünf weitere Etappen bis zurück zum Start, doppelt so schnell |
| 65 bis 70 s | Abweichung nach der Runde mit und ohne LiDAR |

In der Karte ist blau, was der Rover als Hindernis erkannt hat, und gelblich, was er noch nicht gesehen hat. Ringe markieren Steine, die als Landmarken dienen. Die Gitterlinien haben 1 m Abstand.

Dasselbe Verfahren wie in der [ersten Animation](../unsicherheit/README.md), aber mit gerechneter Physik: Der Rover fährt mit beweglicher Federung über ein Gelände aus dem Jezero-Krater, der Schlupf entsteht am Boden und die Landmarken sind Steine, die er in seiner eigenen Punktwolke findet.

## Gelände

Ausschnitt von 16 × 16 m im Maßstab 1:5, auf dem Mars 80 × 80 m, bei 18,478° N und 77,392° O. Erzeugt mit dem [Mars-Terrain-Generator](https://github.com/Merlin2LmmL/mars-terrain-generator).

| Gemessen | Ergänzt |
|---|---|
| Höhen ab etwa 4 m Breite aus dem HiRISE-Modell DTEEC_002387_1985_003798_1985_A01 | kleinere Unebenheiten, Sandrippel, Felsplatten |
| | Steine: Anzahl und Größe nach Landestellen, 7 % der Fläche, Lage zufällig |

Die gezeigten Steine liegen also nicht wirklich an dieser Stelle.

Die Strecke ist aus der Befahrbarkeitskarte des Generators berechnet, mit den Maßen dieses Rovers: Stufen ab 3 cm gelten als Hindernis. Sie hält Abstand davon und meidet Sand und steile Stellen.

## Rover

Maße, Massen und Drehpunkte stammen aus dem CAD-Modell, Release in [rover-stand.txt](rover-stand.txt). Bewegt werden Querlenker, Radträger, Räder und Dämpfer.

| Größe | Wert | Herkunft |
|---|---|---|
| Masse | 5,59 kg | CAD |
| Raddurchmesser | 112 mm | CAD |
| Federweg am Rad | 7,8 mm aus, 15,6 mm ein | CAD, Anschläge des Dämpfers |
| Übersetzung Rad zu Dämpfer | 0,40 | CAD |
| Federn | 2 × 80 g/mm je Rad, am Rad 255 N/m | Angabe der Feder, umgerechnet |
| Vorspannung | so, dass der Rover steht wie im CAD, 15 mm über dem Boden | Annahme, am Roboter zu messen |
| Dämpfungsgrad | 0,35 | Annahme |
| Reibungszahl | 0,6 fester Boden, 0,31 Sand | [Quellen im Generator](https://github.com/Merlin2LmmL/mars-terrain-generator/blob/main/docs/oberflaeche.md) |
| Schwerkraft | 9,81 m/s² | das Modell fährt auf der Erde |

Rechenschritt 1/480 s, ein starrer Körper mit sechs gefederten Rädern.

## Sensoren

| Größe | Wert | Herkunft |
|---|---|---|
| Strahlen je Halt | 400 000 in 2 s | Livox Mid-360, 200 000 Punkte/s |
| Blickfeld | −52° bis 7°, Sensor hängt kopfüber | Livox Mid-360 |
| Rauschen des Abstands | 2 cm | Livox Mid-360 |
| Ausgewertete Reichweite | 5 m | gewählt |
| Drehratensensor, Rauschen | 0,0045 °/√s | Annahme |
| Drehratensensor, Nullpunktfehler | 0,02 °/s | Annahme |
| Drehratensensor, Skalenfehler | 0,5 % | Annahme |
| Neigung im Stand | 0,2° | Annahme |

## Rechnung

Die Gleichungen des Kalman-Filters, der Ellipse und der Karte stehen in der [ersten Animation](../unsicherheit/README.md#rechnung). Anders sind drei Schritte.

### 1. Fahren am Hang

$\hat{x}^-_k = \hat{x}_{k-1} + (c \, d \cos\theta + k \, s \, g_x, \; c \, d \sin\theta + k \, s \, g_y, \; \omega \, \Delta t)^T$

> **In Worten:** die Strecke kommt von den Rädern, die Richtung vom Drehratensensor, denn beim Drehen rutschen die sechs starren Räder zu stark. Am Hang rutscht der Rover zusätzlich talwärts.
>
> - $d$: mittlerer Rollweg der Räder im Schritt
> - $c$: Anteil des Rollwegs, der als Strecke ankommt, hier 0,955
> - $\theta$: Fahrtrichtung
> - $s$: Rollweg der Räder ohne Vorzeichen, auch beim Drehen
> - $g_x, g_y$: Neigung des Rovers, zeigt talwärts
> - $k$: Rutschen je Meter Rollweg und Neigung, hier 0,623
> - $\omega$: gemessene Drehrate um die Hochachse
> - $\Delta t$: Dauer des Schritts, 1/60 s

### 2. Steine finden

$h(x, y) = z(x, y) - z_{Boden}(x, y)$

> **In Worten:** was aus dem Boden herausragt, ist ein Stein. Der Boden ist die Fläche, die übrig bleibt, wenn man aus der Punktwolke alles entfernt, was schmaler als etwa 50 cm ist.
>
> - $h$: Höhe über dem Boden
> - $z$: Höhe der Punkte in einer Zelle von 4 cm
> - $z_{Boden}$: Höhe des Bodens darunter
>
> Als Landmarke zählen zusammenhängende Flecken ab 7,5 cm Höhe und 7 bis 45 cm Breite.

### 3. Steine wiedererkennen

$(\Delta x, \Delta y) = \arg\max \; N(\Delta x, \Delta y)$

> **In Worten:** gesucht ist die Verschiebung, bei der möglichst viele gefundene Steine auf bekannten liegen. Ein einzelner Stein wäre leicht zu verwechseln, ein Muster aus mehreren nicht.
>
> - $\Delta x, \Delta y$: Verschiebung der geschätzten Position, erlaubt ist nur, was zur Unsicherheit passt
> - $N$: Anzahl der Steine, die dann auf einer Landmarke liegen
>
> Gibt es weniger als drei Treffer oder eine zweite Verschiebung mit gleich vielen, wird nicht korrigiert.

## Streuungen

Bestimmt aus 101 simulierten Etappen auf 42 anderen Geländen derselben Gegend, mit `node fahrt.mjs --kalibrieren`. Die Werte stehen in [modell.json](modell.json).

Strecke, seitliche Lage und Rutschen sind so weit vergrößert, dass 95 % der Etappen in ihrer Ellipse enden.

| Größe | Standardabweichung |
|---|---|
| Strecke | 4,0 cm nach 1 m Rollweg, wächst mit der Wurzel |
| Seitlich | 2,5 cm nach 1 m Rollweg, wächst mit der Wurzel |
| Rutschen am Hang | 0,35 mal Neigung, bei 10° also 6,1 cm nach 1 m Rollweg |
| Richtung | 0,27° nach 1 m Rollweg, wächst mit der Wurzel |
| Abstand zur Mitte eines Steins | 3,8 cm, dazu 0,1 cm je Meter Entfernung |
| Seitliche Lage eines Steins | 2,5 cm, dazu 0,4 cm je Meter Entfernung |

## Kontrolle

126 simulierte Fahrten auf 42 anderen Geländen derselben Gegend, mit `node fahrt.mjs --pruefen 3`. Rechnet das Filter richtig, liegt die wahre Position in 95 % der Fälle in der Ellipse.

| Messung | Anzahl | in der Ellipse, vorher | in der Ellipse, nachher | mittlere Abweichung, vorher | mittlere Abweichung, nachher |
|---|---|---|---|---|---|
| 1 | 114 | 98,2 % | 99,1 % | 7,0 cm | 2,9 cm |
| 2 | 80 | 93,8 % | 93,8 % | 10,5 cm | 5,2 cm |
| 3 | 61 | 80,3 % | 80,3 % | 15,0 cm | 8,0 cm |
| 4 | 42 | 81,0 % | 76,2 % | 20,7 cm | 13,1 cm |
| 5 | 32 | 68,8 % | 90,6 % | 27,8 cm | 10,5 cm |
| 6 | 26 | 80,8 % | 88,5 % | 22,3 cm | 14,4 cm |
| alle | 355 | 88,2 % | 90,4 % | 13,8 cm | 7,0 cm |

Insgesamt sind es weniger als 95 %, das Filter hält sich also für etwas genauer, als es ist. Findet es an einem Halt zu wenige bekannte Steine, wird nicht korrigiert, und der Fehler wächst bis zum nächsten Halt weiter.

Nur 26 der 126 Fahrten kommen ganz herum, in den übrigen fährt sich der Rover fest. Die Anzahl der Messungen nimmt deshalb ab. Nur mit Rädern und Drehratensensor beträgt die Abweichung am Ende der Runde im Mittel 47 cm, im Median 35 cm.

Gezeigt wird Lauf 12. Auf dem gezeigten Gelände kamen 19 von 40 Fahrten ganz herum, nur mit Rädern und Drehratensensor im Mittel 27 cm daneben. Lauf 12 mit 32 cm liegt nahe an diesem Durchschnitt, und die wahre Position bleibt an allen Halten und in 99,9 % der Fahrzeit in der Ellipse. Er ist damit besser als der Durchschnitt.

## Vereinfachungen

- Der Rover misst nur im Stand.
- Die Räder sind starr, Boden und Steine geben nicht nach.
- Die grobe Strecke ist vorgegeben. Um Steine herum plant der Rover selbst, nur mit der letzten Punktwolke.
- Gerechnet wird die Position in der Ebene. Höhe und Neigung schätzt das Filter nicht.
- Der Startpunkt ist der Ursprung der Karte, deshalb beginnt die Unsicherheit bei 0 cm.
- Eine Regelung nach der Unsicherheit ist noch nicht enthalten.
- Gezeigt wird eine Fahrt, in der sich der Rover nicht festfährt.

## Zum Ausprobieren

[LiDAR-Sim](https://dbg-robotik.gym-oberasbach.de/ausprobieren/demo/?id=lidar-sim): dasselbe Prinzip im Browser selbst fahren.

## Quellen

- Höhenmodell: HiRISE, NASA/JPL/University of Arizona/USGS. https://doi.org/10.5066/P9VQTS7V
- Gelände, Steine und Reibung: Mars-Terrain-Generator, Belege in [oberflaeche.md](https://github.com/Merlin2LmmL/mars-terrain-generator/blob/main/docs/oberflaeche.md).
- LiDAR: Livox Mid-360, technische Daten. https://www.livoxtech.com/mid-360/specs
- S. Thrun, W. Burgard, D. Fox: Probabilistic Robotics, MIT Press, 2005 (EKF-SLAM, Zuordnung von Landmarken).
- Modell des Rovers: LuemmelBot, Variante W-Seminar. https://github.com/DBG-Robots/LuemmelBot
- Darstellung: three.js. https://threejs.org

## Neu erzeugen

Benötigt dasselbe wie die [erste Animation](../unsicherheit/README.md#neu-erzeugen), dazu den Mars-Terrain-Generator mit eigener virtueller Umgebung in `mars-terrain-generator/`.

```
cd Vortrag/animationen
npm install
npm run marsgelaende
```

Prüfgelände: `python3 gelaende.py 1 2 3 …`, danach `node fahrt.mjs --kalibrieren` und `node fahrt.mjs --pruefen`.
