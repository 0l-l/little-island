// English (default) and Chinese UI text.
// t('key', { name }) → string with {name} filled in. Missing keys fall back to English, then the key.
// HTML: data-i18n="key" (text), data-i18n-placeholder="key", data-i18n-aria="key".

const LANG_KEY = 'little-island:lang';

const EN = {
  // general
  backHome: 'Back to home', close: 'Close', save: 'Save', copy: 'Copy', copied: 'Copied',
  copyFailed: 'Copy failed — press and hold the link to copy it', today: 'Today', you: 'you',
  listSep: ', ', nothingYet: 'Nothing yet.', 'error.generic': 'Something went wrong.', 'error.network': 'Could not reach the island. Check your connection and try again.',
  mood: 'Mood', myMood: 'My mood', energy: 'Energy', coins: 'Coins', residents: 'Residents',
  moodPlus: 'mood +{n}', emptyIsland: 'No one lives here yet',
  noFriendsYet: 'No friends have moved in yet. Send an invite from Residents.',
  'role.owner': 'Owner', 'role.resident': 'Resident',
  'lang.switch': 'Switch language',

  // home
  'home.about': 'A living yearbook for when friends go separate ways. Create your island, invite your friends, and they move in, leave you a message and a signature, and keep living on the island after graduation. Only this device can run your island.',
  'home.nameLabel': 'Island name', 'home.namePlaceholder': 'e.g. Class of 2026', 'home.create': 'Create island',
  'home.mine': 'Islands on this device',

  // join
  'join.opening': 'Opening invite…', 'join.invited': 'You are invited to {island}',
  'join.about': 'Make your little resident, then sign the guestbook. After that, this link is your personal way back — keep it safe.',
  'join.moveIn': 'Move in', 'join.welcomeBack': 'Welcome back, {name}',
  'join.returnText': 'This is your personal link to {island}. It works on any phone or computer.',
  'join.back': 'Back to the island', 'join.ownIsland': 'This is your own island',
  'join.ownIslandText': 'Invite links are for friends.', 'join.backToMine': 'Back to my island',
  'join.dead': 'This link no longer works',

  // maker
  'maker.nickname': 'Nickname', 'maker.nicknamePlaceholder': 'What friends call you',
  'maker.birthday': 'Birthday (optional, no year)', 'maker.color': 'Color', 'maker.hat': 'Hat',
  'color.peach': 'Peach', 'color.mint': 'Mint', 'color.sky': 'Sky', 'color.lilac': 'Lilac', 'color.butter': 'Butter', 'color.rose': 'Rose',
  'hat.none': 'None', 'hat.leaf': 'Leaf', 'hat.beanie': 'Beanie', 'hat.bow': 'Bow',

  // locked
  'locked.title': 'This island needs an invite', 'locked.text': 'Only friends invited by the owner can come in. Ask the owner for an invite link.',
  'locked.notFound': 'Island not found', 'locked.notFoundText': 'The link may be mistyped.',
  'locked.removed': 'You have moved out of this island',
  'locked.removedText': 'The owner asked you to move out, and your personal link stopped working. Ask the owner for a new invite to come back.',

  // HUD, dock, hints
  'energy.regen': 'Recovers 1 point every 6 minutes. Next point at {time}.', 'energy.full': 'Full of energy',
  'phase.dawn': 'Dawn', 'phase.day': 'Day', 'phase.dusk': 'Dusk', 'phase.night': 'Night',
  'clock.title': 'A new island day starts in {left}',
  'dock.label': 'Menu', 'dock.mail': 'Mail', 'dock.shares': 'Shares', 'dock.build': 'Build', 'dock.residents': 'Residents',
  'dock.birthdays': 'Birthdays', 'dock.task': 'Today', 'dock.mood': 'Mood', 'dock.letter': 'Write', 'dock.link': 'My link',
  'hint.owner': 'Drag to look around · tap the guestbook to read messages · tap a resident to play',
  'hint.resident': 'Drag to look around · tap the guestbook to read everyone\'s messages',
  'tap.play': '{name}: tap to play together', 'tap.wave': '{name}: tap to say hi', 'tap.me': '{name} (you): tap to see your mood',
  mailbox: 'Mailbox', 'mailbox.new': 'Mailbox · {n} new', 'mailbox.ownerAria': 'Mailbox: read letters from residents',
  'mailbox.residentAria': 'Mailbox: write to the owner',

  // care
  'care.title': 'Play with {name}', 'care.walk': 'Go for a walk', 'care.snack': 'Share a snack', 'care.pat': 'Head pat',
  'care.cost': 'Energy −{energy} · mood +{mood}', 'care.done': 'Done today', 'care.full': 'Mood is full',
  'care.tired': 'Not enough energy', 'care.ok': 'Available', 'care.happy': '{name} is happy — mood +{n}',
  'care.energyLine': 'Your energy {value} / {max} · recovers 1 point every 6 minutes',
  'care.rule': 'Each way of playing can be used once per resident per day. Resets at midnight.',
  'care.line.walk': 'went for a walk with you', 'care.line.snack': 'shared a snack with you', 'care.line.pat': 'gave you a head pat',

  // mail
  'mail.title': 'Mailbox', 'mail.about': 'Letters and play-with-me reminders from residents. Opening the mailbox marks them as read.',
  'mail.empty': 'The mailbox is empty.', 'mail.nudgeFrom': '{name} sent a reminder', 'mail.letterFrom': 'Letter from {name}',
  'nudge.text': 'Please keep an eye on my mood — remember to play with me!',

  // shares
  'shares.title': "Today's topic", 'shares.summary': '{n} of {total} residents answered today. Each answer earns you {coins} coins.',
  'shares.empty': 'No answers yet. Each resident gets a new question every day.',

  // build
  'build.title': 'Build', 'build.coins': 'You have {coins} coins',
  'build.about': 'Residents earn you coins by answering their daily question. Spend them on buildings — each one has its own thing to do.',
  'build.built': 'Built', 'build.open': 'Open', 'build.buy': 'Build {name} for {cost} coins', 'build.done': '{name} is built! Drag it with "Move buildings".',
  'build.move': 'Move buildings', 'build.moveDone': 'Done moving',
  'expand.title': 'Expand the island', 'expand.about': 'With {need} residents you can make the island bigger for {cost} coins.',
  'expand.btn': 'Expand for {cost} coins', 'expand.done': 'The island grew!', 'expand.max': 'Your island is as big as it gets.',

  // buildings
  'bld.board': "Today's topic", 'bld.garden': 'Garden', 'bld.cafe': 'Café', 'bld.gifts': 'Gift shop',
  'bld.garden.ready': 'Garden · in bloom!',
  'bld.board.desc': "Everyone's answers to the daily question, plus your notices.",
  'bld.garden.desc': 'Residents water it once a day. When it blooms, you harvest coins.',
  'bld.cafe.desc': 'Treat a resident to a drink: coins instead of energy.',
  'bld.gifts.desc': 'A shop of things to wear. Everyone can buy one for a friend.',
  'bld.board.aria': "Today's topic: open", 'bld.garden.aria': 'Garden: open', 'bld.cafe.aria': 'Café: open', 'bld.gifts.aria': 'Gift shop: open',
  'bld.board.about.owner': "Today's question and everyone's answers. You can also post notices here.",
  'bld.board.about.resident': "Today's question and everyone's answers.",
  'bld.garden.about.owner': 'Residents water the garden once a day. When it is full, harvest it for coins and it starts again.',
  'bld.garden.about.resident': 'Water the garden once a day to help it bloom.',
  'bld.cafe.about.owner': 'Treat a resident to a drink. It costs coins instead of energy.',
  'bld.cafe.about.resident': 'The owner can treat you to a drink here.',
  'bld.gifts.about.owner': 'Things to wear: sunglasses, crowns, wings… Buy one with your own coins and give it to someone.',
  'bld.gifts.about.resident': 'Things to wear: sunglasses, crowns, wings… Buy one with your own coins and give it to someone.',
  'board.placeholder': 'Write a notice…', 'board.post': 'Post', 'board.posted': 'Posted!', 'board.recent': 'Notices from the owner',
  'board.empty': 'No notices yet.',
  'cafe.price': 'A drink costs {cost} coins and gives mood +{mood}. One per resident per day. You have {coins} coins.',
  'cafe.hadOne': 'Already had a drink today', 'cafe.done': '{name} enjoyed a {drink}!', 'cafe.received': 'Drinks from the owner',
  'drink.latte': 'Latte', 'drink.cocoa': 'Cocoa', 'drink.tea': 'Flower tea',
  'gifts.about': 'One gift per resident per day. Within a week of a birthday, gifts count ×{x}. You have {coins} coins.',
  'gifts.chip': '{item} · {cost} · mood +{mood}', 'gifts.sentToday': 'Gift sent today', 'gifts.done': '{name} loves the {item}!',
  'gifts.received': 'Gifts from the owner',
  'gift.card': 'Card', 'gift.flowers': 'Flowers', 'gift.cake': 'Cake',
  'treat.drinkLine': 'The owner treated you to a {item}', 'treat.giftLine': 'The owner sent you a {item}',
  'garden.water': 'Water', 'garden.harvest': 'Harvest ({coins} coins)', 'garden.harvested': 'Harvested {coins} coins!',
  'garden.notYet': '{n} more waterings until it blooms.', 'garden.readyNote': 'In full bloom — harvest it!',
  'garden.waterBtn': 'Water the garden', 'garden.wateredToday': 'Watered today', 'garden.thanks': 'Thanks for watering!',
  'garden.onceADay': 'You can water once a day.', 'garden.bloomedResident': 'It is in bloom! The owner will harvest it soon.',

  // residents & invites
  'residents.title': 'Residents', 'residents.about': 'Tap "Play" to look after a resident. Copy their personal link if they lose it.',
  'residents.play': 'Play · today {n}/{total}', 'residents.copyLink': 'Copy their link',
  'residents.remove': 'Move out', 'residents.removeConfirm': 'Sure?',
  'invite.title': 'Invite a friend', 'invite.about': 'Each invite link lets one friend move in. After that it becomes their personal link.',
  'invite.new': 'New invite link', 'invite.forLabel': 'Who is it for? (optional, only you see this)', 'invite.forPlaceholder': 'e.g. Mochi, my roommate', 'invite.unnamed': 'No name', 'invite.made': 'made {time}', 'invite.sentTo': 'invite: {label}', 'invite.revoke': 'Take back', 'invite.revokeConfirm': 'Sure?',
  'movein.title': 'Move in yourself', 'movein.about': 'Make your own resident and live with your friends.', 'movein.btn': 'Move in',

  // birthdays
  'rename.aria': 'Rename this island', 'rename.title': 'Rename island', 'rename.label': 'Island name', 'rename.about': 'Up to 30 characters. Everyone on the island sees the new name.', 'rename.save': 'Save name', 'rename.saved': 'Renamed to “{name}”.',
  'bday.title': 'Birthdays', 'bday.about': 'Birthdays people chose to share. Ones within a week get a reminder.',
  'bday.none': 'No birthdays yet.', 'bday.today': 'Today!', 'bday.tomorrow': 'Tomorrow', 'bday.inDays': 'in {n} days', 'bday.turns': 'turns {n}',
  'bday.banner': "Today is {names}'s birthday!", 'bday.sendGift': 'Send a gift', 'bday.mine': 'My birthday (optional)', 'bday.month': 'Month', 'bday.day': 'Day', 'bday.noMonth': 'Month…', 'bday.noDay': 'Day…', 'bday.dayN': '{n}', 'bday.saved': 'Saved.',

  // resident: task
  'shares.count': '{n} answers', 'shares.todayTopic': "Today's question", 'shares.dayTopic': 'Topic on {day}',
  'shares.noTopic': 'Nobody answered that day.', 'shares.answerToo': 'Answer it too',
  'shares.emptyToday': 'No answers yet today. Be the first!', 'shares.emptyDay': 'No answers on this day.',
  'shares.commentPlaceholder': 'Reply to {name}…', 'cal.prev': 'Previous month', 'cal.next': 'Next month',
  'board.openShares': "Read everyone's answers", 'board.pastDays': 'Calendar of past topics', 'bld.board.todo': "Today's topic · not answered yet", 'board.todo': "You haven't answered today's question yet. Answer it to see what everyone said.",
  'shares.lockedToday': "Answer today's question first, then everyone's answers open up.", 'shares.lockedPast': "You didn't answer that day, so its answers stay closed.",
  'shares.lockedCount': '{n} people answered.',
  'task.public': "Everyone on the island can read your answer under Today's topic.",
  'ask.title': 'Ask a different question today', 'ask.about': "Everyone gets your question instead. Today's answers and their comments are cleared, so everyone answers again.",
  'ask.placeholder': 'e.g. Who on the island do you like the most?', 'ask.send': 'Ask everyone', 'ask.sure': "Clear today's answers?",
  'ask.done': 'Asked! {n} answers were cleared.',
  'shop.wallet': 'You have {coins} coins. Each present costs {price}; every answer to the daily question earns {earn}.', 'shop.pick': 'Who is it for?', 'shop.choose': 'Pick a present', 'shop.needAvatar': 'Make your own avatar first, then you can buy presents too.',
  'present.giveTo': 'Send {name} a present', 'task.thanksOwner': 'Done! You earned {coins} coins for a present.', 'shares.open': "See everyone's answers",
  'present.wearIt': 'Wear it', 'present.later': 'Later', 'present.title': '{from} gave you {item}!',
  'present.titleMany': 'You got {n} presents!', 'present.from': 'from {from}', 'present.someone': 'a friend',
  'present.shopTitle': 'Send a present', 'present.wallet': 'You have {coins} coins. Each present costs {price}.',
  'present.send': 'Give {item} · {price} coins', 'present.pick': 'Pick a present', 'present.sent': 'Sent! {name} will see it next time.',
  'present.earn': "Answer today's question", 'present.ownerNote': 'The owner does not wear presents. Tap a friend to send them one.',
  'present.wearing': 'Wearing: {items}', 'present.wearingNone': 'Not wearing any presents yet.',
  'present.wardrobe': 'My presents', 'present.wardrobeEmpty': 'Presents from friends show up here. Tap one to wear it.',
  'present.on': 'wearing', 'present.taskNote': 'Each answer also gives you {coins} coins to buy a friend a present.',
  'present.myWallet': 'Wallet: {coins} coins', 'present.times': '×{n}', 'tap.visit': '{name}: tap to visit and send a present',
  'wear.sunglasses': 'heart shades', 'wear.crown': 'a crown', 'wear.halo': 'a halo', 'wear.bunny': 'bunny ears',
  'wear.wreath': 'a flower crown', 'wear.wings': 'wings', 'wear.cape': 'a hero cape', 'wear.balloon': 'a heart balloon', 'wear.wand': 'a star wand',
  'task.title': "Today's question", 'task.label': 'Your answer', 'task.placeholder': 'Write your answer…', 'task.send': 'Send',
  'task.reset': 'A new question in {time}.', 'task.thanks': 'Thanks! Your answer earned the owner {coins} coins.',

  // resident: mood
  'mood.title': 'My mood', 'mood.recent': 'Recent care from the owner', 'mood.noCares': 'The owner has not played with you yet.',
  'moodText.high': 'Feeling great, strolling happily around the island.',
  'moodText.mid': 'So-so. Missing the owner a little.',
  'moodText.low': 'A bit down… remind the owner to come and play.',
  'nudge.btn': 'Remind the owner to play', 'nudge.sent': 'Reminder sent',
  'nudge.again': 'You can remind again after {time}.',
  'nudge.note': 'The owner will get: "Please keep an eye on my mood — remember to play with me!"',

  // resident: letters
  'letter.title': 'Write to the owner', 'letter.label': 'Your letter', 'letter.placeholder': 'Anything you want to tell the owner?',
  'letter.send': 'Send', 'letter.sent': 'Sent', 'letters.title': 'Sent letters',
  'letters.nudge': 'Play-with-me reminder', 'letters.note': 'Letter to the owner', 'letters.read': 'Read by owner', 'letters.unread': 'Unread',

  // resident: link
  'link.title': 'My return link', 'link.about': 'Open this link on any phone or computer to come back as yourself.',
  'link.copy': 'Copy my return link', 'link.missing': 'Could not find your link. Try refreshing the page.',
  'link.note': 'Keep it to yourself: anyone with it can enter as you. Inviting friends and running the island is up to the owner.',

  // welcome back
  'welcome.title': 'Welcome back, {name}', 'welcome.text': 'While you were away, the owner looked after you {n} times — mood +{gain}.',
  'welcome.textOne': 'While you were away, the owner looked after you once — mood +{gain}.',
  'welcome.care': 'The owner {what}', 'welcome.enter': 'Enter the island',
  // guestbook (yearbook)
  'dock.guestbook': 'Guestbook', 'dock.me': 'Me', cancel: 'Cancel',
  'dock.guestbook.short': 'Book', 'dock.birthdays.short': 'B-days', 'dock.residents.short': 'People',
  'gb.board': 'Guestbook', 'gb.boardNew': 'Guestbook · {n} new', 'gb.boardAria': 'Guestbook: {n} messages. Tap to read.',
  'gb.title': "{island}'s guestbook", 'gb.sub': 'Messages from friends to the island owner.',
  'gb.subOwner': 'Messages from friends to {name}.', 'gb.count': '{n} of {total} friends have signed',
  'gb.empty': 'No friends here yet. Invite someone to sign the first page.',
  'gb.notYet': 'Has not signed yet…', 'gb.sigAlt': "{name}'s signature", 'gb.edit': 'Edit my message', 'gb.edited': 'edited', 'gb.comments': 'Comments', 'gb.commentsN': 'Comments · {n}', 'gb.commentPlaceholder': 'Write a comment…', 'gb.commentSend': 'Send', 'gb.commentDelete': 'Delete', 'gb.commentDeleteSure': 'Delete?', 'gb.scrollMore': 'Scroll for more', 'gb.signNow': 'Sign the guestbook',
  'gb.signTitle': 'My guestbook message', 'gb.signTitleFirst': 'Sign the guestbook',
  'gb.signIntro': 'Write a few words to the island owner — like signing a yearbook before everyone goes their separate ways.',
  'gb.signIntroOwner': 'Write a few words to {name} — like signing a yearbook before everyone goes their separate ways.',
  'gb.heart': 'Heart', 'gb.hearted': 'Hearted', 'gb.reply': 'Reply', 'gb.editReply': 'Edit reply',
  'gb.replyFrom': 'Reply from {name}', 'gb.replyPlaceholder': 'Write back in a line…', 'gb.export': 'Export PDF',
  'welcome.heart': 'The owner hearted your guestbook message', 'welcome.reply': 'The owner replied: “{reply}”',
  'welcome.textResponse': 'While you were away, the owner read your guestbook message.',
  'print.toolbarTitle': 'Your yearbook, ready to print', 'print.tip': 'Press "Save as PDF", then choose "Save as PDF" as the printer. If colors are missing, turn on "Background graphics".',
  'print.back': 'Back to the island', 'print.save': 'Save as PDF', 'print.loading': 'Putting the pages together…',
  'print.title': 'Yearbook', 'print.kicker': 'OUR LITTLE ISLAND', 'print.subtitle': 'A yearbook of {n} messages',
  'print.keptBy': 'Kept by {name}', 'print.birthday': 'Birthday · {date}', 'print.empty': 'No one has signed yet.',
  'print.everyone': 'Everyone on {island}', 'print.closing': 'Wherever we go next, there is a little island waiting for us. See you there.',
  'print.footer': 'Printed from Little Island · {date}', 'print.noAccess': 'Only people who live on this island can open its yearbook.',
  'gb.later': 'Later', 'gb.save': 'Save', 'gb.messageLabel': 'Your message', 'gb.placeholder': 'Something you want them to remember…',
  'sig.label': 'Your signature (optional)', 'sig.hint': 'Sign here with your finger or mouse', 'sig.clear': 'Clear', 'sig.aria': 'Signature pad',
  'join.signTitle': 'Sign the guestbook', 'join.signIntro': 'Leave a message for the owner of {island}. Everyone on the island can read the guestbook.',
  'me.title': 'Me', 'me.guestbook': 'My guestbook message', 'me.signed': 'You have signed the guestbook. You can change it any time.',
  'me.notSigned': 'You have not signed the guestbook yet.', 'me.editMessage': 'Edit my message',
  'look.title': 'Edit my look', 'look.editMine': 'Edit my look', 'look.saved': 'Saved — looking good!',

  // maker
  'maker.random': 'Surprise me',
  'maker.tab.face': 'Face', 'maker.tab.hair': 'Hair', 'maker.tab.outfit': 'Outfit', 'maker.tab.extras': 'Extras',
  'maker.group.skin': 'Skin', 'maker.group.eyes': 'Eyes', 'maker.group.hair': 'Hairstyle', 'maker.group.hairColor': 'Hair color',
  'maker.group.body': 'Outfit color', 'maker.group.pattern': 'Pattern', 'maker.group.hat': 'Hat', 'maker.group.acc': 'Accessory',
  'opt.skin.peach': 'Peach', 'opt.skin.pale': 'Fair', 'opt.skin.tan': 'Tan', 'opt.skin.brown': 'Brown', 'opt.skin.deep': 'Deep',
  'opt.skin.pink': 'Pink', 'opt.skin.mint': 'Mint', 'opt.skin.sky': 'Sky',
  'opt.eyes.dot': 'Dots', 'opt.eyes.happy': 'Happy', 'opt.eyes.sleepy': 'Sleepy', 'opt.eyes.sparkle': 'Sparkly', 'opt.eyes.wink': 'Wink',
  'opt.hair.none': 'None', 'opt.hair.short': 'Short', 'opt.hair.bob': 'Bob', 'opt.hair.long': 'Long', 'opt.hair.bun': 'Bun',
  'opt.hair.curly': 'Curly', 'opt.hair.spiky': 'Spiky', 'opt.hair.twintails': 'Twin tails',
  'opt.hairColor.black': 'Black', 'opt.hairColor.brown': 'Brown', 'opt.hairColor.blonde': 'Blonde', 'opt.hairColor.ginger': 'Ginger',
  'opt.hairColor.pink': 'Pink', 'opt.hairColor.blue': 'Blue', 'opt.hairColor.lilac': 'Lilac', 'opt.hairColor.white': 'White',
  'opt.body.peach': 'Peach', 'opt.body.mint': 'Mint', 'opt.body.sky': 'Sky', 'opt.body.lilac': 'Lilac', 'opt.body.butter': 'Butter',
  'opt.body.rose': 'Rose', 'opt.body.navy': 'Navy', 'opt.body.white': 'White', 'opt.body.green': 'Green', 'opt.body.coral': 'Coral',
  'opt.pattern.plain': 'Plain', 'opt.pattern.stripes': 'Stripes', 'opt.pattern.dots': 'Dots',
  'opt.hat.none': 'None', 'opt.hat.gradcap': 'Grad cap', 'opt.hat.beanie': 'Beanie', 'opt.hat.cap': 'Cap', 'opt.hat.leaf': 'Leaf',
  'opt.hat.bow': 'Bow', 'opt.hat.crown': 'Crown', 'opt.hat.flowers': 'Flower crown',
  'opt.acc.none': 'None', 'opt.acc.glasses': 'Glasses', 'opt.acc.sunglasses': 'Sunglasses', 'opt.acc.scarf': 'Scarf',
  'opt.acc.bowtie': 'Bow tie', 'opt.acc.flower': 'Flower', 'opt.acc.headphones': 'Headphones',
};

