# Lanternsea — design (nat 1, opdateret nat 2)

> Nat 2: spillet er omdøbt fra Lygtebærer til **Lanternsea**, al spiltekst på engelsk (regel 13).
> Navne: Mørkhavet = The Dark Sea · Glød/Tåge/Rod = Blaze/Mist/Root · nøgleord Gnist/Tåge/Flok/Rod/Sluger =
> Spark/Veil/Kin/Mend/Devour · gløder = glimmer · Den Sorte Fyr = The Black Lighthouse. Interne id'er (glod/taage/rod) er uændrede, så gemte data virker.
>
> **Vogterens hensigt (0.3.0):** vogteren planlægger sin næste tur, og planen vises som falmede
> spøgelseskort i dens felter + ⚠ i banen. Den følger planen ærligt (ingen skjulte ekstra kort).
> Så bliver hver tur et lille puslespil: sæt en blokker overfor, eller udnyt den åbne bane.

## Verden
Mørkhavet: et øhav hvor lyset er gået ud. Du er Lygtebærer — du fanger *lysånder* (kortene) i din
lygte og sejler fra ø til ø for at tænde fyrene igen. Den sidste ø er **Den Sorte Fyr**, hvor
Mørket selv bor. Tre slags lys: **Glød** (ild, angreb), **Tåge** (undvigelse, list), **Rod**
(liv, udholdenhed).

## Designsøjler
1. **Pakken er et ritual** — hver pakke skal føles som et lille løfte. Hurtige almindelige kort,
   langsom, glødende spænding for de sjældne.
2. **Placering er strategi** — kampen er simpel at forstå (4 pladser mod 4), men hvor du
   lægger et kort, afgør alt.
3. **Kombinationer, ikke tal** — nøgleord der forstærker hinanden (Flok, Tåge, Sluger, Gnist, Rod).
4. **Tab kan mærkes** — 3 lygteflammer pr. rejse; slukkes de alle, starter rejsen forfra.
5. **Én tommelfinger** — alt vigtigt nederst på skærmen, stående format.

## Kernesløjfe
Sejl til næste ø → kamp → vind: pakke (5 kort) → byg deck → næste ø. Tab: mist en flamme.

## Kamp
- Begge har 15 liv (bosser mere). 4 pladser hver. Start-hånd 4, træk 1 pr. tur.
- Lys (mana) = turnummer, maks 8.
- Læg kort på en tom plads. Når du trykker **Slut tur**, angriber hver af dine ånder ånden
  overfor (som slår igen) — eller fjendens lygte, hvis pladsen er tom.
- Nøgleord: **Gnist N** (når den lægges: N skade på ånden overfor/lygten), **Tåge** (ignorerer
  første skade), **Flok** (+1 angreb pr. anden allieret af samme lys), **Rod** (heler din lygte 1
  ved tur-slut), **Sluger** (+1/+1 når den dræber en ånd).

## Deck
12–20 kort, maks 2 ens (mytiske maks 1).

## Progression / mål
7 øer i Mørkhavet; hver har en vogter med eget deck. Mål: tænd Den Sorte Fyr. Senere sæt = nye
have (udvidelser) når telemetrien viser at spillerne nærmer sig enden.

## Pakker
5 kort: 3 almindelige, 1 ualmindelig, 1 sjælden (1/6 chance for mytisk). Dubletter ud over
deck-grænsen smeltes til **gløder**; 12 gløder = en ekstra pakke.

## De første 10 minutter
(0.38.0, nat 25 — dommer: "5 pakker i træk før første kamp")
1. Kort intro → vælg dit lys → åbn ÉN pakke i dit lys (ritual).
2. Startdecket lægges automatisk → første kamp mod Mågen (lektionen; hånden er styret, så decket betyder lidt).
3. Sejr → **én** pakke → "Your first deck": 5 valg, nu med en kamp i baghovedet. De øvrige pakker (milepæl m.m.) venter
   under Packs og kan byttes ind bagefter (0.43.0, nat 28: `vindue.py` målte deck-valget ved tryk 44–47 — i kanten af hvad en
   ny spiller når; nu ~32). Afbrudt efter pakken (`S.seen.pw`) → tilbage til valget.
   Kampfart: **2× fra første kamp** (0.43.0); spilleren kan selv vælge 1×, og valget huskes.
   Lektionskampen (0.43.1): ingen "New word"-boks ved turens start — ordet forklares, når kortet trykkes, og tæller så som lært
   (`S.seen.kw_*`). Kortinfo i kamp uden sjældenhed/pris. Vogterens taleboble forsvinder ved første tryk.
4. Milepæle (10/15/20 … ånder) giver højst én bonuspakke pr. vundet vogterkamp (`S.mtok`); resten venter. Gamle gemte uden `mtok` er uændrede.

