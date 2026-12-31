# Animation: Signallaufzeit zwischen Erde und Mars

[erde-mars.mp4](erde-mars.mp4), 1920 × 1080, 60 Bilder/s, 19 s, als Endlosschleife abspielbar.

| Zeit im Video | Inhalt |
|---|---|
| 0 bis 9 s | größter Abstand, 20. August 2034: Signal zum Mars und Antwort zurück |
| 9 bis 12 s | Bewegung der Planeten bis September 2035 |
| 12 bis 15 s | kleinster Abstand, 12. September 2035: dasselbe Signal, Bildausschnitt 5,6-fach vergrößert |
| 15 bis 19 s | beide Abstände im selben Maßstab |

Beide Tage sind die Extremwerte der Jahre 2027 bis 2050.

## Rechnung

### 1. Zeit

$T = \frac{JD - 2451545{,}0}{36525}$

> **In Worten:** die Zeit seit dem 1. Januar 2000, 12 Uhr, gemessen in Jahrhunderten.
>
> - $T$: Zeit in julianischen Jahrhunderten
> - $JD$: julianisches Datum des betrachteten Tages

### 2. Bahnelemente

$x(T) = x_0 + \dot{x} \cdot T$

> **In Worten:** jede Kenngröße der Bahn ändert sich langsam und gleichmäßig.
>
> - $x$: eines der sechs Bahnelemente: große Halbachse $a$, Exzentrizität $e$, Neigung $I$, mittlere Länge $L$, Länge des Perihels $\varpi$, Länge des aufsteigenden Knotens $\Omega$
> - $x_0$: Wert zum Jahr 2000
> - $\dot{x}$: Änderung pro Jahrhundert

### 3. Ort auf der Ellipse

$M = L - \varpi$

> **In Worten:** wie weit der Planet seit dem sonnennächsten Punkt wäre, wenn er gleichmäßig liefe.
>
> - $M$: mittlere Anomalie

$M = E - e \sin E$

> **In Worten:** die Kepler-Gleichung. Sie berücksichtigt, dass ein Planet nahe der Sonne schneller läuft. Sie lässt sich nicht nach $E$ auflösen, deshalb wird sie mit dem Newton-Verfahren in acht Schritten gelöst.
>
> - $E$: exzentrische Anomalie
> - $e$: Exzentrizität

$x' = a (\cos E - e), \qquad y' = a \sqrt{1 - e^2} \sin E$

> **In Worten:** die Position in der Ebene der eigenen Bahn, mit der Sonne im Ursprung und der x-Achse zum Perihel.
>
> - $x', y'$: Koordinaten in der Bahnebene
> - $a$: große Halbachse

### 4. Drehung in die Ekliptik

$\vec{r} = R_z(\Omega) \cdot R_x(I) \cdot R_z(\omega) \cdot (x', y', 0)^T, \qquad \omega = \varpi - \Omega$

> **In Worten:** die geneigte Bahn jedes Planeten wird in ein gemeinsames Koordinatensystem gedreht.
>
> - $\vec{r}$: Position bezüglich der Sonne
> - $R_z, R_x$: Drehmatrizen um die z- und x-Achse
> - $\omega$: Argument des Perihels

### 5. Entfernung und Laufzeit

$d = |\vec{r}_{Mars} - \vec{r}_{Erde}|$

> **In Worten:** der gerade Abstand der beiden Planeten.
>
> - $d$: Entfernung

$t = \frac{d}{c}$

> **In Worten:** ein Funksignal läuft mit Lichtgeschwindigkeit.
>
> - $t$: Laufzeit in eine Richtung
> - $c = 299\,792{,}458$ km/s
> - Umrechnung: 1 AE $= 149\,597\,870{,}7$ km

$t_{ges} = 2t$

> **In Worten:** Bis die Antwort auf der Erde ankommt, vergeht die doppelte Laufzeit. Der Rover antwortet hier sofort.
>
> - $t_{ges}$: Zeit vom Senden bis zur Antwort

### 6. Sonnenkonjunktion

$\cos \varepsilon = \frac{(-\vec{r}_{Erde}) \cdot (\vec{r}_{Mars} - \vec{r}_{Erde})}{|\vec{r}_{Erde}| \cdot d}$

> **In Worten:** der Winkel, unter dem Sonne und Mars von der Erde aus auseinanderstehen.
>
> - $\varepsilon$: Elongation

