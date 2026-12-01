const $ = (selector) => document.querySelector(selector);

let state = null;
let editingJson = false;
let giftCmdDraft = null;

const MONSTERS_BASE = [
  "blaze","bogged","breeze","cave_spider","creaking","creeper","drowned","elder_guardian","enderman","endermite","evocation_illager","ghast","guardian","hoglin","husk","magma_cube","phantom","piglin","piglin_brute","pillager","ravager","shulker","silverfish","skeleton","slime","spider","stray","vex","vindicator","warden","witch","wither_skeleton","zoglin","zombie","zombie_pigman","zombie_villager",
];
const THREATENINGLY = [
  "threateningly_mobs:abyss_fang","threateningly_mobs:armor_of_desert","threateningly_mobs:basalt_wyvern","threateningly_mobs:beast_horseshoe_crab","threateningly_mobs:blastrock","threateningly_mobs:cannon_crab","threateningly_mobs:castylosaurus","threateningly_mobs:cave_hunter","threateningly_mobs:copas","threateningly_mobs:corrupted_heroic_soul","threateningly_mobs:devourer","threateningly_mobs:dracoscorpius","threateningly_mobs:dungeon_guardian","threateningly_mobs:elite_zombie_warrior","threateningly_mobs:executioner","threateningly_mobs:ferox_iceworm","threateningly_mobs:fire_lizard","threateningly_mobs:flamelarva","threateningly_mobs:flamestorm","threateningly_mobs:forest_drake","threateningly_mobs:hydra","threateningly_mobs:ice_weaver","threateningly_mobs:lindworm","threateningly_mobs:mega_aphid","threateningly_mobs:megablastrock","threateningly_mobs:moon_priest","threateningly_mobs:nibbler","threateningly_mobs:plague_bird","threateningly_mobs:red_triplefish","threateningly_mobs:regalhart","threateningly_mobs:riptooth","threateningly_mobs:rock_cannon","threateningly_mobs:sandworm","threateningly_mobs:scorch_golem","threateningly_mobs:shadow_spider","threateningly_mobs:skeleton_predator","threateningly_mobs:solscarab_maximus","threateningly_mobs:steelboar","threateningly_mobs:tide_specter","threateningly_mobs:undead_paladin",
];
const MONSTERS = [...MONSTERS_BASE];
const BOSSES = ["ender_dragon","wither"];
const FRIENDLY = [
  "allay","armadillo","axolotl","bat","camel","cat","chicken","cow","donkey","fox","frog","happy_ghast","horse","llama","mooshroom","mule","ocelot","panda","parrot","pig","rabbit","sheep","skeleton_horse","sniffer","strider","trader_llama","turtle","villager","wandering_trader","wolf","zombie_horse",
  "cod","dolphin","glow_squid","nautilus","pufferfish","salmon","squid","tadpole","tropicalfish","zombie_nautilus",
  "copper_golem","iron_golem","snow_golem","npc","polar_bear",
];
const OTHERS = [
  "arrow","dragon_fireball","egg","ender_pearl","fireball","fireworks_rocket","fishing_hook","ice_ball","lightning_bolt","lingering_potion","llama_spit","shulker_bullet","small_fireball","snowball","splash_potion","thrown_trident","wind_charge_projectile","wither_skull","wither_skull_dangerous",
  "boat","chest_boat","minecart","chest_minecart","command_block_minecart","hopper_minecart","tnt_minecart",
  "agent","area_effect_cloud","armor_stand","ender_crystal","ominous_item_spawner","tnt","xp_bottle","xp_orb","eye_of_ender_signal","tripod_camera",
];
const ENTITIES = [...MONSTERS, ...THREATENINGLY, ...BOSSES, ...FRIENDLY, ...OTHERS].sort();
// Grouped options for the entity dropdown in the gift-command modal.
const ENTITY_GROUPS = [
  { label: "Monsters (hostile)", items: [...MONSTERS_BASE, "__random_monster__"] },
  { label: "Threateningly Mobs (hostile)", items: ["__random_threateningly__", ...THREATENINGLY], optional: true },
  { label: "Bosses", items: BOSSES },
  { label: "Friendly mobs", items: FRIENDLY },
  { label: "Projectiles / items", items: OTHERS.filter(x => /arrow|fireball|egg|pearl|ice_ball|lightning|potion|spit|bullet|snowball|trident|charge|skull|rocket/i.test(x)) },
  { label: "Vehicles", items: OTHERS.filter(x => /boat|minecart/i.test(x)) },
  { label: "Misc", items: OTHERS.filter(x => !/arrow|fireball|egg|pearl|ice_ball|lightning|potion|spit|bullet|snowball|trident|charge|skull|rocket|boat|minecart/i.test(x)) },
];

// Give-item presets (Minecraft /give commands). Value tokens are handled in rebuildCommand.
const GIVE_ITEMS = [
  { token: "__give_totem__", label: "Totem of Undying", emoji: "🛡️", cmd: (p) => `/give ${p} minecraft:totem_of_undying 1` },
  { token: "__give_enchanted_golden_apple__", label: "Enchanted Golden Apple", emoji: "🍎", cmd: (p) => `/give ${p} minecraft:enchanted_golden_apple 1` },
  { token: "__give_netherite_sword__", label: "Max enchant Netherite Sword", emoji: "⚔️", cmd: (p) => `/give ${p} minecraft:netherite_sword[enchantments={sharpness:5,unbreaking:3,fire_aspect:2,looting:3,sweeping_edge:3,mending:1,knockback:2}] 1` },
  { token: "__give_netherite_armor__", label: "Max enchant Full Netherite Armor", emoji: "🛡️", cmd: (p) => [
      `/give ${p} minecraft:netherite_helmet[enchantments={protection:4,unbreaking:3,mending:1,respiration:3,aqua_affinity:1}] 1`,
      `/give ${p} minecraft:netherite_chestplate[enchantments={protection:4,unbreaking:3,mending:1,thorns:3}] 1`,
      `/give ${p} minecraft:netherite_leggings[enchantments={protection:4,unbreaking:3,mending:1,swift_sneak:3}] 1`,
      `/give ${p} minecraft:netherite_boots[enchantments={protection:4,unbreaking:3,mending:1,feather_falling:4,depth_strider:3,soul_speed:3}] 1`,
    ].join("\n") },
];

