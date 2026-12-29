import type { QuizQuestion } from './index.js';

type Row = readonly [prompt: string, correct: string, b: string, c: string, d: string, fact: string];

const INDIA: Row[] = [
  ['Which is the largest Indian state by area?', 'Rajasthan', 'Madhya Pradesh', 'Maharashtra', 'Uttar Pradesh', 'Much of western Rajasthan is the Thar Desert.'],
  ['Who wrote India’s national anthem, Jana Gana Mana?', 'Rabindranath Tagore', 'Bankim Chandra Chattopadhyay', 'Sarojini Naidu', 'Subramania Bharati', 'Tagore also wrote the song that became the national anthem of Bangladesh.'],
  ['What is the national flower of India?', 'Lotus', 'Rose', 'Jasmine', 'Marigold', 'The lotus roots in mud and still opens clean above the water.'],
  ['In which city is the Gateway of India?', 'Mumbai', 'New Delhi', 'Kolkata', 'Kochi', 'It opened in 1924 and faces the Arabian Sea.'],
  ['What is India’s highest civilian award?', 'Bharat Ratna', 'Padma Shri', 'Param Vir Chakra', 'Arjuna Award', 'It was first given in 1954.'],
  ['In which year did India become independent?', '1947', '1950', '1942', '1935', 'The Constitution came into force later, on 26 January 1950.'],
  ['Bhubaneswar is the capital of which state?', 'Odisha', 'Jharkhand', 'Bihar', 'Chhattisgarh', 'It is often called the Temple City of India.'],
  ['The Ajanta and Ellora caves are in which state?', 'Maharashtra', 'Karnataka', 'Gujarat', 'Madhya Pradesh', 'Ellora’s Kailasa temple was carved out of a single rock.'],
  ['Whose likeness is the Statue of Unity?', 'Sardar Vallabhbhai Patel', 'Mahatma Gandhi', 'Jawaharlal Nehru', 'Subhas Chandra Bose', 'It stands 182 metres tall in Gujarat.'],
  ['Which city is known as the City of Lakes?', 'Udaipur', 'Jodhpur', 'Lucknow', 'Indore', 'Its best-known lake, Pichola, has a palace in the middle.'],
  ['What is the national fruit of India?', 'Mango', 'Banana', 'Guava', 'Jackfruit', 'India grows more mangoes than any other country.'],
  ['What is Kondapalli in Andhra Pradesh famous for making?', 'Wooden toys', 'Silk saris', 'Brass lamps', 'Glass bangles', 'The toys are carved from a soft local wood called Tella Poniki.'],
  ['The Tirumala temple stands on the hills above which city?', 'Tirupati', 'Vijayawada', 'Kurnool', 'Nellore', 'The hills around it are named after the seven hoods of the serpent Adisesha.'],
];
const FESTIVALS: Row[] = [
  ['What do sisters tie on their brothers’ wrists on Raksha Bandhan?', 'A rakhi', 'A garland', 'A bangle', 'A ribbon of mango leaves', 'The thread stands for a promise to look after each other.'],
  ['Which sweet is Ganesha’s favourite on Ganesh Chaturthi?', 'Modak', 'Rasgulla', 'Mysore pak', 'Peda', 'It is a dumpling filled with coconut and jaggery.'],
  ['Eid al-Fitr marks the end of which month?', 'Ramadan', 'Muharram', 'Rajab', 'Shaban', 'Families share sweet vermicelli, often called sheer khurma.'],
  ['Pongal is the harvest festival of which state?', 'Tamil Nadu', 'Punjab', 'Assam', 'Goa', 'It shares its name with the rice dish that is left to boil over for luck.'],
  ['What is the flower carpet made at Onam called?', 'Pookalam', 'Alpana', 'Muggu', 'Kolam', 'New rings of petals are added day by day.'],
  ['Which city is best known for its Durga Puja?', 'Kolkata', 'Jaipur', 'Chennai', 'Pune', 'UNESCO added it to its list of living heritage in 2021.'],
  ['Bihu is the festival of which state?', 'Assam', 'Kerala', 'Haryana', 'Gujarat', 'There are three Bihus in a year, each tied to the farming season.'],
  ['Whose effigy is burned on Dussehra?', 'Ravana', 'Hiranyakashipu', 'Kamsa', 'Duryodhana', 'The day marks Rama’s victory in the Ramayana.'],
  ['Which day of Sankranti begins with a bonfire at dawn?', 'Bhogi', 'Kanuma', 'Mukkanuma', 'Ekadashi', 'Old things go into the fire to make room for the new.'],
  ['What is set out on steps for Bommala Koluvu?', 'Dolls', 'Lamps', 'Sweets', 'Kites', 'Families add at least one new doll to the display each year.'],
  ['Buddha Purnima celebrates the birth of whom?', 'Gautama Buddha', 'Mahavira', 'Guru Nanak', 'Ashoka', 'It falls on the full moon, usually in May.'],
];
const SCIENCE: Row[] = [
  ['Which planet has the brightest rings?', 'Saturn', 'Mars', 'Venus', 'Mercury', 'The rings are mostly pieces of ice.'],
  ['What is the hardest natural material?', 'Diamond', 'Gold', 'Iron', 'Marble', 'Diamond is pure carbon, just like the graphite in a pencil.'],
  ['How many bones does an adult human have?', '206', '150', '248', '300', 'Babies are born with more, and some join together as they grow.'],
  ['Which star is closest to Earth?', 'The Sun', 'Sirius', 'The Pole Star', 'Betelgeuse', 'Its light takes about eight minutes to reach us.'],
  ['Which is the smallest planet in our solar system?', 'Mercury', 'Mars', 'Venus', 'Earth', 'It is only a little bigger than our Moon.'],
  ['Which vitamin does skin make in sunlight?', 'Vitamin D', 'Vitamin C', 'Vitamin A', 'Vitamin B12', 'It helps the body use calcium for strong bones.'],
  ['What is the largest organ of the human body?', 'Skin', 'Liver', 'Lungs', 'Stomach', 'An adult’s skin would cover close to two square metres.'],
  ['Why do we see lightning before we hear thunder?', 'Light travels faster than sound', 'Thunder starts later', 'Clouds block the sound', 'Our eyes are quicker than our ears', 'A gap of three seconds means the lightning was about a kilometre away.'],
  ['Which gas makes up most of the air?', 'Nitrogen', 'Oxygen', 'Carbon dioxide', 'Hydrogen', 'Air is about 78 per cent nitrogen and 21 per cent oxygen.'],
  ['Which Indian scientist won the Nobel Prize in Physics in 1930?', 'C. V. Raman', 'Homi J. Bhabha', 'Jagadish Chandra Bose', 'Satyendra Nath Bose', 'India keeps National Science Day on 28 February for his discovery.'],
  ['Who was the first Indian to travel to space?', 'Rakesh Sharma', 'Kalpana Chawla', 'Vikram Sarabhai', 'Sunita Williams', 'He flew on a Soviet spacecraft in April 1984.'],
  ['How many legs does a spider have?', '8', '6', '10', '12', 'That makes spiders arachnids, not insects.'],
  ['Which metal is liquid at room temperature?', 'Mercury', 'Silver', 'Copper', 'Tin', 'Old thermometers used it because it swells evenly with heat.'],
];
const SPORTS: Row[] = [
  ['How many rings are in the Olympic symbol?', '5', '4', '6', '7', 'They stand for five parts of the world joined by sport.'],
  ['How many players does a kabaddi team have on the mat?', '7', '5', '9', '11', 'The raider keeps saying “kabaddi” to show they are holding one breath.'],
  ['How many legal balls are in an over in cricket?', '6', '5', '8', '10', 'Eight-ball overs were used in some countries until the 1970s.'],
  ['Who was the first cricketer to score 100 international centuries?', 'Sachin Tendulkar', 'Ricky Ponting', 'Rahul Dravid', 'Brian Lara', 'He reached the mark against Bangladesh in 2012.'],
  ['In which year did India first win the men’s Cricket World Cup?', '1983', '1975', '1996', '2003', 'Kapil Dev’s team beat the West Indies in the final at Lord’s.'],
  ['P. V. Sindhu plays which sport?', 'Badminton', 'Tennis', 'Boxing', 'Hockey', 'She won Olympic silver in 2016 and bronze in the Tokyo Games.'],
  ['Viswanathan Anand is a world champion in what?', 'Chess', 'Snooker', 'Archery', 'Table tennis', 'He became India’s first chess grandmaster in 1988.'],
  ['Which chess piece moves in an L shape?', 'Knight', 'Bishop', 'Rook', 'Queen', 'It is the only piece that can jump over others.'],
  ['Which surface is the Wimbledon tennis tournament played on?', 'Grass', 'Clay', 'Wood', 'Concrete', 'Players there still wear almost all white.'],
  ['Mary Kom is famous for which sport?', 'Boxing', 'Wrestling', 'Weightlifting', 'Judo', 'She has won the world title six times.'],
  ['Which country won the 2022 men’s football World Cup?', 'Argentina', 'France', 'Brazil', 'Croatia', 'The final against France was settled on penalties.'],
  ['About how long is a marathon?', '42 kilometres', '21 kilometres', '35 kilometres', '50 kilometres', 'The exact distance is 42.195 kilometres.'],
  ['India’s National Sports Day honours which hockey legend?', 'Dhyan Chand', 'Balbir Singh', 'Dhanraj Pillay', 'Leander Paes', 'It is kept on his birthday, 29 August.'],
];
const FUN: Row[] = [
  ['What is the fastest land animal?', 'Cheetah', 'Lion', 'Horse', 'Greyhound', 'It can only keep up a full sprint for a few hundred metres.'],
  ['What is the largest animal that has ever lived?', 'Blue whale', 'African elephant', 'Great white shark', 'Tyrannosaurus rex', 'Its heart alone weighs well over a hundred kilograms.'],
  ['What is the capital of Japan?', 'Tokyo', 'Kyoto', 'Osaka', 'Seoul', 'Kyoto was the capital for more than a thousand years before it.'],
  ['What is the capital of Australia?', 'Canberra', 'Sydney', 'Melbourne', 'Perth', 'It was built as a compromise between Sydney and Melbourne.'],
  ['Which of these birds cannot fly?', 'Penguin', 'Parrot', 'Pigeon', 'Crow', 'Penguins use their wings as flippers instead.'],
  ['How many sides does a hexagon have?', '6', '5', '7', '8', 'Bees build their honeycomb out of hexagons.'],
  ['Which is the smallest country in the world?', 'Vatican City', 'Monaco', 'Maldives', 'Bhutan', 'You could walk across it in less than half an hour.'],
  ['What colour do blue and yellow paint make?', 'Green', 'Purple', 'Orange', 'Brown', 'Printers mix nearly every colour from just four inks.'],
  ['What is a baby frog called?', 'Tadpole', 'Cub', 'Calf', 'Chick', 'It breathes through gills until its legs grow.'],
  ['Which country gave the Statue of Liberty to the United States?', 'France', 'Italy', 'Spain', 'Greece', 'It crossed the Atlantic in 350 pieces.'],
  ['Mount Everest stands on the border of Nepal and which country?', 'China', 'India', 'Bhutan', 'Pakistan', 'In Nepal the mountain is called Sagarmatha.'],
  ['How many strings does a standard guitar have?', '6', '4', '5', '7', 'A sitar usually has 18 to 21.'],
  ['Which is the largest hot desert in the world?', 'Sahara', 'Thar', 'Gobi', 'Kalahari', 'It is close to the size of the whole of China.'],
  ['How many continents are there?', '7', '5', '6', '8', 'Asia is the largest and Australia the smallest.'],
];

const build = (category: QuizQuestion['category'], tag: string, rows: Row[]): QuizQuestion[] =>
  rows.map(([prompt, correct, b, c, d, fact], i) => ({ id: `${tag}${i + 101}`, category, prompt, options: [correct, b, c, d], correctIndex: 0, fact }));

export const MORE_QUESTIONS: ReadonlyArray<QuizQuestion> = [
  ...build('india', 'in', INDIA), ...build('festivals', 'fe', FESTIVALS), ...build('science', 'sc', SCIENCE), ...build('sports', 'sp', SPORTS), ...build('fun', 'fn', FUN),
];
