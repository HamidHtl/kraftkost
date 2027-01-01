import type { Food } from '../types';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Schlüsselwörter (ohne Umlaute), die spezifischen zuerst
const WORDS: [RegExp, string][] = [
  [/pizza/, '🍕'],
  [/burger|big mac|mcchicken|big tasty|royal/, '🍔'],
  [/pommes|fries|wedges|kroketten|rosti/, '🍟'],
  [/nugget|hendl|huhn|huhner|chicken|pute|backhendl|geflugel/, '🍗'],
  [/schnitzel|cordon|steak|rind|schwein|faschiert|gulasch|braten|kotelett|lamm/, '🥩'],
  [/kasekrainer|wurst|wurstel|leberkas|salami|aufschnitt|frankfurter/, '🌭'],
  [/schinken|speck|bacon/, '🥓'],
  [/sushi/, '🍣'],
  [/lachs|thunfisch|forelle|fisch|garnele|hering|scampi/, '🐟'],
  [/spaghetti|nudel|pasta|penne|tortellini|lasagne|gnocchi|spatzle/, '🍝'],
  [/reis|risotto/, '🍚'],
  [/suppe|eintopf|bouillon/, '🍲'],
  [/wrap|doner|kebab|burrito|taco/, '🌯'],
  [/croissant|plunder|golatsche|kipferl/, '🥐'],
  [/semmel|brotchen|weckerl|baguette|laugen|ciabatta|kaisersemmel/, '🥖'],
  [/toast|brot|zopf|striezel|knackebrot/, '🍞'],
  [/kuchen|torte|muffin|strudel|krapfen|donut|keks|cookie|waffel|schnitte|gugelhupf|palatschinke|brownie/, '🍰'],
  [/eis\b|eiscreme|sorbet|magnum|cornetto/, '🍦'],
  [/schoko|praline|riegel|gummi|bonbon|nutella|raffaello|snickers|mars\b/, '🍫'],
  [/joghurt|skyr|quark|topfen|kefir|pudding/, '🥣'],
  [/milch|sahne|obers|buttermilch|kakao/, '🥛'],
  [/kase|mozzarella|gouda|emmentaler|feta|parmesan|camembert/, '🧀'],
  [/\bei\b|eier|omelett|ruhrei|spiegelei/, '🥚'],
  [/apfel/, '🍎'],
  [/banane/, '🍌'],
  [/orange|mandarine|zitrone|grapefruit/, '🍊'],
  [/erdbeer|himbeer|heidelbeer|beere/, '🍓'],
  [/traube/, '🍇'],
  [/melone|wassermelone/, '🍉'],
  [/kartoffel|erdapfel/, '🥔'],
  [/tomate/, '🍅'],
  [/karotte|mohren|gelbe rube/, '🥕'],
  [/brokkoli|karfiol|kohl/, '🥦'],
  [/gurke|salat|paprika|zucchini|gemuse/, '🥗'],
  [/pilz|champignon|schwammerl|eierschwammerl/, '🍄'],
  [/nuss|mandel|erdnuss|cashew|pistazie|walnuss/, '🥜'],
  [/muesli|musli|haferflocken|cornflakes|porridge|flocken/, '🥣'],
  [/honig|marmelade|konfit|aufstrich/, '🍯'],
  [/butter|margarine|olivenol|\bol\b/, '🧈'],
  [/kaffee|cappuccino|latte|espresso|melange|brauner|mocha|macchiato/, '☕'],
  [/\btee\b/, '🍵'],
  [/bier|radler|shandy/, '🍺'],
  [/wein|sekt|spritzer|prosecco|aperol|vodka|whisky|gin\b|likor/, '🍷'],
  [/wasser|mineral/, '💧'],
  [/red bull|energy|cola|fanta|sprite|limo|eistee|saft|drink|getrank|schorle/, '🥤'],
  [/protein|whey|shake/, '💪'],
  [/chips|popcorn|cracker|snack|flips/, '🍿']
];

const CATEGORY: [RegExp, string][] = [
  [/fleisch/, '🥩'],
  [/gefl/, '🍗'],
  [/fisch/, '🐟'],
  [/wurst/, '🌭'],
  [/gemuse/, '🥦'],
  [/obst/, '🍎'],
  [/alkohol/, '🍺'],
  [/getrank/, '🥤'],
  [/milch/, '🥛'],
  [/brot/, '🍞'],
  [/back/, '🥐'],
  [/suss|dessert/, '🍫'],
  [/getreide/, '🌾'],
  [/hulsen|nuss/, '🥜'],
  [/kartoffel|pilz/, '🥔'],
  [/eier|teig/, '🍝'],
  [/sauce|wurz/, '🥫'],
  [/fett|ol/, '🧈'],
  [/burger|menu/, '🍔'],
  [/fruhstuck/, '🥞'],
  [/sport/, '💪'],
  [/mccafe/, '☕'],
  [/fertig/, '🍱'],
  [/tiefkuhl/, '🧊'],
  [/gericht|beilage/, '🍽️']
];

/** Passendes Symbol zu einem Lebensmittel (für alle ohne Produktfoto) */
export function foodIcon(f: Pick<Food, 'name' | 'category' | 'brand'>): string {
  const n = norm(f.name);
  for (const [re, e] of WORDS) if (re.test(n)) return e;
  const c = norm(f.category || '');
  for (const [re, e] of CATEGORY) if (re.test(c)) return e;
  return '🍽️';
}