## Vogter-evner (0.4.0, nat 2)
Hver vogter (undtagen den første) har én regel, der ændrer, hvordan man skal spille — inspireret af
princippet om "tilfældighed/variation man kan handle på" (viden/designere-principper.md):
Kelpwood **Regrowth** (hendes ånder heler 1 → dræb i ét slag) · Ash Holm **Live Coals** (Blaze-ånder ankommer
med Spark 1 → hold dine skrøbelige ånder væk fra hans planlagte baner) · Storm Skerry **Gale** (bane 1 lukket →
3 baner) · Mist Sound **Fog** (du kan ikke se planen) · Deadwater **High Tide** (lygten heler 2 → pres hårdt) ·
Black Lighthouse **Endless Night** (trækker 2 kort).

## Nat 2, del 2 (0.5.0–0.7.0)
- **Rally** (nyt nøgleord): dine ånder ved siden af får +1 angreb → placering inden for egen række betyder noget.
  6 nye ånder (Beacon Imp, Pyre Herald, Fog Lantern, Tidecaller, Hedge Warden, Elder Willow) → 30 i alt.
- **Temapakker**: efter hver sejr vælger man Blaze/Mist/Root-pakke (almindelige+ualmindelige fra det lys, den
  sjældne kan være alt). Giver retning mod Kin-decks. `S.packq` holder ventende temapakker.
- **Samlemappe + milepæle**: 10/15/20/25/30 ånder giver bonuspakker (30 → 3). **Lure**: lok en bestemt ånd for
  glimmer (5/10/22/40 efter sjældenhed) — dubletter bliver til noget, man selv styrer (Hearthstones dust-princip).
- **Søkort** i stedet for liste; **kampscene** (horisont + vogterens fyr, der tændes ved sejr); kort intro (≤ ~8 ord pr. linje).
- **Kunst** (art.js): hver ånd har sin egen opskrift af dele (krop + ører/vinger/gevir/finner/krone …).
- Nederlag giver et konkret råd (vogter-specifikt), så tabet peger fremad.

### Sværhedskurve (balance-bot, simpel spiller, 600 kampe/ø, 0.6.6+)
ø1 100 % · ø2 87 % · ø3 69 % · ø4 75 % · ø5 57 % · ø6 49 % · ø7 44 %. Botten bruger ikke vogterens plan;
en "klog" bot (`node tests/balance.js 400 --klog`) vinder kun lidt mere → planen giver endnu få svarmuligheder.

## Ambush (0.7.2)
Svar på vogterens synlige plan: **Ambush N** — en fjende, der lander overfor, får N skade (Veil tager det).
Giv til Darkfisher (Ambush 2 · Veil, før Spark 2) og Barkbeetle (Ambush 1). AI'en undgår at lande skrøbelige ånder
overfor baghold. Næste: flere Ambush-kort, så "læg en fælde, hvor spøgelseskortet står" bliver en rigtig strategi.

## The Voyage (0.8.0, nat 3) — svar på "Der er ikke nok eventyr"
Telemetri (nat 2): Mathias tændte 4 fyrtårne og tabte på ø 5 (Mist Sound) efter ~12 min, med 26/30 ånder → rejsen var bare 7 kampe i træk, og samlingen
løb tør. Nu sejler man **mellem øerne** (fra ø 2): hver overfart har 2 skillevejene × 2 synlige valg (`voyage.js`):
- ⚔ **Wild spirits** — lille kamp mod en flok af ét lys (liv 7+2·ø). Vind → vælg 1 af 3 ånder (ofte en drifter).
  Tab → en flamme går ud (reel indsats, men man valgte selv risikoen ved skillevejen). Bot: 96 % → 67 % (ø2→ø7), `tests/vild.js`.
- ❓ **Strange waters** — 7 små historier med 2 valg (risiko/belønning): Drowned Bell, Whale of Lights, Lost Keeper,
  Singing Rocks, Starfall, Eye of the Storm, Message in a Bottle. Nogle giver en **velsignelse/forbandelse** til næste
  vogterkamp (±lygteliv, +1 startkort) — `S.voy.boon`, bruges når vogterkampen starter.
- ⚓ **Wreck** (glimmer, 35 % en ånd) · 🏮 **Fog Trader** (køb 1 af 3 for glimmer — giver glimmer et formål) ·
  🏝 **Haven** (tænd en mistet flamme; ellers +5 ✦ og +2 liv).
- **Drifters**: 6 nye ånder (d1–d6), kun på havet — aldrig i pakker, kan ikke lokkes. Samlingen er nu 36.
Gemt tilstand: `S.voy = {to, step, nodes, done, boon, seenEv}`; valget forpligtes, før stoppet vises (ingen gen-valg ved genindlæsning).
Ø 1 har ingen overfart (de første minutter skal hurtigt frem til første kamp).

## Darkness (0.9.0, nat 3) — det langsigtede mål efter Den Sorte Fyr
Før: efter sejren startede alt forfra med de samme vogtere. Nu: hver gang Den Sorte Fyr tændes, vender Mørket
dybere tilbage — **Darkness I–V** (`S.dark`, `S.bestDark`). Vogterne får +10 % liv pr. niveau (`E.warden(i, dark)`),
vilde ånder +2 liv pr. niveau, hver vogtersejr giver +3 ✦ pr. niveau, og den endelige sejr giver 3 + niveau pakker.
20 %/niveau gjorde Den Sorte Fyr umulig ved V (bot 0 %) → 10 %. `node tests/moerke.js 300` måler hele tabellen.
Små ting samme nat: Root Witch 18 → 16 liv (dommer + Mathias tabte ved de første øer); plads-forhåndsvisning (0.8.4);
pakke-finale (0.8.2).
Idéer til senere niveauer: én ekstra regel pr. niveau (fx vogtere starter med en ånd på brættet), egne Darkness-drifters.

