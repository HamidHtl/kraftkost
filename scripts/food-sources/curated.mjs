// Kuratierte Listen für das Datenbank-Skript.
// Alle Nährwerte kommen aus den Quellen (BLS, Open Food Facts, McDonald's.at) –
// hier stehen nur Zuordnungen, Namen, Portionsgrößen und Rezepte.
//
// Portionsgrößen sind übliche Durchschnittswerte (Portionen schwanken) -> approx.

/**
 * Österreichische Gerichte.
 *  bls:    BLS-Code mit fertigem Gericht
 *  recipe: [BLS-Code, Gramm][] – Nährwerte werden aus den Zutaten summiert
 *          (Gewicht des fertigen Gerichts = gram total, wenn kein "yieldG")
 *  off:    Suchbegriff für Open Food Facts (Durchschnitt/Median mehrerer Produkte)
 */
export const DISHES = [
  { id: 'schnitzel-schwein', name: 'Schnitzel (Schwein, paniert)', bls: 'Y332132', portionG: 180, aliases: ['Wiener Schnitzel vom Schwein', 'Schweinsschnitzel'] },
  {
    id: 'wiener-schnitzel-kalb',
    name: 'Wiener Schnitzel (Kalb)',
    // Kalbsschnitzel roh 140 g, Mehl 10 g, Ei 25 g, Semmelbrösel 25 g, aufgenommenes Fett 15 g
    recipe: [['U342100', 140], ['E111100', 25], ['B821000', 25], ['Q940000', 15], ['C214200', 10]],
    yieldG: 190,
    portionG: 190,
    aliases: ['Kalbsschnitzel paniert']
  },
  { id: 'putenschnitzel-paniert', name: 'Putenschnitzel paniert', bls: 'Y583312', portionG: 170 },
  { id: 'cordon-bleu', name: 'Cordon bleu (Schwein)', bls: 'Y332832', portionG: 220 },
  {
    id: 'schnitzelsemmel',
    name: 'Schnitzelsemmel',
    recipe: [['B511000', 60], ['Y332132', 120]],
    portionG: 180,
    portionLabel: '1 Stück'
  },
  {
    id: 'leberkaessemmel',
    name: 'Leberkässemmel',
    recipe: [['B511000', 60], ['W256100', 100]],
    portionG: 160,
    portionLabel: '1 Stück',
    aliases: ['Leberkäsesemmel', 'LKS']
  },
  { id: 'leberkaese', name: 'Leberkäse (warm)', bls: 'W256100', portionG: 120, portionLabel: '1 Scheibe' },
  { id: 'kaesekrainer', name: 'Käsekrainer (gegrillt)', bls: 'W255372', portionG: 120, portionLabel: '1 Stück', aliases: ['Eitrige', 'Käsewurst'] },
  {
    id: 'kaesekrainer-semmel',
    name: 'Käsekrainer mit Brot, Senf und Ketchup',
    recipe: [['W255372', 120], ['B511000', 60], ['R132000', 15], ['R141100', 15]],
    portionG: 210,
    portionLabel: '1 Portion'
  },
  {
    id: 'bosna',
    name: 'Bosna',
    // Weißbrot-Weckerl 80 g, Bratwurst 100 g, Zwiebel 20 g, Senf 10 g, Ketchup 10 g, Curry
    recipe: [['B511000', 80], ['W222600', 100], ['X548163', 20], ['R132000', 10], ['R141100', 10]],
    portionG: 220,
    portionLabel: '1 Stück'
  },
  { id: 'bratwurst', name: 'Bratwurst (gebraten)', bls: 'W222600', portionG: 100, portionLabel: '1 Stück' },
  { id: 'frankfurter', name: 'Frankfurter Würstel', bls: 'W213000', portionG: 100, portionLabel: '1 Paar' },
  { id: 'gulasch', name: 'Rindsgulasch', bls: 'Y182912', portionG: 300, aliases: ['Gulasch', 'Saftgulasch'] },
  { id: 'schweinsgulasch', name: 'Schweinsgulasch', bls: 'Y341023', portionG: 300 },
  { id: 'szegediner', name: 'Szegediner Krautfleisch', bls: 'Y341113', portionG: 300 },
  { id: 'gulaschsuppe', name: 'Gulaschsuppe', bls: 'X456143', portionG: 350 },
  { id: 'kaiserschmarrn', name: 'Kaiserschmarrn', bls: 'Y890342', portionG: 280, aliases: ['Kaiserschmarren'] },
  { id: 'palatschinken-marmelade', name: 'Palatschinken mit Marmelade', bls: 'Y818162', portionG: 180, portionLabel: '2 Stück', aliases: ['Palatschinke'] },
  { id: 'marillenknoedel', name: 'Marillenknödel', off: 'marillenknödel', portionG: 200, portionLabel: '2 Stück', aliases: ['Topfenknödel mit Marille'] },
  { id: 'topfenstrudel', name: 'Topfenstrudel', bls: 'D540400', portionG: 130, portionLabel: '1 Stück' },
  { id: 'apfelstrudel', name: 'Apfelstrudel (Wiener)', bls: 'D540100', portionG: 150, portionLabel: '1 Stück' },
  { id: 'sachertorte', name: 'Sachertorte', off: 'sachertorte', portionG: 100, portionLabel: '1 Stück' },
  { id: 'linzer-torte', name: 'Linzer Torte', bls: 'D300500', portionG: 90, portionLabel: '1 Stück' },
  { id: 'gugelhupf', name: 'Gugelhupf', bls: 'D461400', portionG: 80, portionLabel: '1 Stück' },
  { id: 'salzburger-nockerl', name: 'Salzburger Nockerl', bls: 'Y890463', portionG: 200 },
  { id: 'tafelspitz', name: 'Tafelspitz mit Krensauce', bls: 'Y181132', portionG: 250, aliases: ['Rindfleisch gekocht'] },
  { id: 'backhendl', name: 'Backhendl', bls: 'Y561422', portionG: 220, aliases: ['Wiener Backhendl', 'Backhuhn'] },
  { id: 'grillhendl', name: 'Grillhendl (halbes)', bls: 'Y560312', portionG: 350, portionLabel: '1/2 Hendl', aliases: ['Brathendl', 'Hendl'] },
  { id: 'schweinsbraten', name: 'Schweinsbraten', bls: 'Y352212', portionG: 200, aliases: ['Schweinebraten'] },
  { id: 'semmelknoedel', name: 'Semmelknödel', bls: 'E606032', portionG: 100, portionLabel: '1 Stück', aliases: ['Knödel'] },
  { id: 'kartoffelknoedel', name: 'Erdäpfelknödel', bls: 'K241232', portionG: 100, portionLabel: '1 Stück', aliases: ['Kartoffelknödel', 'Knödel'] },
  { id: 'speckknoedel', name: 'Speckknödel (Tiroler)', bls: 'X981252', portionG: 120, portionLabel: '1 Stück' },
  { id: 'germknoedel', name: 'Germknödel', bls: 'X985162', portionG: 200, portionLabel: '1 Stück' },
  { id: 'erdaepfelsalat', name: 'Erdäpfelsalat', bls: 'X1A2010', portionG: 200, aliases: ['Kartoffelsalat'] },
  { id: 'frittatensuppe', name: 'Frittatensuppe', bls: 'X422163', portionG: 300, aliases: ['Rindsuppe mit Frittaten'] },
  { id: 'krapfen', name: 'Krapfen (Marmelade)', bls: 'D7A6400', portionG: 70, portionLabel: '1 Stück', aliases: ['Faschingskrapfen'] },
  { id: 'pommes-portion', name: 'Pommes frites (Portion)', bls: 'K130592', portionG: 150, aliases: ['Fritten'] },
  { id: 'spaetzle', name: 'Spätzle (gekocht)', bls: 'X741112', portionG: 200, aliases: ['Nockerl'] },
  { id: 'reis-gekocht', name: 'Reis (gekocht)', bls: 'X820162', portionG: 180 },
  { id: 'nudeln-gekocht', name: 'Nudeln (gekocht)', bls: 'E401032', portionG: 220, aliases: ['Spaghetti gekocht', 'Pasta'] },
  { id: 'pizza-margherita', name: 'Pizza (Durchschnitt)', off: 'pizza margherita', portionG: 350, portionLabel: '1 Pizza' },
  { id: 'kebab', name: 'Döner Kebab (Huhn)', recipe: [['B511000', 120], ['V422072', 120], ['M172500', 30]], yieldG: 350, portionG: 350, portionLabel: '1 Stück', aliases: ['Döner', 'Kebab'] },
  { id: 'spiegelei', name: 'Spiegelei', bls: 'Y710142', portionG: 60, portionLabel: '1 Stück' },
  { id: 'eierspeis', name: 'Eierspeis (Rührei)', bls: 'Y720143', portionG: 150, aliases: ['Rührei'] }
];

