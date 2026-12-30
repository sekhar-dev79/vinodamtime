export type WordLevel = 'easy' | 'medium' | 'hard';
export interface DrawWord {
  en: string;
  /** The word in Telugu, and how people type it in English letters. Missing where Telugu speakers use the English word. */
  te?: string;
  roman?: string[];
  level: WordLevel;
  /** Other words that mean the same thing */
  also: string[];
}

/* One word a line: English, Telugu, ways to type the Telugu word, other English names */
const EASY = `
cat|పిల్లి|pilli|kitten
dog|కుక్క|kukka|puppy
cow|ఆవు|aavu
fish|చేప|chepa
bird|పిట్ట|pitta,pakshi
elephant|ఏనుగు|enugu,yenugu
lion|సింహం|simham
tiger|పులి|puli
monkey|కోతి|kothi
snake|పాము|paamu
rabbit|కుందేలు|kundelu|bunny
horse|గుర్రం|gurram
tortoise|తాబేలు|thaabelu|turtle
frog|కప్ప|kappa
butterfly|సీతాకోకచిలుక|seethakokachiluka
spider|సాలీడు|saaleedu
crocodile|మొసలి|mosali|alligator
peacock|నెమలి|nemali
parrot|చిలుక|chiluka
duck|బాతు|baathu
hen|కోడి|kodi|chicken,cock,rooster
goat|మేక|meka
mouse|ఎలుక|eluka|rat
camel|ఒంటె|onte
crab|పీత|peetha
ant|చీమ|cheema
bee|తేనెటీగ|theneteega|honeybee
sun|సూర్యుడు|sooryudu
moon|చందమామ|chandamama,chandrudu
star|నక్షత్రం|nakshatram
cloud|మేఘం|megham,mabbu
rain|వాన|vaana,varsham
tree|చెట్టు|chettu
flower|పువ్వు|puvvu
leaf|ఆకు|aaku
mountain|కొండ|konda,parvatham|hill
river|నది|nadi
house|ఇల్లు|illu|home
door|తలుపు|thalupu
window|కిటికీ|kitikee
chair|కుర్చీ|kurchee
table|బల్ల|balla
bed|మంచం|mancham
book|పుస్తకం|pusthakam
ball|బంతి|banthi
kite|గాలిపటం|gaalipatam
balloon|బుడగ|budaga
umbrella|గొడుగు|godugu
hat|టోపీ|topee|cap
shirt|చొక్కా|chokkaa
shoe|బూటు|bootu|boot
key|తాళంచెవి|thaalamchevi
lock|తాళం|thaalam
clock|గడియారం|gadiyaaram|watch
spoon|చెంచా|chenchaa
knife|కత్తి|katthi
cup|కప్పు|kappu|mug
bottle|సీసా|seesaa
broom|చీపురు|cheepuru
ladder|నిచ్చెన|nicchena
lamp|దీపం|deepam|diya
candle|కొవ్వొత్తి|kovvotthi
fire|మంట|manta,nippu
banana|అరటిపండు|aratipandu
mango|మామిడిపండు|maamidipandu,maamidi
grapes|ద్రాక్ష|draaksha
coconut|కొబ్బరికాయ|kobbarikaaya
onion|ఉల్లిపాయ|ullipaaya
egg|గుడ్డు|guddu
milk|పాలు|paalu
boat|పడవ|padava
train|రైలు|railu
aeroplane|విమానం|vimaanam|airplane,plane
bullock cart|ఎద్దులబండి|eddulabandi
eye|కన్ను|kannu
nose|ముక్కు|mukku
ear|చెవి|chevi
hand|చేయి|cheyi
foot|పాదం|paadam|feet
heart|గుండె|gunde
king|రాజు|raaju
crown|కిరీటం|kireetam
ring|ఉంగరం|ungaram
flag|జెండా|jendaa
bell|గంట|ganta
apple
carrot
tomato
pencil
bucket
ice cream
car
bus
bicycle|||cycle
rocket
auto rickshaw|||auto
pizza
cake
gift|||present
phone|||mobile
television|||tv
guitar
`;
const MEDIUM = `
farmer|రైతు|raithu
thief|దొంగ|donga
temple|గుడి|gudi
bridge|వంతెన|vanthena
well|బావి|baavi
scissors|కత్తెర|katthera
needle|సూది|soodi
mirror|అద్దం|addam
comb|దువ్వెన|duvvena
pillow|దిండు|dindu
blanket|దుప్పటి|duppati
glasses|కళ్ళజోడు|kallajodu|spectacles
garland|దండ|danda
rainbow|ఇంద్రధనుస్సు|indradhanussu
lightning|మెరుపు|merupu|thunder
island|ద్వీపం|dweepam
desert|ఎడారి|edaari
waterfall|జలపాతం|jalapaatham
volcano|అగ్నిపర్వతం|agniparvatham
ghost|దెయ్యం|deyyam
pumpkin|గుమ్మడికాయ|gummadikaaya
pineapple|అనాసపండు|anaasapandu,anaasa
watermelon|పుచ్చకాయ|pucchakaaya
lemon|నిమ్మకాయ|nimmakaaya
chilli|మిరపకాయ|mirapakaaya|chili,mirchi
brinjal|వంకాయ|vankaaya|eggplant,aubergine
potato|బంగాళాదుంప|bangaaladumpa,aloo
sugarcane|చెరకు|cheraku
dosa|దోశ|dosha,dosa
idli|ఇడ్లీ|idlee
laddu|లడ్డు|laddu|ladoo
scorpion|తేలు|thelu
owl|గుడ్లగూబ|gudlagooba
bat|గబ్బిలం|gabbilam
bear|ఎలుగుబంటి|elugubanti
deer|జింక|jinka
whale|తిమింగలం|thimingalam
snail|నత్త|nattha
squirrel|ఉడుత|udutha
fox|నక్క|nakka
wolf|తోడేలు|thodelu
buffalo|గేదె|gede
swan|హంస|hamsa
pigeon|పావురం|paavuram|dove
crow|కాకి|kaaki
eagle|గ్రద్ద|gradda|hawk
nest|గూడు|goodu
spider web|సాలెగూడు|saalegoodu|web,cobweb
swing|ఉయ్యాల|uyyaala
spinning top|బొంగరం|bongaram|top
chess|చదరంగం|chadarangam
rangoli|ముగ్గు|muggu
bangle|గాజు|gaaju
saree|చీర|cheera|sari
turban|తలపాగా|thalapaagaa
moustache|మీసం|meesam|mustache
beard|గడ్డం|gaddam
tooth|పన్ను|pannu|teeth
skeleton|అస్థిపంజరం|asthipanjaram
ship|ఓడ|oda
anchor|లంగరు|langaru
treasure|నిధి|nidhi
magnet|అయస్కాంతం|ayaskaantham
bow and arrow|విల్లు బాణం|villubaanam
castle|కోట|kota|fort,palace
scarecrow|దిష్టిబొమ్మ|dishtibomma
windmill|గాలిమర|gaalimara
puppet|తోలుబొమ్మ|tholubomma
school|బడి|badi
festival lights
snowman
robot
penguin
giraffe
zebra
kangaroo
octopus
shark
dinosaur
helicopter
tractor
ambulance
parachute
camera
headphones
cricket bat|||bat
football
samosa
burger
noodles
traffic light|||traffic signal,signal
toothbrush
lighthouse
`;
const HARD = `
wedding|పెళ్లి|pelli|marriage
birthday|పుట్టినరోజు|puttinaroju
dream|కల|kala
headache|తలనొప్పి|thalanoppi
shadow|నీడ|needa
hospital|ఆసుపత్రి|aasupathri
earthquake|భూకంపం|bhookampam
eclipse|గ్రహణం|grahanam
swimming|ఈత|eetha
sleeping|నిద్ర|nidra|sleep
hide and seek|దాగుడుమూతలు|daagudumoothalu
hopscotch|తొక్కుడుబిళ్ళ|thokkudubilla
kabaddi|కబడ్డీ|kabaddee
music|సంగీతం|sangeetham|song
love|ప్రేమ|prema
night|రాత్రి|raathri
winter|చలికాలం|chalikaalam
summer|వేసవి|vesavi
market|సంత|santha,angadi
friendship|స్నేహం|sneham
flood|వరద|varada
harvest|కోత|kotha
fishing|చేపలవేట|chepalaveta
climbing|ఎక్కడం|ekkadam
magician
astronaut
sandcastle
snake charmer
tug of war
traffic jam
haircut
yoga
selfie
roller coaster
tailor
photographer
film star
goalkeeper
power cut
picnic
`;

const read = (text: string, level: WordLevel): DrawWord[] =>
  text.trim().split('\n').map((row) => {
    const [en, te, roman, also] = row.split('|');
    return { en: en!, ...(te ? { te, roman: roman!.split(',') } : {}), level, also: also ? also.split(',') : [] };
  });

export const DRAW_WORDS: readonly DrawWord[] = [...read(EASY, 'easy'), ...read(MEDIUM, 'medium'), ...read(HARD, 'hard')];