## Nat 4 (0.9.6 → 0.10.0)
**0.9.6 — dommerens fejl:** pakken reagerer straks (et ekstra tryk springer rysten over), "Reveal all" ~1,5 s (før 6–8 s),
sjældenhed som ædelsten på hvert kort, **fair starthånd** (`fairHand` i engine: har decket et 1-lys-kort, er der ét på
hånden — tur 1 har kun 1 lys), autoDeck tager mindst 2 til 1 lys, tryk på tomt felt uden valgt kort forklarer hvad man gør.

**0.10.0 — Starfall (sæt 2).** Telemetri: Mathias tændte Den Sorte Fyr (nat 3) og har 30/36 → indholdet var slut, og hans
deck (mono-Blaze) ændrede sig aldrig. Starfall lander første gang Den Sorte Fyr er tændt (`S.bestDark >= 1`): en lille
begivenhed (stjerneskud + historie) og 2 gratis Starfall-pakker; derefter kan man vælge en Starfall-pakke efter hver vogter.
13 kort (`set: 2`, kun i Starfall-pakker, aldrig på havet/i vilde møder). Tre nye ting, alle for at gøre **deckbygning på
tværs af lys** interessant:
- **Twin light** (`el2`): tæller som begge lys for Kin (begge veje). `"*"` = alle lys (mytisk). Kin bruger nu `D.shareLight`.
- **Bloom**: +1/+1 ved slutningen af din tur, højst 3 gange (uden loft var Starseed +9–10 point bedst i `tests/kortrate.js`).
- **Shine N**: når den lægges, får naboerne +N/+N (placering i egen række, permanent i modsætning til Rally).
Balance: `node tests/kortrate.js 30000` (tilfældige decks mod ø 2–7, Darkness 1): alle Starfall-kort mellem −2,2 og +2,9.
**Synergi i deckbyggeren:** tryk på et kort → kort, der spiller sammen med det (Kin-lys, Devour+Spark), lyser grønt, og
infofeltet siger hvorfor ("Kin: 14 spirits in your deck share its light").
Samlingen er nu 49; milepæle 42 og 49 (49 → 3 pakker).
Sejlads (0.10.1): stjernehændelsen ('Starfall' på havet) giver en Starfall-ånd efter oplåsning og dukker op ~30 % af gangene; Fog Trader har altid én Starfall-ånd på hylden.
**Starlit-vogtere (0.10.2):** i Darkness I+ har hver vogter byttet 2 kort ud med 2 Starfall-ånder til *samme pris*
(`D.STARLIT[i] = [ind, ud]`) — så genspilningen føles ny, og man ser de nye mekanikker fra modstanderens side. Første forsøg
(lægge 2 kort *til*) gjorde Deadwater sejere (længere deck → senere deck-out mod en vogter, der heler); "byt de 2 billigste"
ændrede kurven for meget. Samme-pris-byt holdt Darkness-tabellen næsten uændret (D1: 100/93/80/75/71/42/43 mod før 98/94/74/84/77/41/30).

## Darkness-regler (0.11.0) — et langsigtet mål, der ændrer spillet, ikke kun tallene
Før: hvert niveau = +10 % vogterliv. Nu lægger hvert niveau én synlig regel til (`D.DARK`, gælder fra sit niveau og op),
og livet stiger kun 4 %/niveau:
I **Starlit** (vogterne kalder Starfall-ånder) · II **Vanguard** (vogteren starter med sin billigste ånd på brættet, hvis den
koster ≤ 2 — respekterer Gale) · III **Shroud** (vogterens første planlagte træk vises som "?") · IV **Black Tide** (vogterens
lygte heler 1 efter dens tur) · V **Deep Night** (vogteren starter med 2 ekstra kort).
Forkastet: "Hunger" (3 starthåndkort) — alt for hård (D4 Deadwater 4 %); +1 lys til vogteren pr. tur — D5 næsten 0 %.
`node tests/moerke.js 400`: D1 100/93/81/78/74/42/46 · D3 100/78/63/64/64/35/32 · D5 100/66/52/41/32/11/12 (før: D5 …/13/6).
Botten bruger ikke vogterens plan, så Shroud koster mennesker mere end tallene viser. Vilde møder får ingen Darkness-regler.
Sejrsbeskeden fortæller den nye regel; søkortet og vogterens info viser de aktive regler.