const ZH = {
  backHome: '回到首页', close: '关闭', save: '保存', copy: '复制', copied: '已复制',
  copyFailed: '复制失败，请长按链接手动复制', today: '今天', you: '你',
  listSep: '、', nothingYet: '还没有。', 'error.generic': '出错了', 'error.network': '连不上小岛，检查一下网络再试一次。',
  mood: '心情', myMood: '我的心情', energy: '精力', coins: '金币', residents: '居民',
  moodPlus: '心情 +{n}', emptyIsland: '岛上还没有人',
  noFriendsYet: '还没有朋友搬进来。去“居民”里发一个邀请吧。',
  'role.owner': '岛主', 'role.resident': '居民',
  'lang.switch': '切换语言',

  'home.about': '一本会动的同学录，留给即将各奔东西的朋友们。创建你的小岛，邀请朋友搬进来，他们会给你留言、签名，毕业以后也一直住在岛上。只有这台设备能管理你的小岛。',
  'home.nameLabel': '小岛的名字', 'home.namePlaceholder': '比如：2026 届的小岛', 'home.create': '创建小岛',
  'home.mine': '这台设备上的小岛',

  'join.opening': '正在打开邀请…', 'join.invited': '你被邀请到 {island}',
  'join.about': '先捏一个自己的小人，再在留言簿上签名。搬进去以后，这个链接就是你专属的回岛链接，记得收好。',
  'join.moveIn': '搬进来', 'join.welcomeBack': '欢迎回来，{name}',
  'join.returnText': '这是你在 {island} 的专属链接。换手机、换电脑都可以用它回到岛上。',
  'join.back': '回到小岛', 'join.ownIsland': '这是你自己的小岛',
  'join.ownIslandText': '邀请链接是给朋友用的。', 'join.backToMine': '回到我的小岛',
  'join.dead': '这个链接用不了了',

  'maker.nickname': '昵称', 'maker.nicknamePlaceholder': '朋友们怎么叫你',
  'maker.birthday': '生日（选填，不用填年份）', 'maker.color': '身体颜色', 'maker.hat': '帽子',
  'color.peach': '蜜桃', 'color.mint': '薄荷', 'color.sky': '天空', 'color.lilac': '丁香', 'color.butter': '奶油', 'color.rose': '玫瑰',
  'hat.none': '不戴', 'hat.leaf': '叶子', 'hat.beanie': '毛线帽', 'hat.bow': '蝴蝶结',

  'locked.title': '这座小岛需要邀请', 'locked.text': '只有岛主邀请的朋友才能进入。请向岛主要一个邀请链接。',
  'locked.notFound': '找不到这座小岛', 'locked.notFoundText': '这个链接可能打错了。',
  'locked.removed': '你已经搬离了这座小岛',
  'locked.removedText': '岛主请你搬走了，你的专属链接也失效了。想回来的话，请岛主再发一个邀请。',

  'energy.regen': '每 6 分钟恢复 1 点，下一点在 {time}', 'energy.full': '精力满满',
  'phase.dawn': '清晨', 'phase.day': '白天', 'phase.dusk': '黄昏', 'phase.night': '夜晚',
  'clock.title': '岛上的新一天还有 {left} 开始',
  'dock.label': '功能', 'dock.mail': '信箱', 'dock.shares': '今日分享', 'dock.build': '建设', 'dock.residents': '居民',
  'dock.birthdays': '生日', 'dock.task': '今日任务', 'dock.mood': '心情', 'dock.letter': '写信', 'dock.link': '回岛链接',
  'hint.owner': '拖动画面四处看看 · 点留言板看大家的留言 · 点小人陪他玩',
  'hint.resident': '拖动画面四处看看 · 点留言板看大家的留言',
  'tap.play': '{name}：点一下陪他玩', 'tap.wave': '{name}：点一下打招呼', 'tap.me': '{name}（你）：点一下看看心情',
  mailbox: '信箱', 'mailbox.new': '信箱 · {n} 封新信', 'mailbox.ownerAria': '信箱：看看居民的来信',
  'mailbox.residentAria': '信箱：写信给岛主',

  'care.title': '陪 {name} 玩', 'care.walk': '陪散步', 'care.snack': '喂点心', 'care.pat': '摸摸头',
  'care.cost': '精力 −{energy} · 心情 +{mood}', 'care.done': '今天已经做过了', 'care.full': '心情已满',
  'care.tired': '精力不够', 'care.ok': '今天还可以', 'care.happy': '{name} 很开心，心情 +{n}',
  'care.energyLine': '你的精力 {value} / {max} · 每 6 分钟恢复 1 点',
  'care.rule': '每种陪玩方式，每位居民每天只能做一次，零点重置。',
  'care.line.walk': '陪你散步', 'care.line.snack': '喂你点心', 'care.line.pat': '摸摸你的头',

  'mail.title': '信箱', 'mail.about': '居民写的信和“陪我玩”的提醒都在这里。打开信箱就算读过了。',
  'mail.empty': '信箱还是空的。', 'mail.nudgeFrom': '{name} 提醒你', 'mail.letterFrom': '{name} 的来信',
  'nudge.text': '请注意我的心情，记得和我玩',

  'shares.title': '今日话题', 'shares.summary': '今天 {total} 位居民里有 {n} 位回答了。每个回答让你得到 {coins} 金币。',
  'shares.empty': '还没有回答。每位居民每天会收到一个新问题。',

  'build.title': '建设', 'build.coins': '你有 {coins} 金币',
  'build.about': '居民每天回答问题，就能帮你赚金币。用金币盖建筑，每种建筑都有自己的玩法。',
  'build.built': '已建成', 'build.open': '打开', 'build.buy': '花 {cost} 金币建造{name}', 'build.done': '{name}建好了！用“移动建筑”把它拖到喜欢的位置。',
  'build.move': '移动建筑', 'build.moveDone': '摆好了',
  'expand.title': '扩建小岛', 'expand.about': '有 {need} 位居民后，可以花 {cost} 金币把小岛变大。',
  'expand.btn': '花 {cost} 金币扩建', 'expand.done': '小岛变大了！', 'expand.max': '小岛已经是最大了。',

  'bld.board': '今日话题', 'bld.garden': '花园', 'bld.cafe': '咖啡馆', 'bld.gifts': '礼物店',
  'bld.garden.ready': '花园 · 开花了！',
  'bld.board.desc': '大家每天的回答都贴在这里，也可以发公告。',
  'bld.garden.desc': '居民每天浇一次水，开花后你可以收获金币。',
  'bld.cafe.desc': '请居民喝一杯：花金币，不花精力。',
  'bld.gifts.desc': '卖各种装扮的小店，谁都可以买来送朋友。',
  'bld.board.aria': '今日话题：打开', 'bld.garden.aria': '花园：打开', 'bld.cafe.aria': '咖啡馆：打开', 'bld.gifts.aria': '礼物店：打开',
  'bld.board.about.owner': '今天的问题和大家的回答。你也可以在这里发公告。',
  'bld.board.about.resident': '今天的问题和大家的回答。',
  'bld.garden.about.owner': '居民每天浇一次水。浇满后你可以收获金币，然后重新开始。',
  'bld.garden.about.resident': '每天浇一次水，帮花园开花。',
  'bld.cafe.about.owner': '请居民喝一杯。花的是金币，不是精力。',
  'bld.cafe.about.resident': '岛主可以在这里请你喝一杯。',
  'bld.gifts.about.owner': '墨镜、王冠、翅膀……用自己的金币买一件，送给岛上的人。',
  'bld.gifts.about.resident': '墨镜、王冠、翅膀……用自己的金币买一件，送给岛上的人。',
  'board.placeholder': '写一条公告…', 'board.post': '发布', 'board.posted': '发布了！', 'board.recent': '岛主的公告',
  'board.empty': '还没有公告。',
  'cafe.price': '一杯 {cost} 金币，心情 +{mood}。每位居民每天一杯。你有 {coins} 金币。',
  'cafe.hadOne': '今天已经喝过了', 'cafe.done': '{name} 喝了一杯{drink}，很满足！', 'cafe.received': '岛主请你喝的',
  'drink.latte': '拿铁', 'drink.cocoa': '可可', 'drink.tea': '花茶',
  'gifts.about': '每位居民每天一份礼物。生日前后一周内，效果 ×{x}。你有 {coins} 金币。',
  'gifts.chip': '{item} · {cost} · 心情 +{mood}', 'gifts.sentToday': '今天已经送过了', 'gifts.done': '{name} 很喜欢这份{item}！',
  'gifts.received': '岛主送你的礼物',
  'gift.card': '贺卡', 'gift.flowers': '花束', 'gift.cake': '蛋糕',
  'treat.drinkLine': '岛主请你喝了一杯{item}', 'treat.giftLine': '岛主送了你一份{item}',
  'garden.water': '浇水', 'garden.harvest': '收获（{coins} 金币）', 'garden.harvested': '收获了 {coins} 金币！',
  'garden.notYet': '还差 {n} 次浇水就开花了。', 'garden.readyNote': '花开满了，快收获吧！',
  'garden.waterBtn': '给花园浇水', 'garden.wateredToday': '今天浇过了', 'garden.thanks': '谢谢你浇水！',
  'garden.onceADay': '每天可以浇一次水。', 'garden.bloomedResident': '开花啦！岛主很快就会来收获。',

  'residents.title': '居民', 'residents.about': '点“陪他玩”去关照居民。居民弄丢链接时，可以复制他的专属链接再发给他。',
  'residents.play': '陪他玩 · 今天 {n}/{total}', 'residents.copyLink': '复制专属链接',
  'residents.remove': '请搬走', 'residents.removeConfirm': '确定？',
  'invite.title': '邀请朋友', 'invite.about': '每个邀请链接只能让一位朋友搬进来，用过之后会变成他的专属链接。',
  'invite.new': '生成邀请链接', 'invite.forLabel': '发给谁？（选填，只有你看得到）', 'invite.forPlaceholder': '比如：小林、室友', 'invite.unnamed': '未命名', 'invite.made': '{time} 生成', 'invite.sentTo': '邀请备注：{label}', 'invite.revoke': '收回', 'invite.revokeConfirm': '确定？',
  'movein.title': '你也搬进来', 'movein.about': '捏一个自己的小人，和朋友们住在一起。', 'movein.btn': '搬进来',

  'rename.aria': '给小岛改名', 'rename.title': '给小岛改名', 'rename.label': '小岛名字', 'rename.about': '最多 30 个字。岛上每个人都会看到新名字。', 'rename.save': '保存名字', 'rename.saved': '已改名为「{name}」。',
  'bday.title': '生日', 'bday.about': '大家愿意分享的生日。一周内要过生日的人会有提醒。',
  'bday.none': '还没有生日信息。', 'bday.today': '就是今天！', 'bday.tomorrow': '明天', 'bday.inDays': '还有 {n} 天', 'bday.turns': '满 {n} 岁',
  'bday.banner': '今天是 {names} 的生日！', 'bday.sendGift': '送份礼物', 'bday.mine': '我的生日（选填）', 'bday.month': '月', 'bday.day': '日', 'bday.noMonth': '选择月份', 'bday.noDay': '选择日期', 'bday.dayN': '{n} 日', 'bday.saved': '保存好了。',

  'dock.guestbook.short': '留言', 'dock.birthdays.short': '生日', 'dock.residents.short': '居民', 'dock.task.short': '今日',
  'shares.count': '{n} 条回答', 'shares.todayTopic': '今天的问题', 'shares.dayTopic': '{day} 的话题',
  'shares.noTopic': '那天没有人回答。', 'shares.answerToo': '我也来回答',
  'shares.emptyToday': '今天还没有人回答，来做第一个吧！', 'shares.emptyDay': '这一天没有回答。',
  'shares.commentPlaceholder': '回复 {name}…', 'cal.prev': '上个月', 'cal.next': '下个月',
  'board.openShares': '看看大家的回答', 'board.pastDays': '往日话题日历', 'bld.board.todo': '今日话题 · 还没回答', 'board.todo': '今天的问题你还没有回答哦，答完就能看到大家的回答。',
  'shares.lockedToday': '先回答今天的问题，就能看到大家的回答。', 'shares.lockedPast': '那天你没有回答，所以看不到那天大家的回答。',
  'shares.lockedCount': '已经有 {n} 个人回答了。',
  'task.public': '岛上的每个人都能在「今日话题」里看到你的回答。',
  'ask.title': '今天换一个问题', 'ask.about': '全岛都会改问你写的问题。今天已有的回答和评论会被清空，大家重新回答。',
  'ask.placeholder': '比如：岛上你最喜欢谁？', 'ask.send': '问大家', 'ask.sure': '确定清空今天的回答？',
  'ask.done': '换好了！清空了 {n} 条回答。',
  'shop.wallet': '你有 {coins} 金币。每份礼物 {price} 金币，每回答一次今日问题赚 {earn}。', 'shop.pick': '送给谁？', 'shop.choose': '挑礼物', 'shop.needAvatar': '先做一个自己的小人，就能买礼物送人了。',
  'present.giveTo': '给 {name} 送礼物', 'task.thanksOwner': '答完啦！你得到 {coins} 金币，可以送一份礼物。', 'shares.open': '看看大家的回答',
  'present.wearIt': '戴上', 'present.later': '等会儿', 'present.title': '{from} 送了你{item}！',
  'present.titleMany': '你收到了 {n} 份礼物！', 'present.from': '来自 {from}', 'present.someone': '一位朋友',
  'present.shopTitle': '送一份礼物', 'present.wallet': '你有 {coins} 金币，每份礼物 {price} 金币。',
  'present.send': '送出{item} · {price} 金币', 'present.pick': '选一份礼物', 'present.sent': '送到啦！{name} 下次上岛会看到。',
  'present.earn': '去回答今日问题', 'present.ownerNote': '岛主不戴礼物，点一位朋友给他送吧。',
  'present.wearing': '正戴着：{items}', 'present.wearingNone': '还没有戴礼物。',
  'present.wardrobe': '我的礼物', 'present.wardrobeEmpty': '朋友送你的礼物会出现在这里，点一下就能戴上。',
  'present.on': '戴着', 'present.taskNote': '每回答一次，你也会得到 {coins} 金币，可以给朋友买一份礼物。',
  'present.myWallet': '钱包：{coins} 金币', 'present.times': '×{n}', 'tap.visit': '{name}：点一下串门、送礼物',
  'wear.sunglasses': '爱心墨镜', 'wear.crown': '王冠', 'wear.halo': '光环', 'wear.bunny': '兔耳朵',
  'wear.wreath': '花环', 'wear.wings': '翅膀', 'wear.cape': '英雄披风', 'wear.balloon': '爱心气球', 'wear.wand': '星星魔杖',
  'task.title': '今日问题', 'task.label': '你的回答', 'task.placeholder': '写下你的回答…', 'task.send': '提交',
  'task.reset': '{time} 后换新问题。', 'task.thanks': '谢谢！你的回答帮岛主赚了 {coins} 金币。',

  'mood.title': '我的心情', 'mood.recent': '岛主最近的关照', 'mood.noCares': '岛主还没有来陪过你。',
  'moodText.high': '心情很好，正在岛上开心地散步。',
  'moodText.mid': '心情一般般，有点想岛主了。',
  'moodText.low': '有点失落……提醒岛主来陪陪你吧。',
  'nudge.btn': '提醒岛主陪我玩', 'nudge.sent': '已经提醒过岛主了',
  'nudge.again': '{time} 之后可以再提醒一次。',
  'nudge.note': '岛主会在信箱里收到：“请注意我的心情，记得和我玩”。',

  'letter.title': '写信给岛主', 'letter.label': '信的内容', 'letter.placeholder': '想对岛主说点什么？',
  'letter.send': '寄出', 'letter.sent': '已寄出', 'letters.title': '寄出的信',
  'letters.nudge': '提醒岛主陪我玩', 'letters.note': '寄给岛主的信', 'letters.read': '岛主已读', 'letters.unread': '未读',

  'link.title': '我的回岛链接', 'link.about': '换手机或电脑时，打开这个链接就能以自己的身份回到岛上。',
  'link.copy': '复制我的回岛链接', 'link.missing': '暂时没找到你的专属链接，请刷新页面试试。',
  'link.note': '只留给你自己。别人拿到它，会以你的身份进岛。邀请新朋友和管理小岛的事都由岛主来做。',

  'welcome.title': '欢迎回来，{name}', 'welcome.text': '你不在的时候，岛主照顾了你 {n} 次，心情 +{gain}。',
  'welcome.textOne': '你不在的时候，岛主照顾了你 1 次，心情 +{gain}。',
  'welcome.care': '岛主{what}', 'welcome.enter': '进岛',
  'dock.guestbook': '留言板', 'dock.me': '我的', cancel: '取消',
  'gb.board': '留言板', 'gb.boardNew': '留言板 · {n} 条新留言', 'gb.boardAria': '留言板：{n} 条留言，点开看看',
  'gb.title': '{island} 的留言簿', 'gb.sub': '朋友们写给岛主的话。',
  'gb.subOwner': '朋友们写给 {name} 的话。', 'gb.count': '{total} 位朋友里，已经有 {n} 位留言了',
  'gb.empty': '岛上还没有朋友。邀请一位朋友来写下第一页吧。',
  'gb.notYet': '还没有留言……', 'gb.sigAlt': '{name} 的签名', 'gb.edit': '修改我的留言', 'gb.edited': '已编辑', 'gb.comments': '评论', 'gb.commentsN': '评论 · {n}', 'gb.commentPlaceholder': '写条评论……', 'gb.commentSend': '发送', 'gb.commentDelete': '删除', 'gb.commentDeleteSure': '确定删除？', 'gb.scrollMore': '往下滑看全文', 'gb.signNow': '去留言',
  'gb.signTitle': '我的留言', 'gb.signTitleFirst': '在留言簿上签个名吧',
  'gb.signIntro': '给岛主写几句话吧，就像小时候分别前，大家互相写同学录那样。',
  'gb.signIntroOwner': '给 {name} 写几句话吧，就像小时候分别前，大家互相写同学录那样。',
  'gb.heart': '点心', 'gb.hearted': '已点心', 'gb.reply': '回复', 'gb.editReply': '修改回复',
  'gb.replyFrom': '{name} 的回复', 'gb.replyPlaceholder': '回一句话吧…', 'gb.export': '导出 PDF',
  'welcome.heart': '岛主给你的留言点了一颗心', 'welcome.reply': '岛主回复了你：“{reply}”',
  'welcome.textResponse': '你不在的时候，岛主读了你的留言。',
  'print.toolbarTitle': '你的同学录，可以打印了', 'print.tip': '点“保存为 PDF”，在打印窗口里把打印机选成“另存为 PDF”。如果颜色没有出来，请勾选“背景图形”。',
  'print.back': '回到小岛', 'print.save': '保存为 PDF', 'print.loading': '正在排版…',
  'print.title': '同学录', 'print.kicker': '我们的小岛', 'print.subtitle': '一本写满 {n} 条留言的同学录',
  'print.keptBy': '{name} 珍藏', 'print.birthday': '生日 · {date}', 'print.empty': '还没有人留言。',
  'print.everyone': '{island} 的每一个人', 'print.closing': '不管以后走到哪里，总有一座小岛在等我们。到时候见。',
  'print.footer': '来自 Little Island · {date}', 'print.noAccess': '只有住在这座岛上的人才能打开它的同学录。',
  'gb.later': '以后再写', 'gb.save': '保存', 'gb.messageLabel': '你的留言', 'gb.placeholder': '想让 TA 记住的话……',
  'sig.label': '你的签名（可选）', 'sig.hint': '用手指或鼠标在这里签名', 'sig.clear': '清除', 'sig.aria': '签名板',
  'join.signTitle': '在留言簿上签个名', 'join.signIntro': '给 {island} 的岛主留一句话。岛上的每个人都能翻看这本留言簿。',
  'me.title': '我的', 'me.guestbook': '我的留言', 'me.signed': '你已经在留言簿上签过名了，随时可以修改。',
  'me.notSigned': '你还没有在留言簿上留言。', 'me.editMessage': '修改我的留言',
  'look.title': '修改形象', 'look.editMine': '修改我的形象', 'look.saved': '保存好了，很好看！',

  'maker.random': '随机一个',
  'maker.tab.face': '脸', 'maker.tab.hair': '发型', 'maker.tab.outfit': '衣服', 'maker.tab.extras': '配饰',
  'maker.group.skin': '肤色', 'maker.group.eyes': '眼睛', 'maker.group.hair': '发型', 'maker.group.hairColor': '发色',
  'maker.group.body': '衣服颜色', 'maker.group.pattern': '花纹', 'maker.group.hat': '帽子', 'maker.group.acc': '配饰',
  'opt.skin.peach': '蜜桃', 'opt.skin.pale': '白皙', 'opt.skin.tan': '小麦', 'opt.skin.brown': '棕色', 'opt.skin.deep': '深棕',
  'opt.skin.pink': '粉色', 'opt.skin.mint': '薄荷', 'opt.skin.sky': '天空',
  'opt.eyes.dot': '圆点', 'opt.eyes.happy': '笑眼', 'opt.eyes.sleepy': '困困', 'opt.eyes.sparkle': '闪亮', 'opt.eyes.wink': '眨眼',
  'opt.hair.none': '光头', 'opt.hair.short': '短发', 'opt.hair.bob': '波波头', 'opt.hair.long': '长发', 'opt.hair.bun': '丸子头',
  'opt.hair.curly': '卷发', 'opt.hair.spiky': '刺猬头', 'opt.hair.twintails': '双马尾',
  'opt.hairColor.black': '黑色', 'opt.hairColor.brown': '棕色', 'opt.hairColor.blonde': '金色', 'opt.hairColor.ginger': '橘色',
  'opt.hairColor.pink': '粉色', 'opt.hairColor.blue': '蓝色', 'opt.hairColor.lilac': '紫色', 'opt.hairColor.white': '白色',
  'opt.body.peach': '蜜桃', 'opt.body.mint': '薄荷', 'opt.body.sky': '天空', 'opt.body.lilac': '丁香', 'opt.body.butter': '奶油',
  'opt.body.rose': '玫瑰', 'opt.body.navy': '海军蓝', 'opt.body.white': '白色', 'opt.body.green': '草绿', 'opt.body.coral': '珊瑚',
  'opt.pattern.plain': '纯色', 'opt.pattern.stripes': '条纹', 'opt.pattern.dots': '波点',
  'opt.hat.none': '不戴', 'opt.hat.gradcap': '学士帽', 'opt.hat.beanie': '毛线帽', 'opt.hat.cap': '棒球帽', 'opt.hat.leaf': '叶子',
  'opt.hat.bow': '蝴蝶结', 'opt.hat.crown': '皇冠', 'opt.hat.flowers': '花环',
  'opt.acc.none': '不戴', 'opt.acc.glasses': '眼镜', 'opt.acc.sunglasses': '墨镜', 'opt.acc.scarf': '围巾',
  'opt.acc.bowtie': '领结', 'opt.acc.flower': '发间小花', 'opt.acc.headphones': '耳机',
};

