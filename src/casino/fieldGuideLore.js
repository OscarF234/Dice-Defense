// Original flavor text, kept separate from mechanical descriptions.
export const ENEMY_LORE = Object.freeze(Object.fromEntries(`
chipling|A forgotten table chip woke up during closing time. It still believes the velvet rope leads to a party.
rushToken|This courier has never delivered a message on time. Now it wears rocket skates and refuses to use the brakes.
cardSwarm|Three discarded cards formed a club for cards nobody wanted. Their membership policy is extremely generous.
ironChip|Forged from the door of an old vault, this chip regards dents as medals and polishing as an insult.
barrierDie|Terrified of chipped corners, it hired a bubble wizard. The warranty renews whenever everyone stops hitting it.
regrowthSlime|The house gardener spilled enchanted fertilizer into a puddle. The puddle now eats the garden and grows it back.
wingedJoker|It stitched wings from a magician's torn cape. Nobody has worked out whether the joke was the theft or the flying.
splitterDie|An argument between its two halves has lasted a hundred years. Defeat finally gives them room to disagree separately.
stunImp|A tiny stage electrician with an enormous star wand. Its favorite sound is a very brief, very confused silence.
timeThief|It steals spare seconds from the clocks after midnight. Its coat pockets are always exactly four minutes late.
hexWitch|Her tea leaves predict a glorious future for everyone except your dice. She claims the hat improves reception.
grandJester|Once the royal choreographer, now the director of completely unnecessary confusion. Even its juggling balls argue about where to land.
glitchGremlin|It chewed through an enchanted scoreboard and swallowed the minus button. The scoreboard has been suspiciously optimistic ever since.
silencePhantom|The former librarian of a library that vanished. It still enforces the quiet rule, even in the middle of a battle.
fogSprite|Born inside a kettle left on overnight, this little cloud carries a forecast of poor visibility and excessive giggling.
shuffleKnight|The board's self-appointed dance instructor thinks every formation needs a partner change. It always returns its borrowed partners.
jammerGolem|A clockwork security guard built from obsolete locks. Its giant stop hand is considerably more persuasive than its instruction manual.
nullifier|An unfinished spell that learned to dislike finished spells. It collects broken aura rings and insists they look better that way.
mirrorPhantom|The reflection escaped first. The original is still trapped inside, rehearsing a dramatic entrance nobody will ever see.
corruptionWisp|This floating inkblot used to correct the house ledgers. Now it considers every helpful enchantment a spelling mistake.
darkMedic|A night-shift doctor who treats monsters without asking questions. The glowing medicine tastes awful, so it must be working.
shieldCroupier|A remarkably polite dealer of protective barriers. Every shield comes with a bow and a reminder to mind the sharp edges.
ringmaster|The carnival closed years ago, but its ringmaster still announces every entrance. The audience is mostly frightened furniture.
royalGuardian|Sworn to protect the smallest pieces on the board, this knight carries a shield large enough to count as local architecture.
reanimator|The keeper of the lost-card drawer refuses to throw anything away. Some of the cards are beginning to complain.
cardMagician|Its greatest trick is finding more assistants inside an obviously empty hat. The assistants would like a shorter working day.
ghostCard|A card from a deck nobody remembers printing. Under moonlight, the missing suit appears for exactly one heartbeat.
aceAssassin|The quietest card in the deck learned to fold the space between footsteps. Its scarf makes considerably more noise than it does.
chaosOrb|A marble from a universe with unfinished rules. Every new scratch convinces it to invent a different law of physics.
fortuneBeast|The house mascot wandered into an enchanted trophy room. It returned with a golden mane and an astonishing dislike of losing.
madJester|Exiled for turning a royal procession into a conga line, the Jester built a carnival where confusion is the main attraction.
pitBoss|The vault's last guardian has never taken a day off. Its enormous shoulders carry both reinforced plating and unreasonable expectations.
queenSpades|Her court fits inside a single deck, yet every soldier remembers a different kingdom. She never enters a room without an entourage.
rouletteTitan|An abandoned carnival wheel assembled its own walking fortress. Four ancient engines take turns deciding what happens next.
fortuneDragon|It sleeps curled around the first die ever carved. Each waking roll is said to change the weather in a distant kingdom.
houseKing|The owner of the impossible palace writes new laws on the backs of playing cards. His favorite law is that the house never closes.
slime|A tiny puddle that escaped the polishing bucket and decided the board looked comfortable.
satyr|A mischievous runner who heard the starting bell three days early and has not stopped since.
stoneGolem|A retired vault door that took its guarding duties personally.
goblin|A club of small troublemakers who insist that arriving together counts as a strategy.
troll|Moss grows wherever this sleepy bridge keeper takes a nap. Unfortunately, naps also repair its bruises.
harpy|A feathered acrobat who treats incoming projectiles as invitations to dance.
shieldGuardian|The old bubble keeper still carries a spare barrier for rainy days.
darkPriest|A wandering card dealer whose deck contains far too many healing spells.
phantom|A pale chip found beneath a table that disappeared fifty years ago.
cursedSpirit|A grumpy enchantment trapped inside a chip and determined to share the inconvenience.
minotaur|A bull-headed delivery worker with a terrible sense of direction and excellent forward momentum.
mimic|A prize box that became tired of waiting for someone to open it.
coinScarab|A mechanical beetle that mistakes every shiny surface for a missing piece of its shell.
mirrorWisp|A lantern reflection that wandered away from its own light.
bannerSquire|Too small for a shield, this eager squire brought a flag large enough for everyone to follow.
rookSentinel|The oldest tower on the board finally decided to take a walk.
aegisBearer|The guard captain counts every surviving ally as a personal victory.
shapeshifter|A blob that changes its mind about its own shape whenever something surprises it.
chronoWraith|The ghost of an alarm clock that nobody ever allowed to finish ringing.
necromancer|An old trick dealer who insists that discarded assistants deserve another entrance.
hydra|Three heads agreed to share one body. They are still negotiating who gets to steer.
cyclops|A giant with a single sharp eye and a rather less precise throwing arm.
medusa|The previous Hex Queen collected statues until the statues began collecting dust on their own.
cerberus|The three gatekeepers share one collar and absolutely no agreement about visiting hours.
`.trim().split('\n').map(row => row.split('|'))));