## Nat 5 (0.11.2 → 0.12.0) — Constellations
Dom nat 4: 6,6 — **kombinationer 5** (laveste): "Kin/Rally/Veil lærer man ikke at bruge bevidst … giv et par tydelige
sæt-kombinationer som mål". Telemetri: Mathias spiller stadig mono-Blaze (nu med 3 Starfall-kort) og taber i Darkness I ved ø 3–4.
**Constellations** (`stars.js`, ren logik): 12 navngivne kombinationer, man *opdager* i kamp — Wildfire (Kin +3), Warband
(mellem to Rally), Feast (Spark + Devour-drab i samme tur), Mist Wall (3 Veil), Deep Roots (Mend 4+), The Trap (Ambush dræber),
Clean Sweep (3 drab i ét angreb), Lantern Strike (10+ på lygten), Last Light (vind på ≤3 liv) + 3 Starfall (Star Crown, Full Bloom,
Twin Fire). Første gang: stjernefigur tegnes, +1 pakke. Senere gange: lille banner "✦ Wildfire", så kombinationen kan *ses*
hver gang. Bogen ligger i Collection (ukendte viser et hint = en opskrift). Mål: få spilleren til at bygge andre decks end
mono-Blaze for at finde resten. `node tests/stjerner.js` måler hvor ofte en bot rammer hvert billede (Feast/Sweep/Trap er sjældne
med en tilfældig bot — de kræver vilje). Lantern Strike 8 → 10 (52 % af bot-kampe var for let).
0.11.2-rettelser: samlingstælleren stiger, mens nye ånder vendes; båden lægger til ved stoppets kant; tablet-kampen bruger
720 px (før 560 → stort tomt hul); månen på havet er en lille segl med stjerner (den grå cirkel lignede en fejl).

## Nat 8 (0.15.0) — Skibet og The Deepreach. Svar på Mathias: "hurtigt færdig, bygger ikke op til noget stort, vildt meget glimmer, rejse til nye steder"
Telemetri: Mathias spillede fra 06:34 til 19:19 på tablet, tændte Den Sorte Fyr to gange (Darkness I), havde hele samlingen (49/49)
→ hver pakke smeltede til glimmer, og der var intet at bruge det på. Løsning, der binder alle tre ønsker sammen:
- **⚓ Skibet** (glimmer-sink med et synligt mål): Lantern Glass I–III (+1 lygteliv/niveau i alle kampe; 40/90/160),
  Spare Wick (4. flamme; 150) og tre dele til et nyt hav — Deep Hull (100), Storm Sails (150), Star Compass (200, kræver
  Den Sorte Fyr tændt). Båden på skærmen får dele på, efterhånden som man bygger.
- **The Deepreach** — et andet hav med 5 øer og egne vogtere (Glow Lure / Echoes / Hunger / Feast / Abyss). Hvert hav har sin egen
  rejse (`S.sea`, `S.seas[k]` med island/best/flames/voy/quest/dark/runs; `E.switchSea`). Samling, deck, glimmer og skib er fælles.
  Man skifter hav ved at trykke på havets navn (⇄). `D.ISLANDS` peger på det aktive havs øer (`E.setSea`), så al gammel kode virker.
- **Et fjerde lys: Deep** (14 ånder, sæt 3, kun i Deep-pakker/Deepreach-farvande): **Echo** (første gang den dør → tilbage på hånden),
  **Afterglow N** (dør → N skade på fjendens lygte). Døden er en ressource — modsat Devour/Bloom, der vil overleve.
- Glimmer-sink nr. 2: købte pakker i Deepreach er Deep-pakker; Deep-ånder kan lokkes, når man har været der. Milepæle 56/63.
Balance: `node tests/dybet.js 400` (færdigt Mørkhavs-deck mod Deepreach, D0): 79/79/61/46/51 % — som Mørkhavet på Darkness I–II.
Kortrate (`tests/kortrate.js`): Echo-kort var svage (−3 til −6) → +1 liv/angreb; nu alle Deep-kort mellem −4 og +3.
Botten bruger ikke vogterens plan, og Glow Lure (Ambush på alle vogterens ånder) kræver, at man læser brættet.

## Kindle (0.21.0, nat 15) — en kombination man selv skaber
Plateau: "kombinationer" 5–6 i alle 14 domme, fordi Kin/Rally er passive (auto-decket laver dem for dig).
**Kindle:** når du lægger en anden ånd af samme lys, vokser Kindle-ånden +1/+1 (højst 3 gange). Givet til de tre
1-lys-almindelige (Lantern Moth, Dewveil, Mossprout) — de er næsten altid på starthånden (fairHand).
Valgene: læg den først, beskyt den (vogteren jager den), spil flere billige kort af samme lys frem for ét dyrt.
Vogtere har den også (mågens møl/Dewveil vokser) → et mål at slå ned. Kelpwood: r2→r1.
Målt (`beslutninger.js 300 --decks=startdecks-nu.json`), ø 1: tilfældig 91→83 %, grådig 94→89 %, tænker 99 %.

## Byt ind fra pakken (0.22.0, nat 15)
Efter en pakke (ikke de to første) lyser de kort, der kan komme i decket. Tryk et → arket viser kortets kombinationer med
decket (synText) og tre forslag til, hvad der skal ud (`E.swapOut`: svageste først, kort med samme lys holdes). Et deckvalg
med konsekvens i dommerens første minutter, i stedet for at nye kort bare ligger i samlingen.