/**
 * Backwaren. Pro Händler wird in Open Food Facts gesucht.
 * Wenn nichts Passendes gefunden wird, gibt es einen allgemeinen Eintrag aus dem BLS
 * (Durchschnitt) und der Händler steht in der Fehlliste.
 */
export const BAKERY = [
  { id: 'semmel', name: 'Semmel', terms: ['semmel', 'semmeln'], match: /semmel/i, not: /knödel|brösel|kaiser|hand|vollkorn|dinkel/i, bls: 'B511000', pieceG: 50, aliases: ['Brötchen'] },
  { id: 'kaisersemmel', name: 'Kaisersemmel', terms: ['kaisersemmel'], match: /kaiser/i, bls: 'B511000', pieceG: 55 },
  { id: 'handsemmel', name: 'Handsemmel', terms: ['handsemmel'], match: /handsemmel/i, bls: 'B511000', pieceG: 60 },
  { id: 'salzstangerl', name: 'Salzstangerl', terms: ['salzstangerl'], match: /salzstang/i, not: /laugen|brezel/i, bls: 'B511100', pieceG: 65 },
  { id: 'laugenstange', name: 'Laugenstange', terms: ['laugenstange', 'laugenstangerl'], match: /laugen.*stang/i, bls: 'B723000', pieceG: 75 },
  { id: 'laugenbrezel', name: 'Laugenbrezel', terms: ['laugenbrezel', 'brezel'], match: /brezel|breze/i, not: /salzbrezel|knabber|mini|snack|schoko/i, bls: 'B723000', pieceG: 85, aliases: ['Breze'] },
  { id: 'croissant', name: 'Croissant', terms: ['croissant'], match: /croissant/i, not: /schoko|nougat|nuss|marzipan|vanille|füll/i, bls: 'D771600', pieceG: 55 },
  { id: 'butterkipferl', name: 'Butterkipferl', terms: ['butterkipferl', 'kipferl'], match: /kipferl/i, not: /vanille|nuss|mohn/i, bls: 'D771600', pieceG: 50 },
  { id: 'kornspitz', name: 'Kornspitz', terms: ['kornspitz'], match: /kornspitz/i, bls: 'B591000', pieceG: 65, aliases: ['Mehrkornweckerl'] },
  { id: 'vollkornweckerl', name: 'Vollkornweckerl', terms: ['vollkornweckerl', 'vollkornbrötchen'], match: /vollkorn.*(weck|brötch|semmel)/i, bls: 'B401000', pieceG: 65 },
  { id: 'toastbrot', name: 'Toastbrot', terms: ['toastbrot', 'toast'], match: /toast/i, not: /vollkorn|dinkel/i, bls: 'B314000', pieceG: 25, pieceLabel: '1 Scheibe' },
  { id: 'topfengolatsche', name: 'Topfengolatsche', terms: ['topfengolatsche', 'golatsche'], match: /golatsche|topfentasche/i, bls: 'D471700', pieceG: 100, aliases: ['Quarktasche'] },
  { id: 'nussschnecke', name: 'Nussschnecke', terms: ['nussschnecke'], match: /nuss.?schnecke/i, bls: 'D7A5100', pieceG: 100 },
  { id: 'plunder', name: 'Plunder (Topfen/Vanille)', terms: ['plunder'], match: /plunder/i, bls: 'D7A7100', pieceG: 90, aliases: ['Plundergebäck'] },
  { id: 'krapfen', name: 'Krapfen', terms: ['krapfen'], match: /krapfen/i, not: /husaren/i, bls: 'D7A6400', pieceG: 70 },
  { id: 'pizzaschnecke', name: 'Pizzaschnecke', terms: ['pizzaschnecke'], match: /pizza.?schnecke/i, bls: 'X987112', pieceG: 100 },
  { id: 'schinken-kaese-stangerl', name: 'Schinken-Käse-Stangerl', terms: ['schinken käse stangerl', 'schinken-käse'], match: /schinken.*käse.*(stang|weck|gebäck)|käse.*schinken.*(stang|gebäck)/i, bls: 'B723600', pieceG: 100, aliases: ['Schinken-Käse-Gebäck'] },
  { id: 'mohnflesserl', name: 'Mohnflesserl', terms: ['mohnflesserl'], match: /flesserl/i, bls: 'B516400', pieceG: 60 },
  { id: 'schwarzbrot', name: 'Bauernbrot', terms: ['bauernbrot'], match: /bauernbrot/i, bls: 'B271000', pieceG: 50, pieceLabel: '1 Scheibe', aliases: ['Mischbrot', 'Schwarzbrot'] }
];