// TikTok gifts available in the Philippines (latest). Used for the gift dropdowns.
const GIFT_NAMES = ["95 Fireworks", "A Fun House", "A Garden Yonder", "A Shard of Hope", "Abaniko", "Adam’s Dream", "Alien Buddy", "Amped Up", "Amusement Park", "Animal Band", "Anybody Home?", "Arabian Cheetah", "Arcade Game", "Arcane Card", "Astrobear", "Aurora Groove", "Autumn Leaves", "Autumn Picnic", "Azure Armor", "Backing Monkey", "Baglama", "Balloon Crown", "Balloon Gift Box", "Balloons", "Banana Peel", "Barong", "Bat Headwear", "Batting Cutie", "Batwing Hat", "Beach Crab", "Beach Maracas", "Beacon", "Beat Wings", "Beating Heart", "Become Kitten", "Bell", "Berry Hood", "Bibingka", "Big Shout Out", "Bird of Paradise", "Black Paw", "Black Wolf", "Blast Drum", "Blazing Impact", "Bloom Brass", "Bloom Melody", "Blooming Heart", "Blooming Ribbons", "Blossom Fairy", "Blow Bubbles", "Blow Rosie Kisses", "Blow a kiss", "Blue Lightning", "Bolt&#39;s Lightning", "Bounce Speakers", "Bouquet", "Bouquet Flower", "Bowknot", "Bowtiful Crown", "Box of destiny", "Boxing Gloves", "Bravo!", "Brazilian Vibe Cap", "Breakthrough Star", "Breakthrough Superstar", "Breeze Quena", "Brown Paw", "Bruiser", "Bubble Gum", "Bubbly Kiss", "Budding Heart", "Bunny Crown", "Bunny DJ", "Butterfly Vibe", "Butterfly for You", "By the Glaziers", "Cactus Shuffle", "Cafe Racer", "Cake Slice", "Candy Blast", "Candy Bouquet", "Candy Loot", "Candy Puffs", "Cap", "Captured Vocals", "Capybara", "Car Drifting", "Carnival Tent", "Castle Fantasy", "Cat", "Caterpillar Chaos", "Catrina", "Celebration Hat", "Celebration Tape", "Celebration Time", "Cello Romance", "ChairSwing", "Charmer Bow", "Chasing the Dream", "Chatting Popcorn", "Cheeky Pup", "Cheer For You", "Cheer Mic", "Cheer You Up", "Cheering Crab", "Cheering Towel", "Cherry Blossoms", "Cherry Scoop", "Chirpy Kisses", "Chopin in the Rain", "Chopper Bike", "Christmas Carousel", "Chubby Hamster", "City Pop", "Clover Hat", "Clown Boogie", "Club Cheers", "Club Power", "Club Victory", "Coconut", "Coconut Juice", "Coffee Magic", "Colorful Wings", "Come On!", "Community Heart", "Community Legends", "Community Power", "Compact EV", "Confetti", "Confetti Bear", "Cooper Flies Home", "Coral", "Corgi", "Corgi Lifeguard", "Corgi&#39;s Happy Chuseok", "Cornucopia", "Cosmic DJ", "Courage potion", "Cow-napping", "Cowboy Groove", "Cozy Xmas Set", "Craft Dreamer", "Creator Adores", "Creator Dazzles", "Creator Picnics", "Creator Serenades", "Creator Survives", "Creator Travels", "Crowd Cheering", "Crownfish", "Cruiser", "Crying banana", "Crystal Crown", "Crystal Dreams", "Crystal Heart", "Crystal Rod", "Cub on Clouds", "Cupid Koala", "Curious Twinkle", "Curry Table", "Cursed Kick", "Cute Bunny", "Cyber Fist Bump", "Cyber Strings", "DJ Glasses", "DJ Peak", "DJ Set", "DJ Vinyl", "DJ Wave", "Danger Door", "Daylight Debut", "Desert Blitzy", "Desert Cooper", "Desert Diny", "Desert Survivals", "Desert Tom", "Desert Wolf", "Devoted Heart", "Diamond Gun", "Diamond Tree", "Disco Capybara", "Disco Top Hat", "Diva Feathers", "Divine Fingers", "Djembe Master", "Do Not Blow", "Doughnut", "Dragon Crown", "Dragon Flame", "Dream Big", "Dreamy Hat", "Dreamy Lamb", "Dreamy Penguin", "Dreamy Strings", "Drum Genius", "Drum Hamster", "Drum Pop", "Echo Mom", "Electro Vibes", "Electronic Love Song", "Encore Clap", "Encore Ticket", "Energy Capsule", "Energy Drop", "Epic Pianist", "Eye for an Eye", "Eye on the Ball", "FEST Dancer", "FEST Energy", "FEST Explorer", "FEST Musician", "FEST Showtime!", "FEST World", "Face-pulling", "Fairy Hide", "Fairy Locket", "Fairy Wings", "Falcon", "Falling For You", "Fan Cat", "Fangster Morph", "Feather Mask", "Feather Tiara", "Fiery Dragon", "Fiesta Accordion", "Finger Heart", "Fire", "Fire Phoenix", "Firelight Kingdom", "Firepit Blitzy", "Firepit Cooper", "Firepit Diny", "Firepit Tom", "Fireworks", "Flamingo Groove", "Floating Octopus", "Floral Lute", "Floral Serenade", "Flower Courier", "Flower Headband", "Fluffy Buddies", "Fluffy Swing", "Fly Love", "Flying Jets", "Forest Beginnings", "Forest Elf", "Forever Rosa", "Fox Legend", "Freestyle", "Fried Chicken", "Friendship Necklace", "Frog Conductor", "Fruit Box", "Fruit Friends", "Funky Hatter", "Future City", "Future Encounter", "Future Journey", "Fuzzy Drum", "G.O.A.T. Busker", "GG", "Galaxy", "Galaxy&#39;s Bestest", "Gaming Console", "Garland Headpiece", "Gate to Treasure", "Gear", "Gem Gun", "Gerry the Giraffe", "Getting Ready", "Ghostfire", "Gingerbread Man", "Giraffe", "Glampire Morph", "Glider", "Glorious Chef", "Glow Chant", "Glow Stick", "Go Hamster", "Go Popular", "Gobble Grab", "Gorgeous Galaxy", "Grand show", "Greeting Card", "Greeting Heart", "Groove Clarinet", "Groove Guitar", "Groove Straw", "Guardian&#39;s Pledge", "Gyeongbokgung", "Hall of Stars", "Halloween Drink", "Halloween Fun Hat", "Halloween Idol", "Halloween mood", "Hand Heart", "Hands Up", "Happy Party", "Happy Twinkle", "Hat and Mustache", "Hat of Joy", "Healing Sape", "Health Potion", "Heart", "Heart Gaze", "Heart Guitar", "Heart Hood", "Heart KSA", "Heart Me", "Heart My Earthling", "HeartBeats", "Heartbeat Keys", "Hearts", "Henry", "Here We Go", "Hi! Rosie!", "Hip-Hop Hen", "Hive Escape", "Honey Strummer", "Hot Rods", "Hug It Better", "Huh?", "I Like What I See", "I love you", "I&#39;m Yours", "Ice Cream Cone", "Ice Cream Mic", "Ignition Check", "Im Just a Hamster", "Infinite Heart", "Interstellar", "Iron Anchor", "Iron Resolve", "Iron Rod", "Island Uke", "Jack-o&#39; Morph", "Jeepney", "Jet Car", "Jiggly Pudding", "Join Butterflies", "Joker Ball", "Jollie the Joy Bean", "Jollie&#39;s Heartland", "Journey Pass", "Joy Floats", "Judy Pose", "Juicy Cap", "Jungle Blitzy", "Jungle Cooper", "Jungle Diny", "Jungle Tom", "KO!", "Key Master", "Keyboard Tune", "Kicker Challenge", "Kindom of Night", "Kitten Kneading", "Kudos for My Star", "LIVE FEST 26", "LIVE Legends", "LIVE Ranking Crown", "LIVE Ranking Headband", "LIVE Ranking Party", "LIVE Ranking Ticket", "LIVE STAR", "LOL", "LUVE Cheer", "LUVX Cheer", "Labor Power", "Last Riff Roar", "Legacy in Bloom", "Legend Rider", "Legendary Aegis", "Legends Scroll", "Leon and Lili", "Leon and Lion", "Leon the Kitten", "Leon&#39;s Sigil Cape", "Leopard", "Level Ship", "Level-up Sparks", "Level-up Spectacle", "Level-up Spotlight", "Lightning Look", "Like-Pop", "Lili the Leopard", "Lion", "Little Acorn", "Little Crown", "Live Up Earth", "Llama Greetings", "Look Up", "Lost in Your Music", "Love Call", "Love Drop", "Love Glasses", "Love KSA", "Love Painting", "Love You", "Love in Scent", "Love you so much", "Lovely to Have You", "Lover’s Lock", "Lucky Airdrop Box", "Lucky Squirrel", "Lyric Mail", "Magic Accordion", "Magic Bubble", "Magic Feather", "Magic Genie", "Magic Potion", "Magic Prop", "Magic Rhythm", "Magic Rod", "Magic World", "Majestic Genesis", "Majestic Hearts", "Manifesting", "Mantap", "Maple Fireworks", "Maple Leaf", "Mark of Love", "Marked with Love", "Marvelous Confetti", "Masquerade", "Match Maniac", "Match Master", "Mate Melody", "Melodic birds", "Melody Glasses", "Melody Headset", "Melon Juice", "Meowsic Trumpet", "Mermaid", "Meteor Shower", "Mic Champ", "Mirwas Beat", "Mishka Bear", "Mom&#39;s Bonnet", "Money Gun", "Monster Box!", "Monster Truck", "Moon Serenade", "Moped", "Mother&#39;s Call", "Motorcycle", "Mountain Baby", "Munch Monster", "Mushroom", "Music  Album", "Music Aerosol", "Music Bubbles", "Music Conductor", "Music Mate", "Music on Stage", "My Dream Stage", "My First Rose", "Mysterious Mask", "Mystery Box", "Mystery Firework", "Mystic Ney", "Mystic Panpipes", "Mystic Rod", "Name shoutout", "Naughty Chicken", "Neon Rockstar", "Night Star", "Night of Yokai", "No Comment", "Office Penguin", "Oldies", "Onsen Capybara", "Out Pops Jollie!", "Overreact", "Pad Master", "Palace Qanun", "Palm Breeze", "Palm of Protection", "Panda Snap", "Papa Capybara", "Paper Crane", "Party Blossom", "Party Bus", "Party Laser", "Party On&amp;On", "Party Pony", "Paw Call", "Pearl Chime", "Peeka-Bro", "Pegasus", "Penguin Snowpal", "Penlight", "Perfume", "Philippine Eagle", "Phin Bloom", "Phoenix", "Piano Bow", "Pinch Face", "Pink Cowboy", "Pirate&#39;s Treasure", "Play for You", "Poetry Score", "Pony Lantern", "Pool DJ", "Pop", "Pop Out", "Pop Parrot", "Potluck", "Power Chip", "Powerful Mind", "Prairie Blitzy", "Prairie Cooper", "Prairie Diny", "Prairie Tom", "Premium Shuttle", "Pride Superstar", "Prince", "Private Jet", "Proof of the King", "Puffer Fish", "Pull Rod", "Pumpkin Carriage", "Pumpkin Pie", "Punch Cuddle", "Puppy Kisses", "Purrfect Pitch", "Puso ni Anjai", "Puyo Shuffle!", "Racing Debut", "Racing Helmet", "Rage Mode", "Rainy Pup", "Rally Car", "Raving Snail", "Ray Serenade", "Red Lightning", "Reindeer Milk", "Relaxed Goose", "Retro Headset", "Retro Melody", "Rhythm Bot", "Rhythm Crown", "Rhythmic Bear", "Rin the Snowborn", "Riyadh", "Robot Crown", "Rock Cats", "Rock Demon", "Rock Idol", "Rock Star", "Rock and Roll", "Rocking Shroom", "Rocky the Rock Bean", "Rocky&#39;s Punch", "Rollercoaster", "Roo Mother", "Rookie King", "Rookie Tiger", "Rookies Cup", "Rosa", "Rosa Nebula", "Rose", "Rose Bear", "Rose Busker", "Rose Hand", "Rose Soundwave", "Rose Wreath", "Roses", "Rosie on Stage", "Rosie the Rose Bean", "Rosie&#39;s Concert", "Rotary Backpack", "Rust Reforged", "Rust vs World", "SEA Shell", "STARS Honor", "Sage the Smart Bean", "Sage&#39;s Coinbot", "Sage&#39;s Slash", "Sage’s Venture", "Sakura Crown", "Sakura Flute", "Sakura-style DJ", "Salakot", "Sam in New City", "Sam the Whale", "Samfaring Tom", "San Agustin", "Santa Owl Surprise", "Sax Appeal", "Sax Groove", "Scion of the Sea", "Scooter", "Scroll", "Sea Blitzy", "Sea Cooper", "Sea Diny", "Sea Tom", "Seahorse Pop", "Seaside Romance", "Semsemia", "Shell Castle", "Shell Energy", "Shell of a Warrior", "Shiba Inu", "Shine Bright", "Shining Starlight", "Shiny Air Balloon", "Shoot the Apple", "Shooting Stars", "Side by Side", "Signature Jet", "Silver Champopo", "Silver Sports Car", "Sing Sushi", "Sing in Sync", "Singing Frog", "Singing Magic", "Singing Mushroom", "Singing Sax", "Single Strike", "Siren&#39;s Aria", "Siren&#39;s Echo", "Sky Drift", "Sloth Peek", "Slow motion", "Smile Latte", "Snow Bloom", "Snowball game", "Snowmoon Parasol", "Soccer Holo", "Song of Harvest", "Songs of LIVE", "Sound Spell", "Sour Buddy", "South Coast Vibes", "Space Love", "Spark Ring Earth", "Spark Stage Earth", "Sparkle Dance", "Sparkle Pony", "Spider on web", "Spin Seal", "Spinning Soccer", "Spooky Rock", "Sports Car", "Spring Bouquet", "Spring Sprout", "Squirrel", "Squitchy Morph", "Stabilizer", "Stadium", "Stage Dive", "Stage Wiggle", "Star Goggles", "Star Map Polaris", "Star Throne", "Star of Red Carpet", "Starfish", "Stargazing", "Starry Fluff", "Starry Sax", "Starry Seal", "Starry Wish", "Steady on the Beam", "Stormwave Armor", "Strike a Pose", "Strong Finish", "Style Me Up", "Sugar Whiskers", "Summer Fuji Mountain", "Summoning Horn", "Sundae Bowl", "Sunglasses", "Sunny Side Up", "Sunset Speedway", "Super Car", "Super Dad", "Super Popular", "Superwoman", "Surfing Penguin", "Swan", "Sweet Flutter", "Sweetheart Macaron", "Swing Cello", "Take the Mic", "Talking Heartbeat", "Team Bracelet", "Tempo Flute", "Terno", "The Fair King", "The Mrazhemian", "The Trial of Sea", "The Van Cat", "Thumbs Up", "Thunder Falcon", "Tiger Lift", "TikTok", "TikTok Red Carpet", "TikTok Shuttle", "TikTok Stars", "TikTok Universe", "TikTok Universe+", "TikTok Wonderland", "Tiny Blush", "Tiny Diny", "Tom Thunderfoot", "Tom&#39;s Hug", "Traffic Cone", "Train", "Travel with You", "Treasure Clover", "Treasure&#39;s Key", "Treasured Voice", "Trending Figure", "Tricycle", "Trident of Life", "Triple Thunder", "Tropical Mask", "Tsar", "Tundra Blitzy", "Tundra Cooper", "Tundra Diny", "Tundra Tom", "Twinkle Says Hi!", "Twinkling Star", "Ukulele Player", "Umbrella of Love", "Under Control", "Unicorn Fantasy", "United Heart", "VR Goggles", "Valiant Odyssey", "Vibrant Stage", "Viking Hammer", "Villainy Slain", "Vintage Car", "Vintage flight", "Vinyl Flip", "Vocal Bear", "Wakey Mallow", "Wanted Stars", "Wanted a Treat?", "Warm Cocoa", "Watermelon Love", "Wave Lights", "Welcome Dallah", "Whale Diving", "Which Bro?", "White Tiger", "Wild Mic", "Wind on Kemenche", "Wink Charm", "Wink wink", "Winter King", "Wishing Cake", "Wobbler", "Wolf", "Wooden Box", "Wooden Rod", "Work Hard Play Harder", "XXXL Flowers", "Xmas Tree Hat", "Yellow Lightning", "You Are Loved", "You Are Wanted!", "You&#39;re So Fly", "You&#39;re awesome", "Your Concert", "You’re Amazing", "Yuki&#39;s Vigilance", "Zeus", "coldy", "unity ballon", "Let butterfly dances"];