## Nat 16 (0.23.0 → 0.24.1) — tryk der ikke slugs, fangede ånder
- **Tryk i kø:** mens dit kort lander, kan du vælge det næste og trykke på en plads/"End turn" — det udføres bagefter.
  Tryk på fjendens række med et valgt kort lægger det i din bane overfor. Pakker: et ekstra tryk vender et kort, der lader op;
  det store kort først → de andre vendes, så det store.
- **"End turn" med lys tilbage** (de første 3 sejre): første tryk siger, hvilket kort der kan blokere; andet tryk slutter turen.
  Allerførste tur: kortene du kan lægge og pladsen der blokerer lyser.
- **Fangede ånder:** hver vogter holder en sjælden/mytisk ånd (`prize` i cards.js; Dark Sea: Darkfisher, Mother Oak, The Cinder King,
  Lady of Night, Memory of the Sea, Seed of the First Tree, Sunheart; Deepreach: Leviathan Calf, The Pale Choir, Whalesong, Coral Matron,
  The Sleeper Below). Første sejr pr. hav (`S.prizes["dark:0"]`) befrier den; vist på søkortet og i sejrsboksen.

## Nat 18 (0.26.0 → 0.27.0) — stabil hånd, en hjælpende lektion, og Drift
- **Hånden står stille:** et lagt kort efterlader et usynligt hul resten af turen (dommer: "trykpositioner ændrer sig").
  Hullerne forsvinder ved ny tur, ny hånd, eller hvis et træk ændrer håndens størrelse.
- **"Not yet!" hjælper i stedet for at spærre:** advarslen har "▶ Play it for me" (lægger forslaget), og andet tryk på
  End turn slutter altid turen — også i første kamp.
- **Lektionen:** i første kamp lægger vogteren højst én ånd pr. tur (`planFoe`, `b.lesson`).
  tests/nybegynder.js --forste: én-kort-nybegynder 36 → 76 %, dommerens deck 9 → 44 %.
- **Drift** (plateau-reglen: en mekanik med et valg; dommer: "kampen er svær at styre"): for 1 lys glider en af dine ånder
  til en tom nabo-plads, én gang pr. ånd pr. tur. Ikke i første kamp. Ingen Ambush ved drift. Vogteren bruger den ikke
  (dens plan skal forblive ærlig). Lært første gang, en drift kan sætte en ånd foran noget, der kommer.
  Måling (beslutninger.js --drift, startdecks): tænker med drift +1–3 point, drift brugt i ~10 % af ture — et
  situationsbestemt valg, ikke en ny pligt. Kan kombineres med Rally (stå ved siden af) og med vogterens synlige plan.

## Nat 19 (0.28.0–0.28.1): pakker uden gentagelser + stjernejagt
- **Pakker:** aldrig to ens kort i samme pakke; ånder du ikke har, får dobbelt vægt (`openPack(r, el, pure, {coll, first})`).
  Ren pakke nr. 2 gentager ikke finalen: har du lysets sjældne(Root/Blaze har kun én), kommer en ny sjælden fra et andet lys.
- **Stjernejagt:** fra kamp 2 viser havscenen ét uopdaget billede, decket kan nå (`STARS.pickHunt`), med fremskridt (`STARS.progress`,
  fx "Mist Wall 2/3"). Rækkefølge efter opnåelighed (`tests/jagt.js --alle`): Mist Wall, Wildfire, Deep Roots, Trap, Feast, Warband.
  Første gang: +1 pakke (som før). Jagten koster: jæger 24 % / 81 % sejre mod grådig 14 % / 87 % på ø 1.
- **Afvist:** "fyrets stråle" (+1 angreb i en oplyst bane, der fejer) — gav færre gode valg (viden/beslutninger-i-kamp.md).
- Efter en vild kamp: "Put X in your deck" (byt-arket), "Sail on" står sidst.

## Nat 21 (0.30.0–0.31.0)
- **Dit første deck:** kerne 10 + 5 valg. Hvert par = et kort i dit lys (fodrer Kin/Kindle) mod det fremmede kort tættest på i styrke. Aldrig 2 ens sjældne (auto eller valg).
- **Fjendens tur i én linje** i midten: −N til lygten · 🛡 dine ånder tog M · X faldt.
- **Deck-skærmen:** 🔗 N på Kin/Kindle-kort = antal kort i decket, der fodrer det (grøn ≥ 7, gul 4–6, rød ≤ 3).
- Afvist: "vogterens vrede" i første kamp (målt: blokering betød intet).