const DICTS = { en: EN, zh: ZH };

export function getLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {}
  return 'en'; // English is the default
}
let current = getLang();

export function setLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch {}
  current = lang;
}

export function t(key, vars = {}) {
  const s = DICTS[current][key] ?? EN[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}
t.lang = () => current;

// Fill static text in the page.
export function applyI18n(root = document) {
  document.documentElement.lang = current === 'zh' ? 'zh-CN' : 'en';
  for (const n of root.querySelectorAll('[data-i18n]')) n.textContent = t(n.dataset.i18n);
  for (const n of root.querySelectorAll('[data-i18n-placeholder]')) n.placeholder = t(n.dataset.i18nPlaceholder);
  for (const n of root.querySelectorAll('[data-i18n-aria]')) n.setAttribute('aria-label', t(n.dataset.i18nAria));
}

// A button that switches between English and Chinese (reloads to redraw everything).
export function mountLangToggle(btn) {
  btn.textContent = current === 'en' ? '中' : 'EN';
  btn.setAttribute('aria-label', t('lang.switch'));
  btn.title = t('lang.switch');
  btn.addEventListener('click', () => {
    setLang(current === 'en' ? 'zh' : 'en');
    location.reload();
  });
}

// ---------- Formatting ----------
export const locale = () => (current === 'zh' ? 'zh-CN' : 'en-US');

export function fmtTime(isoString) {
  return new Date(isoString).toLocaleString(locale(), {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

// "YYYY-MM-DD" → "Dec 1" / "12月1日" (no time zone shift)
export function fmtDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

// Birthday "2004-03-15" → "Mar 15, 2004" / "2004年3月15日"
// Birthdays have no year ("MM-DD"; older "YYYY-MM-DD" shows without its year).
export function fmtBirthday(day) {
  const [m, d] = day.split('-').slice(-2).map(Number);
  return new Date(Date.UTC(2000, m - 1, d)).toLocaleDateString(locale(), { month: 'long', day: 'numeric', timeZone: 'UTC' });
}

// ms → "2h 10m" / "2小时10分钟"
export function fmtDuration(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60), m = mins % 60;
  if (current === 'zh') return h ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
  return h ? `${h}h ${m}m` : `${m}m`;
}