// Gift name -> bundled image path (TikTok gift art). Missing ones fall back to emoji.
const GIFT_IMAGE = {"My First Rose":"/gifts/my-first-rose.webp","TikTok":"/gifts/tiktok.webp","Ice Cream Cone":"/gifts/ice-cream-cone.webp","Rose":"/gifts/rose.webp","Love you so much":"/gifts/love-you-so-much.webp","LIVE FEST 26":"/gifts/live-fest-26.webp","Wink wink":"/gifts/wink-wink.webp","GG":"/gifts/gg.webp","You&#39;re awesome":"/gifts/you-39-re-awesome.webp","Mirwas Beat":"/gifts/mirwas-beat.webp","Glow Stick":"/gifts/glow-stick.webp","Welcome Dallah":"/gifts/welcome-dallah.webp","Mate Melody":"/gifts/mate-melody.webp","Pop":"/gifts/pop.webp","Cake Slice":"/gifts/cake-slice.webp","Oldies":"/gifts/oldies.webp","Freestyle":"/gifts/freestyle.webp","LUVE Cheer":"/gifts/luve-cheer.webp","Heart Me":"/gifts/heart-me.webp","Community Heart":"/gifts/community-heart.webp","Mantap":"/gifts/mantap.webp","Blow a kiss":"/gifts/blow-a-kiss.webp","Starfish":"/gifts/starfish.webp","Puso ni Anjai":"/gifts/puso-ni-anjai.webp","Love KSA":"/gifts/love-ksa.webp","Music on Stage":"/gifts/music-on-stage.webp","Halloween mood":"/gifts/halloween-mood.webp","Little Acorn":"/gifts/little-acorn.webp","LUVX Cheer":"/gifts/luvx-cheer.webp","Maple Leaf":"/gifts/maple-leaf.webp","A Shard of Hope":"/gifts/a-shard-of-hope.webp","Eye for an Eye":"/gifts/eye-for-an-eye.webp","SEA Shell":"/gifts/sea-shell.webp","Heart":"/gifts/heart.webp","Bibingka":"/gifts/bibingka.webp","coldy":"/gifts/coldy.webp","Fire":"/gifts/fire.webp","Love you":"/gifts/love-you.webp","Thumbs Up":"/gifts/thumbs-up.webp","Music  Album":"/gifts/music-album.webp","Red Lightning":"/gifts/red-lightning.webp","Treasure Clover":"/gifts/treasure-clover.webp","Happy Twinkle":"/gifts/happy-twinkle.webp","Palm of Protection":"/gifts/palm-of-protection.webp","Salakot":"/gifts/salakot.webp","Go Popular":"/gifts/go-popular.webp","Blue Lightning":"/gifts/blue-lightning.webp","Yellow Lightning":"/gifts/yellow-lightning.webp","Club Cheers":"/gifts/club-cheers.webp","Finger Heart":"/gifts/finger-heart.webp","Spinning Soccer":"/gifts/spinning-soccer.webp","Overreact":"/gifts/overreact.webp","South Coast Vibes":"/gifts/south-coast-vibes.webp","Love in Scent":"/gifts/love-in-scent.webp","Team Bracelet":"/gifts/team-bracelet.webp","Wink Charm":"/gifts/wink-charm.webp","Barong":"/gifts/barong.webp","Shining Starlight":"/gifts/shining-starlight.webp","Encore Ticket":"/gifts/encore-ticket.webp","Abaniko":"/gifts/abaniko.webp","Brown Paw":"/gifts/brown-paw.webp","Name shoutout":"/gifts/name-shoutout.webp","Terno":"/gifts/terno.webp","Pumpkin Pie":"/gifts/pumpkin-pie.webp","Journey Pass":"/gifts/journey-pass.webp","Friendship Necklace":"/gifts/friendship-necklace.webp","Divine Fingers":"/gifts/divine-fingers.webp","Club Power":"/gifts/club-power.webp","Rosa":"/gifts/rosa.webp","Slow motion":"/gifts/slow-motion.webp","Super Popular":"/gifts/super-popular.webp","Cheer You Up":"/gifts/cheer-you-up.webp","Courage potion":"/gifts/courage-potion.webp","I Like What I See":"/gifts/i-like-what-i-see.webp","Tiny Diny":"/gifts/tiny-diny.webp","Squirrel":"/gifts/squirrel.webp","LIVE Ranking Ticket":"/gifts/live-ranking-ticket.webp","Crying banana":"/gifts/crying-banana.webp","DJ Vinyl":"/gifts/dj-vinyl.webp","Black Paw":"/gifts/black-paw.webp","I love you":"/gifts/i-love-you.webp","Banana Peel":"/gifts/banana-peel.webp","Treasure&#39;s Key":"/gifts/treasure-39-s-key.webp","Magic Feather":"/gifts/magic-feather.webp","Fried Chicken":"/gifts/fried-chicken.webp","Songs of LIVE":"/gifts/songs-of-live.webp","I&#39;m Yours":"/gifts/i-39-m-yours.webp","Style Me Up":"/gifts/style-me-up.webp","Curious Twinkle":"/gifts/curious-twinkle.webp","Lyric Mail":"/gifts/lyric-mail.webp","Heart Gaze":"/gifts/heart-gaze.webp","Bravo!":"/gifts/bravo.webp","Live Up Earth":"/gifts/live-up-earth.webp","Kudos for My Star":"/gifts/kudos-for-my-star.webp","LIVE STAR":"/gifts/live-star.webp","San Agustin":"/gifts/san-agustin.webp","Perfume":"/gifts/perfume.webp","Silver Champopo":"/gifts/silver-champopo.webp","Rage Mode":"/gifts/rage-mode.webp","No Comment":"/gifts/no-comment.webp","LOL":"/gifts/lol.webp","Huh?":"/gifts/huh.webp","Tiny Blush":"/gifts/tiny-blush.webp","G.O.A.T. Busker":"/gifts/g-o-a-t-busker.webp","Traffic Cone":"/gifts/traffic-cone.webp","Doughnut":"/gifts/doughnut.webp","Mushroom":"/gifts/mushroom.webp","Energy Capsule":"/gifts/energy-capsule.webp","Bouquet Flower":"/gifts/bouquet-flower.webp","Warm Cocoa":"/gifts/warm-cocoa.webp","Carnival Tent":"/gifts/carnival-tent.webp","Capybara":"/gifts/capybara.webp","Energy Drop":"/gifts/energy-drop.webp","Little Crown":"/gifts/little-crown.webp","Hat and Mustache":"/gifts/hat-and-mustache.webp","Heart KSA":"/gifts/heart-ksa.webp","Paper Crane":"/gifts/paper-crane.webp","Ghostfire":"/gifts/ghostfire.webp","Cap":"/gifts/cap.webp","Single Strike":"/gifts/single-strike.webp","Mark of Love":"/gifts/mark-of-love.webp","Like-Pop":"/gifts/like-pop.webp","Cursed Kick":"/gifts/cursed-kick.webp","Sundae Bowl":"/gifts/sundae-bowl.webp","Breakthrough Star":"/gifts/breakthrough-star.webp","Love Painting":"/gifts/love-painting.webp","Charmer Bow":"/gifts/charmer-bow.webp","Bubble Gum":"/gifts/bubble-gum.webp","Wobbler":"/gifts/wobbler.webp","Bloom Melody":"/gifts/bloom-melody.webp","Fiesta Accordion":"/gifts/fiesta-accordion.webp","Groove Guitar":"/gifts/groove-guitar.webp","Pearl Chime":"/gifts/pearl-chime.webp","Cow-napping":"/gifts/cow-napping.webp","Stabilizer":"/gifts/stabilizer.webp","Singing Mushroom":"/gifts/singing-mushroom.webp","Candy Blast":"/gifts/candy-blast.webp","Beach Crab":"/gifts/beach-crab.webp","Club Victory":"/gifts/club-victory.webp","Pad Master":"/gifts/pad-master.webp","Palace Qanun":"/gifts/palace-qanun.webp","FEST Explorer":"/gifts/fest-explorer.webp","Breeze Quena":"/gifts/breeze-quena.webp","Healing Sape":"/gifts/healing-sape.webp","Level-up Sparks":"/gifts/level-up-sparks.webp","Shell Energy":"/gifts/shell-energy.webp","Tsar":"/gifts/tsar.webp","Mountain Baby":"/gifts/mountain-baby.webp","Mishka Bear":"/gifts/mishka-bear.webp","Scooter":"/gifts/scooter.webp","Wooden Rod":"/gifts/wooden-rod.webp","Greeting Heart":"/gifts/greeting-heart.webp","Bouquet":"/gifts/bouquet.webp","Balloon Gift Box":"/gifts/balloon-gift-box.webp","Power Chip":"/gifts/power-chip.webp","Gate to Treasure":"/gifts/gate-to-treasure.webp","KO!":"/gifts/ko.webp","Confetti":"/gifts/confetti.webp","Hand Heart":"/gifts/hand-heart.webp","Heart My Earthling":"/gifts/heart-my-earthling.webp","Wooden Box":"/gifts/wooden-box.webp","Big Shout Out":"/gifts/big-shout-out.webp","Wanted Stars":"/gifts/wanted-stars.webp","Bowknot":"/gifts/bowknot.webp","Marvelous Confetti":"/gifts/marvelous-confetti.webp","Danger Door":"/gifts/danger-door.webp","Singing Magic":"/gifts/singing-magic.webp","Hall of Stars":"/gifts/hall-of-stars.webp","Chatting Popcorn":"/gifts/chatting-popcorn.webp","Feather Tiara":"/gifts/feather-tiara.webp","Love Glasses":"/gifts/love-glasses.webp","Catrina":"/gifts/catrina.webp","Masquerade":"/gifts/masquerade.webp","Raving Snail":"/gifts/raving-snail.webp","Balloon Crown":"/gifts/balloon-crown.webp","Caterpillar Chaos":"/gifts/caterpillar-chaos.webp","Fairy Hide":"/gifts/fairy-hide.webp","Groove Clarinet":"/gifts/groove-clarinet.webp","Sweetheart Macaron":"/gifts/sweetheart-macaron.webp","Puffer Fish":"/gifts/puffer-fish.webp","Mystic Ney":"/gifts/mystic-ney.webp","Cruiser":"/gifts/cruiser.webp","Frog Conductor":"/gifts/frog-conductor.webp","Tempo Flute":"/gifts/tempo-flute.webp","Song of Harvest":"/gifts/song-of-harvest.webp","Coconut":"/gifts/coconut.webp","Sunglasses":"/gifts/sunglasses.webp","Take the Mic":"/gifts/take-the-mic.webp","Bruiser":"/gifts/bruiser.webp","Side by Side":"/gifts/side-by-side.webp","Shiba Inu":"/gifts/shiba-inu.webp","Forest Beginnings":"/gifts/forest-beginnings.webp","Cheer For You":"/gifts/cheer-for-you.webp","Hearts":"/gifts/hearts.webp","Cheering Crab":"/gifts/cheering-crab.webp","Coffee Magic":"/gifts/coffee-magic.webp","Twinkling Star":"/gifts/twinkling-star.webp","Love You":"/gifts/love-you.webp","Night Star":"/gifts/night-star.webp","Garland Headpiece":"/gifts/garland-headpiece.webp","Blow Bubbles":"/gifts/blow-bubbles.webp","Bowtiful Crown":"/gifts/bowtiful-crown.webp","Coconut Juice":"/gifts/coconut-juice.webp","Rose Hand":"/gifts/rose-hand.webp","Sour Buddy":"/gifts/sour-buddy.webp","Flower Headband":"/gifts/flower-headband.webp","Melon Juice":"/gifts/melon-juice.webp","Floating Octopus":"/gifts/floating-octopus.webp","Chirpy Kisses":"/gifts/chirpy-kisses.webp","Smile Latte":"/gifts/smile-latte.webp","Heart Hood":"/gifts/heart-hood.webp","Joker Ball":"/gifts/joker-ball.webp","Fan Cat":"/gifts/fan-cat.webp","Party Pony":"/gifts/party-pony.webp","Bloom Brass":"/gifts/bloom-brass.webp","Rhythm Bot":"/gifts/rhythm-bot.webp","Sunny Side Up":"/gifts/sunny-side-up.webp","Magic Bubble":"/gifts/magic-bubble.webp","Gear":"/gifts/gear.webp","Keyboard Tune":"/gifts/keyboard-tune.webp","Fluffy Swing":"/gifts/fluffy-swing.webp","Disco Capybara":"/gifts/disco-capybara.webp","Mystic Panpipes":"/gifts/mystic-panpipes.webp","Talking Heartbeat":"/gifts/talking-heartbeat.webp","Peeka-Bro":"/gifts/peeka-bro.webp","Cat":"/gifts/cat.webp","Magic Genie":"/gifts/magic-genie.webp","Baglama":"/gifts/baglama.webp","Semsemia":"/gifts/semsemia.webp","Cute Bunny":"/gifts/cute-bunny.webp","Balloons":"/gifts/balloons.webp","Rose Bear":"/gifts/rose-bear.webp","Pinch Face":"/gifts/pinch-face.webp","Forest Elf":"/gifts/forest-elf.webp","Star Goggles":"/gifts/star-goggles.webp","Cheer Mic":"/gifts/cheer-mic.webp","Music Bubbles":"/gifts/music-bubbles.webp","Ice Cream Mic":"/gifts/ice-cream-mic.webp","Palm Breeze":"/gifts/palm-breeze.webp","Candy Bouquet":"/gifts/candy-bouquet.webp","Face-pulling":"/gifts/face-pulling.webp","Surfing Penguin":"/gifts/surfing-penguin.webp","Dreamy Strings":"/gifts/dreamy-strings.webp","Snow Bloom":"/gifts/snow-bloom.webp","Melodic birds":"/gifts/melodic-birds.webp","Sweet Flutter":"/gifts/sweet-flutter.webp","Treasured Voice":"/gifts/treasured-voice.webp","Party Blossom":"/gifts/party-blossom.webp","Blast Drum":"/gifts/blast-drum.webp","Amped Up":"/gifts/amped-up.webp","Rainy Pup":"/gifts/rainy-pup.webp","Flower Courier":"/gifts/flower-courier.webp","Robot Crown":"/gifts/robot-crown.webp","Singing Frog":"/gifts/singing-frog.webp","Poetry Score":"/gifts/poetry-score.webp","Triple Thunder":"/gifts/triple-thunder.webp","Mysterious Mask":"/gifts/mysterious-mask.webp","Play for You":"/gifts/play-for-you.webp","Boxing Gloves":"/gifts/boxing-gloves.webp","Fruit Friends":"/gifts/fruit-friends.webp","Naughty Chicken":"/gifts/naughty-chicken.webp","Corgi":"/gifts/corgi.webp","Rookies Cup":"/gifts/rookies-cup.webp","LIVE Ranking Headband":"/gifts/live-ranking-headband.webp","Rock Star":"/gifts/rock-star.webp","Falling For You":"/gifts/falling-for-you.webp","Puppy Kisses":"/gifts/puppy-kisses.webp","Butterfly for You":"/gifts/butterfly-for-you.webp","Kicker Challenge":"/gifts/kicker-challenge.webp","United Heart":"/gifts/united-heart.webp","Spider on web":"/gifts/spider-on-web.webp","LIVE Ranking Crown":"/gifts/live-ranking-crown.webp","Hi! Rosie!":"/gifts/hi-rosie.webp","Melody Glasses":"/gifts/melody-glasses.webp","Llama Greetings":"/gifts/llama-greetings.webp","Bat Headwear":"/gifts/bat-headwear.webp","Penguin Snowpal":"/gifts/penguin-snowpal.webp","Go Hamster":"/gifts/go-hamster.webp","Music Mate":"/gifts/music-mate.webp","Judy Pose":"/gifts/judy-pose.webp","Love Call":"/gifts/love-call.webp","Wakey Mallow":"/gifts/wakey-mallow.webp","Sax Groove":"/gifts/sax-groove.webp","Pony Lantern":"/gifts/pony-lantern.webp","Spring Sprout":"/gifts/spring-sprout.webp","Cello Romance":"/gifts/cello-romance.webp","Labor Power":"/gifts/labor-power.webp","Scroll":"/gifts/scroll.webp","Come On!":"/gifts/come-on.webp","Cheering Towel":"/gifts/cheering-towel.webp","Tropical Mask":"/gifts/tropical-mask.webp","Rhythm Crown":"/gifts/rhythm-crown.webp","Brazilian Vibe Cap":"/gifts/brazilian-vibe-cap.webp","Cherry Scoop":"/gifts/cherry-scoop.webp","Swing Cello":"/gifts/swing-cello.webp","Floral Lute":"/gifts/floral-lute.webp","Sing Sushi":"/gifts/sing-sushi.webp","Bell":"/gifts/bell.webp","Disco Top Hat":"/gifts/disco-top-hat.webp","Feather Mask":"/gifts/feather-mask.webp","FEST Energy":"/gifts/fest-energy.webp","Budding Heart":"/gifts/budding-heart.webp","Dreamy Penguin":"/gifts/dreamy-penguin.webp","Piano Bow":"/gifts/piano-bow.webp","Galaxy&#39;s Bestest":"/gifts/galaxy-39-s-bestest.webp","Marked with Love":"/gifts/marked-with-love.webp","Beach Maracas":"/gifts/beach-maracas.webp","Batwing Hat":"/gifts/batwing-hat.webp","Juicy Cap":"/gifts/juicy-cap.webp","Vinyl Flip":"/gifts/vinyl-flip.webp","Backing Monkey":"/gifts/backing-monkey.webp","Become Kitten":"/gifts/become-kitten.webp","Retro Melody":"/gifts/retro-melody.webp","Vintage flight":"/gifts/vintage-flight.webp","Craft Dreamer":"/gifts/craft-dreamer.webp","Mom&#39;s Bonnet":"/gifts/mom-39-s-bonnet.webp","Sparkle Pony":"/gifts/sparkle-pony.webp","Spring Bouquet":"/gifts/spring-bouquet.webp","Gingerbread Man":"/gifts/gingerbread-man.webp","Rocking Shroom":"/gifts/rocking-shroom.webp","Ukulele Player":"/gifts/ukulele-player.webp","Starry Seal":"/gifts/starry-seal.webp","Retro Headset":"/gifts/retro-headset.webp","Djembe Master":"/gifts/djembe-master.webp","Spin Seal":"/gifts/spin-seal.webp","Butterfly Vibe":"/gifts/butterfly-vibe.webp","Electro Vibes":"/gifts/electro-vibes.webp","Chopin in the Rain":"/gifts/chopin-in-the-rain.webp","Munch Monster":"/gifts/munch-monster.webp","Desert Survivals":"/gifts/desert-survivals.webp","Forever Rosa":"/gifts/forever-rosa.webp","Magic Rhythm":"/gifts/magic-rhythm.webp","Lucky Squirrel":"/gifts/lucky-squirrel.webp","Cyber Fist Bump":"/gifts/cyber-fist-bump.webp","Rose Wreath":"/gifts/rose-wreath.webp","Rock Demon":"/gifts/rock-demon.webp","Relaxed Goose":"/gifts/relaxed-goose.webp","Let butterfly dances":"/gifts/let-butterfly-dances.webp","Sage the Smart Bean":"/gifts/sage-the-smart-bean.webp","Jollie the Joy Bean":"/gifts/jollie-the-joy-bean.webp","Rocky the Rock Bean":"/gifts/rocky-the-rock-bean.webp","Sage&#39;s Slash":"/gifts/sage-39-s-slash.webp","Tom&#39;s Hug":"/gifts/tom-39-s-hug.webp","Rosie the Rose Bean":"/gifts/rosie-the-rose-bean.webp","Rosie&#39;s Concert":"/gifts/rosie-39-s-concert.webp","Kitten Kneading":"/gifts/kitten-kneading.webp","Confetti Bear":"/gifts/confetti-bear.webp","Tiger Lift":"/gifts/tiger-lift.webp","You Are Loved":"/gifts/you-are-loved.webp","Alien Buddy":"/gifts/alien-buddy.webp","Shoot the Apple":"/gifts/shoot-the-apple.webp","Santa Owl Surprise":"/gifts/santa-owl-surprise.webp","Singing Sax":"/gifts/singing-sax.webp","Dreamy Hat":"/gifts/dreamy-hat.webp","Vocal Bear":"/gifts/vocal-bear.webp","Health Potion":"/gifts/health-potion.webp","Cactus Shuffle":"/gifts/cactus-shuffle.webp","Panda Snap":"/gifts/panda-snap.webp","Fairy Locket":"/gifts/fairy-locket.webp","Blossom Fairy":"/gifts/blossom-fairy.webp","Wind on Kemenche":"/gifts/wind-on-kemenche.webp","Echo Mom":"/gifts/echo-mom.webp","Melody Headset":"/gifts/melody-headset.webp","Papa Capybara":"/gifts/papa-capybara.webp","Floral Serenade":"/gifts/floral-serenade.webp","Aurora Groove":"/gifts/aurora-groove.webp","DJ Set":"/gifts/dj-set.webp","Beat Wings":"/gifts/beat-wings.webp","Sing in Sync":"/gifts/sing-in-sync.webp","Pull Rod":"/gifts/pull-rod.webp","Dreamy Lamb":"/gifts/dreamy-lamb.webp","Moped":"/gifts/moped.webp","Cornucopia":"/gifts/cornucopia.webp","Jiggly Pudding":"/gifts/jiggly-pudding.webp","Starry Wish":"/gifts/starry-wish.webp","Berry Hood":"/gifts/berry-hood.webp","Cheeky Pup":"/gifts/cheeky-pup.webp","Bounce Speakers":"/gifts/bounce-speakers.webp","Crystal Dreams":"/gifts/crystal-dreams.webp","DJ Wave":"/gifts/dj-wave.webp","Punch Cuddle":"/gifts/punch-cuddle.webp","Wishing Cake":"/gifts/wishing-cake.webp","Mic Champ":"/gifts/mic-champ.webp","Reindeer Milk":"/gifts/reindeer-milk.webp","Super Dad":"/gifts/super-dad.webp","Glorious Chef":"/gifts/glorious-chef.webp","Rock Idol":"/gifts/rock-idol.webp","Heartbeat Keys":"/gifts/heartbeat-keys.webp","Magic Accordion":"/gifts/magic-accordion.webp","Neon Rockstar":"/gifts/neon-rockstar.webp","Rock Cats":"/gifts/rock-cats.webp","Pop Parrot":"/gifts/pop-parrot.webp","The Mrazhemian":"/gifts/the-mrazhemian.webp","Moon Serenade":"/gifts/moon-serenade.webp","Music Aerosol":"/gifts/music-aerosol.webp","Encore Clap":"/gifts/encore-clap.webp","Starry Sax":"/gifts/starry-sax.webp","Phin Bloom":"/gifts/phin-bloom.webp","Beating Heart":"/gifts/beating-heart.webp","Siren&#39;s Echo":"/gifts/siren-39-s-echo.webp","Pirate&#39;s Treasure":"/gifts/pirate-39-s-treasure.webp","Batting Cutie":"/gifts/batting-cutie.webp","Electronic Love Song":"/gifts/electronic-love-song.webp","Xmas Tree Hat":"/gifts/xmas-tree-hat.webp","Candy Loot":"/gifts/candy-loot.webp","Clown Boogie":"/gifts/clown-boogie.webp","Space Love":"/gifts/space-love.webp","Captured Vocals":"/gifts/captured-vocals.webp","Rock and Roll":"/gifts/rock-and-roll.webp","Lightning Look":"/gifts/lightning-look.webp","Hat of Joy":"/gifts/hat-of-joy.webp","Powerful Mind":"/gifts/powerful-mind.webp","Music Conductor":"/gifts/music-conductor.webp","Cyber Strings":"/gifts/cyber-strings.webp","Meowsic Trumpet":"/gifts/meowsic-trumpet.webp","Halloween Fun Hat":"/gifts/halloween-fun-hat.webp","Celebration Hat":"/gifts/celebration-hat.webp","Paw Call":"/gifts/paw-call.webp","Pink Cowboy":"/gifts/pink-cowboy.webp","Clover Hat":"/gifts/clover-hat.webp","City Pop":"/gifts/city-pop.webp","Sloth Peek":"/gifts/sloth-peek.webp","Superwoman":"/gifts/superwoman.webp","Cupid Koala":"/gifts/cupid-koala.webp","Office Penguin":"/gifts/office-penguin.webp","Glow Chant":"/gifts/glow-chant.webp","Coral":"/gifts/coral.webp","Diva Feathers":"/gifts/diva-feathers.webp","Rose Soundwave":"/gifts/rose-soundwave.webp","Groove Straw":"/gifts/groove-straw.webp","Im Just a Hamster":"/gifts/im-just-a-hamster.webp","Steady on the Beam":"/gifts/steady-on-the-beam.webp","XXXL Flowers":"/gifts/xxxl-flowers.webp","Island Uke":"/gifts/island-uke.webp","Hands Up":"/gifts/hands-up.webp","Autumn Leaves":"/gifts/autumn-leaves.webp","Cowboy Groove":"/gifts/cowboy-groove.webp","Eye on the Ball":"/gifts/eye-on-the-ball.webp","Fuzzy Drum":"/gifts/fuzzy-drum.webp","Key Master":"/gifts/key-master.webp","Do Not Blow":"/gifts/do-not-blow.webp","Mermaid":"/gifts/mermaid.webp","Spark Ring Earth":"/gifts/spark-ring-earth.webp","You’re Amazing":"/gifts/you-re-amazing.webp","Money Gun":"/gifts/money-gun.webp","Chubby Hamster":"/gifts/chubby-hamster.webp","HeartBeats":"/gifts/heartbeats.webp","Shell of a Warrior":"/gifts/shell-of-a-warrior.webp","VR Goggles":"/gifts/vr-goggles.webp","Manifesting":"/gifts/manifesting.webp","Star Map Polaris":"/gifts/star-map-polaris.webp","Prince":"/gifts/prince.webp","Tricycle":"/gifts/tricycle.webp","Racing Helmet":"/gifts/racing-helmet.webp","Dragon Crown":"/gifts/dragon-crown.webp","DJ Glasses":"/gifts/dj-glasses.webp","Cozy Xmas Set":"/gifts/cozy-xmas-set.webp","Bunny Crown":"/gifts/bunny-crown.webp","Heart Guitar":"/gifts/heart-guitar.webp","Prairie Tom":"/gifts/prairie-tom.webp","Roses":"/gifts/roses.webp","Mystery Box":"/gifts/mystery-box.webp","Magic Prop":"/gifts/magic-prop.webp","Prairie Diny":"/gifts/prairie-diny.webp","Prairie Blitzy":"/gifts/prairie-blitzy.webp","Jungle Tom":"/gifts/jungle-tom.webp","Jungle Cooper":"/gifts/jungle-cooper.webp","Roo Mother":"/gifts/roo-mother.webp","Jungle Diny":"/gifts/jungle-diny.webp","Prairie Cooper":"/gifts/prairie-cooper.webp","Jungle Blitzy":"/gifts/jungle-blitzy.webp","Starry Fluff":"/gifts/starry-fluff.webp","Sound Spell":"/gifts/sound-spell.webp","Lost in Your Music":"/gifts/lost-in-your-music.webp","Out Pops Jollie!":"/gifts/out-pops-jollie.webp","Drum Genius":"/gifts/drum-genius.webp","Cosmic DJ":"/gifts/cosmic-dj.webp","Match Master":"/gifts/match-master.webp","Drum Pop":"/gifts/drum-pop.webp","Honey Strummer":"/gifts/honey-strummer.webp","Twinkle Says Hi!":"/gifts/twinkle-says-hi.webp","Hive Escape":"/gifts/hive-escape.webp","Gem Gun":"/gifts/gem-gun.webp","Iron Anchor":"/gifts/iron-anchor.webp","Corgi Lifeguard":"/gifts/corgi-lifeguard.webp","Bubbly Kiss":"/gifts/bubbly-kiss.webp","Monster Box!":"/gifts/monster-box.webp","Azure Armor":"/gifts/azure-armor.webp","Drum Hamster":"/gifts/drum-hamster.webp","Rookie King":"/gifts/rookie-king.webp","Join Butterflies":"/gifts/join-butterflies.webp","Soccer Holo":"/gifts/soccer-holo.webp","Sakura Flute":"/gifts/sakura-flute.webp","Sakura-style DJ":"/gifts/sakura-style-dj.webp","Fruit Box":"/gifts/fruit-box.webp","Purrfect Pitch":"/gifts/purrfect-pitch.webp","Seahorse Pop":"/gifts/seahorse-pop.webp","The Van Cat":"/gifts/the-van-cat.webp","Colorful Wings":"/gifts/colorful-wings.webp","Curry Table":"/gifts/curry-table.webp","Sax Appeal":"/gifts/sax-appeal.webp","Cafe Racer":"/gifts/cafe-racer.webp","Swan":"/gifts/swan.webp","Which Bro?":"/gifts/which-bro.webp","unity ballon":"/gifts/unity-ballon.webp","Train":"/gifts/train.webp","Funky Hatter":"/gifts/funky-hatter.webp","Kindom of Night":"/gifts/kindom-of-night.webp","Sakura Crown":"/gifts/sakura-crown.webp","Stage Wiggle":"/gifts/stage-wiggle.webp","Epic Pianist":"/gifts/epic-pianist.webp","Box of destiny":"/gifts/box-of-destiny.webp","Travel with You":"/gifts/travel-with-you.webp","Puyo Shuffle!":"/gifts/puyo-shuffle.webp","Iron Rod":"/gifts/iron-rod.webp","Giraffe":"/gifts/giraffe.webp","Gerry the Giraffe":"/gifts/gerry-the-giraffe.webp","Trending Figure":"/gifts/trending-figure.webp","Grand show":"/gifts/grand-show.webp","Lucky Airdrop Box":"/gifts/lucky-airdrop-box.webp","Blooming Ribbons":"/gifts/blooming-ribbons.webp","Fairy Wings":"/gifts/fairy-wings.webp","Gorgeous Galaxy":"/gifts/gorgeous-galaxy.webp","Galaxy":"/gifts/galaxy.webp","Silver Sports Car":"/gifts/silver-sports-car.webp","Watermelon Love":"/gifts/watermelon-love.webp","Firepit Diny":"/gifts/firepit-diny.webp","Flamingo Groove":"/gifts/flamingo-groove.webp","Desert Diny":"/gifts/desert-diny.webp","Desert Blitzy":"/gifts/desert-blitzy.webp","Firepit Tom":"/gifts/firepit-tom.webp","Desert Cooper":"/gifts/desert-cooper.webp","Desert Tom":"/gifts/desert-tom.webp","Tundra Diny":"/gifts/tundra-diny.webp","Firepit Cooper":"/gifts/firepit-cooper.webp","Firepit Blitzy":"/gifts/firepit-blitzy.webp","Tundra Tom":"/gifts/tundra-tom.webp","Joy Floats":"/gifts/joy-floats.webp","Shiny Air Balloon":"/gifts/shiny-air-balloon.webp","Magic Potion":"/gifts/magic-potion.webp","Tundra Cooper":"/gifts/tundra-cooper.webp","Tundra Blitzy":"/gifts/tundra-blitzy.webp","A Garden Yonder":"/gifts/a-garden-yonder.webp","Sparkle Dance":"/gifts/sparkle-dance.webp","Candy Puffs":"/gifts/candy-puffs.webp","Diamond Tree":"/gifts/diamond-tree.webp","Umbrella of Love":"/gifts/umbrella-of-love.webp","Arcade Game":"/gifts/arcade-game.webp","Halloween Drink":"/gifts/halloween-drink.webp","Bunny DJ":"/gifts/bunny-dj.webp","Fireworks":"/gifts/fireworks.webp","Pumpkin Carriage":"/gifts/pumpkin-carriage.webp","Level Ship":"/gifts/level-ship.webp","Anybody Home?":"/gifts/anybody-home.webp","Viking Hammer":"/gifts/viking-hammer.webp","Lover’s Lock":"/gifts/lover-s-lock.webp","Chasing the Dream":"/gifts/chasing-the-dream.webp","Autumn Picnic":"/gifts/autumn-picnic.webp","Vibrant Stage":"/gifts/vibrant-stage.webp","Party Laser":"/gifts/party-laser.webp","Greeting Card":"/gifts/greeting-card.webp","Cherry Blossoms":"/gifts/cherry-blossoms.webp","Wild Mic":"/gifts/wild-mic.webp","Astrobear":"/gifts/astrobear.webp","Racing Debut":"/gifts/racing-debut.webp","Future Encounter":"/gifts/future-encounter.webp","Under Control":"/gifts/under-control.webp","You&#39;re So Fly":"/gifts/you-39-re-so-fly.webp","Ignition Check":"/gifts/ignition-check.webp","FEST Dancer":"/gifts/fest-dancer.webp","Here We Go":"/gifts/here-we-go.webp","Shooting Stars":"/gifts/shooting-stars.webp","Penlight":"/gifts/penlight.webp","Hug It Better":"/gifts/hug-it-better.webp","FEST Musician":"/gifts/fest-musician.webp","Blooming Heart":"/gifts/blooming-heart.webp","Love Drop":"/gifts/love-drop.webp","Getting Ready":"/gifts/getting-ready.webp","Star of Red Carpet":"/gifts/star-of-red-carpet.webp","Onsen Capybara":"/gifts/onsen-capybara.webp","Mystery Firework":"/gifts/mystery-firework.webp","Cooper Flies Home":"/gifts/cooper-flies-home.webp","Jeepney":"/gifts/jeepney.webp","Fox Legend":"/gifts/fox-legend.webp","Rose Busker":"/gifts/rose-busker.webp","Blow Rosie Kisses":"/gifts/blow-rosie-kisses.webp","Crystal Crown":"/gifts/crystal-crown.webp","Stage Dive":"/gifts/stage-dive.webp","Sky Drift":"/gifts/sky-drift.webp","Whale Diving":"/gifts/whale-diving.webp","Christmas Carousel":"/gifts/christmas-carousel.webp","Maple Fireworks":"/gifts/maple-fireworks.webp","Jollie&#39;s Heartland":"/gifts/jollie-39-s-heartland.webp","STARS Honor":"/gifts/stars-honor.webp","Stargazing":"/gifts/stargazing.webp","Wave Lights":"/gifts/wave-lights.webp","By the Glaziers":"/gifts/by-the-glaziers.webp","Rocky&#39;s Punch":"/gifts/rocky-39-s-punch.webp","Spooky Rock":"/gifts/spooky-rock.webp","Sage&#39;s Coinbot":"/gifts/sage-39-s-coinbot.webp","Chopper Bike":"/gifts/chopper-bike.webp","Pool DJ":"/gifts/pool-dj.webp","Samfaring Tom":"/gifts/samfaring-tom.webp","Wanted a Treat?":"/gifts/wanted-a-treat.webp","Crownfish":"/gifts/crownfish.webp","Animal Band":"/gifts/animal-band.webp","Tom Thunderfoot":"/gifts/tom-thunderfoot.webp","Celebration Tape":"/gifts/celebration-tape.webp","Rhythmic Bear":"/gifts/rhythmic-bear.webp","Beacon":"/gifts/beacon.webp","Motorcycle":"/gifts/motorcycle.webp","Match Maniac":"/gifts/match-maniac.webp","Party Bus":"/gifts/party-bus.webp","Ray Serenade":"/gifts/ray-serenade.webp","Legends Scroll":"/gifts/legends-scroll.webp","Rosie on Stage":"/gifts/rosie-on-stage.webp","Potluck":"/gifts/potluck.webp","Sea Diny":"/gifts/sea-diny.webp","FEST Showtime!":"/gifts/fest-showtime.webp","Summoning Horn":"/gifts/summoning-horn.webp","Meteor Shower":"/gifts/meteor-shower.webp","Rotary Backpack":"/gifts/rotary-backpack.webp","Car Drifting":"/gifts/car-drifting.webp","Level-up Spotlight":"/gifts/level-up-spotlight.webp","Hip-Hop Hen":"/gifts/hip-hop-hen.webp","Sea Tom":"/gifts/sea-tom.webp","Halloween Idol":"/gifts/halloween-idol.webp","Sea Cooper":"/gifts/sea-cooper.webp","Sea Blitzy":"/gifts/sea-blitzy.webp","Dream Big":"/gifts/dream-big.webp","Look Up":"/gifts/look-up.webp","Spark Stage Earth":"/gifts/spark-stage-earth.webp","Snowball game":"/gifts/snowball-game.webp","Private Jet":"/gifts/private-jet.webp","Shine Bright":"/gifts/shine-bright.webp","Pride Superstar":"/gifts/pride-superstar.webp","Magic World":"/gifts/magic-world.webp","Your Concert":"/gifts/your-concert.webp","Compact EV":"/gifts/compact-ev.webp","LIVE Ranking Party":"/gifts/live-ranking-party.webp","Leon the Kitten":"/gifts/leon-the-kitten.webp","Sugar Whiskers":"/gifts/sugar-whiskers.webp","The Trial of Sea":"/gifts/the-trial-of-sea.webp","ChairSwing":"/gifts/chairswing.webp","Guardian&#39;s Pledge":"/gifts/guardian-39-s-pledge.webp","Signature Jet":"/gifts/signature-jet.webp","Sports Car":"/gifts/sports-car.webp","Fiery Dragon":"/gifts/fiery-dragon.webp","Diamond Gun":"/gifts/diamond-gun.webp","Arcane Card":"/gifts/arcane-card.webp","Community Power":"/gifts/community-power.webp","Sage’s Venture":"/gifts/sage-s-venture.webp","Desert Wolf":"/gifts/desert-wolf.webp","Unicorn Fantasy":"/gifts/unicorn-fantasy.webp","Squitchy Morph":"/gifts/squitchy-morph.webp","Seaside Romance":"/gifts/seaside-romance.webp","Mystic Rod":"/gifts/mystic-rod.webp","Crowd Cheering":"/gifts/crowd-cheering.webp","Creator Travels":"/gifts/creator-travels.webp","Creator Dazzles":"/gifts/creator-dazzles.webp","Leon&#39;s Sigil Cape":"/gifts/leon-39-s-sigil-cape.webp","Creator Survives":"/gifts/creator-survives.webp","Creator Picnics":"/gifts/creator-picnics.webp","Flying Jets":"/gifts/flying-jets.webp","Fluffy Buddies":"/gifts/fluffy-buddies.webp","My Dream Stage":"/gifts/my-dream-stage.webp","Cub on Clouds":"/gifts/cub-on-clouds.webp","Creator Adores":"/gifts/creator-adores.webp","Wolf":"/gifts/wolf.webp","Creator Serenades":"/gifts/creator-serenades.webp","Valiant Odyssey":"/gifts/valiant-odyssey.webp","Bolt&#39;s Lightning":"/gifts/bolt-39-s-lightning.webp","Devoted Heart":"/gifts/devoted-heart.webp","Strike a Pose":"/gifts/strike-a-pose.webp","Strong Finish":"/gifts/strong-finish.webp","Sam in New City":"/gifts/sam-in-new-city.webp","Night of Yokai":"/gifts/night-of-yokai.webp","Lovely to Have You":"/gifts/lovely-to-have-you.webp","Future City":"/gifts/future-city.webp","Work Hard Play Harder":"/gifts/work-hard-play-harder.webp","Rust Reforged":"/gifts/rust-reforged.webp","Celebration Time":"/gifts/celebration-time.webp","Lili the Leopard":"/gifts/lili-the-leopard.webp","Last Riff Roar":"/gifts/last-riff-roar.webp","Majestic Hearts":"/gifts/majestic-hearts.webp","Happy Party":"/gifts/happy-party.webp","TikTok Red Carpet":"/gifts/tiktok-red-carpet.webp","Rally Car":"/gifts/rally-car.webp","Summer Fuji Mountain":"/gifts/summer-fuji-mountain.webp","Bird of Paradise":"/gifts/bird-of-paradise.webp","FEST World":"/gifts/fest-world.webp","Leon and Lili":"/gifts/leon-and-lili.webp","Stormwave Armor":"/gifts/stormwave-armor.webp","Star Throne":"/gifts/star-throne.webp","Jack-o&#39; Morph":"/gifts/jack-o-39-morph.webp","You Are Wanted!":"/gifts/you-are-wanted.webp","Sunset Speedway":"/gifts/sunset-speedway.webp","Crystal Rod":"/gifts/crystal-rod.webp","Fangster Morph":"/gifts/fangster-morph.webp","Falcon":"/gifts/falcon.webp","Interstellar":"/gifts/interstellar.webp","Henry":"/gifts/henry.webp","Blazing Impact":"/gifts/blazing-impact.webp","Glider":"/gifts/glider.webp","Glampire Morph":"/gifts/glampire-morph.webp","Monster Truck":"/gifts/monster-truck.webp","Legend Rider":"/gifts/legend-rider.webp","95 Fireworks":"/gifts/95-fireworks.webp","Level-up Spectacle":"/gifts/level-up-spectacle.webp","Breakthrough Superstar":"/gifts/breakthrough-superstar.webp","Hot Rods":"/gifts/hot-rods.webp","Daylight Debut":"/gifts/daylight-debut.webp","Iron Resolve":"/gifts/iron-resolve.webp","Crystal Heart":"/gifts/crystal-heart.webp","Firelight Kingdom":"/gifts/firelight-kingdom.webp","Riyadh":"/gifts/riyadh.webp","Snowmoon Parasol":"/gifts/snowmoon-parasol.webp","Proof of the King":"/gifts/proof-of-the-king.webp","Trident of Life":"/gifts/trident-of-life.webp","DJ Peak":"/gifts/dj-peak.webp","A Fun House":"/gifts/a-fun-house.webp","Gobble Grab":"/gifts/gobble-grab.webp","Legendary Aegis":"/gifts/legendary-aegis.webp","Black Wolf":"/gifts/black-wolf.webp","Corgi&#39;s Happy Chuseok":"/gifts/corgi-39-s-happy-chuseok.webp","Leopard":"/gifts/leopard.webp","Arabian Cheetah":"/gifts/arabian-cheetah.webp","Vintage Car":"/gifts/vintage-car.webp","Gaming Console":"/gifts/gaming-console.webp","Rollercoaster":"/gifts/rollercoaster.webp","Philippine Eagle":"/gifts/philippine-eagle.webp","White Tiger":"/gifts/white-tiger.webp","Party On&amp;On":"/gifts/party-on-amp-on.webp","Stadium":"/gifts/stadium.webp","Future Journey":"/gifts/future-journey.webp","Rosa Nebula":"/gifts/rosa-nebula.webp","Jet Car":"/gifts/jet-car.webp","Rust vs World":"/gifts/rust-vs-world.webp","Gyeongbokgung":"/gifts/gyeongbokgung.webp","Shell Castle":"/gifts/shell-castle.webp","Fly Love":"/gifts/fly-love.webp","Amusement Park":"/gifts/amusement-park.webp","Castle Fantasy":"/gifts/castle-fantasy.webp","Super Car":"/gifts/super-car.webp","Siren&#39;s Aria":"/gifts/siren-39-s-aria.webp","TikTok Shuttle":"/gifts/tiktok-shuttle.webp","Villainy Slain":"/gifts/villainy-slain.webp","Pop Out":"/gifts/pop-out.webp","Rookie Tiger":"/gifts/rookie-tiger.webp","Infinite Heart":"/gifts/infinite-heart.webp","Premium Shuttle":"/gifts/premium-shuttle.webp","Legacy in Bloom":"/gifts/legacy-in-bloom.webp","Rin the Snowborn":"/gifts/rin-the-snowborn.webp","Mother&#39;s Call":"/gifts/mother-39-s-call.webp","LIVE Legends":"/gifts/live-legends.webp","Dragon Flame":"/gifts/dragon-flame.webp","Lion":"/gifts/lion.webp","Adam’s Dream":"/gifts/adam-s-dream.webp","Phoenix":"/gifts/phoenix.webp","Winter King":"/gifts/winter-king.webp","Leon and Lion":"/gifts/leon-and-lion.webp","Majestic Genesis":"/gifts/majestic-genesis.webp","Sam the Whale":"/gifts/sam-the-whale.webp","Zeus":"/gifts/zeus.webp","TikTok Stars":"/gifts/tiktok-stars.webp","TikTok Universe+":"/gifts/tiktok-universe.webp","Community Legends":"/gifts/community-legends.webp","Magic Rod":"/gifts/magic-rod.webp","Thunder Falcon":"/gifts/thunder-falcon.webp","TikTok Wonderland":"/gifts/tiktok-wonderland.webp","Pegasus":"/gifts/pegasus.webp","Yuki&#39;s Vigilance":"/gifts/yuki-39-s-vigilance.webp","Scion of the Sea":"/gifts/scion-of-the-sea.webp","Fire Phoenix":"/gifts/fire-phoenix.webp","The Fair King":"/gifts/the-fair-king.webp","TikTok Universe":"/gifts/tiktok-universe.webp"};
const GIFT_EMOJI = {
  "Rose": "🌹", "TikTok": "🎵", "Finger Heart": "🫰", "Panda": "🐼", "Rosa": "🌷",
  "Gold Boxing Gloves": "🥊", "Friendship Necklace": "📿", "Perfume": "🌸", "Doughnut": "🍩",
  "Capybara": "🦫", "Paper Crane": "🕊️", "Confetti": "🎊", "Hand Heart": "🫶", "Money Gun": "💸",
  "Galaxy": "🌌", "Mermaid": "🧜‍♀️", "Leon the Kitten": "🐱", "Airplane": "✈️", "Planet": "🪐",
  "Diamond Flight": "💎", "Lion": "🦁", "TikTok Universe": "🌟",
};

