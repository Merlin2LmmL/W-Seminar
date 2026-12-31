# Grundlagen: SLAM, Kalman-Filter, ICP, Unsicherheit

## Das Problem

Ein Rover kennt weder seine Umgebung noch seine Position. Ohne Karte kann er sich nicht orten, ohne Position keine Karte bauen. SLAM (Simultaneous Localization and Mapping) löst beides zusammen [1].

Weil jede Messung und jede Bewegung fehlerhaft ist, rechnet man mit Wahrscheinlichkeiten. Gesucht ist, wie wahrscheinlich eine Position $x$ und eine Karte $m$ sind, gegeben alle Messungen $z$ und Steuerbefehle $u$:

$P(x_k,\, m \mid z_{0:k},\, u_{0:k})$

> **In Worten:** Wo bin ich und wie sieht die Umgebung aus, wenn ich alles berücksichtige, was ich bisher gemessen und gefahren bin?
>
> - $P(\ldots)$: Wahrscheinlichkeitsverteilung
> - $x_k$: Pose des Rovers (Position und Ausrichtung) im Zeitschritt $k$
> - $m$: Karte, z. B. die Positionen der Landmarken
> - $\mid$: „gegeben“, rechts davon steht das Bekannte
> - $z_{0:k}$: alle Messungen von Beginn bis $k$
> - $u_{0:k}$: alle Steuerbefehle von Beginn bis $k$

Das wird rekursiv in zwei Schritten berechnet [1]: Vorhersage aus dem Bewegungsmodell, dann Korrektur mit der neuen Messung.

## Kalman-Filter [3]

Der Zustand wird durch Schätzwert $\hat{x}$ und Kovarianz $P$ beschrieben. $P$ sagt, wie unsicher die Schätzung ist. $Q$ ist das Rauschen der Bewegung, $R$ das der Messung.

Das hochgestellte Minus heißt „vorher“: $\hat{x}^-$ und $P^-$ sind die Vorhersage, bevor die neue Messung eingerechnet ist. Ohne Minus steht der korrigierte Wert danach.

Vorhersage (Unsicherheit wächst):

$\hat{x}^- = A\hat{x} + Bu$

> **In Worten:** Ich rate, wo ich jetzt bin: Wo ich vorher war, plus das, was mein Fahrbefehl bewirkt haben sollte.
>
> - $\hat{x}^-$: vorhergesagter Zustand, noch ohne neue Messung
> - $\hat{x}$: korrigierter Zustand aus dem letzten Zeitschritt
> - $x$ steht für den Zustand, also alles, was geschätzt wird, z. B. Position, Ausrichtung und Geschwindigkeit
> - $A$: Matrix, die beschreibt, wie sich der Zustand von selbst weiterentwickelt (z. B. neue Position = alte Position + Geschwindigkeit $\cdot$ Zeit)
> - $u$: Steuerbefehl, z. B. eine Beschleunigung oder Drehrate
> - $B$: Matrix, die beschreibt, wie der Befehl den Zustand ändert

$P^- = APA^T + Q$

> **In Worten:** Nach dem Fahren bin ich unsicherer als vorher: die alte Unsicherheit plus neue durch die Bewegung.
>
> - $P^-$: Unsicherheit der Vorhersage
> - $P$: Unsicherheit aus dem letzten Zeitschritt (Kovarianzmatrix)
> - $APA^T$: die alte Unsicherheit, durch die Bewegung mitgeführt ($A^T$ ist die transponierte Matrix)
> - $Q$: zusätzliches Rauschen der Bewegung, z. B. durch Radschlupf

Korrektur (Unsicherheit sinkt):

$K = P^-H^T\,(HP^-H^T + R)^{-1}$

> **In Worten:** Wem glaube ich mehr, meiner Vorhersage oder dem Sensor? Je unsicherer die Vorhersage im Vergleich zum Sensor, desto mehr zählt der Sensor.
>
> - $K$: Kalman-Gain, wie stark die Messung die Vorhersage korrigiert
> - $H$: Messmatrix, rechnet den Zustand in die erwartete Messung um
> - $R$: Rauschen des Sensors
> - $(\ldots)^{-1}$: Inverse, das Matrix-Gegenstück zum Teilen

$\hat{x} = \hat{x}^- + K\,(z - H\hat{x}^-)$

> **In Worten:** Ich korrigiere meine Vorhersage um einen Teil der Überraschung zwischen Messung und Erwartung.
>
> - $\hat{x}$: korrigierter Zustand
> - $z$: tatsächliche Messung
> - $H\hat{x}^-$: erwartete Messung
> - $z - H\hat{x}^-$: Abweichung zwischen beiden, die Innovation

$P = (I - KH)\,P^-$