export const STORES = ['Billa', 'Spar', 'Hofer'];

/** Open Food Facts Marken (Tag-Slugs), Österreich-Server */
export const OFF_BRANDS = [
  'clever', 'ja-naturlich', 'billa', 'billa-bio', 'billa-corso',
  's-budget', 'spar', 'spar-natur-pur', 'spar-premium', 'spar-vital', 'spar-veggie',
  'milsani', 'hofer', 'zuruck-zum-ursprung', 'back-family', 'mibell',
  'manner', 'milka', 'almdudler', 'schardinger', 'nom', 'berglandmilch', 'tirol-milch',
  'ottakringer', 'stiegl', 'gosser', 'rauch', 'voslauer', 'romerquelle', 'red-bull',
  'recheis', 'inzersdorfer', 'kelly-s', 'soletti', 'knabbernossi', 'ölz', 'maresi', 'darbo', 'happy-day'
];

/** Zusätzliche Suchbegriffe für Open Food Facts (Österreich) */
export const OFF_TERMS = ['skyr', 'whey', 'protein pulver', 'haferflocken', 'topfen', 'magertopfen', 'proteinriegel', 'hüttenkäse', 'wein', 'bier', 'manner schnitten'];

/** Händler-Zuordnung über Marken (falls stores_tags fehlt) */
export const BRAND_STORE = {
  clever: 'Billa',
  'ja natürlich': 'Billa',
  'ja! natürlich': 'Billa',
  billa: 'Billa',
  'billa bio': 'Billa',
  'billa corso': 'Billa',
  's-budget': 'Spar',
  'spar': 'Spar',
  'spar natur*pur': 'Spar',
  'spar natur pur': 'Spar',
  'spar premium': 'Spar',
  'spar vital': 'Spar',
  'spar veggie': 'Spar',
  milsani: 'Hofer',
  hofer: 'Hofer',
  'zurück zum ursprung': 'Hofer',
  'back family': 'Hofer'
};