// Entity id -> emoji thumbnail (small "image" of what will spawn). Fallback 👾.
const ENTITY_EMOJI = {
  zombie: "🧟", creeper: "💥", skeleton: "💀", spider: "🕷️", enderman: "🟣", witch: "🧙‍♀️",
  blaze: "🔥", ghast: "👻", wither: "💀", ender_dragon: "🐉", slime: "🟢", magma_cube: "🟥",
  phantom: "🦇", piglin: "🐷", piglin_brute: "🐗", hoglin: "🐗", zoglin: "🐗", zombified_piglin: "🐷",
  drowned: "🧟", husk: "🧟", stray: "💀", wither_skeleton: "💀", bogged: "💀", breeze: "🌬️",
  vex: "👻", vindicator: "⚔️", ravager: "🐂", pillager: "🏹", evoker: "🧙", illusioner: "🧙",
  shulker: "🟪", guardian: "🐟", elder_guardian: "🐟", warden: "👹", creaking: "🌲",
  "zombie_villager": "🧟", "zombie_pigman": "🐷",
  cow: "🐄", pig: "🐷", sheep: "🐑", chicken: "🐔", rabbit: "🐰", horse: "🐴", wolf: "🐺",
  cat: "🐱", ocelot: "🐱", fox: "🦊", panda: "🐼", turtle: "🐢", frog: "🐸", axolotl: "🦎",
  allay: "🧚", villager: "👨‍🌾", iron_golem: "🤖", snow_golem: "⛄", copper_golem: "🤖",
  bee: "🐝", bat: "🦇", parrot: "🦜", camel: "🐪", goat: "🐐", llama: "🦙", trader_llama: "🦙",
  dolphin: "🐬", squid: "🦑", glow_squid: "✨", cod: "🐟", salmon: "🐟", tadpole: "🐸",
  sniffer: "🐽", happy_ghast: "👻", armadillo: "🦔",
  tnt: "💣", arrow: "➡️", fireball: "🔥", lightning_bolt: "⚡", snow_golem: "⛄",
};