## Duos (0.35.0, nat 23)
13 faste makkerpar (`DUOS` i cards.js). Lander den ene LIGE VED SIDEN AF den anden på DIN række: begge +1/+1 (vogtere har ingen duoer).
Skjult til du finder parret: forhåndsvisningen viser et glimtende "✦ ?" på pladsen, første fund = overlay + 1 pakke + duo-bogen (Samlemappe → ✦ Duos).
Hvorfor: dommeren ×6 "synergierne bliver forklaret, ikke opdaget". Målt: tilfældig spiller finder en duo i 53 % af første kampe, en der leder efter dem 94 %.
Krydsede lys-par (Smoke and Mirrors, Dew on Moss, Warm Roots) giver valget af et fremmed kort i "Your first deck" en grund.

## Nat 24 (0.36.0 → 0.37.1) — valg, der kan mærkes i de første minutter
Dom 7,4 på 0.35.1: "det første deck har 14 Blaze + 1 Mist, valgene føles forudbestemte"; "de første kampe vindes af sig selv".
- **0.36.0 Tre valg i 'Your first deck'** (`E.draftTrio`/`E.draftNext`): dit lys · et andet lys tæt på i styrke · en skjult duo-partner til et
  kort i decket (ellers et tredje lys). Fravalgte kort kommer ikke igen, før puljen er tom (ældste fravalg glemmes først).
  Målt: altid dit lys grådig 89/86 % (ø 1/2), altid fremmed 84/78 %, altid duo 89/76 %, tænker 98–100 % i alle → et valg uden fælde.
- **0.37.0 Dilemma-turen** (kun første kamp, `pincer` i engine): vogterens 2. tur = to svage 1-lys-ånder i to baner, hvor du intet har;
  du har 2 lys → stop den ene, eller slå igen. Turen efter "puster vogteren ud" (ingen plan). nybegynder.js --forste uændret (læser 97 %).
  Afvist i simulation samme nat: "lygtefnug" (gratis bonus-bane) og "blodpris" (betal liv for +1 lys — gjorde hele spillet lettere).
- **0.37.1 Fanget ånd smelter ikke længere**: har du allerede alle, du kan bruge, holder vogteren en anden ånd af samme sjældenhed/sæt
  (den du har færrest af). `S.prizes[nøgle]` gemmer nu id'et (gamle gemte har 1 → vises som øens oprindelige ånd).

## Sæt 1c — A new tide (0.39.0–0.39.2, nat 26)
Dommeren klagede over dubletter i 6 domme. Roden (målt, `spilsmedjen/vaerktoejer/tmp/n26_dubletter.js`): grundsættet havde 30 kort, Blaze kun
5 almindelige, som startdecket næsten ejer. Efter ~5 pakker var alle almindelige fulde, og 3 af 5 kort smeltede til glimmer.
- **12 nye ånder** (4 pr. lys: 2 almindelige, 1 ualmindelig, 1 sjælden), kun kendte nøgleord. Fem har **Ambush** — fælder, man lægger, hvor
  vogterens spøgelseskort står. kortrate: alle mellem −2,9 og +2,1. Nye kort i pakke 1–3: 2,6 → 3,5 af 5; smeltet i pakke 6–8: ~3 → 0,3.
- Nye ånder vejer 3 (før 2) i pakker. autoDeck: en 3'er må vige for kravet om 7 kort til ≤2.
- Gamle spillere: nyhedsboks "A new tide" + 1 pakke (`S.seen.tide1c`; nye spillere får flaget ved start). Milepæle 69 og 75 (75 → 3 pakker).
- 7 nye duoer (ikke de sjældne). Erstatnings-fanger: hver ø tager den næste i rækken (før valgte alle øer samme nye sjældne).
- Kendt: balance-botten på ø 5 (Mist Sound, Veil-tung) 67 → 55 % — fælder virker ikke mod Veil. Hold øje.
- Tablet (0.39.1): søkort og ø-info side om side (`.homemid`), søkortet får sin naturlige bredde ud fra højden.

## Nat 30 (0.46.0 → 0.48.0) — tidlig · mellem · sen, og duoer man kan se
- **Første deck (E.draftCurve):** hvert af de 5 valg er det bedste kort i deckets lys i hver prisklasse (≤2 Early · 3 Middle · 4+ Late),
  sorteret efter pris. Også almindelige/ualmindelige grundsæt-kort, man ikke ejer — vælges de, kommer de i samlingen ("✧ New spirit").
  Mangler en klasse, fyldes op fra draftTrio (helst en anden prisklasse). Fravalg kommer først igen, når intet andet findes. Højst 5 kort til 4+.
  Grund: med de gamle valg (dit lys / andet lys / duo) var "tag altid dit lys" 17 point bedre — falsk valg. Nu vinder billig på én ø og
  dyr på en anden (se viden/pakke-og-deck-principper.md, nat 30).
- **Duo-glød:** vælger du et kort, hvis duo-partner står på din række ved en ledig plads, gløder pladsen guld (`.slot.duospot`), partneren
  glimter (`.card.duoecho`), og en gylden tråd løber fra partneren til pladsen (én gang pr. valg).
- "How to fight" er et kort ark i bunden (`modal(..., "coach")`); tryk på tomt felt uden valgt kort → hint + hånden vinker.
  Nye spillere får ikke Duos-nyhedsboksen (S.seen.duonews sættes ved ny start).

