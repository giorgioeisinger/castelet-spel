# Le trésor du Castelet

Een speurtochtspel voor kinderen van 6 tot 9 jaar om basis-Frans te leren voor op vakantie.
Het speelt zich af op camping Le Castelet (Saint-Jean-de-Muzols, Ardèche), volgens de plattegrond uit de brochure van de camping.
Zelfgemaakt fanspel, niet van de camping zelf.

- Spelen: open de GitHub Pages-link in Chrome (Android of laptop) en kies "Toevoegen aan startscherm".
- De microfoon gebruikt de spraakherkenning van Chrome (heeft internet nodig).
- Naam, plaatsnummer en punten worden alleen op het toestel zelf bewaard.

## 3D-camping
De camping is ook in 3D te bekijken (`world3d.js`, met three.js r170 in `three.module.min.js`).
Alles staat op ware grootte: 1 eenheid is 1 meter (de staanplaatsen van 80-90 m² geven de schaal: 1 kaartpunt = 0,13 m). Het kind is 1,17 m, volwassenen 1,6-1,85 m. Bij het instellen kies je jongen of meisje.
Lopen: tik op de grond of gebruik de joystick linksonder (omhoog = vooruit, opzij = draaien). Met de knop rechtsonder wissel je tussen 3D en de kaart.
Rechtsboven wissel je tussen de camera achter het kind en door de ogen van het kind.
De camping loopt af naar de rivier: een stenen muur met hellingen bij de paden, plaatsen op terrassen. De hoogtes zijn geschat.
In het zwembad kun je springen en zwemmen; wie in de rivier springt, drijft weg en gaat met een knop terug naar de speeltuin.

## Speurtocht
De kompasknop 🧭 bovenin toont de volgende opdracht. De 14 opdrachten staan in een vaste volgorde (`QUEST` in `index.html`), van groeten en tellen tot bestellen, het weer en het lichaam. Na elke opdracht krijgt het kind een hint (Frans en Nederlands) naar de volgende persoon. In 3D wijzen een gele pijl bij het kind en een lichtzuil bij de persoon de weg. Een opdracht die al gedaan is, wordt overgeslagen.

## Level 2
Na de hele speurtocht van level 1 gaat level 2 open (`QUEST2`, 8 opdrachten): "je ne comprends pas", tellen tot 20, betalen, familie, kleren, de weg vragen, pijn en gevoelens, en de dagen en de tijd.

## Het woordenhoekje
In de mini-club kan het kind altijd oefenen, los van de speurtocht. Er zijn vijf spelvormen: luister en tik, memory (plaatje bij woord), verbinden, zeg het (microfoon) en goed of fout. Elk level heeft eigen onderwerpen (`WORDS`/`WT` in `index.html`). De beste score per spel wordt bewaard als sterren.