const numberFormat = new Intl.NumberFormat();
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(message, bad = false) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.toggle("bad", bad);
  node.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.add("hidden"), 2600);
}

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}

/* --------------------------------------------------------------- rendering */

function renderStats() {
  const totals = state.totals;
  const items = [
    ["Coins", totals.coins, true],
    ["Gifts", totals.gifts],
    ["Likes", totals.likes],
    ["Comments", totals.comments],
    ["Followers", totals.follows],
    ["Viewers", totals.viewers],
  ];

  const container = $("#stats");
  container.replaceChildren(
    ...items.map(([label, value, hot]) => {
      const card = el("div", hot ? "stat hot" : "stat");
      card.append(el("b", null, numberFormat.format(value)), el("span", null, label));
      return card;
    }),
  );
}

const KIND_ICON = {
  gift: "🎁",
  comment: "💬",
  like: "❤️",
  follow: "➕",
  share: "↗",
  subscribe: "⭐",
  member: "👤",
  viewers: "👀",
};

function describe(event) {
  switch (event.kind) {
    case "gift":
      return `${event.gift} ×${event.count} · ${event.coins} coins`;
    case "comment":
      return event.comment;
    case "like":
      return `${event.count} likes`;
    case "viewers":
      return `${event.count} watching`;
    default:
      return "";
  }
}

