// Daily questions: small, random, friendship-flavored.
// Everyone on an island gets the same one per island day, picked from
// (island id + day) so it stays the same all day. The owner can replace
// today's question with their own (stored in day_questions, id "custom:<day>").
// Add or edit freely; keep ids stable once answers exist.
export const PROMPTS = [
  { id: 'first_impression', en: 'What was your first impression of the island owner?', zh: '你对岛主的第一印象是什么？' },
  { id: 'how_met',          en: 'How did you and the owner first meet?',               zh: '你和岛主是怎么认识的？' },
  { id: 'nickname',         en: 'Give the owner a brand-new nickname.',                zh: '给岛主起一个新外号。' },
  { id: 'three_words',      en: 'Describe the owner in three words.',                  zh: '用三个词形容岛主。' },
  { id: 'friend_animal',    en: 'If our friendship were an animal, what would it be?', zh: '如果我们的友情是一种动物，会是什么？' },
  { id: 'owner_color',      en: 'What color is the owner? (No wrong answers.)',        zh: '岛主是什么颜色的？（没有错误答案）' },
  { id: 'cafe_order',       en: "Guess the owner's usual café order.",                 zh: '猜猜岛主在咖啡店通常点什么。' },
  { id: 'kid_dream',        en: "Guess the owner's dream job as a kid.",               zh: '猜猜岛主小时候的梦想职业。' },
  { id: 'compliment',       en: 'Give the owner one completely random compliment.',    zh: '随便夸岛主一句，越随机越好。' },
  { id: 'smile_message',    en: 'Write a one-line message that would make the owner smile.', zh: '写一句会让岛主笑出来的话。' },
  { id: 'day_trip',         en: 'If you took a day trip with the owner, where would you go?', zh: '如果和岛主来一场一日游，你们会去哪？' },
  { id: 'next_hangout',     en: 'What do you want to do together next time you meet?', zh: '下次见面想一起做什么？' },
  { id: 'inside_joke',      en: 'Share a tiny inside joke (or invent one right now).', zh: '分享一个小小的梗（或者现在编一个）。' },
  { id: 'laughed_last',     en: 'What was the last thing that made you laugh with a friend?', zh: '最近一次和朋友笑到不行是因为什么？' },
  { id: 'small_memory',     en: 'A small memory with a friend you still think about.', zh: '一个和朋友有关、到现在还会想起的小回忆。' },
  { id: 'friend_song',      en: 'A song that reminds you of a friend?',                zh: '哪首歌会让你想起某个朋友？' },
  { id: 'karaoke',          en: 'Your karaoke song when friends are watching?',        zh: '和朋友去 KTV 必点哪首？' },
  { id: 'snack_share',      en: 'What snack would you share with a friend right now?', zh: '现在想和朋友分享什么零食？' },
  { id: 'tiny_gift',        en: 'What tiny gift from a friend would make your day?',   zh: '朋友送你什么小礼物会让你开心一整天？' },
  { id: 'lend',             en: 'Something you would lend a friend without thinking twice?', zh: '有什么东西你会毫不犹豫地借给朋友？' },
  { id: 'cheer_up',         en: 'How do you cheer up a friend who is having a bad day?', zh: '朋友心情不好时，你会怎么逗他开心？' },
  { id: 'best_advice',      en: 'The best advice a friend ever gave you?',             zh: '朋友给过你最好的建议是什么？' },
  { id: 'rubbed_off',       en: "A friend's habit that rubbed off on you?",            zh: '你被朋友传染了什么小习惯？' },
  { id: 'say_hi',           en: 'How do you usually say hi to your best friend?',      zh: '你平时怎么跟最好的朋友打招呼？' },
  { id: 'night_owl',        en: 'Are you the friend who texts at 2am or the one already asleep?', zh: '你是凌晨两点发消息的朋友，还是早就睡着的那个？' },
  { id: 'group_role',       en: 'If your friend group were a movie, what role would you play?', zh: '如果你们的朋友圈是一部电影，你演什么角色？' },
  { id: 'secret_talent',    en: 'A tiny secret talent your friends might not know about.', zh: '一个朋友可能不知道的小技能。' },
  { id: 'embarrassing',     en: 'A small embarrassing moment you would only tell a friend.', zh: '一个只会告诉朋友的小尴尬时刻。' },
  { id: 'pet_peeve',        en: 'A tiny pet peeve you are okay admitting to friends.', zh: '一个可以跟朋友承认的小怪癖。' },
  { id: 'picnic_movie',     en: 'Picnic or movie night with friends? Why?',            zh: '和朋友野餐还是看电影？为什么？' },
  { id: 'pizza',            en: 'Pineapple on pizza: can we still be friends if we disagree?', zh: '菠萝披萨：意见不同还能做朋友吗？' },
  { id: 'lazy_weekend',     en: 'Your perfect lazy weekend with friends, in one line.', zh: '一句话描述和朋友一起的完美懒散周末。' },
  { id: 'superpower',       en: 'What superpower would make you an even better friend?', zh: '什么超能力会让你成为更好的朋友？' },
  { id: 'time_capsule',     en: 'What would you put in a friendship time capsule?',    zh: '友情时光胶囊里，你会放什么？' },
  { id: 'friend_photo',     en: 'Describe a photo with a friend that you love.',       zh: '描述一张你很喜欢的和朋友的合照。' },
  { id: 'recommend_owner',  en: 'Recommend one show, song or book to the owner.',      zh: '给岛主推荐一部剧、一首歌或一本书。' },
  { id: 'island_addition',  en: 'If you could add one thing to this island, what would it be?', zh: '如果能给这座岛加一样东西，你想加什么？' },
  { id: 'island_plant',     en: 'If you were a plant on this island, which plant would you be?', zh: '如果你是岛上的一株植物，会是哪一种？' },
  { id: 'neighbor',         en: 'Which island resident would you want as your next-door neighbor?', zh: '你最想和岛上哪位居民做邻居？' },
  { id: 'thank_small',      en: 'Something small a friend did recently that you are grateful for.', zh: '最近朋友做的一件让你很感激的小事。' },
];