> **In Worten:** Weil ich gemessen habe, bin ich mir jetzt sicherer.
>
> - $P$: Unsicherheit nach der Messung, kleiner als $P^-$
> - $I$: Einheitsmatrix, das Matrix-Gegenstück zur 1

$H$ rechnet den Zustand in die erwartete Messung um. $z - H\hat{x}^-$ ist die Überraschung: gemessen minus erwartet. Der Kalman-Gain $K$ entscheidet, wem man mehr glaubt. Bei genauem Sensor ($R$ klein) zählt die Messung, bei sicherer Vorhersage ($P^-$ klein) das Modell.

In einer Dimension: Vorhersage 10 m mit Varianz 4, Messung 12 m mit Varianz 1. Dann ist $K = \frac{4}{4+1} = 0{,}8$, die neue Schätzung 11,6 m und die neue Varianz 0,8, also kleiner als beide vorher.

**EKF:** Ein Rover, der sich dreht, verhält sich nicht linear. Der Extended Kalman Filter ersetzt $A$ und $H$ durch die Ableitungen (Jacobi-Matrizen) der Bewegungs- und Messfunktion an der aktuellen Schätzung. Das ist eine Näherung [3].

## EKF-SLAM und seine Nachfolger [1, 2]

Bei EKF-SLAM stehen Roboterpose und alle Landmarken in einem gemeinsamen Zustandsvektor. Der wichtigste Gedanke: Die Fehler der Landmarken sind korreliert, weil sie von derselben unsicheren Roboterposition aus gemessen wurden. Mit mehr Beobachtungen wird die relative Lage der Landmarken immer genauer (bewiesen für den linearen, gaußschen Fall). Sieht der Rover eine bekannte Stelle wieder (Loop Closure), verbessert das auch weit entfernte Teile der Karte.

Grenzen:

- Der Rechenaufwand wächst quadratisch mit der Zahl der Landmarken.
- Eine falsch zugeordnete Landmarke kann die Schätzung zerstören.
- Die Linearisierung kann dazu führen, dass der Filter sich sicherer glaubt, als er ist (Inkonsistenz). Für diese Arbeit wichtig, weil die Regelung auf $P$ aufbaut.

Alternativen sind FastSLAM (Partikelfilter) und die Schätzung der ganzen Fahrtstrecke, bei der an jeder Pose ein Scan hängt [2].

## LiDAR: Scans zusammenpassen

Aus zwei aufeinanderfolgenden Scans ergibt sich, wie sich der Rover bewegt hat. ICP (Iterative Closest Point) ordnet jedem Punkt den nächsten im anderen Scan zu, berechnet die beste Drehung $R$ und Verschiebung $t$ und wiederholt das.

Der Rechenschritt für bekannte Punktpaare $(p, q)$ [4]:

1. Schwerpunkte $\bar{p}$ und $\bar{q}$ berechnen und abziehen: $x = p - \bar{p}$, $y = q - \bar{q}$

   > **In Worten:** Ich schiebe beide Punktwolken mit ihrer Mitte auf den Nullpunkt, dann bleibt nur noch die Drehung zu finden.
   >
   > - $p, q$: zusammengehörige Punkte aus dem alten und dem neuen Scan
   > - $\bar{p}, \bar{q}$: Mittelwert aller Punkte eines Scans
   > - $x, y$: Punkte relativ zum Schwerpunkt (hier nicht der Zustand vom Kalman-Filter)
2. Matrix $S = XY^T$ bilden

   > **In Worten:** Ich sammle in einer kleinen Tabelle, in welche Richtung die Punkte von der einen Wolke zur anderen gewandert sind.
   >
   > - $X, Y$: alle $x$ bzw. $y$ spaltenweise als Matrix
   > - $S$: fasst zusammen, wie die beiden Punktwolken gegeneinander gedreht sind
3. Singulärwertzerlegung $S = U\Sigma V^T$

   > **In Worten:** Ich zerlege diese Tabelle in Drehen, Strecken, Drehen. Gebraucht werden nur die beiden Drehungen.
   >
   > - $U, V$: Drehmatrizen
   > - $\Sigma$: Diagonalmatrix mit den Singulärwerten (hier nicht die Kovarianz)
4. $R = V\,\mathrm{diag}(1, 1, \det(VU^T))\,U^T$ (die Determinante verhindert eine Spiegelung)

   > **In Worten:** Aus den beiden Drehungen setze ich die eine Drehung zusammen, die die Wolken am besten aufeinanderlegt.
   >
   > - $R$: gesuchte Drehung (hier nicht das Sensorrauschen)
   > - $\mathrm{diag}$: Matrix mit diesen Werten auf der Diagonale
   > - $\det$: Determinante, hier $+1$ oder $-1$
5. $t = \bar{q} - R\bar{p}$

   > **In Worten:** Nach dem Drehen verschiebe ich so weit, dass die Mittelpunkte aufeinanderliegen.
   >
   > - $t$: gesuchte Verschiebung, vom gedrehten alten Schwerpunkt zum neuen