function renderFeed() {
  const list = $("#feed");
  if (state.feed.length === 0) {
    list.replaceChildren(el("li", "empty", "Waiting for events…"));
    return;
  }

  list.replaceChildren(
    ...state.feed.map((event) => {
      const row = el("li", event.kind);
      row.append(
        el("span", "kind", `${KIND_ICON[event.kind] ?? "•"} ${event.kind}`),
        (() => {
          const cell = el("span");
          cell.append(el("span", "who", event.user), el("span", "what", ` ${describe(event)}`));
          return cell;
        })(),
        el("span", "when", timeFormat.format(new Date(event.ts))),
      );
      return row;
    }),
  );
}

function renderRanks(selector, rows, key, suffix) {
  const list = $(selector);
  if (rows.length === 0) {
    list.replaceChildren(el("li", "empty", "Nothing yet"));
    return;
  }
  list.replaceChildren(
    ...rows.map((row) => {
      const item = el("li", null, row.user);
      item.append(el("span", "score", `${numberFormat.format(row[key])} ${suffix}`));
      return item;
    }),
  );
}

const ACTION_LABEL = {
  alert: ["alert", "alert"],
  tts: ["tts", "tts"],
  rcon: ["rcon", "rcon"],
  webhook: ["webhook", "webhook"],
};

function ruleSummary(rule) {
  const match = rule.match ?? {};
  const parts = [];
  if (match.giftName) parts.push(`gift = ${match.giftName}`);
  if (typeof match.minCoins === "number") parts.push(`coins ≥ ${match.minCoins}`);
  if (typeof match.minCount === "number") parts.push(`count ≥ ${match.minCount}`);
  if (match.keyword) parts.push(`comment contains “${match.keyword}”`);
  return parts.join(" · ") || "any payload";
}

function testPayloadFor(rule) {
  const match = rule.match ?? {};
  const base = { user: "testviewer", gift: match.giftName || "Rose", count: 1, coins: match.minCoins || 1 };
  if (rule.on === "gift" || rule.on === "any") return { ...base, kind: "gift" };
  if (rule.on === "comment") return { ...base, kind: "comment", comment: match.keyword || "hello" };
  return { ...base, kind: rule.on };
}

function getGiftCmds() {
  return giftCmdDraft ?? (state?.config?.giftCommands ?? []);
}

/* Entity ids that have a bundled Minecraft mob image in /entities/. */
const ENTITY_HAS_IMAGE = new Set([
  "allay",
  "area_effect_cloud",
  "armadillo",
  "armor_stand",
  "arrow",
  "axolotl",
  "bat",
  "blaze",
  "bogged",
  "breeze",
  "camel",
  "cat",
  "cave_spider",
  "chest_minecart",
  "chicken",
  "cod",
  "command_block_minecart",
  "copper_golem",
  "cow",
  "creaking",
  "creeper",
  "dolphin",
  "donkey",
  "dragon_fireball",
  "drowned",
  "egg",
  "elder_guardian",
  "ender_dragon",
  "ender_pearl",
  "enderman",
  "endermite",
  "evocation_illager",
  "eye_of_ender_signal",
  "fireball",
  "fireworks_rocket",
  "fishing_hook",
  "fox",
  "frog",
  "ghast",
  "glow_squid",
  "guardian",
  "happy_ghast",
  "hoglin",
  "hopper_minecart",
  "horse",
  "husk",
  "ice_ball",
  "iron_golem",
  "lightning_bolt",
  "lingering_potion",
  "llama",
  "llama_spit",
  "magma_cube",
  "minecart",
  "mooshroom",
  "mule",
  "nautilus",
  "ocelot",
  "ominous_item_spawner",
  "panda",
  "parrot",
  "phantom",
  "pig",
  "piglin",
  "piglin_brute",
  "pillager",
  "polar_bear",
  "pufferfish",
  "rabbit",
  "ravager",
  "salmon",
  "sheep",
  "shulker",
  "shulker_bullet",
  "silverfish",
  "skeleton",
  "skeleton_horse",
  "slime",
  "small_fireball",
  "sniffer",
  "snow_golem",
  "snowball",
  "spider",
  "splash_potion",
  "squid",
  "stray",
  "strider",
  "tadpole",
  "thrown_trident",
  "tnt",
  "tnt_minecart",
  "trader_llama",
  "tropicalfish",
  "turtle",
  "vex",
  "villager",
  "vindicator",
  "wandering_trader",
  "warden",
  "wind_charge_projectile",
  "witch",
  "wither",
  "wither_skeleton",
  "wither_skull",
  "wither_skull_dangerous",
  "wolf",
  "zoglin",
  "zombie",
  "zombie_horse",
  "zombie_nautilus",
  "zombie_pigman",
  "zombie_villager"
]);

function giftThumb(gift) {
  const wrap = el("span", "gc-thumb");
  const src = GIFT_IMAGE[gift];
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = gift;
    img.loading = "lazy";
    wrap.appendChild(img);
  } else {
    wrap.classList.add("emoji");
    wrap.textContent = GIFT_EMOJI[gift] || "🎁";
  }
  return wrap;
}

function spawnPreview(command) {
  const cmd = String(command || "");
  let emoji;
  let name;
  if (cmd.includes("{random_threateningly}")) {
    emoji = "🎲"; name = "random mod mob";
  } else if (cmd.includes("{random_monster}")) {
    emoji = "🎲"; name = "random monster";
  } else if (/\/give\b/.test(cmd)) {
    emoji = "🎁";
    const m = cmd.match(/minecraft:([a-z_]+)/);
    name = m ? m[1].replace(/_/g, " ") : "give item";
  } else {
    const m = cmd.match(/(?:^|[\s/])summon\s+(\S+)/);
    if (!m) {
      emoji = "—"; name = "no spawn";
    } else {
      const raw = m[1];
      const key = raw.replace(/^.*:/, "");
      emoji = ENTITY_EMOJI[key] || ENTITY_EMOJI[raw] || (raw.includes("threateningly") ? "👹" : "👾");
      name = key;
    }
  }
  const box = el("div", "gc-spawn");
  const key = name.replace(/^.*:/, "");
  if (name !== "random monster" && name !== "random mod mob" && name !== "no spawn" && ENTITY_HAS_IMAGE.has(key)) {
    const img = document.createElement("img");
    img.src = `/entities/${key}.png`;
    img.alt = name;
    img.loading = "lazy";
    img.className = "gc-spawn-img";
    box.append(img);
  } else {
    const icon = el("span", "gc-spawn-icon", emoji);
    box.append(icon);
  }
  const label = el("small", null, name);
  box.append(label);
  box.title = `Spawns: ${name}`;
  return box;
}