Am 20. August 2034 ist $\varepsilon = 1{,}2°$, der Mars steht fast genau hinter der Sonne. Das heiße Gas der Sonnenkorona stört dann den Funk, die NASA sendet in dieser Zeit keine Befehle zum Mars. Die 22:15 min sind also die Laufzeit, die sich aus dem Abstand ergibt, praktisch genutzt wird die Verbindung an diesem Tag nicht. Die Animation zeigt diesen Hinweis nicht.

### 7. Extremwerte

Die Entfernung wird für jeden Tag des Zeitraums berechnet, daraus das Minimum und das Maximum genommen:

```
node ../extreme.mjs
```

## Ergebnis und Kontrolle

Die Kontrollwerte stammen aus dem Ephemeridendienst JPL Horizons (Erdmittelpunkt zu Mars, jeweils 0 Uhr UT, abgerufen am 30. und 31. Dezember 2026).

| Datum | Abstand, Animation | Abstand, Horizons | Laufzeit, Animation | Laufzeit, Horizons |
|---|---|---|---|---|
| 20. Februar 2027 | 101,4 Mio. km | 101,4 Mio. km | | |
| 20. August 2034 | 400,19 Mio. km | 400,19 Mio. km | 1334,88 s = 22:15 min | 1334,89 s |
| 12. September 2035 | 56,91 Mio. km | 56,91 Mio. km | 189,84 s = 3:10 min | 189,83 s |

Hin und zurück sind das 44:30 min und 6:20 min.

## Vereinfachungen

- Für die Erde gelten die Elemente des gemeinsamen Schwerpunkts von Erde und Mond.
- Die Bewegung der Planeten während der Signallaufzeit wird vernachlässigt. Horizons berücksichtigt sie, der Unterschied zur Animation beträgt an beiden Tagen etwa 0,01 s.
- Der Blick geht senkrecht von Norden auf die Ekliptik. Weil die Marsbahn um 1,8° geneigt ist, erscheint der Abstand im Bild bis zu 0,5 % kürzer. Die angegebenen Zahlen sind räumlich gerechnet.
- Die Abstände sind maßstäblich, die Planeten rund 2100-fach vergrößert, in der Nahansicht rund 960-fach. Das Größenverhältnis von Erde zu Mars stimmt.
- Die Sonne wäre im selben Maßstab knapp 3 Bildpunkte breit. Dargestellt ist sie überbelichtet mit Streulicht.
- Die Achsen der Planeten zeigen in die richtige Richtung, die Tagseite ist zur Sonne gerichtet und nach dem Lambertschen Gesetz beleuchtet. Die tägliche Drehung ist nicht dargestellt.
- Die Erdtextur zeigt den Zustand im August, auch in der Szene vom 12. September.
- Sterne fehlen, bei einer Belichtung für die Planeten wären sie nicht sichtbar. Merkur und Venus sind weggelassen.
- Die Signale sind gerafft, 1 min Laufzeit entspricht 0,16 s im Video. Das gilt für beide Abstände.

## Quellen

- E. M. Standish, J. G. Williams: Approximate Positions of the Planets, JPL Solar System Dynamics (Tabelle 1, gültig 1800 bis 2050). https://ssd.jpl.nasa.gov/planets/approx_pos.html
- JPL Horizons System. https://ssd.jpl.nasa.gov/horizons/
- BIPM: The International System of Units (Lichtgeschwindigkeit, astronomische Einheit). https://www.bipm.org/en/publications/si-brochure
- NASA Earth Observatory: Blue Marble Next Generation, August 2004 (Textur der Erde). https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/
- Textur des Mars: Albedo (TES, Christensen et al. 2001), aus den Daten des Mars-Terrain-Generators.
- B. A. Archinal et al.: Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2009, Celestial Mechanics and Dynamical Astronomy 109, 101–135 (Richtung der Marsachse). https://doi.org/10.1007/s10569-010-9320-4
- NASA: What's Mars Solar Conjunction, and Why Does It Matter?, 2019. https://www.nasa.gov/solar-system/whats-mars-solar-conjunction-and-why-does-it-matter/
- Vorbild für die Darstellung der Bahnen: NASA Scientific Visualization Studio, 2016 Mars Opposition. https://svs.gsfc.nasa.gov/4465/

## Neu erzeugen

Benötigt Node, Chrome, ffmpeg und für die Planetenbilder NumPy, Pillow sowie den Terrain-Generator im Ordner `../../../mars-terrain-generator`. Die Erdtextur gehört nach `texturen/earth.jpg` (Adresse in `planeten.py`).

```
cd Vortrag/animationen
npm install
python3 erde-mars/planeten.py
node render.mjs erde-mars
```
