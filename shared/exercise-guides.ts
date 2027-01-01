/**
 * How-to guides for the built-in strength and mobility exercises: steps, common mistakes and a
 * video search (a search, not a single clip, so the link never goes stale). Keyed by exercise id.
 */

export interface GuideText {
  steps: string[];
  mistakes: string[];
  /** Search words for a video. */
  video: string;
}

export const GUIDES: Record<string, { en: GuideText; de: GuideText }> = {
  'goblet-squat': {
    en: {
      steps: [
        'Stand with your feet a little wider than hip-width, toes turned slightly out. Hold one dumbbell upright at your chest with both hands, elbows pointing down.',
        'Brace your core, then sit down between your heels as if onto a low chair: hips back and down, chest up.',
        'Go as low as you can with a straight back, ideally until your thighs are parallel to the floor. Your knees follow the direction of your toes.',
        'Push through the whole foot to stand up and squeeze your glutes at the top. Breathe in on the way down, out on the way up.',
      ],
      mistakes: ['Knees falling inward', 'Heels lifting off the floor', 'Rounding the back at the bottom'],
      video: 'goblet squat dumbbell form',
    },
    de: {
      steps: [
        'Stell dich etwas breiter als hüftbreit hin, Fußspitzen leicht nach außen. Halte eine Kurzhantel senkrecht mit beiden Händen vor der Brust, Ellbogen zeigen nach unten.',
        'Spann den Bauch an und setz dich zwischen die Fersen, als würdest du dich auf einen niedrigen Stuhl setzen: Hüfte nach hinten unten, Brust bleibt aufrecht.',
        'Geh so tief, wie du mit geradem Rücken kommst, idealerweise bis die Oberschenkel parallel zum Boden sind. Die Knie zeigen in Richtung der Fußspitzen.',
        'Drück dich über den ganzen Fuß nach oben und spann oben den Po an. Beim Absenken einatmen, beim Hochkommen ausatmen.',
      ],
      mistakes: ['Knie kippen nach innen', 'Fersen heben ab', 'Rücken wird unten rund'],
      video: 'Goblet Squat Kurzhantel richtige Ausführung',
    },
  },
  'split-squat': {
    en: {
      steps: [
        'Take a long step: one foot forward, the other back on the ball of the foot. Keep the feet hip-width apart, as if on rails, not on a tightrope. Dumbbells hang at your sides.',
        'Lower straight down over 3 seconds until the back knee almost touches the floor. The front shin stays roughly vertical.',
        'Push up through the front heel without letting the knee drift inward. Do all reps, then switch legs.',
      ],
      mistakes: ['Stance too narrow, so you wobble', 'Front knee collapsing inward', 'Leaning far forward'],
      video: 'split squat dumbbell form',
    },
    de: {
      steps: [
        'Mach einen großen Schritt: ein Fuß vorn, der andere hinten auf dem Fußballen. Die Füße bleiben hüftbreit auseinander, wie auf Schienen, nicht wie auf einem Seil. Die Kurzhanteln hängen seitlich.',
        'Senk dich in 3 Sekunden gerade nach unten, bis das hintere Knie fast den Boden berührt. Das vordere Schienbein bleibt ungefähr senkrecht.',
        'Drück dich über die vordere Ferse hoch, ohne dass das Knie nach innen wandert. Alle Wiederholungen auf einer Seite, dann Beine wechseln.',
      ],
      mistakes: ['Stand zu schmal, du wackelst', 'Vorderes Knie kippt nach innen', 'Oberkörper kippt weit nach vorn'],
      video: 'Split Squat Ausführung Kurzhantel',
    },
  },
  'bulgarian-split-squat': {
    en: {
      steps: [
        'Stand about one long step in front of a chair or sofa and put the top of your back foot on the seat. Dumbbells hang at your sides.',
        'Lower straight down over 2–3 seconds until the front thigh is about parallel to the floor. The front knee points over the toes.',
        'Push back up through the whole front foot. Do all reps, then switch legs.',
      ],
      mistakes: ['Front foot too close to the chair, so the heel lifts', 'Front knee collapsing inward', 'Pushing off the back leg instead of the front one'],
      video: 'bulgarian split squat dumbbell form',
    },
    de: {
      steps: [
        'Stell dich etwa einen großen Schritt vor einen Stuhl oder ein Sofa und leg den Rist des hinteren Fußes auf die Sitzfläche. Die Kurzhanteln hängen seitlich.',
        'Senk dich in 2–3 Sekunden gerade nach unten, bis der vordere Oberschenkel etwa parallel zum Boden ist. Das vordere Knie zeigt über die Fußspitze.',
        'Drück dich über die ganze vordere Fußsohle wieder hoch. Alle Wiederholungen, dann Seite wechseln.',
      ],
      mistakes: ['Vorderer Fuß zu nah am Stuhl, Ferse hebt ab', 'Vorderes Knie kippt nach innen', 'Aus dem hinteren Bein abdrücken statt aus dem vorderen'],
      video: 'Bulgarian Split Squat Kurzhantel Ausführung',
    },
  },
  'reverse-lunge': {
    en: {
      steps: [
        'Stand hip-width apart, dumbbells at your sides.',
        'Take a big step back and lower the back knee under control until it is just above the floor.',
        'Push through the front heel to stand up again. Alternate legs or finish one side first.',
      ],
      mistakes: ['Step too short, so the front knee slides far forward', 'Upper body tipping forward', 'Knee collapsing inward'],
      video: 'dumbbell reverse lunge form',
    },
    de: {
      steps: [
        'Stell dich hüftbreit hin, Kurzhanteln seitlich.',
        'Mach einen großen Schritt nach hinten und senk das hintere Knie kontrolliert bis knapp über den Boden.',
        'Drück dich über die vordere Ferse zurück in den Stand. Abwechselnd oder erst eine Seite fertig.',
      ],
      mistakes: ['Schritt zu kurz, das vordere Knie schiebt weit nach vorn', 'Oberkörper kippt nach vorn', 'Knie kippt nach innen'],
      video: 'Ausfallschritt rückwärts Kurzhantel Ausführung',
    },
  },
  'step-down': {
    en: {
      steps: [
        'Stand on one leg on a stair or a sturdy step, the other foot hanging off the edge. Hold a wall or rail lightly if you need balance.',
        'Bend the standing knee slowly (3 seconds) and lower the free heel toward the floor until it just touches. Do not put weight on it.',
        'Straighten back up. Keep your hips level and the knee in line with your second toe.',
        'If the front of the knee hurts, use a lower step or make the movement smaller.',
      ],
      mistakes: ['Knee caving inward', 'Hip on the free side dropping', 'Dropping down fast instead of controlling it'],
      video: 'step down exercise knee control',
    },
    de: {
      steps: [
        'Stell dich auf einem Bein auf eine Treppenstufe oder einen stabilen Tritt, der andere Fuß hängt über die Kante. Halt dich bei Bedarf leicht an Wand oder Geländer fest.',
        'Beug das Standbein langsam (3 Sekunden) und senk die freie Ferse Richtung Boden, bis sie ihn gerade berührt. Nicht darauf abstützen.',
        'Streck das Bein wieder. Die Hüfte bleibt waagerecht, das Knie zeigt über die zweite Zehe.',
        'Tut das Knie vorne weh, nimm eine niedrigere Stufe oder mach die Bewegung kleiner.',
      ],
      mistakes: ['Knie kippt nach innen', 'Hüfte sackt auf der freien Seite ab', 'Schnell fallen lassen statt kontrolliert absenken'],
      video: 'Step Down Übung Knie Kontrolle',
    },
  },
  'sl-rdl': {
    en: {
      steps: [
        'Stand on one leg with a slight bend in the knee. Hold the dumbbell in the opposite hand.',
        'Hinge at the hips: push them back while the free leg extends behind you. Body and back leg form one line, back flat.',
        'Lower until you feel a stretch at the back of the standing thigh, dumbbell at about shin height. Keep both hips facing the floor.',
        'Drive the hips forward to come back up tall.',
      ],
      mistakes: ['Rounding the back', 'Hip of the free leg opening to the side', 'Bending the knee into a squat'],
      video: 'single leg romanian deadlift dumbbell',
    },
    de: {
      steps: [
        'Stell dich auf ein Bein, das Knie leicht gebeugt. Die Kurzhantel hältst du in der Hand der Gegenseite.',
        'Kipp aus der Hüfte nach vorn: Hüfte nach hinten schieben, das freie Bein streckt sich nach hinten. Oberkörper und hinteres Bein bilden eine Linie, der Rücken bleibt gerade.',
        'Geh so weit runter, bis du hinten im Oberschenkel des Standbeins eine Dehnung spürst, die Hantel etwa auf Schienbeinhöhe. Beide Hüftknochen zeigen zum Boden.',
        'Schieb die Hüfte nach vorn und richte dich wieder ganz auf.',
      ],
      mistakes: ['Runder Rücken', 'Hüfte des freien Beins dreht nach außen auf', 'Knie beugt sich wie bei einer Kniebeuge'],
      video: 'einbeiniges Kreuzheben Kurzhantel Ausführung',
    },
  },
  'calf-raise': {
    en: {
      steps: [
        'Stand with the ball of one foot on a step edge, heel hanging free. Hold a wall for balance.',
        'Rise as high as you can onto your toes in about 1 second and pause briefly at the top.',
        'Lower slowly over 3 seconds until the heel is below the step.',
        'Do one set with a straight knee and one with the knee slightly bent: that also trains the lower calf, which takes a lot of load when running.',
      ],
      mistakes: ['Bouncing at the bottom', 'Only going halfway up or down'],
      video: 'single leg calf raise step runners',
    },
    de: {
      steps: [
        'Stell dich mit dem Ballen eines Fußes auf eine Stufenkante, die Ferse hängt frei. Halt dich an der Wand fest.',
        'Drück dich in etwa 1 Sekunde so hoch wie möglich auf die Zehen und halte oben kurz.',
        'Senk dich in 3 Sekunden langsam ab, bis die Ferse unter der Stufe ist.',
        'Mach einen Satz mit gestrecktem Knie und einen mit leicht gebeugtem: So trainierst du auch die untere Wade, die beim Laufen viel abfängt.',
      ],
      mistakes: ['Unten wippen', 'Nur halbe Bewegung'],
      video: 'einbeiniges Wadenheben Stufe Läufer',
    },
  },
  'wall-sit': {
    en: {
      steps: [
        'Back flat against a wall, feet hip-width apart, about two foot-lengths in front of the wall.',
        'Slide down until hips and knees are at about 90°, knees above the ankles.',
        'Hold and breathe calmly. Press your whole back into the wall and let your arms hang loose, not on your thighs.',
      ],
      mistakes: ['Knees pushed past the toes', 'Hands pressing on the thighs'],
      video: 'wall sit proper form',
    },
    de: {
      steps: [
        'Rücken flach an die Wand, Füße hüftbreit, etwa zwei Fußlängen vor der Wand.',
        'Rutsch an der Wand nach unten, bis Hüfte und Knie etwa 90° gebeugt sind, Knie über den Knöcheln.',
        'Halten und ruhig atmen. Drück den ganzen Rücken an die Wand, die Arme hängen locker und liegen nicht auf den Oberschenkeln.',
      ],
      mistakes: ['Knie schieben über die Zehen', 'Hände stützen sich auf die Oberschenkel'],
      video: 'Wandsitzen Wall Sit richtig',
    },
  },
  'push-up': {
    en: {
      steps: [
        'Hands a little wider than your shoulders, fingers forward. Your body is one straight line from head to heels: squeeze glutes and abs.',
        'Lower your chest toward the floor, elbows at about 45° to your body, not flared out to the side.',
        'Push back up until your arms are straight.',
        'Too hard? Put your hands on a table or the edge of the sofa, or your knees on the floor.',
      ],
      mistakes: ['Hips sagging', 'Head dropping forward', 'Elbows flared out at 90°'],
      video: 'push up proper form beginner',
    },
    de: {
      steps: [
        'Hände etwas breiter als schulterbreit, Finger zeigen nach vorn. Der Körper bildet eine gerade Linie vom Kopf bis zu den Fersen: Po und Bauch anspannen.',
        'Senk die Brust Richtung Boden, die Ellbogen etwa 45° vom Körper, nicht seitlich abgespreizt.',
        'Drück dich hoch, bis die Arme gestreckt sind.',
        'Zu schwer? Hände auf einen Tisch oder die Sofakante, oder die Knie auf den Boden.',
      ],
      mistakes: ['Hüfte hängt durch', 'Kopf fällt nach vorn', 'Ellbogen 90° zur Seite abgespreizt'],
      video: 'Liegestütz richtige Ausführung Anfänger',
    },
  },
  row: {
    en: {
      steps: [
        'Put your left hand and left knee on a chair or bench. Back flat and parallel to the floor, dumbbell in the right hand hanging straight down.',
        'Pull the dumbbell toward your hip, elbow close to the body, and draw the shoulder blade back.',
        'Pause briefly at the top, then lower slowly. Do all reps, then switch sides.',
      ],
      mistakes: ['Twisting the upper body to swing the weight up', 'Shrugging the shoulder toward the ear'],
      video: 'one arm dumbbell row form',
    },
    de: {
      steps: [
        'Linke Hand und linkes Knie auf einen Stuhl oder eine Bank. Rücken gerade und parallel zum Boden, die Kurzhantel hängt in der rechten Hand senkrecht nach unten.',
        'Zieh die Hantel Richtung Hüfte, den Ellbogen nah am Körper, und zieh das Schulterblatt nach hinten.',
        'Oben kurz halten, dann langsam absenken. Alle Wiederholungen auf einer Seite, dann wechseln.',
      ],
      mistakes: ['Oberkörper dreht mit, um Schwung zu holen', 'Schulter zieht zum Ohr hoch'],
      video: 'einarmiges Kurzhantelrudern Ausführung',
    },
  },
  press: {
    en: {
      steps: [
        'Stand hip-width apart, dumbbells at shoulder height, palms facing forward or toward each other.',
        'Brace your abs and glutes so your lower back does not arch.',
        'Press the dumbbells straight up until your arms are extended, then lower them slowly back to your shoulders.',
      ],
      mistakes: ['Arching the lower back', 'Ribs flaring forward', 'Jerking the weights up'],
      video: 'standing dumbbell shoulder press form',
    },
    de: {
      steps: [
        'Hüftbreit stehen, Kurzhanteln auf Schulterhöhe, Handflächen nach vorn oder zueinander.',
        'Bauch und Po anspannen, damit der untere Rücken nicht ins Hohlkreuz geht.',
        'Drück die Hanteln gerade nach oben, bis die Arme gestreckt sind, und senk sie langsam wieder auf Schulterhöhe.',
      ],
      mistakes: ['Hohlkreuz', 'Rippen schieben nach vorn', 'Ruckartig hochdrücken'],
      video: 'Schulterdrücken Kurzhantel stehend Ausführung',
    },
  },
  plank: {
    en: {
      steps: [
        'Forearms on the floor, elbows under the shoulders, legs straight, toes on the floor.',
        'Your body is straight from head to heels: tuck the pelvis slightly and squeeze glutes and abs.',
        'Hold and breathe calmly. Easier: knees on the floor.',
      ],
      mistakes: ['Hips sagging or piking up', 'Holding your breath'],
      video: 'forearm plank proper form',
    },
    de: {
      steps: [
        'Unterarme auf dem Boden, Ellbogen unter den Schultern, Beine gestreckt, Zehen aufgestellt.',
        'Der Körper ist gerade vom Kopf bis zu den Fersen: Becken leicht einrollen, Po und Bauch anspannen.',
        'Halten und ruhig weiteratmen. Leichter: Knie auf dem Boden.',
      ],
      mistakes: ['Hüfte hängt durch oder geht hoch', 'Luft anhalten'],
      video: 'Unterarmstütz Plank richtig Ausführung',
    },
  },
  'side-plank': {
    en: {
      steps: [
        'Lie on your side, elbow under the shoulder, legs stacked. Easier: bottom knee on the floor.',
        'Lift your hips until your body forms a straight line. Top hand on your hip.',
        'Hold without letting the hips sink or roll backward, then switch sides.',
      ],
      mistakes: ['Hips sinking', 'Upper body rolling backward'],
      video: 'side plank proper form',
    },
    de: {
      steps: [
        'Leg dich auf die Seite, Ellbogen unter der Schulter, Beine übereinander. Leichter: das untere Knie bleibt am Boden.',
        'Heb die Hüfte, bis der Körper eine gerade Linie bildet. Die obere Hand liegt auf der Hüfte.',
        'Halten, ohne dass die Hüfte absinkt oder nach hinten kippt, dann Seite wechseln.',
      ],
      mistakes: ['Hüfte sinkt ab', 'Oberkörper kippt nach hinten'],
      video: 'Seitstütz Side Plank richtig',
    },
  },
  'dead-bug': {
    en: {
      steps: [
        'Lie on your back, arms pointing to the ceiling, hips and knees bent at 90° (tabletop position).',
        'Press your lower back gently into the floor and keep it there the whole time.',
        'Slowly lower your right arm behind your head while straightening your left leg toward the floor, both stopping just above it. Come back, then do the other side.',
        'Breathe out as you extend. If your lower back lifts, make the movement smaller.',
      ],
      mistakes: ['Lower back arching off the floor', 'Moving fast'],
      video: 'dead bug exercise core',
    },
    de: {
      steps: [
        'Leg dich auf den Rücken, Arme zur Decke, Hüfte und Knie 90° gebeugt (Unterschenkel parallel zum Boden).',
        'Drück den unteren Rücken sanft in den Boden und lass ihn die ganze Zeit dort.',
        'Senk langsam den rechten Arm hinter den Kopf und streck gleichzeitig das linke Bein Richtung Boden, beide stoppen knapp darüber. Zurück, dann die andere Seite.',
        'Beim Strecken ausatmen. Hebt sich der untere Rücken, mach die Bewegung kleiner.',
      ],
      mistakes: ['Unterer Rücken hebt vom Boden ab', 'Zu schnell'],
      video: 'Dead Bug Übung Rumpf Ausführung',
    },
  },
  'lateral-raise': {
    en: { steps: ["Stand upright with a light dumbbell in each hand at your sides.", "Lift both arms out to the sides to shoulder height, elbows slightly bent, little finger and thumb level.", "Lower over 2–3 seconds."], mistakes: ["Weight too heavy, so you swing", "Shoulders pulled up to the ears", "Lifting above shoulder height"], video: 'dumbbell lateral raise form' },
    de: { steps: ["Stell dich aufrecht hin, in jeder Hand eine leichte Hantel neben dem Körper.", "Heb beide Arme seitlich bis auf Schulterhöhe, Ellbogen leicht gebeugt, kleiner Finger und Daumen auf einer Höhe.", "Senk sie in 2–3 Sekunden ab."], mistakes: ["Gewicht zu schwer, du holst Schwung", "Schultern wandern zu den Ohren", "Arme höher als die Schultern"], video: 'Seitheben Kurzhantel Ausführung' },
  },
  'floor-press': {
    en: { steps: ["Lie on your back with your knees bent and your feet flat. Hold a dumbbell in each hand, upper arms on the floor at about 45 degrees to the body.", "Press both dumbbells straight up until the arms are almost straight.", "Lower over 2–3 seconds until the upper arms touch the floor softly, then press again."], mistakes: ["Elbows flared out to the sides", "Dropping the arms onto the floor", "Arching the lower back"], video: "dumbbell floor press form" },
    de: { steps: ["Leg dich auf den Rücken, Knie gebeugt, Füße flach auf dem Boden. Halte in jeder Hand eine Kurzhantel, die Oberarme liegen etwa 45 Grad vom Körper entfernt am Boden.", "Drück beide Hanteln gerade nach oben, bis die Arme fast gestreckt sind.", "Senk sie in 2–3 Sekunden ab, bis die Oberarme den Boden sanft berühren, dann wieder drücken."], mistakes: ["Ellbogen stehen weit zur Seite ab", "Arme fallen auf den Boden", "Hohlkreuz"], video: "Floor Press Kurzhantel Ausführung" },
  },
  'bent-row': {
    en: { steps: ["Stand hip-width apart, knees slightly bent, a dumbbell in each hand.", "Push your hips back until your upper body is about 45 degrees forward, back flat.", "Pull both dumbbells towards your hips, squeeze the shoulder blades, then lower slowly."], mistakes: ["Rounding the back", "Swinging with the upper body", "Pulling the shoulders up to the ears"], video: "bent over dumbbell row form" },
    de: { steps: ["Stell dich hüftbreit hin, Knie leicht gebeugt, in jeder Hand eine Kurzhantel.", "Schieb die Hüfte nach hinten, bis der Oberkörper etwa 45 Grad nach vorn geneigt ist. Der Rücken bleibt gerade.", "Zieh beide Hanteln Richtung Hüfte, zieh die Schulterblätter zusammen und senk langsam ab."], mistakes: ["Rücken wird rund", "Schwung aus dem Oberkörper", "Schultern wandern zu den Ohren"], video: "Kurzhantel Rudern vorgebeugt Ausführung" },
  },
  'reverse-fly': {
    en: { steps: ["Take light dumbbells and lean forward from the hips with a flat back, arms hanging down.", "Lift both arms out to the sides up to shoulder height, elbows slightly bent.", "Hold for a moment, then lower slowly."], mistakes: ["Weight too heavy, so you swing", "Shrugging the shoulders", "Rounding the back"], video: "dumbbell reverse fly form" },
    de: { steps: ["Nimm leichte Hanteln und neig dich mit geradem Rücken aus der Hüfte nach vorn, die Arme hängen nach unten.", "Heb beide Arme seitlich bis auf Schulterhöhe, Ellbogen leicht gebeugt.", "Kurz halten, dann langsam absenken."], mistakes: ["Gewicht zu schwer, du holst Schwung", "Schultern hochgezogen", "Rücken wird rund"], video: "Reverse Fly Kurzhantel Ausführung" },
  },
  'curl': {
    en: { steps: ["Stand upright, a dumbbell in each hand, palms facing forward.", "Bend the elbows and bring the dumbbells up to the shoulders. The upper arms do not move.", "Lower over 2–3 seconds until the arms are almost straight."], mistakes: ["Swinging with the back", "Elbows drifting forward", "Dropping the weight quickly"], video: "dumbbell biceps curl form" },
    de: { steps: ["Stell dich aufrecht hin, in jeder Hand eine Kurzhantel, Handflächen nach vorn.", "Beug die Ellbogen und führ die Hanteln zu den Schultern. Die Oberarme bleiben ruhig.", "Senk sie in 2–3 Sekunden ab, bis die Arme fast gestreckt sind."], mistakes: ["Schwung aus dem Rücken", "Ellbogen wandern nach vorn", "Gewicht fällt schnell nach unten"], video: "Bizepscurls Kurzhantel Ausführung" },
  },
  'triceps': {
    en: { steps: ["Sit or stand upright and hold one dumbbell with both hands above your head.", "Lower it slowly behind the head by bending only the elbows.", "Straighten the arms again. Keep the core tight and the ribs down."], mistakes: ["Arching the lower back", "Elbows falling out to the sides", "Moving the upper arms"], video: "overhead dumbbell triceps extension form" },
    de: { steps: ["Setz oder stell dich aufrecht hin und halte eine Kurzhantel mit beiden Händen über dem Kopf.", "Senk sie langsam hinter den Kopf, dabei bewegen sich nur die Ellbogen.", "Streck die Arme wieder. Der Bauch bleibt fest, die Rippen bleiben unten."], mistakes: ["Hohlkreuz", "Ellbogen fallen zur Seite", "Oberarme bewegen sich mit"], video: "Trizepsdrücken über Kopf Kurzhantel Ausführung" },
  },
  'hip-flexor': {
    en: {
      steps: [
        'Half-kneel: right knee on a cushion, left foot in front, both knees at 90°.',
        'Tuck your pelvis (tailbone down) and squeeze the right glute. You will already feel a stretch at the front of the right hip.',
        'Shift the hips gently forward without arching your back. For more stretch, raise the right arm overhead.',
        'Hold for 45 seconds, breathe slowly, then switch sides.',
      ],
      mistakes: ['Arching the lower back instead of tucking the pelvis', 'Front knee pushed far past the foot'],
      video: 'kneeling hip flexor stretch runners',
    },
    de: {
      steps: [
        'Halbkniestand: rechtes Knie auf einem Kissen, linker Fuß vorn, beide Knie 90° gebeugt.',
        'Becken einrollen (Steißbein nach unten) und den rechten Po anspannen. Schon jetzt spürst du eine Dehnung vorn an der rechten Hüfte.',
        'Schieb die Hüfte sanft nach vorn, ohne ins Hohlkreuz zu gehen. Für mehr Dehnung den rechten Arm nach oben strecken.',
        '45 Sekunden halten, langsam atmen, dann Seite wechseln.',
      ],
      mistakes: ['Hohlkreuz statt Becken einrollen', 'Vorderes Knie schiebt weit über den Fuß'],
      video: 'Hüftbeuger dehnen kniend Läufer',
    },
  },
  'calf-stretch': {
    en: {
      steps: [
        'Hands on a wall, one foot back, heel firmly on the floor, toes pointing forward.',
        'With the back knee straight, lean toward the wall until you feel the upper calf. Hold for 30 seconds.',
        'Then bend the back knee slightly and hold again: now you stretch the lower calf and the Achilles area.',
        'Switch sides.',
      ],
      mistakes: ['Heel lifting', 'Back foot turned outward'],
      video: 'calf stretch wall runners soleus',
    },
    de: {
      steps: [
        'Hände an die Wand, ein Fuß nach hinten, die Ferse fest am Boden, Fußspitzen zeigen nach vorn.',
        'Mit gestrecktem hinteren Knie zur Wand lehnen, bis du die obere Wade spürst. 30 Sekunden halten.',
        'Dann das hintere Knie leicht beugen und nochmal halten: jetzt dehnst du die untere Wade und den Bereich der Achillessehne.',
        'Seite wechseln.',
      ],
      mistakes: ['Ferse hebt ab', 'Hinterer Fuß dreht nach außen'],
      video: 'Wade dehnen Wand Läufer',
    },
  },
  hamstring: {
    en: {
      steps: [
        'Stand facing a step or a low chair and put one heel on it, leg almost straight, toes up.',
        'Keep your back straight and lean forward from the hips until you feel a stretch behind the thigh.',
        'Hold and breathe, do not bounce. Switch sides.',
      ],
      mistakes: ['Rounding the back to get lower', 'Bouncing'],
      video: 'standing hamstring stretch',
    },
    de: {
      steps: [
        'Stell dich vor eine Stufe oder einen niedrigen Stuhl und leg eine Ferse darauf, das Bein fast gestreckt, Zehen nach oben.',
        'Rücken gerade lassen und aus der Hüfte nach vorn neigen, bis du hinten im Oberschenkel eine Dehnung spürst.',
        'Halten und atmen, nicht wippen. Seite wechseln.',
      ],
      mistakes: ['Rücken rund machen, um tiefer zu kommen', 'Wippen'],
      video: 'Oberschenkelrückseite dehnen stehend',
    },
  },
  pigeon: {
    en: {
      steps: [
        'Easier version lying down ("figure four"): lie on your back and put your right ankle on your left knee.',
        'Pull the left thigh toward your chest until you feel a stretch in the right glute.',
        'On the floor (advanced): from all fours bring the right knee forward behind your right hand, extend the left leg back and lower your hips.',
        'Hold, switch sides. Stop if the knee hurts.',
      ],
      mistakes: ['Forcing the knee into pain', 'Hips tilting to one side'],
      video: 'figure four stretch glute pigeon',
    },
    de: {
      steps: [
        'Leichtere Variante im Liegen („Figur 4“): Leg dich auf den Rücken und den rechten Knöchel auf das linke Knie.',
        'Zieh den linken Oberschenkel Richtung Brust, bis du die Dehnung im rechten Po spürst.',
        'Am Boden (fortgeschritten): Aus dem Vierfüßlerstand das rechte Knie hinter die rechte Hand nach vorn bringen, das linke Bein nach hinten strecken und die Hüfte absenken.',
        'Halten, Seite wechseln. Abbrechen, wenn das Knie schmerzt.',
      ],
      mistakes: ['Knie in den Schmerz drücken', 'Hüfte kippt zur Seite'],
      video: 'Taube Dehnung Gesäß Figur 4',
    },
  },
  't-spine': {
    en: {
      steps: [
        'On all fours, hands under your shoulders, knees under your hips. Right hand behind your head.',
        'Bring the right elbow down toward the left wrist, then rotate open toward the ceiling and follow the elbow with your eyes.',
        'Keep the hips still: the movement comes from the upper back. Breathe out as you open.',
        'Do all reps, then switch sides.',
      ],
      mistakes: ['Hips swaying along', 'Moving only the arm, not the upper back'],
      video: 'thoracic rotation quadruped mobility',
    },
    de: {
      steps: [
        'Vierfüßlerstand, Hände unter den Schultern, Knie unter der Hüfte. Die rechte Hand an den Hinterkopf.',
        'Führ den rechten Ellbogen Richtung linkes Handgelenk, dann aufdrehen Richtung Decke und dem Ellbogen mit dem Blick folgen.',
        'Die Hüfte bleibt ruhig, die Bewegung kommt aus dem oberen Rücken. Beim Aufdrehen ausatmen.',
        'Alle Wiederholungen, dann Seite wechseln.',
      ],
      mistakes: ['Hüfte schwingt mit', 'Nur der Arm bewegt sich, nicht der obere Rücken'],
      video: 'Brustwirbelsäule Rotation Vierfüßlerstand Mobility',
    },
  },
};

export const videoSearchUrl = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
