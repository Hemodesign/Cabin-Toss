# Pölkky

Pölkky on keilojen heittopeli selaimeen, tietokoneelle ja puhelimelle. Pelaa yksin ennätystä vastaan tai 2–12 pelaajan kesken vuorotellen samalla laitteella.

**[Pelaa selaimessa](https://hemodesign.github.io/Cabin-Toss/)**

<p>
  <img src="esittely/tietokone.jpg" alt="Peli tietokoneella: keilat kesäisellä mökkipihalla ja kolmen pelaajan pistetilanne" height="330">
  <img src="esittely/puhelin.jpg" alt="Peli puhelimella talvimaisemassa" height="330">
</p>

## Ominaisuudet

- 3D-näkymä ja fysiikka: keilat kaatuvat, nojaavat ja nousevat pystyyn siihen, mihin ne jäivät
- Yksinpeli ja vuoropeli, tavoitteena tasan 50 pistettä
- Viisi maisemaa ja neljä puulajia
- Toimii hiirellä, kosketuksella ja näppäimistöllä
- Asennettavissa laitteelle, jolloin peli toimii ilman nettiyhteyttä

## Asennus

- **Android sekä tietokoneen Chrome ja Edge:** avaa peli ja paina ”Asenna laitteelle”.
- **iPhone ja iPad:** avaa peli Safarissa ja valitse jakovalikosta ”Lisää Koti-valikkoon”.
- **Yhtenä tiedostona:** avaa [`cabin-toss.html`](cabin-toss.html), paina ”Download raw file” ja avaa ladattu tiedosto selaimessa.

## Ohjaus

| Toiminto | Hiiri tai kosketus | Näppäimistö |
|---|---|---|
| Heitto | tartu kapulaan ja pyyhkäise ylöspäin | välilyönti pohjaan ja irrotus |
| Heitto yläkautta | nosta kapula ylös ja pyyhkäise nopeasti alaspäin | |
| Suunta | pyyhkäisyn suunta, tai raahaa maisemaa sivulle | nuolet |
| Kapulan asento | vedä kapulan päästä tai vierestä, tai kulmanappi, tai hiiren rulla | K |
| Valikko | valikkonappi | Esc |

Pieni ja kevyt liike jää lyhyeksi, kunnon heilautus yltää keiloille ja nopea lentää yli. Pitkä liike nostaa kaarta. Nopea liike ylöspäin on aina heitto, myös kapulan päästä tartuttuna.

## Kehitys

    npm install
    npm test
    npx serve .

Aja `npm run paketoi` jokaisen muutoksen jälkeen. Se kokoaa ladattavan tiedoston ja kansion `lib/` sekä päivittää offline-välimuistin version (`sw.js`), jotta asennetut pelit saavat muutoksen.

| Kansio | Sisältö |
|---|---|
| `src/` | pelin koodi: `game.js` kulku ja valikot, `ele.js` heittoele, `heitto.js` heiton voima ja kaari, `scene.js` 3D-näkymä, `sim.js` säännöt ja fysiikka, `asennus.js` asennus |
| `img/` | maisemat, pinnat ja valikon kuvat |
| `lib/` | three.js, Rapier ja fontit |
| `testit/` | `test.js` testaa säännöt, eleet ja fysiikan. Muut ajavat pelin selaimessa (vaatii Playwrightin) tai mittaavat fysiikkaa, esim. `node testit/peli.mjs kuva 1280 720 hiiri`. |
| `tyokalut/` | paketointi ja kuvien tekoskriptit |

## Oikeudet

© 2026 Hemodesign. Kaikki oikeudet pidätetään, ks. [LICENSE](LICENSE). Kansion `lib/` kirjastoilla ja fonteilla on omat lisenssinsä: [`lib/LISENSSIT.txt`](lib/LISENSSIT.txt).
