# Animation: Signallaufzeit zwischen Erde und Mars

[erde-mars.mp4](erde-mars.mp4), 1920 × 1080, 19 s, als Endlosschleife abspielbar.

Gezeigt wird der Zeitraum Mai 2034 bis Dezember 2035. Er enthält den größten und den kleinsten Abstand der Jahre 2027 bis 2050.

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

### 6. Sonnenkonjunktion

$\cos \varepsilon = \frac{(-\vec{r}_{Erde}) \cdot (\vec{r}_{Mars} - \vec{r}_{Erde})}{|\vec{r}_{Erde}| \cdot d}$

> **In Worten:** der Winkel, unter dem Sonne und Mars von der Erde aus auseinanderstehen. Unter 3° blendet die Animation den Hinweis auf gestörten Funk ein. Die Schwelle ist eine Vereinfachung.
>
> - $\varepsilon$: Elongation

### 7. Extremwerte

Die Entfernung wird für jeden Tag des Zeitraums berechnet, daraus das Minimum und das Maximum genommen:

```
node ../extreme.mjs
```

## Ergebnis und Kontrolle

Die Kontrollwerte stammen aus dem Ephemeridendienst JPL Horizons (Abstand Erdmittelpunkt zu Mars, jeweils 0 Uhr, abgerufen am 30. Dezember 2026).

| Datum | Animation | JPL Horizons | Laufzeit |
|---|---|---|---|
| 20. Februar 2027 | 101,4 Mio. km | 101,4 Mio. km | 5,6 min |
| 20. August 2034 | 400,2 Mio. km | 400,2 Mio. km | 22,2 min |
| 12. September 2035 | 56,9 Mio. km | 56,9 Mio. km | 3,2 min |

## Vereinfachungen

- Für die Erde gelten die Elemente des gemeinsamen Schwerpunkts von Erde und Mond.
- Die Bewegung der Planeten während der Signallaufzeit wird vernachlässigt.
- Die Bahnen sind maßstäblich, Sonne und Planeten stark vergrößert.
- Die Darstellung der Signale ist zeitlich gerafft, das Verhältnis zwischen beiden Laufzeiten bleibt erhalten.

## Quellen

- E. M. Standish, J. G. Williams: Approximate Positions of the Planets, JPL Solar System Dynamics (Tabelle 1, gültig 1800 bis 2050). https://ssd.jpl.nasa.gov/planets/approx_pos.html
- JPL Horizons System. https://ssd.jpl.nasa.gov/horizons/
- BIPM: The International System of Units (Lichtgeschwindigkeit, astronomische Einheit). https://www.bipm.org/en/publications/si-brochure
- NASA Earth Observatory: Blue Marble Next Generation, Januar 2004 (Textur der Erde). https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/
- Textur des Mars: Albedo (TES, Christensen et al. 2001) und Höhen (MOLA), aus den Daten des Mars-Terrain-Generators. Sonne, Merkur und Venus sind künstlich erzeugt.

## Neu erzeugen

Benötigt Node, Chrome, ffmpeg und für die Planetenbilder NumPy, Pillow sowie den Terrain-Generator im Ordner `../../../mars-terrain-generator`. Die Erdtextur gehört nach `texturen/earth.jpg` (Adresse in `planeten.py`).

```
cd Vortrag/animationen
npm install
python3 erde-mars/planeten.py
node render.mjs erde-mars
```