export const DICE_LORE = Object.freeze(Object.fromEntries(`
Fire Die|The first defender lit its own pips to keep the board warm. It has been slightly overenthusiastic ever since.
Dart|A carnival sharpshooter packed an entire practice range into one cheerful blue die.
Cannon|It learned fireworks from a retired parade captain and skipped the chapter about indoor use.
Sniper|This patient little lookout counts the clouds between shots. It has never lost its place.
Gatling|A wind-up toy that keeps finding more spring to unwind.
Piercing|Its arrows were carved from the straightest branch in an impossibly crooked forest.
Scatter|A confetti cannon that misunderstood the assignment and brought rather pointy confetti.
Ricochet|It practices trick shots in an empty hall. The hall is no longer entirely empty.
Mortar|An enthusiastic astronomer who insists falling stars should arrive exactly on schedule.
Boomerang|Every throw includes a handwritten reminder to come home.
Executioner|The board's stern referee only raises its flag when the match is nearly over.
Flame|A bottled campfire with a remarkable talent for holding a grudge.
Frost|It keeps a tiny winter behind every pip and leaves frost on its own instructions.
Lightning|A storm cloud shrunk to fit inside a die and still looking for somewhere to stretch.
Venom|An apprentice alchemist labeled every bottle correctly except the one it climbed into.
Acid|Its cleaning solution removes rust, armor, and occasionally the cleaning bucket.
Gale|The youngest wind of the mountain keeps trying to blow the parade back to the beginning.
Earthquake|A mountain spirit that expresses mild disagreement with a small earthquake.
Tidal|It carries a pocket ocean and has never quite learned how to close the lid.
Solar|A sunbeam that volunteered for the night shift.
Lunar|It keeps two faces for two moons and politely refuses to explain which is which.
Flame Dragon|A young furnace dragon who considers every breath a chance to improve the lighting.
Frost Dragon|Its first snowflake is still frozen inside the brightest pip.
Thunder Dragon|The thunderclap arrives after the dragon, mostly because it struggles to keep up.
Jade Dragon|A gentle garden guardian whose heartbeat sets the rhythm of the whole grove.
Obsidian Dragon|Born beneath a sleeping volcano, it wears the mountain's midnight color as a promise.
Crystal Dragon|It collects broken light and returns it in dazzling, rather sharp pieces.
Golden Dragon|This dragon remembers every treasure it has ever shared, which is considerably more than it has kept.
Hydra Dragon|Every head has a different favorite target and an equally loud explanation.
Moon Dragon|It follows the moon's reflection across frozen lakes, guarding the path until sunrise.
Ancient Dragon|It remembers when the board was still a tree. Waking fully takes a little time.
Rune|Three ancient alphabets share its surface. None agrees on how the next spell should be pronounced.
Curse|A tiny book of complaints with unusually effective punctuation.
Gravity|An absent-minded star scholar whose belongings keep falling toward the wrong place.
Time|It owns a clock with too many hands and a wonderfully unhurried attitude.
Mirror|It admires its neighbors so much that it has started copying their homework.
Portal|A door-to-door wizard who has largely dispensed with the doors.
Hex|Its favorite rumor is a spell that becomes more convincing each time it spreads.
Prism|A single beam entered its glass heart and found a hundred ways home.
Silence|The board's quietest guardian can end an argument without saying a word.
Spellbook|It has bookmarks for every emergency and occasionally mistakes the recipe section for a spell.
Lucky|A cheerful die that greets every roll as though the stars sent a personal invitation.
Loaded|Its heaviest pip was forged from a fallen star, making the others a little self-conscious.
Snake Eyes|Two little serpents share this die and insist that one plus one can be enormous.
Doubles|It likes a good idea so much that it immediately has the same idea again.
Jackpot|A miniature celebration looking for the perfect moment to become a very large celebration.
Roulette|A traveling performer who changes costumes faster than anyone can announce the next act.
Coinflip|Two inseparable coins argue about whether speed or strength makes the better entrance.
High Roller|It builds confidence one bright roll at a time and practices standing a little taller.
Comeback|A patient guardian who saves every disappointment for one spectacular reply.
Wildcard|Nobody remembers inviting it to the team, but it already knows everybody's favorite trick.
Glue|An enthusiastic craft project that has permanently attached itself to public service.
Chain|Two enchanted links promised never to let a fleeing troublemaker out of reach.
Quicksand|A very small desert that takes a very long time to cross.
Mine|A careful sapper with an unfortunate fondness for surprise parties.
Magnet|It calls the whole board together and is still learning which invitations are too strong.
Repulsion|The guardian of personal space takes its responsibilities extremely seriously.
Frostbite|It patiently draws snowflakes on every target until winter finally notices.
Beacon|A lighthouse keeper who packed the lighthouse into a portable pip.
Dispel|A tidy-minded enchanter who believes every unnecessary spell should be put away.
Warden|Its little lantern has guided lost defenders home through the strangest storms.
Haste|The team's drummer knows a rhythm that makes even heavy dice feel light.
Scope|A curious lookout who insists every teammate deserves a better view.
Amplifier|Its small voice became a mighty chorus when the other dice started listening.
Catalyst|The alchemist's assistant adds one final drop and watches the whole potion wake up.
Conductor|It conducts thunderstorms with a silver baton and impeccable timing.
Echo|A mountain reply that decided it wanted to join the conversation.
Harmony|It collects different melodies and somehow makes every one fit.
Battery|A sleepy thunderbug who stores borrowed sparks beneath its shell.
Relay|A messenger with friends in every corner of the board.
Tempo|The parade captain waits until every defender is ready, then brings down the baton.
Mint|It stamps spare chips in a workshop barely larger than its own pips.
Bounty|A cheerful noticeboard that remembers every promise it pins up.
Vault|It protects the team's spare chips and counts them again whenever it gets nervous.
Coupon|The quartermaster's best friend always knows where the spare parts are hidden.
Dividend|It keeps a little thank-you present for the end of every successful expedition.
Treasure|A treasure map that learned to walk and occasionally redraws itself out of excitement.
Gambit|A daring scout who likes its plans quick, clear, and finished before the ink dries.
Cashback|The workshop recycler can find useful parts in almost anything the team leaves behind.
Interest|A patient gardener who treats spare chips like seeds and never promises an endless harvest.
Collector|Its museum has a labeled shelf for every visitor, including the ones that tried to eat the shelves.
Thorn|A rosebush knight who insists the thorns are merely part of the uniform.
Vine|It learned to tie knots before it learned to grow leaves.
Spore|A tiny forest messenger whose letters sprout wherever they land.
Bee|Its hive appointed it airborne security, complete with an extremely small official badge.
Mushroom|A mushroom village packed its weather into one traveling cloud.
Phoenix|It carries yesterday's ashes as a reminder that tomorrow can begin brightly.
Wolf|A watchful pack guardian who trusts its friends to find the trail.
Serpent|The emerald keeper counts every drop of venom with patient, glittering eyes.
Coral|An old reef guardian growing a new ocean one crystal at a time.
Leviathan|A deep-sea legend who agreed to guard the board in exchange for a suitably large puddle.
Comet|It writes messages across the sky and occasionally underestimates the size of the full stop.
Black Hole|A very polite piece of the night sky that has difficulty letting things leave.
Eclipse|Day and night share one guardian, taking turns holding the lantern.
Quantum|It keeps several possible answers in its pocket and sometimes uses all of them.
Chronos|An ancient timekeeper who remembers the strongest moments so clearly that they happen twice.
Void|The quiet between stars learned to take the shape of a die.
Oracle|It reads tomorrow's constellation in the tiny scratches around today's pips.
Constellation|A family of wandering stars that never lets a teammate drift too far away.
Crown|Every bright roll adds another jewel to a crown that shines for the whole team.
Dragon Emperor|The oldest dragons lower their heads when its banner rises, then answer with a single mighty roar.
`.trim().split('\n').map(row => row.split('|'))));