// Earlier questions: no longer handed out, kept so old answers still show their question.
const ARCHIVE = [
  { id: 'happiest',   en: 'What was the happiest moment of your day?',            zh: '今天最开心的一件事是什么？' },
  { id: 'ate',        en: 'What was the best thing you ate today?',                zh: '今天吃到最好吃的东西是什么？' },
  { id: 'outfit',     en: 'Describe your outfit today in one sentence.',           zh: '用一句话描述你今天的穿搭。' },
  { id: 'song',       en: 'Which song is stuck in your head right now?',           zh: '现在脑子里循环的是哪首歌？' },
  { id: 'grateful',   en: 'Name one thing you are grateful for today.',            zh: '今天想感谢的一件事是什么？' },
  { id: 'learned',    en: 'What is something new you learned today?',              zh: '今天学到了什么新东西？' },
  { id: 'weather',    en: 'How was the weather where you are today?',              zh: '你那边今天天气怎么样？' },
  { id: 'question',   en: 'Ask the island owner any question you like.',           zh: '问岛主一个你想问的问题。' },
  { id: 'tomorrow',   en: 'What are you looking forward to tomorrow?',             zh: '明天最期待的事是什么？' },
  { id: 'smile',      en: 'Who or what made you smile today?',                     zh: '今天谁或者什么让你笑了？' },
  { id: 'color',      en: 'If today were a color, what color would it be?',        zh: '如果今天是一种颜色，会是什么颜色？' },
  { id: 'small_win',  en: 'Share one small win from today.',                       zh: '分享一个今天的小成就。' },
  { id: 'recommend',  en: 'Recommend something to the island: a show, book, place…', zh: '给岛上推荐一样东西：剧、书、地方……' },
  { id: 'tired',      en: 'What tired you out today, and how will you rest?',      zh: '今天什么让你累了？打算怎么休息？' },
  { id: 'photo_word', en: 'Describe a photo you took today (or wish you had).',    zh: '描述一张你今天拍的照片（或者想拍的）。' },
  { id: 'wish',       en: 'If you could wish for one thing this week, what is it?', zh: '这周如果能许一个愿望，会是什么？' },
];

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function promptFor(residentId, day) {
  return PROMPTS[hash(`${residentId}:${day}`) % PROMPTS.length];
}

export const promptById = (id) => PROMPTS.find((p) => p.id === id) ?? ARCHIVE.find((p) => p.id === id) ?? null;