export const STORE_TAGS = {
  billa: 'Billa', 'billa-plus': 'Billa', merkur: 'Billa', 'billa-corso': 'Billa', 'billa-ag': 'Billa',
  spar: 'Spar', interspar: 'Spar', eurospar: 'Spar', 'spar-gourmet': 'Spar', 'spar-osterreich': 'Spar', maximarkt: 'Spar',
  hofer: 'Hofer', 'hofer-kg': 'Hofer'
};

/** BLS-Einträge, die bei der Suche bevorzugt werden (häufig gegessen), mit schönerem Namen/Portion */
export const BLS_FAVORITES = {
  E111100: { name: 'Ei (Hühnerei, roh)', portionG: 60, portionLabel: '1 Stück (M)', aliases: ['Eier'] },
  E111132: { name: 'Ei, hart gekocht', portionG: 60, portionLabel: '1 Stück (M)', aliases: ['Eier gekocht'] },
  M111300: { name: 'Vollmilch 3,5 %', portionG: 250, portionLabel: '1 Glas', ref: '100ml', aliases: ['Milch'] },
  M113300: { name: 'H-Milch 3,5 %', portionG: 250, portionLabel: '1 Glas', ref: '100ml', aliases: ['Milch'] },
  M141300: { name: 'Naturjoghurt 3,5 %', portionG: 150, portionLabel: '1 Becher', aliases: ['Joghurt'] },
  M141200: { name: 'Naturjoghurt 1,8 %', portionG: 150, portionLabel: '1 Becher', aliases: ['Joghurt leicht'] },
  M141100: { name: 'Magerjoghurt 0,1 %', portionG: 150, portionLabel: '1 Becher' },
  M710100: { name: 'Skyr natur', portionG: 150, portionLabel: '1 Becher' },
  M713100: { name: 'Magertopfen', portionG: 250, portionLabel: '1 Packung', aliases: ['Magerquark', 'Topfen'] },
  M713300: { name: 'Topfen 20 %', portionG: 250, portionLabel: '1 Packung', aliases: ['Quark'] },
  M711100: { name: 'Hüttenkäse (Körniger Frischkäse)', portionG: 200, portionLabel: '1 Becher', aliases: ['Cottage Cheese'] },
  M304600: { name: 'Emmentaler', portionG: 30, portionLabel: '1 Scheibe', aliases: ['Käse'] },
  M402600: { name: 'Gouda', portionG: 30, portionLabel: '1 Scheibe', aliases: ['Käse'] },
  M302600: { name: 'Bergkäse', portionG: 30, portionLabel: '1 Scheibe', aliases: ['Käse'] },
  M032100: { name: 'Mozzarella', portionG: 125, portionLabel: '1 Kugel' },
  M012200: { name: 'Feta', portionG: 50 },
  M173900: { name: 'Schlagobers 36 %', portionG: 30, aliases: ['Sahne', 'Obers'] },
  M172500: { name: 'Sauerrahm', portionG: 30 },
  C133000: { name: 'Haferflocken', portionG: 50, aliases: ['Oats', 'Porridge'] },
  V416172: { name: 'Hühnerbrust gegrillt', portionG: 150, aliases: ['Hähnchenbrust', 'Hendlbrust'] },
};
