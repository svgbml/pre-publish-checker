# Publiceercheck

Controleert een repository voordat je hem openbaar maakt: e-mailadressen, namen, sleutels en wachtwoorden, fotolocaties en meer. Ook in oude versies van bestanden en in de gegevens bij commits. [Git zet je naam en e-mailadres in elke commit](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup), en een bestand dat je verwijdert blijft [leesbaar in de geschiedenis](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

Je bestanden blijven op je eigen computer. Zodra je een map opent, blokkeert de browser elke verbinding met internet.

*English: checks a repository for email addresses, names, keys and photo locations before you make it public, including old versions and commit authors. Runs offline in your browser; use the English button at the top.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Het voorbeeld in Publiceercheck" width="1200"></picture>
<!-- screenshots:end -->

## Gebruiken

1. Download `Pre-publish-Checker.html` bij [Releases](../../releases/latest) en dubbelklik erop.
2. Sleep de map van je repository in het venster. Neem de map die je met git of GitHub Desktop hebt gekloond: in een gedownloade zip zit geen geschiedenis.
3. Vul bij *Eigen lijsten* woorden in die nergens mogen staan, zoals je achternaam of studentnummer.
4. Los de rode punten op en bekijk de gele zelf.

Op het startscherm staat een verzonnen voorbeeld.

## Wat het vindt

| Oplossen | Nakijken |
| --- | --- |
| E-mailadres van de maker bij commits en tags | E-mailadres in een bestand of commitbericht |
| Sleutels van onder andere GitHub, AWS, Google, OpenAI, Anthropic, Slack, Discord en Stripe | Tekst die op een sleutel of wachtwoord lijkt |
| Bestanden als `.env`, `id_rsa` en `.keystore` | Naam bij commits |
| GPS-locatie in foto's en video's | Naam van de maker in Word, Excel, PowerPoint, pdf en foto's |
| Geldig IBAN of BSN | Nederlands telefoonnummer of adres |
| Woorden uit je eigen lijst | Pad met je gebruikersnaam, zoals `C:\Users\…` |
| | `.ab1`-, `.fsa`- en `.hid`-bestanden, en bestanden die niet te lezen zijn |

Bij elk punt staat of het in de huidige bestanden zit of alleen in de geschiedenis, en hoe je het oplost.

## Internet en updates

Het gedownloade programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is. Dat kun je uitzetten bij *Uitleg*. In Chrome en Edge vervangt *Bijwerken* het eigen bestand; andere browsers downloaden het nieuwe. Met een map open kan het programma niets versturen of ophalen, tot je op *Leegmaken* klikt.

## Waar je op moet letten

- Een naam die niet in je woordenlijst staat, wordt niet herkend. Tekst in afbeeldingen en pdf's wordt niet gelezen.
- Issues, pull requests, releases en overschreven commits op GitHub zitten niet in je map en worden dus niet gecontroleerd.
- Heeft een sleutel openbaar gestaan, trek hem dan in. Verwijderen is niet genoeg.
- Bestanden die git overslaat door `.gitignore` worden geteld, niet gecontroleerd.
- Een gedeeltelijke kloon (`--depth`) wordt gemeld als onvolledig.
- Voor sleutels alleen bestaan uitgebreidere programma's, zoals [Gitleaks](https://github.com/gitleaks/gitleaks).

## Voor ontwikkelaars

Geschreven in JavaScript, zodat het zonder installatie in de browser werkt en dezelfde code ook in Node draait. Er zijn geen dependencies. `git.js` leest de map `.git`, `rules.js` bevat de regels voor één bestand, `check.js` loopt de hele map na, `app.js` is de interface en `text.js` bevat de teksten. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test                      # tests, met verzonnen repositories (git en python3 nodig)
node build.js                    # maakt dist/Pre-publish-Checker.html
node cli.js map --words lijst    # zelfde controle zonder browser; --ok voor wat openbaar mag, --nl voor Nederlands
```

`cli.js` eindigt met code 0 (niets ernstigs), 1 (niet openbaar maken) of 2 (geschiedenis niet volledig gecontroleerd). Bewaar je eigen woordenlijst buiten de repository.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js` en start bij *Actions* de workflow *Release*. Die zet het programma ook op de branch `program`, waar de updater kijkt. De repository moet daarvoor openbaar zijn.