## Nat 31 (0.50.0 → 0.50.2) — friske pakker, "End anyway"
- **Lyspakker (openPack):** almindelige/ualmindelige pladser tager en lys-ånd, du mangler, før en kopi. Ejer du alle lysets almindelige,
  bliver en almindelig plads en ualmindelig fra lyset, du mangler (pakkens slutlinje siger det). Pakke 2 (efter første sejr): 3,1 → 4,98 nye
  af 5. Over 8 pakker ca. 1,5 flere forskellige ånder (milepæle lidt tidligere). Startdeck-styrke og lektion uændret (målt).
- **End turn med ubrugt lys** (første 3 sejre): første tryk advarer, og knappen skifter selv til **"End anyway"** (før kun en stiplet kant —
  dommeren tabte lektionen 2× med "ended 4 turns with light to spend").
- Lave skærme (`max-height:700px`): bræt maks 280 px bredt, hånd 66 px kort, så hjælpeteksten + "Play it for me" kan ses.
- Lukket `#modal` tømmes (`hideModal`). Håndkort og pladser er knapper med navn (skærmlæser/tastatur). Sjælden/mytisk ryster pakkefeltet.
- 'Your first deck': "Pick 1 of 5 — which of these three joins your deck?"

## Nat 32 (0.51.0 → 0.51.2) — fyrstrøm og dusør i de vilde kampe (forskning: spilsmedjen/viden/moeder-der-kraever-valg.md)
- **Fyrstrøm (`lanes`, motoren: `laneIs`):** hvert vildt møde har én tilfældig bane med en fyrstrøm. Et angreb i en ÅBEN bane dér rammer
  lygten +1 — for begge sider (fordel og pris: angrib dér eller bloker dér). Vises i bane-rækken mellem brætterne (🔆+1) og med guldkant på
  begge pladser; forhåndsvisningen (↑/↓) og E.fate regner den med. Vogteren-AI foretrækker åbne fyr-baner (+4). Ikke i lektion/test/vogtere.
- **Dusør (`bounty: 3`):** vind med højst 3 tabt lygteliv (♥ maks−3) → vælg TO af de tre ånder. Guldstreg på livsbjælken viser grænsen.
  Misset: "Bounty missed: ♥ 11 of 12". Sejrsskærmen viser, hvad fyrstrømmen gav hver side.
- Hvorfor: første vilde kamp vandt tilfældige træk 92 % — sejren skiller ikke. "Vind godt" gør: lygte ≥12 tænker 93 % / grådig 81 % /
  venstre-bot 60 % / tilfældig 57 % (beslutninger.js, KVAL=1 WILD=1, `--regel=v_beacon`). Sejrsrate næsten uændret (vild.js ø2 94 → 91 %).
- Afprøvet og fravalgt: Reef (+1 liv ved landing) og to fyr — flyttede intet; sværere flok (hp+4/+6) gav kun 5–8 point mere kløft.

## Nat 33 (0.52.0 → 0.53.1) — stille baner, fyrvogtersken, flokkens fører 👑
- **Infofeltet i kamp** får sin højde fra start (op til 6 linjer, taget fra den tomme midte; `roomInfo`), så et valgt korts tekst ikke skubber
  banerne (dommer: 59–76 px hop → 0 på tablet, oftest 0 på telefon). Trangt (to rækker hånd / lav skærm): navnet på samme linje, ingen "Tap an empty space".
  Seks kort står i én række på 390 px. Fravalg af et kort siger "X goes back to your hand". Toasten glider frem i øverste tredjedel (ikke over topbjælken).
- **Fyrvogtersken (`keeperSaves`, `S.seen.keeper`):** første rejse (`runs === 1`, hav 0): første gang sidste flamme går ud, reddes én flamme —
  kun én gang, og spilleren får det at vide. Tabet tælles stadig. Dommer: "et nederlag nulstiller sejladsen, før man har lært synergierne".
- **Flokkens fører 👑 (`enc.lead`, `u.lead`, `b.lead`, `b.scatter`):** hver vild flok har en fører på brættet fra tur 1 (ikke i fyrstrømmen).
  Den angriber aldrig (a = 0), rejser sig hel ved starten af din tur (`lheal`), og fældes den, er kampen vundet ("the flock scatters").
  Fører = den sjældne leder (ø 4+), ellers flokkens sejeste ånd; i testkampen den midterste (efter liv). Flokkens lygte −2.
  Målt (testkamp, 400): tilf. 78 → 82, grådig 88 → 83, tænker 99 → 100 (kløft 11 → 17). Med angreb: tilf. 43 % (forkastet).

## Lyd og musik (0.55.0, nat 34)
Generativ musik i `music.js`: stemningerne sea / deep / battle / pack følger skærmen (`show()` → `setMood`). Lydknappen skifter 🔊 alt → 🔉 kun effekter → 🔇 (nøglen `lanternsea_music`, uden for den gemte tilstand).
Musikken dukker sig for sejr, nederlag og sjælden/mytisk. Næste idé er et vertikalt lag, der kommer til, når fjendens lygte er lav eller en duo lander. Se `spilsmedjen/viden/lyd-og-musik.md`.

