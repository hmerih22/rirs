import { plural } from './plural';

// Besedila iz kriterijev sprejemljivosti so dobesedna.
export const Messages = {
  validation: {
    invalidInput: 'Neveljavni podatki',
  },
  auth: {
    emailTaken: 'Račun s to e-pošto že obstaja',
    invalidCredentials: 'Napačna e-pošta ali geslo',
    passwordTooShort: 'Geslo mora imeti vsaj 8 znakov',
    passwordTooLong: 'Geslo je predolgo, največ 72 znakov',
    passwordRequired: 'Vnesi geslo',
    firstNameRequired: 'Vnesi ime',
    lastNameRequired: 'Vnesi priimek',
    nameTooLong: 'Vnos je predolg, največ 100 znakov',
    emailInvalid: 'Vnesi veljaven e-poštni naslov',
    unauthorized: 'Za dostop se prijavi.',
  },
  access: {
    notFound: 'Ta stran ne obstaja',
  },
  members: {
    notFound: 'Član ne obstaja.',
    forbidden: 'Vidiš lahko samo svoje podatke.',
    blocked: 'Tvoj račun je blokiran. Obrni se na knjižnico.',
    roleInvalid: 'Vloga mora biti READER, LIBRARIAN ali ADMIN.',
    ownRole: 'Svoje vloge ne moreš spremeniti.',
    queryInvalid: 'Iskalni niz je lahko dolg največ 100 znakov',
  },
  authors: {
    notFound: 'Avtor ne obstaja.',
    hasBooks:
      'Avtorja, ki je naveden pri vsaj eni knjigi, ni mogoče izbrisati.',
    firstNameRequired: 'Vnesi ime',
    lastNameRequired: 'Vnesi priimek',
    textTooLong: 'Vnos je predolg, največ 100 znakov',
    biographyTooLong: 'Življenjepis je predolg, največ 2000 znakov',
    birthDateInvalid: 'Vnesi veljaven datum v obliki LLLL-MM-DD',
    queryInvalid: 'Iskalni niz je lahko dolg največ 100 znakov',
  },
  books: {
    notFound: 'Knjiga ne obstaja.',
    isbnTaken: 'Knjiga s tem ISBN že obstaja',
    hasLoans: 'Knjige z zgodovino izposoj ni mogoče izbrisati.',
    hasActiveReservations:
      'Knjige z aktivnimi rezervacijami ni mogoče izbrisati.',
    titleRequired: 'Vnesi naslov',
    titleTooLong: 'Naslov je predolg, največ 255 znakov',
    authorsRequired: 'Izberi vsaj enega avtorja',
    authorNotFound: 'Izbrani avtor ne obstaja.',
    genreRequired: 'Vnesi žanr',
    genreTooLong: 'Žanr je predolg, največ 100 znakov',
    isbnRequired: 'Vnesi ISBN',
    isbnInvalid: 'ISBN mora imeti 13 števk',
    yearInvalid: 'Leto izida mora biti celo število med 1000 in 2100',
    languageTooLong: 'Jezik je predolg, največ 50 znakov',
    descriptionTooLong: 'Opis je predolg, največ 5000 znakov',
    queryTooShort: 'Iskalni niz mora imeti vsaj 3 znake',
    queryTooLong: 'Iskalni niz je lahko dolg največ 100 znakov',
    availableInvalid: 'Vrednost je lahko samo true ali false',
    pageInvalid: 'Neveljavna številka strani',
  },
  copies: {
    notFound: 'Izvod ne obstaja.',
    inventoryTaken: 'Izvod s to inventarno številko že obstaja.',
    hasLoans:
      'Izvoda z zgodovino izposoj ni mogoče izbrisati. Označi ga kot izgubljenega.',
    reserved: 'Rezerviranega izvoda ni mogoče izbrisati.',
    statusLocked:
      'Izposojenemu ali rezerviranemu izvodu ni mogoče ročno spremeniti stanja.',
    inventoryRequired: 'Vnesi inventarno številko',
    inventoryTooLong: 'Inventarna številka je predolga, največ 20 znakov',
    shelfTooLong: 'Oznaka police je predolga, največ 50 znakov',
    statusInvalid: 'Stanje je lahko samo AVAILABLE ali LOST.',
  },
  // izid preverjanja: oznaka z W-05, če je pravilo izpolnjeno, sicer razlog
  loans: {
    notFound: 'Izposoja ne obstaja.',
    memberRequired: 'Izberi člana',
    memberNotBlocked: 'Član ni blokiran',
    memberBlocked: 'Član je blokiran.',
    belowMaxLoans: (max: number) =>
      `Manj kot ${max} ${plural(max, ['aktivna izposoja', 'aktivni izposoji', 'aktivne izposoje', 'aktivnih izposoj'])}`,
    maxLoans: (max: number) =>
      `Član ima ${max} ${plural(max, ['aktivno izposojo', 'aktivni izposoji', 'aktivne izposoje', 'aktivnih izposoj'])}, kar je največ dovoljeno.`,
    withinFineLimit: (limit: string) => `Zamudnina do ${limit}`,
    fineLimit: (fine: string, limit: string) =>
      `Član ima neplačano zamudnino ${fine}, kar presega mejo ${limit}.`,
    copyAvailable: 'Izvod je prost',
    copyReservedForMember: 'Izvod je rezerviran za tega člana',
    copyNotFound: (inv: string) => `Izvod ${inv} ne obstaja.`,
    copyOnLoan: (inv: string) => `Izvod ${inv} je že izposojen.`,
    copyReservedForOther: (inv: string) =>
      `Izvod ${inv} je rezerviran za drugega člana.`,
    copyLost: (inv: string) => `Izvod ${inv} je označen kot izgubljen.`,
    noSameTitle: 'Član nima izposojenega istega naslova',
    sameTitle: 'Član ima ta naslov že izposojen.',
  },
  // US-08: podaljšanje izposoje (specifikacija 001)
  extensions: {
    extended: (date: string) => `Izposoja je podaljšana do ${date}.`,
    maxExtensions: (max: number) =>
      `Izposoje ni mogoče več podaljšati, ${plural(max, ['doseženo je', 'dosežena sta', 'dosežena so', 'doseženih je'])} ${max} ${plural(max, ['podaljšanje', 'podaljšanji', 'podaljšanja', 'podaljšanj'])}.`,
    waitingReservation:
      'Izposoje ni mogoče podaljšati, ker naslov čaka drug bralec.',
    overdue: 'Zamujene izposoje ni mogoče podaljšati. Knjigo vrni v knjižnici.',
  },
  // US-15: pravila izposoje (specifikacija 002)
  settings: {
    saved: 'Pravila so shranjena.',
    unchanged: 'Nobeno pravilo ni spremenjeno.',
    required: 'Vnesi vrednost.',
    positiveInteger: 'Vnesi pozitivno celo število.',
    amount: 'Vnesi znesek ≥ 0 z največ dvema decimalkama.',
    maxExtensions: 'Največ podaljšanj je lahko 1 ali 2.',
  },
  returns: {
    notOnLoan: (inv: string) => `Izvod ${inv} ni izposojen`,
  },
  reservations: {
    bookRequired: 'Izberi knjigo',
    notFound: 'Rezervacija ne obstaja.',
    copyAvailable: 'Naslov ima prost izvod, zato ga ni mogoče rezervirati.',
    maxReservations: (max: number) =>
      `Imaš že ${max} ${plural(max, ['aktivno rezervacijo', 'aktivni rezervaciji', 'aktivne rezervacije', 'aktivnih rezervacij'])}`,
    duplicate: 'Ta naslov že imaš rezerviran.',
    alreadyLoaned: 'Ta naslov že imaš izposojen.',
    notOwner: 'Prekličeš lahko samo svojo rezervacijo.',
    notActive: 'Rezervacija ni več aktivna, zato je ni mogoče preklicati.',
  },
  database: {
    duplicate: 'Zapis s temi podatki že obstaja.',
    relationConflict: 'Zapis je povezan z drugimi podatki.',
    notFound: 'Zapis ne obstaja.',
    unexpected: 'Prišlo je do napake na strežniku.',
  },
} as const;
