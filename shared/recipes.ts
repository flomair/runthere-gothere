import type { Recipe } from './nutrition.js';

/** Starter recipes: vegetarian, family-friendly, low in fat where it helps before a long run. Amounts are for the whole recipe. */
const r = (id: string, name: string, portions: number, minutes: number, ingredients: [string, number][], steps: string[], note?: string): Recipe => ({
  id: `start-${id}`,
  name,
  portions,
  minutes,
  ingredients: ingredients.map(([foodId, amount]) => ({ foodId, amount })),
  steps,
  note,
});

export const STARTER_RECIPES: Recipe[] = [
  r('skyr-bowl', 'Skyr-Bowl mit Haferflocken und Beeren', 1, 5, [['skyr', 250], ['haferflocken', 60], ['beeren-tk', 100], ['walnuesse', 15], ['honig', 10]], ['Beeren antauen lassen.', 'Skyr mit Haferflocken verrühren, Beeren, gehackte Walnüsse und Honig darübergeben.'], 'Für Kinder die Nüsse mahlen. Kein Honig für Babys unter einem Jahr.'),
  r('linsen-dal', 'Rotes Linsen-Dal mit Reis', 4, 30, [['rote-linsen', 320], ['reis', 280], ['zwiebeln', 180], ['knoblauch', 8], ['tomaten-dose', 400], ['kokosmilch', 200], ['spinat-tk', 300], ['rapsoel', 15], ['gemuesebruehe', 600]], ['Zwiebeln und Knoblauch im Öl anschwitzen, mit Kreuzkümmel, Kurkuma und Ingwer würzen.', 'Linsen, Tomaten und Brühe zugeben, 15 Minuten köcheln.', 'Kokosmilch und Spinat unterrühren, 5 Minuten ziehen lassen. Mit Reis servieren.'], 'Mild kochen, Chili erst am Tisch. Lässt sich gut einfrieren.'),
  r('chili', 'Chili sin Carne', 4, 40, [['sojagranulat', 120], ['kidneybohnen', 480], ['mais', 280], ['tomaten-dose', 800], ['paprika', 320], ['zwiebeln', 180], ['tomatenmark', 40], ['rapsoel', 20], ['reis', 240]], ['Sojagranulat in heißer Brühe 10 Minuten quellen lassen und ausdrücken.', 'Zwiebeln, Paprika und Granulat im Öl kräftig anbraten, Tomatenmark mitrösten.', 'Tomaten, Bohnen und Mais zugeben, 20 Minuten köcheln. Mit Reis servieren.'], 'Schärfe erst am Tisch. Schmeckt am nächsten Tag noch besser.'),
  r('nudeln-linsen-bolognese', 'Nudeln mit Linsen-Bolognese', 4, 35, [['nudeln', 400], ['rote-linsen', 200], ['passierte-tomaten', 700], ['karotten', 200], ['zwiebeln', 120], ['tomatenmark', 30], ['olivenoel', 15], ['gemuesebruehe', 300]], ['Zwiebeln und fein geriebene Karotten im Öl anschwitzen, Tomatenmark zugeben.', 'Linsen, passierte Tomaten und Brühe zugeben, 15–20 Minuten köcheln.', 'Nudeln kochen und mit der Soße servieren.'], 'Fettarm, passt am Abend vor dem langen Lauf.'),
  r('tofu-pfanne', 'Tofu-Gemüse-Pfanne mit Reis', 4, 30, [['tofu', 600], ['brokkoli', 500], ['karotten', 240], ['paprika', 320], ['reis', 280], ['sojasosse', 60], ['rapsoel', 25], ['knoblauch', 8]], ['Tofu würfeln, trocken tupfen und im Öl goldbraun braten, herausnehmen.', 'Gemüse in derselben Pfanne bissfest garen, Knoblauch zugeben.', 'Tofu und Sojasoße unterheben. Mit Reis servieren.'], 'Für Kinder Tofu und Gemüse getrennt lassen und die Sojasoße weglassen.'),
  r('ofengemuese-feta', 'Ofengemüse mit Feta und Kichererbsen', 4, 45, [['kartoffeln', 1000], ['karotten', 320], ['zucchini', 440], ['paprika', 320], ['kichererbsen', 480], ['feta', 300], ['olivenoel', 25]], ['Ofen auf 200 °C Umluft heizen, Gemüse in Stücke schneiden.', 'Mit Öl, Kichererbsen und Kräutern mischen, 25 Minuten backen.', 'Feta darüberbröseln und weitere 10 Minuten backen.']),
  r('kartoffeln-quark', 'Pellkartoffeln mit Kräuterquark', 4, 30, [['kartoffeln', 1400], ['magerquark', 1000], ['joghurt', 200], ['gurke', 400], ['leinsamen', 40], ['olivenoel', 20]], ['Kartoffeln in der Schale 20–25 Minuten kochen.', 'Quark mit Joghurt, geriebener Gurke, Kräutern und Salz verrühren.', 'Mit Leinsamen und etwas Öl servieren.'], 'Viel Eiweiß, wenig Fett.'),
  r('wraps', 'Bohnen-Wraps zum Selberfüllen', 4, 25, [['wraps', 480], ['schwarze-bohnen', 480], ['mais', 280], ['tomaten', 300], ['salat', 150], ['gouda', 120], ['joghurt', 200], ['avocado', 150]], ['Bohnen und Mais mit Paprikapulver und Kreuzkümmel erwärmen.', 'Gemüse klein schneiden, Joghurt mit Salz und Zitrone verrühren.', 'Alles auf den Tisch stellen, jeder füllt selbst.'], 'Jeder nimmt, was er mag, das klappt gut mit Kindern.'),
  r('omelette', 'Omelette mit Hüttenkäse und Brot', 1, 15, [['eier', 165], ['huettenkaese', 100], ['tomaten', 150], ['vollkornbrot', 100], ['rapsoel', 5]], ['Eier verquirlen und im Öl stocken lassen.', 'Mit Hüttenkäse und Tomaten füllen, mit Brot servieren.']),
  r('gnocchi-spinat', 'Gnocchi-Spinat-Pfanne', 4, 20, [['gnocchi', 1000], ['spinat-tk', 450], ['huettenkaese', 400], ['tomaten', 400], ['zwiebeln', 90], ['olivenoel', 20]], ['Gnocchi im Öl goldbraun braten, Zwiebeln zugeben.', 'Spinat auftauen lassen und unterheben, Tomaten kurz mitbraten.', 'Hüttenkäse darübergeben und würzen.']),
];