function renderGiftCommands() {
  const container = $("#giftCmds");
  const rows = getGiftCmds();
  if (rows.length === 0) {
    container.replaceChildren(el("p", "hint", "No gift events yet. Click + Add to create one."));
    return;
  }
  container.replaceChildren(
    ...rows.map((gc, i) => {
      const card = el("div", "rule");
      const head = el("header");
      const title = el("div", "gc-title");
      title.append(giftThumb(gc.gift));
      const giftLabel = el("strong", null, gc.gift === "*" || !gc.gift ? "Any gift" : gc.gift);
      title.append(giftLabel);
      const buttons = el("div", "row");
      const testBtn = el("button", "ghost small", "Test");
      const editBtn = el("button", "ghost small", "Edit");
      const removeBtn = el("button", "ghost small", "×");
      buttons.append(testBtn, editBtn, removeBtn);
      head.append(title, buttons);

      const cmd = el("p", null, gc.command || "(no command)");
      cmd.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, monospace";
      const metaParts = [`player: ${gc.player || state?.config?.minecraft?.player || "@p"}`, `count: ${gc.count || "gift count"}`];
      if (gc.label) metaParts.push(`overlay: ${gc.label}`);
      const meta = el("p", "hint", metaParts.join(" · "));
      const foot = el("div", "gc-foot");
      const spawn = spawnPreview(gc.command);
      foot.append(meta, spawn);

      testBtn.addEventListener("click", async () => {
        testBtn.disabled = true;
        const old = testBtn.textContent;
        testBtn.textContent = "…";
        try {
          const result = await api("/api/rcon", { command: gc.command });
          toast(result.output ? `OK: ${result.output.slice(0, 70)}` : "Command sent");
        } catch (error) {
          toast(error.message, true);
        } finally {
          testBtn.disabled = false;
          testBtn.textContent = old;
        }
      });

      editBtn.addEventListener("click", () => openGiftCmdDialog(i));
      removeBtn.addEventListener("click", () => {
        const arr = [...getGiftCmds()];
        arr.splice(i, 1);
        giftCmdDraft = arr;
        $("#saveGiftCmdsBtn").classList.remove("hidden");
        renderGiftCommands();
      });

      card.append(head, cmd, foot);
      return card;
    }),
  );
}

/* ------------------------------------------------------- gift event modal */

let gcdEditIndex = null;

function populateEntitySelect(select, includeThreat) {
  select.replaceChildren();
  const ph = document.createElement("option");
  ph.value = "";
  ph.textContent = "— pick entity (optional) —";
  select.appendChild(ph);
  for (const group of ENTITY_GROUPS) {
    if (group.optional && !includeThreat) continue;
    const og = document.createElement("optgroup");
    og.label = group.label;
    for (const ent of group.items) {
      const opt = document.createElement("option");
      opt.value = ent;
      if (ent === "__random_monster__") opt.textContent = "🎲 Random monster";
      else if (ent === "__random_threateningly__") opt.textContent = "🎲 Random Threateningly mob (this mod only)";
      else {
        const key = ent.replace(/^.*:/, "");
        const e = ENTITY_EMOJI[key] || ENTITY_EMOJI[ent] || (ent.includes("threateningly") ? "👹" : "👾");
        opt.textContent = `${e} ${ent}`;
      }
      og.appendChild(opt);
    }
    select.appendChild(og);
  }
  // Give-item presets (shown first so they are easy to find).
  const ogGive = document.createElement("optgroup");
  ogGive.label = "🎁 Give items";
  for (const g of GIVE_ITEMS) {
    const opt = document.createElement("option");
    opt.value = g.token;
    opt.textContent = `${g.emoji} ${g.label}`;
    ogGive.appendChild(opt);
  }
  select.insertBefore(ogGive, select.children[1] || null);
}

function openGiftCmdDialog(index = null) {
  gcdEditIndex = index;
  const dialog = $("#giftCmdDialog");
  const giftSelect = $("#gcdGift");
  const giftCustom = $("#gcdGiftCustom");
  const entitySelect = $("#gcdEntity");
  const playerInput = $("#gcdPlayer");
  const countInput = $("#gcdCount");
  const cmdInput = $("#gcdCommand");
  const labelInput = $("#gcdLabel");

  // Populate gift options once.
  if (giftSelect.options.length === 0) {
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = "— pick gift —";
    giftSelect.appendChild(ph);
    for (const g of GIFT_NAMES) {
      const opt = document.createElement("option");
      opt.value = g;
      opt.textContent = `${GIFT_EMOJI[g] || "🎁"} ${g}`;
      giftSelect.appendChild(opt);
    }
    const any = document.createElement("option");
    any.value = "*";
    any.textContent = "* (any gift)";
    giftSelect.appendChild(any);
  }
  const existing = index != null ? getGiftCmds()[index] : { gift: "", command: "" };
  const knownGift = GIFT_NAMES.includes(existing.gift) || existing.gift === "*";
  giftSelect.value = knownGift ? existing.gift : "";
  giftCustom.value = knownGift ? "" : existing.gift || "";

  const cmd = existing.command || "";
  const hasThreat = /threateningly_mobs:|random_threateningly/.test(cmd);
  $("#gcdThreatMod").checked = hasThreat;
  populateEntitySelect(entitySelect, hasThreat);

  const match = cmd.match(/(?:^|[\s/])summon\s+(\S+)/);
  let preselect = "";
  if (cmd.includes("{random_threateningly}")) preselect = "__random_threateningly__";
  else if (cmd.includes("{random_monster}")) preselect = "__random_monster__";
  else {
    const giveByItem = GIVE_ITEMS.find((g) => {
      const id = g.cmd("x").match(/minecraft:[a-z_]+/)?.[0];
      return id && cmd.includes(id);
    });
    if (giveByItem) preselect = giveByItem.token;
    else if (match && ENTITIES.includes(match[1])) preselect = match[1];
  }
  entitySelect.value = preselect;
  playerInput.value = existing.player || state?.config?.minecraft?.player || "";
  countInput.value = existing.count || 1;
  cmdInput.value = existing.command || "";
  labelInput.value = existing.label || "";

  $("#gcdTestStatus").textContent = "not tested";
  $("#gcdTestStatus").className = "pill idle";
  $("#gcdOutput").textContent = "No output yet.";
  dialog.querySelector("h3").textContent = index != null ? "Edit gift event" : "Add gift event";

  giftSelect.onchange = () => {
    if (giftSelect.value) giftCustom.value = "";
  };
  const rebuildCommand = () => {
    const ent = entitySelect.value;
    if (!ent) return;
    const player = playerInput.value.trim() || "{player}";
    const give = GIVE_ITEMS.find((g) => g.token === ent);
    if (give) {
      cmdInput.value = give.cmd(player);
      return;
    }
    if (ent === "__random_monster__") {
      cmdInput.value = `/execute at ${player} run summon {random_monster} ~ ~ ~`;
    } else if (ent === "__random_threateningly__") {
      cmdInput.value = `/execute at ${player} run summon {random_threateningly} ~ ~ ~`;
    } else {
      cmdInput.value = `/execute at ${player} run summon ${ent} ~ ~ ~`;
    }
  };
  entitySelect.onchange = rebuildCommand;
  playerInput.addEventListener("input", rebuildCommand);
  countInput.addEventListener("input", rebuildCommand);
  $("#gcdThreatMod").onchange = () => {
    const previous = entitySelect.value;
    populateEntitySelect(entitySelect, $("#gcdThreatMod").checked);
    if ([...entitySelect.options].some((o) => o.value === previous)) entitySelect.value = previous;
  };

  dialog.showModal();
  cmdInput.focus();
}

function closeGiftCmdDialog() {
  $("#giftCmdDialog").close();
}

$("#gcdCancelBtn").addEventListener("click", closeGiftCmdDialog);

$("#gcdTestBtn").addEventListener("click", async () => {
  const command = $("#gcdCommand").value.trim();
  if (!command) {
    toast("Type a command first", true);
    return;
  }
  const status = $("#gcdTestStatus");
  const out = $("#gcdOutput");
  status.textContent = "testing…";
  status.className = "pill idle";
  out.textContent = `> ${command}\n…`;
  try {
    const result = await api("/api/rcon", { command });
    status.textContent = "sent";
    status.className = "pill live";
    out.textContent = `> ${command}\n${result.output || "(sent — no output)"}`;
    toast("Command sent — check the game");
  } catch (error) {
    status.textContent = "failed";
    status.className = "pill error";
    out.textContent = `> ${command}\nERROR: ${error.message}`;
    toast(error.message, true);
  }
});

$("#giftCmdForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const gift = $("#gcdGift").value || $("#gcdGiftCustom").value.trim() || "*";
  const command = $("#gcdCommand").value.trim();
  if (!command) {
    toast("Enter a command", true);
    return;
  }
  const player = $("#gcdPlayer").value.trim();
  const count = Number($("#gcdCount").value) || 1;
  const label = $("#gcdLabel").value.trim();
  const arr = [...getGiftCmds()];
  const entry = { gift, command };
  if (player) entry.player = player;
  if (count > 1) entry.count = count;
  if (label) entry.label = label;
  if (gcdEditIndex != null && arr[gcdEditIndex]) arr[gcdEditIndex] = entry;
  else arr.push(entry);
  giftCmdDraft = arr;
  $("#saveGiftCmdsBtn").classList.remove("hidden");
  closeGiftCmdDialog();
  renderGiftCommands();
  toast(gcdEditIndex != null ? "Gift event updated — click Save" : "Gift event added — click Save");
  gcdEditIndex = null;
});

function renderRules() {
  const container = $("#rules");
  container.replaceChildren(
    ...state.rules.map((rule) => {
      const card = el("div", rule.enabled === false ? "rule off" : "rule");
      const head = el("header");
      const name = el("strong", null, rule.name || rule.id);
      const toggle = el("input");
      toggle.type = "checkbox";
      toggle.checked = rule.enabled !== false;
      toggle.title = "Enable / disable";
      toggle.addEventListener("change", () => {
        const next = state.rules.map((r) => (r.id === rule.id ? { ...r, enabled: toggle.checked } : r));
        saveRules(next);
      });
      head.append(name, toggle);

      const meta = el("p", null, `on ${rule.on} · ${ruleSummary(rule)}`);
      const actions = el("div", "actions");
      for (const action of rule.actions) {
        const [cls, label] = ACTION_LABEL[action.type] ?? ["", action.type];
        actions.append(el("span", `tag ${cls}`, label));
      }
      const test = el("button", "ghost small", "Test");
      test.addEventListener("click", async () => {
        try {
          await api("/api/test", testPayloadFor(rule));
          toast(`Tested “${rule.name || rule.id}”`);
        } catch (error) {
          toast(error.message, true);
        }
      });
      actions.append(test);

      card.append(head, meta, actions);
      return card;
    }),
  );

  if (editingJson) $("#rulesJson").value = JSON.stringify(state.rules, null, 2);
}

function renderLog() {
  const pre = $("#log");
  pre.replaceChildren(
    ...state.log.map((entry) => {
      const line = el("div", entry.level, `${timeFormat.format(new Date(entry.ts))}  ${entry.text}`);
      return line;
    }),
  );
}

function renderStatus() {
  const pill = $("#status");
  const { source } = state;
  if (state.config.source.type === "demo") {
    pill.textContent = "demo";
    pill.className = "pill demo";
    pill.title = "No TikTok connection — use Simulate to test rules";
    return;
  }
  if (source.connected) {
    pill.textContent = "live";
    pill.className = "pill live";
    pill.title = "Receiving events from TikFinity";
  } else if (source.error) {
    pill.textContent = "offline";
    pill.className = "pill error";
    pill.title = source.error;
  } else {
    pill.textContent = "waiting";
    pill.className = "pill idle";
    pill.title = "Waiting for TikFinity";
  }
}

function syncSourceFields() {
  const type = $("#sourceType").value;
  $("#sourceUrl").classList.toggle("hidden", type !== "tikfinity");
  $("#handle").classList.toggle("hidden", type !== "bridge");
}

function renderConfigInputs() {
  if (document.activeElement === $("#sourceUrl")) return;
  $("#sourceType").value = state.config.source.type;
  $("#sourceUrl").value = state.config.source.url;
  $("#handle").value = state.config.source.handle ?? "";
  $("#ttsEngine").value = state.config.overlay.engine;
  syncSourceFields();

  $("#mcEnabled").checked = state.config.minecraft.enabled;
  $("#mcType").value = state.config.minecraft.type || "rcon";
  $("#mcPath").value = state.config.minecraft.path || "/command";
  $("#mcHost").value = state.config.minecraft.host;
  $("#mcPort").value = state.config.minecraft.port;
  $("#mcPlayer").value = state.config.minecraft.player || "";
  $("#mcPassword").placeholder = state.config.passwordSet ? "saved — type to replace" : "rcon password";
  $("#mcKey").placeholder = state.config.keySet ? "saved — type to replace" : "servertap key (optional)";
  syncMcFields();
}