FAST-LIO [7] und FAST-LIO2 [8] verbinden LiDAR und IMU direkt in einem iterierten EKF. FAST-LIO2 gleicht dabei die rohen Punkte mit der Karte ab, ohne vorher Kanten und Flächen zu suchen.

## Unsicherheit messen und nutzen [5]

Handelt der Rover so, dass Karte und Ortung möglichst gut werden, heißt das aktives SLAM. Der übliche Ablauf: mögliche Ziele finden, ihren Nutzen bewerten, hinfahren.

Um die Kovarianz $\Sigma$ in eine Zahl zu verwandeln, nutzt man ihre Eigenwerte $\lambda$:

| Maß | Rechnung | Bedeutung |
|---|---|---|
| T-optimal | Mittel der $\lambda$ | mittlere Varianz |
| D-optimal | $\exp(\text{Mittel von } \ln\lambda)$ | Volumen der Fehlerellipse |

Das Entropiemaß dieser Arbeit $H = \frac{1}{2}\ln\big((2\pi e)^n \det\Sigma\big)$ hängt wie D-optimal nur von der Determinante von $\Sigma$ ab. Die Karte bekommt ein eigenes Maß, die Entropie der Zellen im Belegungsgitter.

> **In Worten:** Eine einzige Zahl dafür, wie unsicher ich über meine Position bin.
>
> - $H$: Entropie, je größer, desto unsicherer (hier nicht die Messmatrix)
> - $n$: Zahl der Zustandsgrößen, z. B. 3 für $x$, $y$ und Ausrichtung
> - $\Sigma$: Kovarianzmatrix, im Kalman-Filter $P$
> - $\det\Sigma$: Determinante, ein Maß für das Volumen der Unsicherheit

## Wie gut war die Schätzung? [6]

Dafür braucht man die wahre Fahrtstrecke, in Gazebo ist sie bekannt. Vor dem Vergleich werden beide Strecken aufeinander ausgerichtet.

- **ATE:** quadratisch gemittelter Positionsfehler über die ganze Strecke. Eine Zahl, aber ein früher Drehfehler wirkt stark nach.
- **RPE:** Fehler über kurze Teilstücke. Zeigt die Drift.

## Zusammenhang mit der Forschungsfrage

Filter und Scan-Abgleich liefern Position und Kovarianz. Daraus wird die Entropie berechnet. Überschreitet sie einen Schwellwert, fährt der Rover langsamer, scannt zusätzlich oder weicht aus. ATE und RPE zeigen, ob das gegenüber festem Verhalten etwas bringt.

## Weiterführende Literatur

1. Kalman-Filter: [3], Kapitel 1 und 2, mit Zahlenbeispiel
2. SLAM: [1], dann [2]
3. ICP-Rotation: [4]
4. Unsicherheitsmaße: [5], Abschnitt IV
5. Auswertung: [6]

## Quellen

1. Durrant-Whyte, H. & Bailey, T. (2006): Simultaneous localization and mapping: part I. IEEE Robotics & Automation Magazine 13(2), 99-110. https://doi.org/10.1109/MRA.2006.1638022
2. Bailey, T. & Durrant-Whyte, H. (2006): Simultaneous localization and mapping (SLAM): part II. IEEE Robotics & Automation Magazine 13(3), 108-117. https://doi.org/10.1109/MRA.2006.1678144
3. Welch, G. & Bishop, G.: An Introduction to the Kalman Filter. TR 95-041, UNC Chapel Hill, Fassung vom 5. April 2004. https://techreports.cs.unc.edu/papers/95-041.pdf
4. Sorkine-Hornung, O. & Rabinovich, M. (2017): Least-Squares Rigid Motion Using SVD. ETH Zürich. https://igl.ethz.ch/projects/ARAP/svd_rot.pdf
5. Placed, J. A. et al. (2023): A Survey on Active Simultaneous Localization and Mapping. IEEE Transactions on Robotics 39(3), 1686-1705. https://doi.org/10.1109/TRO.2023.3248510 (gelesene Fassung: https://arxiv.org/abs/2207.00254)
6. Zhang, Z. & Scaramuzza, D. (2018): A Tutorial on Quantitative Trajectory Evaluation for Visual(-Inertial) Odometry. IROS, 7244-7251. https://doi.org/10.1109/IROS.2018.8593941
7. Xu, W. & Zhang, F. (2021): FAST-LIO. IEEE Robotics and Automation Letters 6(2), 3317-3324. https://doi.org/10.1109/LRA.2021.3064227
8. Xu, W. et al. (2022): FAST-LIO2: Fast Direct LiDAR-Inertial Odometry. IEEE Transactions on Robotics 38(4), 2053-2073. https://doi.org/10.1109/TRO.2022.3141876
