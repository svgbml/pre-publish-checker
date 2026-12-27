'use strict';
const TEXT = {
  nl: {
    app: 'Publiceercheck', choose: 'Open een projectmap', release: 'Laat los om te controleren',
    startTitle: 'Wat staat er straks openbaar?',
    startText: 'Sleep de map van een repository in dit venster voordat je hem openbaar maakt. Je ziet welke e-mailadressen, namen, sleutels en fotolocaties erin staan, ook in oude versies en in de namen bij de commits.',
    example: 'Open het voorbeeld', privacy: 'Je bestanden blijven op je eigen computer. Na het openen blokkeert de browser elke verbinding.',
    lists: 'Eigen lijsten', words: 'Zoek ook naar', wordsHelp: 'Bijvoorbeeld je achternaam, studentnummer of namen van klasgenoten. Eén per regel.',
    ok: 'Mag openbaar zijn', okHelp: 'Deze gegevens worden niet meer gemeld. Eén per regel.', keep: 'Onthouden op deze computer',
     again: 'Controleer opnieuw', busy: 'Bezig: {n} van {m}', opening: 'Map lezen.', failed: 'Deze map is niet te lezen. Sluit programma’s die hem gebruiken en probeer het opnieuw.', dropFailed: 'Slepen lukt niet in deze browser. Gebruik de knop “Open een projectmap”.', none: 'Er zitten geen bestanden in deze map.',
    several: 'In deze map zitten meerdere repositories. Kies er één:',
    stop: 'Nog niet openbaar maken', stopText: '{n} dingen horen niet openbaar te staan.', stopText1: 'Eén ding hoort niet openbaar te staan.', andCheck: 'Kijk ook {n} andere na.',
    check: 'Eerst nakijken', checkText: '{n} dingen om zelf te beoordelen.', checkText1: 'Eén ding om zelf te beoordelen.', clean: 'Niets gevonden', cleanText: 'Dit programma herkent niet alles. Kijk zelf nog naar namen, afbeeldingen en screenshots.',
    partly: 'Niets gevonden, maar niet alles is gecontroleerd',
    checked: 'Gecontroleerd: {files} bestanden, {versions} opgeslagen versies en {commits} commits.', ignored: '{n} bestanden slaat git over door .gitignore. Die zijn niet gecontroleerd; zet ze dus niet met de hand op GitHub.',
    history: {
      full: 'De hele geschiedenis in deze map is gecontroleerd.', none: 'De geschiedenis is niet gecontroleerd: er zit geen .git-map in. Oude versies en e-mailadressen bij commits kunnen dus nog iets bevatten. Open de map die je met git of GitHub Desktop hebt gekloond, geen gedownloade zip.',
      part: 'De geschiedenis is maar deels gecontroleerd, want een deel ontbreekt in deze map. Kloon de repository opnieuw en volledig.', failed: 'De geschiedenis kon niet worden gelezen. Kloon de repository opnieuw en volledig.', empty: 'Er zijn nog geen commits.',
    },
    allow: 'Mag openbaar', save: 'Lijst opslaan', saveName: 'publiceercheck.txt', fix: 'Zo los je het op', hidden: '{n} verborgen omdat ze openbaar mogen zijn.',
    state: { now: 'in de huidige bestanden', history: 'alleen in de geschiedenis', new: 'nog niet gecommit' }, stateAuthor: 'bij commits',
    line: 'regel {n}', commit: 'commit {id}', author: 'auteur van commit {id}', message: 'bericht van {id}', branch: 'naam van branch of tag', more: 'en nog {n}',
    levels: { stop: 'Oplossen', check: 'Nakijken' },
    notes: { large: 'groter dan 40 MB', damaged: 'beschadigd of niet te lezen', zip: 'een deel van het archief is overgeslagen', pdf: 'tekst in een pdf wordt niet gelezen', packed: 'ingepakt of oud bestandstype' },
    rules: {
      authorEmail: ['E-mailadres bij commits', 'Bij elke commit staat het e-mailadres van de maker. In een openbare repository kan iedereen dat lezen.', 'Zet op GitHub “Keep my email addresses private” en “Block command line pushes that expose my email” aan, en gebruik het noreply-adres dat daar staat. Oude commits veranderen daar niet door. Is de geschiedenis niet nodig, maak dan een nieuwe repository met één nieuwe commit. Wil je de geschiedenis houden, herschrijf die dan met git filter-repo.', 'https://github.com/settings/emails'],
      key: ['Sleutel of wachtwoord', 'Met deze tekst kan iemand anders in je account of dienst.', 'Trek de sleutel eerst in bij de dienst en maak een nieuwe. Alleen verwijderen is niet genoeg, want oude versies blijven leesbaar.', 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository'],
      keyFile: ['Bestand met sleutels', 'Dit soort bestand bevat meestal een sleutel of wachtwoord.', 'Zet de naam in .gitignore en haal het bestand ook uit de geschiedenis. Heeft het al openbaar gestaan, vervang dan de sleutel.', 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository'],
      location: ['Locatie in foto of video', 'In het bestand staat waar het is gemaakt.', 'Sla de foto op zonder locatie: in Windows via Eigenschappen, Details, “Eigenschappen en persoonlijke gegevens verwijderen”. Een screenshot van de foto heeft ook geen locatie.'],
      iban: ['Rekeningnummer', 'Dit is een geldig IBAN.', 'Vervang het door een verzonnen nummer.'],
      bsn: ['Burgerservicenummer', 'Dit nummer voldoet aan de elfproef.', 'Verwijder het, ook uit de geschiedenis.'],
      word: ['Tekst uit je eigen lijst', 'Deze tekst heb je zelf opgegeven.', 'Vervang de tekst, ook in bestandsnamen en oude versies.'],
      maybeKey: ['Mogelijk een sleutel', 'Dit lijkt op een sleutel of wachtwoord, maar het programma weet het niet zeker.', 'Is het echt een sleutel, trek die dan in en maak een nieuwe.'],
      email: ['E-mailadres in een bestand', 'Kijk of dit adres openbaar mag zijn.', 'Vervang het adres of haal het weg.'],
      authorName: ['Naam bij commits', 'Deze naam staat bij de commits.', 'Wil je je naam niet tonen, stel dan je gebruikersnaam in met git config --global user.name en maak de geschiedenis opnieuw.'],
      property: ['Naam in de bestandseigenschappen', 'Word, Excel, pdf’s en foto’s bewaren de naam van de maker.', 'Verwijder de eigenschappen in Word of Excel via Bestand, Info, Controleren op problemen, Document controleren.'],
      phone: ['Telefoonnummer', 'Dit lijkt op een Nederlands telefoonnummer.', 'Vervang het door een verzonnen nummer.'],
      address: ['Adres', 'Dit lijkt op een straat met huisnummer.', 'Vervang het als het van een echt persoon is.'],
      homePath: ['Map met gebruikersnaam', 'Dit pad laat je gebruikersnaam op je computer zien.', 'Gebruik een pad dat begint bij de projectmap.'],
      trace: ['Meetbestand van een sequencer', 'In .ab1-, .fsa- en .hid-bestanden staan de samplenaam en vaak de gebruiker en het apparaat.', 'Haal de namen uit .ab1- en .fsa-bestanden met de Trace-anonimiseerder. Het DNA-profiel zelf blijft herleidbaar.', 'https://github.com/svgbml/trace-anonymiser'],
      unread: ['Niet helemaal gecontroleerd', 'Deze bestanden kan het programma niet of maar deels lezen.', 'Open ze zelf en kijk of er persoonlijke gegevens in staan.'],
    },
   
    limits: ['Alleen bekende patronen en je eigen woordenlijst worden gevonden. Een naam die niet in de lijst staat, herkent het programma niet.',
      'Tekst in afbeeldingen, zoals een naam op een screenshot, wordt niet gelezen. Tekst in pdf’s ook niet.',
      'Op GitHub kan meer staan dan in deze map: issues, pull requests, releases en commits die je hebt overschreven.',
      'Heeft een sleutel ooit openbaar gestaan, trek hem dan in. Verwijderen maakt hem niet weer geheim.',
      'Stashes en losse commits die bij geen branch of tag horen, worden overgeslagen, omdat git die niet pusht.',
      'Bestanden boven 40 MB worden overgeslagen en gemeld.'],
   
  },
  en: {
    app: 'Pre-publish Checker', choose: 'Open a project folder', release: 'Drop to check',
    startTitle: 'What will be public?',
    startText: 'Drop a repository folder in this window before you make it public. You see which email addresses, names, keys and photo locations are in it, including old versions and the names on commits.',
    example: 'Open the example', privacy: 'Your files stay on your own computer. After opening, the browser blocks every connection.',
    lists: 'Your own lists', words: 'Also search for', wordsHelp: 'For example your surname, student number or names of classmates. One per line.',
    ok: 'May be public', okHelp: 'These are no longer reported. One per line.', keep: 'Remember on this computer',
     again: 'Check again', busy: 'Working: {n} of {m}', opening: 'Reading the folder.', failed: 'This folder cannot be read. Close programs that use it and try again.', dropFailed: 'Dropping does not work in this browser. Use the “Open a project folder” button.', none: 'There are no files in this folder.',
    several: 'This folder holds more than one repository. Choose one:',
    stop: 'Do not publish yet', stopText: '{n} things should not be public.', stopText1: 'One thing should not be public.', andCheck: 'Look at {n} more as well.',
    check: 'Look at this first', checkText: '{n} things to judge yourself.', checkText1: 'One thing to judge yourself.', clean: 'Nothing found', cleanText: 'This program does not recognise everything. Still look at names, images and screenshots yourself.',
    partly: 'Nothing found, but not everything was checked',
    checked: 'Checked: {files} files, {versions} stored versions and {commits} commits.', ignored: 'Git skips {n} files because of .gitignore. They were not checked, so do not upload them to GitHub by hand.',
    history: {
      full: 'The whole history in this folder was checked.', none: 'The history was not checked: there is no .git folder. Old versions and email addresses on commits can still hold something. Open the folder you cloned with git or GitHub Desktop, not a downloaded zip.',
      part: 'Only part of the history was checked, because some of it is missing from this folder. Clone the repository again in full.', failed: 'The history could not be read. Clone the repository again in full.', empty: 'There are no commits yet.',
    },
    allow: 'May be public', save: 'Save list', saveName: 'pre-publish-check.txt', fix: 'How to fix it', hidden: '{n} hidden because they may be public.',
    state: { now: 'in the current files', history: 'only in the history', new: 'not committed yet' }, stateAuthor: 'on commits',
    line: 'line {n}', commit: 'commit {id}', author: 'author of commit {id}', message: 'message of {id}', branch: 'branch or tag name', more: 'and {n} more',
    levels: { stop: 'Fix', check: 'Look at' },
    notes: { large: 'larger than 40 MB', damaged: 'damaged or unreadable', zip: 'part of the archive was skipped', pdf: 'text in a PDF is not read', packed: 'packed or old file type' },
    rules: {
      authorEmail: ['Email address on commits', 'Every commit carries the email address of its author. In a public repository anyone can read it.', 'On GitHub, turn on “Keep my email addresses private” and “Block command line pushes that expose my email”, and use the noreply address shown there. That does not change old commits. If you do not need the history, make a new repository with one new commit. To keep the history, rewrite it with git filter-repo.', 'https://github.com/settings/emails'],
      key: ['Key or password', 'With this text someone else can get into your account or service.', 'First revoke the key at the service and make a new one. Deleting it is not enough, because old versions stay readable.', 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository'],
      keyFile: ['File that holds keys', 'This kind of file usually holds a key or password.', 'Add its name to .gitignore and remove the file from the history too. If it has been public, replace the key.', 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository'],
      location: ['Location in photo or video', 'The file says where it was made.', 'Save the photo without its location: in Windows under Properties, Details, “Remove Properties and Personal Information”. A screenshot of the photo has no location either.'],
      iban: ['Bank account number', 'This is a valid IBAN.', 'Replace it with an invented number.'],
      bsn: ['Dutch citizen service number', 'This number passes the check for a BSN.', 'Remove it, also from the history.'],
      word: ['Text from your own list', 'You entered this text yourself.', 'Replace the text, also in file names and old versions.'],
      maybeKey: ['Possibly a key', 'This looks like a key or password, but the program is not sure.', 'If it is a real key, revoke it and make a new one.'],
      email: ['Email address in a file', 'Check whether this address may be public.', 'Replace the address or take it out.'],
      authorName: ['Name on commits', 'This name is on the commits.', 'If you do not want to show your name, set your username with git config --global user.name and make the history again.'],
      property: ['Name in the file properties', 'Word, Excel, PDF and photo files keep the name of their author.', 'Remove the properties in Word or Excel under File, Info, Check for Issues, Inspect Document.'],
      phone: ['Phone number', 'This looks like a Dutch phone number.', 'Replace it with an invented number.'],
      address: ['Address', 'This looks like a Dutch street and house number.', 'Replace it if it belongs to a real person.'],
      homePath: ['Folder with a username', 'This path shows the username on your computer.', 'Use a path that starts at the project folder.'],
      trace: ['Sequencer data file', '.ab1, .fsa and .hid files hold the sample name and often the user and instrument.', 'Take the names out of .ab1 and .fsa files with Trace Anonymiser. The DNA profile itself can still lead to a person.', 'https://github.com/svgbml/trace-anonymiser'],
      unread: ['Not fully checked', 'The program cannot read these files, or only in part.', 'Open them yourself and look for personal details.'],
    },
   
    limits: ['Only known patterns and your own word list are found. The program does not recognise a name that is not in the list.',
      'Text in images, such as a name on a screenshot, is not read. Neither is text in PDFs.',
      'GitHub can hold more than this folder: issues, pull requests, releases and commits you have overwritten.',
      'If a key was ever public, revoke it. Deleting it does not make it secret again.',
      'Stashes and loose commits that belong to no branch or tag are skipped, because git does not push them.',
      'Files over 40 MB are skipped and reported.'],
   
  },
};
TEXT.fill = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
TEXT.place = (T, p) => {
  const id = p.commit?.slice(0, 7), line = p.line ? ', ' + TEXT.fill(T.line, { n: p.line }) : '';
  if (p.kind === 'author') return TEXT.fill(T.author, { id });
  if (p.kind === 'message') return TEXT.fill(T.message, { id });
  if (p.kind === 'branch') return `${T.branch}: ${p.path}`;
  return p.path + line + (p.state === 'history' ? `, ${TEXT.fill(T.commit, { id })}` : '');
};
// Where a finding is, in one phrase: current files win over history.
TEXT.state = (T, f) => (f.places.every((p) => p.kind === 'author' || p.kind === 'message') ? T.stateAuthor : T.state[['now', 'new', 'history'].find((s) => f.places.some((p) => p.state === s && p.kind !== 'author' && p.kind !== 'message'))]);
TEXT.checked = (T, stats) => [TEXT.fill(T.checked, stats), T.history[stats.history], stats.ignored ? TEXT.fill(T.ignored, { n: stats.ignored }) : ''].filter(Boolean);
TEXT.report = (T, findings, stats) => {
  const out = [];
  let rule = null;
  for (const f of findings) {
    if (f.rule !== rule) { rule = f.rule; out.push('', `${T.levels[f.level].toUpperCase()}: ${T.rules[rule][0]}`); }
    out.push(`  ${f.shown}${f.note ? ` (${T.notes[f.note]})` : ''} [${TEXT.state(T, f)}]`, ...f.places.slice(0, 5).map((p) => '    ' + TEXT.place(T, p)));
    if (f.places.length > 5) out.push('    ' + TEXT.fill(T.more, { n: f.places.length - 5 }));
  }
  return [...(findings.length ? out.slice(1) : [stats.history === 'full' ? T.clean : T.partly]), '', ...TEXT.checked(T, stats)].join('\n');
};
if (typeof module !== 'undefined') module.exports = globalThis.TEXT = TEXT;