function render() {
  renderStatus();
  renderStats();
  renderFeed();
  renderRanks("#topGifters", state.topGifters, "coins", "coins");
  renderRanks("#topLikers", state.topLikers, "likes", "likes");
  renderRules();
  renderGiftCommands();
  $("#saveGiftCmdsBtn").classList.toggle("hidden", giftCmdDraft === null);
  renderLog();
  renderConfigInputs();
  $("#overlayUrl").textContent = `${location.origin}/overlay`;
  renderProfiles();
}

/* ------------------------------------------------------------------ actions */

async function saveRules(rules) {
  try {
    state = await api("/api/rules", { rules });
    render();
    toast("Rules saved");
  } catch (error) {
    toast(error.message, true);
  }
}

$("#connectBtn").addEventListener("click", async () => {
  try {
    state = await api("/api/config", {
      source: {
        type: $("#sourceType").value,
        url: $("#sourceUrl").value.trim(),
        handle: $("#handle").value.trim(),
      },
    });
    render();
    toast("Connecting…");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#sourceType").addEventListener("change", syncSourceFields);

$("#ttsEngine").addEventListener("change", async () => {
  try {
    state = await api("/api/config", { overlay: { engine: $("#ttsEngine").value } });
    render();
    toast("TTS engine saved");
  } catch (error) {
    toast(error.message, true);
  }
});

function syncMcFields() {
  const type = $("#mcType").value;
  const isTap = type === "servertap";
  const isHttp = type === "http";
  const isTik = type === "tikfinity";
  $("#mcPasswordRow").classList.toggle("hidden", isTap || isHttp || isTik);
  $("#mcKeyRow").classList.toggle("hidden", !(isTap || isHttp));
  $("#mcPathRow").classList.toggle("hidden", !isHttp);
  $("#mcTypeHint").classList.toggle("hidden", !(isTap || isHttp || isTik));
  if (isTap) $("#mcTypeHint").innerHTML = "Singleplayer: install the <strong>TikFiniTok</strong> mod (NeoForge) into your world's mods folder, enable cheats, then connect to 127.0.0.1:4567. Commands run as you.";
  if (isHttp) $("#mcTypeHint").innerHTML = "Fabric/singleplayer: install a command-bridge mod that exposes an HTTP endpoint (POST host:port/command with {\"command\":...}), e.g. a Fabric RCON/bridge mod. Default port 8765.";
  if (isTik) $("#mcTypeHint").innerHTML = "Fabric/singleplayer: install the <strong>TikFinity 2</strong> mod, join a world (cheats on), then connect to 127.0.0.1:4567. Commands run as you (fire-and-forget, no output).";
  if ((isTap || isTik) && !$("#mcPort").dataset.touched) $("#mcPort").value = 4567;
  if (isHttp && !$("#mcPort").dataset.touched) $("#mcPort").value = 8765;
  if (type === "rcon" && !$("#mcPort").dataset.touched) $("#mcPort").value = 25575;
}
$("#mcType").addEventListener("change", syncMcFields);
$("#mcPort").addEventListener("input", () => { $("#mcPort").dataset.touched = "1"; });

async function refreshPlayers() {
  const select = $("#mcPlayerSelect");
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "— loading —";
  select.appendChild(placeholder);
  try {
    const res = await fetch("/api/players");
    const data = await res.json();
    select.replaceChildren();
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "— select player —";
    select.appendChild(none);
    for (const p of data.players ?? []) {
      const opt = document.createElement("option");
      opt.value = p;
      opt.textContent = p;
      select.appendChild(opt);
    }
    if ((data.players ?? []).length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = data.error ? `(${data.error})` : "(no players found)";
      select.appendChild(opt);
    }
    toast(`Loaded ${data.players?.length ?? 0} player(s)`);
  } catch (error) {
    select.replaceChildren();
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = `(error: ${error.message})`;
    select.appendChild(opt);
    toast(error.message, true);
  }
}

$("#mcPlayerSelect").addEventListener("change", () => {
  if ($("#mcPlayerSelect").value) $("#mcPlayer").value = $("#mcPlayerSelect").value;
});

$("#refreshPlayersBtn").addEventListener("click", refreshPlayers);

$("#rconForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    state = await api("/api/config", {
      minecraft: {
        enabled: $("#mcEnabled").checked,
        type: $("#mcType").value,
        host: $("#mcHost").value.trim(),
        port: Number($("#mcPort").value),
        password: $("#mcPassword").value,
        key: $("#mcKey").value,
        path: $("#mcPath").value.trim() || "/command",
        player: $("#mcPlayer").value.trim(),
      },
    });
    $("#mcPassword").value = "";
    $("#mcKey").value = "";
    render();
    toast("Minecraft settings saved");
  } catch (error) {
    toast(error.message, true);
  }
});

function showRconOutput(text, bad = false) {
  const node = $("#rconOutput");
  node.textContent = text || "(no output)";
  node.classList.toggle("error", bad);
}

$("#rconBtn").addEventListener("click", async () => {
  const command = $("#rconCmd").value.trim();
  if (!command) return;
  showRconOutput(`> ${command}\n…`);
  try {
    const result = await api("/api/rcon", { command });
    showRconOutput(`> ${command}\n${result.output || "(no output)"}`);
    toast(result.output ? `OK: ${result.output.slice(0, 70)}` : "Command sent");
  } catch (error) {
    showRconOutput(`> ${command}\nERROR: ${error.message}`, true);
    toast(error.message, true);
  }
});

$("#rconCmd").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("#rconBtn").click();
  }
});

$("#testConnBtn").addEventListener("click", async () => {
  const type = $("#mcType").value;
  const isTap = type === "servertap";
  const isHttp = type === "http";
  const isTik = type === "tikfinity";
  const command = (isTap || isHttp || isTik) ? $("#rconCmd").value.trim() : ($("#rconCmd").value.trim() || "list");
  const status = $("#rconStatus");
  status.textContent = "testing…";
  status.className = "pill idle";
  showRconOutput(`> ${command}\n…`);
  try {
    const result = await api("/api/rcon", { command });
    status.textContent = "connected";
    status.className = "pill live";
    showRconOutput(`> ${command}\n${result.output || "(connected — no output)"}`);
    toast("RCON connection OK");
  } catch (error) {
    status.textContent = "failed";
    status.className = "pill error";
    showRconOutput(`> ${command}\nERROR: ${error.message}`, true);
    toast(error.message, true);
  }
});

$("#addGiftCmdBtn").addEventListener("click", () => openGiftCmdDialog(null));

$("#saveGiftCmdsBtn").addEventListener("click", async () => {
  try {
    state = await api("/api/giftcommands", { commands: getGiftCmds() });
    giftCmdDraft = null;
    $("#saveGiftCmdsBtn").classList.add("hidden");
    render();
    toast("Gift commands saved");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#simForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target).entries());
  try {
    await api("/api/test", {
      kind: data.kind,
      user: data.user,
      gift: data.gift,
      count: Number(data.count),
      coins: Number(data.coins),
      comment: data.comment,
    });
    toast("Event fired");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#resetBtn").addEventListener("click", async () => {
  try {
    state = await api("/api/reset", {});
    render();
    toast("Session reset");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#copyOverlay").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#overlayUrl").textContent);
    toast("Overlay URL copied");
  } catch {
    toast("Copy failed — select the URL manually", true);
  }
});

$("#editJsonBtn").addEventListener("click", () => {
  editingJson = !editingJson;
  $("#rulesJson").classList.toggle("hidden", !editingJson);
  $("#saveRulesBtn").classList.toggle("hidden", !editingJson);
  $("#rulesError").classList.add("hidden");
  $("#editJsonBtn").textContent = editingJson ? "Cancel" : "Edit JSON";
  if (editingJson) {
    $("#rulesJson").value = JSON.stringify(state.rules, null, 2);
    $("#rulesJson").focus();
  }
});

$("#saveRulesBtn").addEventListener("click", async () => {
  let parsed;
  try {
    parsed = JSON.parse($("#rulesJson").value);
  } catch (error) {
    $("#rulesError").textContent = `Invalid JSON: ${error.message}`;
    $("#rulesError").classList.remove("hidden");
    return;
  }
  try {
    state = await api("/api/rules", parsed);
    $("#rulesError").classList.add("hidden");
    render();
    toast("Rules saved");
  } catch (error) {
    $("#rulesError").textContent = error.message;
    $("#rulesError").classList.remove("hidden");
  }
});

/* ---------------------------------------------------------------- profiles */

let profiles = [];

async function loadProfiles() {
  try {
    const data = await api("/api/profiles");
    profiles = data.profiles ?? [];
  } catch {
    profiles = [];
  }
  renderProfiles();
}

function renderProfiles() {
  const container = $("#profiles");
  if (!container) return;
  if (!profiles.length) {
    container.replaceChildren(el("li", "empty", "No profiles yet"));
    return;
  }
  container.replaceChildren(...profiles.map((p) => {
    const li = el("li");
    const name = el("span", null, p.name);
    name.title = p.savedAt ? `saved ${new Date(p.savedAt).toLocaleString()}` : "";
    const row = el("span", "row");
    const loadBtn = el("button", "ghost small", "Load");
    const delBtn = el("button", "ghost small", "×");
    loadBtn.addEventListener("click", async () => {
      try {
        state = await api("/api/profiles/load", { id: p.id });
        giftCmdDraft = null;
        editingJson = false;
        render();
        toast(`Profile "${p.name}" loaded`);
      } catch (error) {
        toast(error.message, true);
      }
    });
    delBtn.addEventListener("click", async () => {
      try {
        await api("/api/profiles/delete", { id: p.id });
        await loadProfiles();
        toast(`Profile "${p.name}" deleted`);
      } catch (error) {
        toast(error.message, true);
      }
    });
    row.append(loadBtn, delBtn);
    li.append(name, row);
    return li;
  }));
}

$("#saveProfileBtn").addEventListener("click", async () => {
  try {
    const name = $("#profileName").value.trim();
    if (!name) throw new Error("Profile name is required");
    // Snapshot the whole configured state, including any unsaved gift-command draft
    // and any in-progress rules JSON edit.
    let rulesSnapshot = state?.rules ?? [];
    if (editingJson) {
      try { rulesSnapshot = JSON.parse($("#rulesJson").value); } catch { /* fall back to saved rules */ }
    }
    await api("/api/profiles", {
      name,
      giftCommands: getGiftCmds(),
      rules: rulesSnapshot,
    });
    $("#profileName").value = "";
    await loadProfiles();
    toast("Profile saved");
  } catch (error) {
    toast(error.message, true);
  }
});

// Export the current setup to a JSON file (offline backup / sharing).
$("#exportProfileBtn").addEventListener("click", () => {
  try {
    let rulesSnapshot = state?.rules ?? [];
    if (editingJson) {
      try { rulesSnapshot = JSON.parse($("#rulesJson").value); } catch { /* fall back */ }
    }
    const payload = {
      name: $("#profileName").value.trim() || "adi-tiktok-interactives-profile",
      savedAt: new Date().toISOString(),
      config: { ...(state?.config ?? {}) },
      giftCommands: getGiftCmds(),
      rules: rulesSnapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.name}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Profile exported");
  } catch (error) {
    toast(error.message, true);
  }
});

// Import a profile from a JSON file and apply it.
$("#importProfileBtn").addEventListener("click", () => $("#importProfileFile").click());

$("#importProfileFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const incoming = data.config ?? data ?? {};
    // Apply config
    await api("/api/config", {
      source: incoming.source,
      minecraft: incoming.minecraft,
      overlay: incoming.overlay,
    });
    // Apply gift commands
    const cmds = data.giftCommands ?? incoming.giftCommands;
    if (cmds !== undefined) await api("/api/giftcommands", { commands: cmds });
    // Apply rules
    const r = data.rules ?? incoming.rules;
    if (r !== undefined) await api("/api/rules", r);
    // Also store it as a named profile so it shows up in the list.
    const importedName = String(data.name ?? "").trim();
    if (importedName) {
      try {
        let rulesSnapshot = r !== undefined ? r : (state?.rules ?? []);
        await api("/api/profiles", {
          name: importedName,
          giftCommands: cmds !== undefined ? cmds : getGiftCmds(),
          rules: rulesSnapshot,
        });
        await loadProfiles();
      } catch { /* non-fatal */ }
    }
    giftCmdDraft = null;
    editingJson = false;
    toast("Profile imported");
  } catch (error) {
    toast(error.message, true);
  }
});

/* ---------------------------------------------------------------- websocket */

function connectSocket() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}/ws?role=dash`);

  socket.addEventListener("message", (message) => {
    const payload = JSON.parse(message.data);
    if (payload.kind === "state") {
      state = payload.state;
      render();
    }
  });

  socket.addEventListener("close", () => setTimeout(connectSocket, 1500));
}

async function boot() {
  try {
    state = await api("/api/state");
    render();
    loadProfiles();
  } catch (error) {
    toast(`Cannot reach the server: ${error.message}`, true);
  }
  connectSocket();
}

// Dashboard tabs
document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const name = btn.dataset.tab;
    document.getElementById("tab-events").hidden = name !== "events";
    document.getElementById("tab-setup").hidden = name !== "setup";
    document.getElementById("tab-gifts").hidden = name !== "gifts";
  });
});

boot();