## Lektionen koster ingen flamme (0.54.0)
Hvis man taber eller flygter fra den allerførste kamp (`b.lesson`), får man "Not yet!" og "Try again". Flammen bliver. Indsatserne begynder i testkampen og ved de vilde møder.

## Nat 35 (0.56.0 → 0.57.1) — dommerens fejl, fremgang mod målet
- Kampens midtertekst: opsummering + besked i ÉN blok (`fitMid`): passer det ikke, mindre skrift, og til sidst uden opsummering. Før blev `<br>`/`<b>` hver sin grid-række og klippedes på telefon.
- RARE!/MYTHIC! sidder på selve det sjældne kort i 1,3 s. Fyrstrømmen efter sejr i hele sætninger. "✓ X joins you!" ved vild ånd.
- Telefonens søkort: perlerække ✦/⛵/★ + "N/7 lit · goal Black Lighthouse" (tablet har rejseloggen). "Victory!" i midten, når kampen er vundet.
- Ikke ændret: vildt liv. +2/+4 liv flyttede tilfældig 82 → 72–76 %, men den naive "venstre" kun 85 → 82 %.

## Nat 36 (0.58.0 → 0.60.0) — læselig risiko, synlige duoer, øer med eget landskab
- Havets væddemål (`ch.odds = [chance af 10, gevinst, risiko]`) viser odds i to farvede linjer. test.js tjekker, at de viste odds = målt chance. Ghost Ship: tab af flamme giver +4 ✦; foretrækker en drifter, man ikke har.
- "Your first deck": en duo-partner i decket nævnes ved navn ("Secret duo with X — land them side by side"), og X gløder guld med ✦ i rækken, mens valget står åbent. Hvad duoen gør, er stadig hemmeligt til den findes.
- `isleArt(name)`: hver ø (7 + 5 i dybhavet) har sit eget motiv bag kampen (måger, tang, gløder, lyn, tåge, sunkne tårne, mørk aura, druknede lys, ribben, tænder, koral, øje). Svagt, så midterteksten kan læses; ingen bevægelse ved reduced motion. Fyret tændes stadig ved sejr.

## Nat 37 (0.61.0) — Swarm: flere trusler end svar (forskning: spilsmedjen/viden/placering-der-betyder-noget.md)
- **Fund:** placering betyder allerede MEGET (samme naive kort på bedste plads: første vilde 85 → 98 % sejr, dusør 52 → 81 %), og
  forhåndsvisningen viser svaret (en bot, der kun læser "saves/kills/falls", får 97 %). Det, der manglede, var *konflikt*: man kunne næsten
  altid dække alt, så valget føltes som "fyld banerne" (dommeren). Seks bane-regler (skrå slag, rækkevidde, sprøjt, strøm, yndlingsbane, skub)
  flyttede "stedet afgør" 0–3 point. Det gjorde knaphed: flere små trusler, end man kan blokere.
- **Swarm (`enc.swarm`, voyage.js):** halvdelen af de vilde flokke (aldrig i dybhavet) og altid den første (`S.seen.wild1`) er en sværm:
  9+ø almindelige ånder af flokkens lys med angreb > 0 og pris 1 (eller 2 med angreb ≤ 2). Lygten er 2 lavere pr. ø. Føreren er flokkens
  sejeste (den sjældne leder fra ø 4); i den første sværm den midterste (efter liv), og mødet viser den samme. Navne: ember/mist/seed swarm.
- **Målt** (`beslutninger.js`, nye bots `venstre+sted` og `læs-forsvar`, `FIRST=1`, `WILDTO=n`): stedet afgør ≥3 point 47 → 63–66 % (første
  vilde), 41 → 54 % (testkampen), ø 2–3: 33–35 → 58–60 %. Sejrsraten falder ikke for nogen bot; én-kort-nybegynderen 41 → 73 % (første
  vilde) / 56 → 62 % (test). Dusøren kræver placering: naiv venstre 52 → 45 %, god plads 81 → 87 % (ikke-første sværm).
- **0.61.1 — starthånden uden kort til 5+ lys** (`fairHand`): byttes med bunkens billigste ≤3-kort; gælder også "New hand". Før havde 31 % af
  starthænderne (rigtige startdecks) et kort, der først kan spilles i tur 5 — og en vild kamp slutter oftest i tur 3 (dommer nat 36).
  Bots: venstre +1–2 point. Scenarie `n37_haand.py`: 8/8 rene hænder (live 0.61.0: 7/8 med et 5+-kort).
- **0.61.2 — hånden genskabes ikke ved valg** (`drawHand`, `handSig`): ændres kun hvilket kort der er valgt, opdateres klasserne på stedet.
  Før blev hele hånden bygget om ved hvert tryk: tastaturfokus forsvandt efter Enter (et nyt Enter kunne ikke fravælge), og element-greb
  blev ugyldige (dommer nat 36: "kort-/bane-knapper skifter reference"). Scenarie `n37_fokus.py`: live 0.61.1 6 fejl, ny 0.
