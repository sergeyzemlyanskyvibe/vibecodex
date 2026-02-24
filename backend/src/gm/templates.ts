import { AvailableAction, SkillName, Scene } from '../models/types';

export interface SceneTemplate {
  id: string;
  type: 'exploration' | 'encounter' | 'social' | 'discovery' | 'merchant' | 'rest' | 'quest_hook' | 'environmental' | 'mystery';
  narrativeTemplates: string[];
  actions: AvailableAction[];
  tags: string[];
}

// ===== Starter Scene =====

export const STARTER_SCENE: SceneTemplate = {
  id: 'vault_exit',
  type: 'exploration',
  narrativeTemplates: [
    'The heavy vault door grinds open with a screech of rusted metal. Blinding sunlight floods the corridor. You shield your eyes as the stale, recycled air of Vault 13 gives way to the dry heat of the wasteland. The Overseer\'s words echo in your mind: "Find the water chip. The vault depends on you." Before you stretches a barren landscape — cracked earth, skeletal remains of pre-war structures, and the distant shimmer of heat haze. A worn signpost points toward what might have been a road. The wasteland awaits.',
  ],
  actions: [
    { id: 'explore_surroundings', label: 'Explore the immediate surroundings', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 10 }, description: 'Search the area around the vault entrance for anything useful.' },
    { id: 'follow_road', label: 'Follow the old road south', type: 'travel', description: 'Head down the cracked highway toward what the signpost indicates.' },
    { id: 'check_vault_exterior', label: 'Examine the vault entrance', type: 'investigate', requiresCheck: { skill: 'repair' as SkillName, difficulty: 20 }, description: 'Look for any supplies or clues near the vault exterior.' },
    { id: 'rest_and_plan', label: 'Rest in the shade and study your Pip-Boy', type: 'rest', description: 'Take a moment to check your Pip-Boy map and plan your route.' },
  ],
  tags: ['starter', 'vault', 'exploration'],
};

// ===== 30+ Scene Templates =====

export const SCENE_TEMPLATES: SceneTemplate[] = [
  // --- ENCOUNTERS ---
  {
    id: 'raider_ambush',
    type: 'encounter',
    narrativeTemplates: [
      'You hear the rumble of engines before you see them. Three figures emerge from behind a toppled billboard — leather-clad, armed, and looking for easy prey. A raider with a mohawk steps forward, switchblade glinting in the sun. "Well, well. Another vault rat wandering where they shouldn\'t. Hand over your caps and gear, and we might let you walk away. Mostly intact."',
      'The road narrows between two collapsed overpasses. Too late, you spot the wire across the path. A sharp whistle pierces the air and raiders emerge from cover — five of them, weapons drawn. Their leader, a scarred woman in spiked leather armor, grins. "Toll road, stranger. Pay up or bleed out."',
    ],
    actions: [
      { id: 'fight', label: 'Draw your weapon and fight', type: 'combat', description: 'Engage the raiders in combat.' },
      { id: 'talk', label: 'Try to talk your way out', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 30 }, description: 'Convince them you\'re not worth the trouble.' },
      { id: 'sneak', label: 'Try to slip away unnoticed', type: 'sneak', requiresCheck: { skill: 'sneak' as SkillName, difficulty: 25 }, description: 'Quietly retreat before things escalate.' },
      { id: 'barter', label: 'Offer a trade', type: 'barter', requiresCheck: { skill: 'barter' as SkillName, difficulty: 20 }, description: 'Negotiate a deal.' },
    ],
    tags: ['combat', 'raiders', 'wasteland'],
  },
  {
    id: 'radscorpion_nest',
    type: 'encounter',
    narrativeTemplates: [
      'The ground trembles beneath your feet. Sand erupts in a fountain and a radscorpion the size of a car lunges forward, its stinger dripping venom. Two smaller ones skitter from a nearby burrow. You\'ve stumbled onto a nest.',
    ],
    actions: [
      { id: 'fight', label: 'Stand and fight', type: 'combat', description: 'Battle the radscorpions.' },
      { id: 'flee', label: 'Run for it', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 20 }, description: 'Sprint away before they surround you.' },
      { id: 'science', label: 'Use a flare to drive them back', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 25 }, description: 'Exploit their light sensitivity.' },
    ],
    tags: ['combat', 'creature', 'wasteland'],
  },
  {
    id: 'ghoul_encounter',
    type: 'encounter',
    narrativeTemplates: [
      'A shambling figure emerges from the ruins — a ghoul, its skin mottled and peeling. But its eyes are sharp and intelligent. "Don\'t shoot, smoothskin," it rasps. "I ain\'t feral. Name\'s Harold. Got a proposition for you, if you\'re willing to listen to someone who looks like beef jerky."',
    ],
    actions: [
      { id: 'listen', label: 'Hear the ghoul out', type: 'dialogue', description: 'Listen to Harold\'s proposition.' },
      { id: 'attack', label: 'Attack — can\'t trust ghouls', type: 'combat', description: 'Strike first.' },
      { id: 'barter', label: 'Ask if he has anything to trade', type: 'barter', requiresCheck: { skill: 'barter' as SkillName, difficulty: 10 }, description: 'See what the ghoul has to offer.' },
      { id: 'medicine', label: 'Offer medical assistance', type: 'dialogue', requiresCheck: { skill: 'doctor' as SkillName, difficulty: 30 }, description: 'Check if you can help with his condition.' },
    ],
    tags: ['ghoul', 'social', 'wasteland'],
  },
  {
    id: 'mutant_patrol',
    type: 'encounter',
    narrativeTemplates: [
      'Heavy footsteps shake the rubble ahead. Two massive super mutants patrol the road, their skin green and bulging with unnatural muscle. One carries a minigun, the other a crude sledgehammer. They haven\'t spotted you yet, but they\'re heading your way.',
    ],
    actions: [
      { id: 'hide', label: 'Hide and let them pass', type: 'sneak', requiresCheck: { skill: 'sneak' as SkillName, difficulty: 35 }, description: 'Stay concealed until they move on.' },
      { id: 'fight', label: 'Ambush them', type: 'combat', description: 'Strike while you have the element of surprise.' },
      { id: 'observe', label: 'Follow them at a distance', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 25 }, description: 'Trail them to learn where they came from.' },
    ],
    tags: ['combat', 'mutant', 'wasteland'],
  },
  {
    id: 'caravan_under_attack',
    type: 'encounter',
    narrativeTemplates: [
      'Gunfire echoes across the flats. A merchant caravan — three brahmin and a handful of guards — is under attack from a band of raiders. The caravan master, bleeding from a gash on his arm, spots you. "Stranger! Help us and there\'s caps in it for you! We\'ve got medicine, ammo, whatever you need!"',
    ],
    actions: [
      { id: 'help_caravan', label: 'Help defend the caravan', type: 'combat', description: 'Join the fight against the raiders.' },
      { id: 'help_raiders', label: 'Help the raiders instead', type: 'combat', description: 'Side with the attackers for a share of the loot.' },
      { id: 'sneak_loot', label: 'Sneak in and grab supplies during the chaos', type: 'sneak', requiresCheck: { skill: 'steal' as SkillName, difficulty: 20 }, description: 'Use the distraction to your advantage.' },
      { id: 'walk_away', label: 'Not your problem. Keep moving.', type: 'explore', description: 'Leave them to their fate.' },
    ],
    tags: ['combat', 'caravan', 'moral_choice', 'wasteland'],
  },

  // --- SOCIAL ---
  {
    id: 'settlement_arrival',
    type: 'social',
    narrativeTemplates: [
      'The settlement comes into view — a cluster of ramshackle buildings surrounded by a wall of rusted car bodies and scrap metal. A guard at the makeshift gate eyes you warily but nods you through. Inside, a small marketplace buzzes with activity. A water merchant hawks his wares, a woman tends a brahmin pen, and an old man sits on a porch cleaning a hunting rifle. The smell of cooking gecko meat drifts from a nearby shack.',
      'You approach a fortified town built into the remains of a pre-war strip mall. Corrugated metal sheets patch the gaps where walls have crumbled. A sign over the gate reads "Welcome to Dustmouth — Pop. 47." The gate guard looks you up and down. "You carrying? Fine. Just don\'t start nothing in here. Mayor Cobb don\'t appreciate violence in town limits."',
    ],
    actions: [
      { id: 'visit_merchant', label: 'Visit the merchant', type: 'merchant', description: 'Browse available goods.' },
      { id: 'talk_locals', label: 'Talk to the locals', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 5 }, description: 'Gather information about the area.' },
      { id: 'look_for_work', label: 'Ask around for work', type: 'quest', description: 'See if anyone needs help.' },
      { id: 'rest', label: 'Find a place to rest', type: 'rest', description: 'Rest and recover.' },
    ],
    tags: ['settlement', 'social', 'trade'],
  },
  {
    id: 'bar_scene',
    type: 'social',
    narrativeTemplates: [
      'The bar is dim and smoky, lit by a single buzzing neon sign that reads "Atomic Wrangler" in flickering letters. A grizzled bartender polishes a glass with a rag that was once white. In the corner, a group of roughnecks plays cards. A woman in a dusty leather jacket nurses a drink alone, staring at something only she can see. The jukebox in the corner plays a scratchy pre-war tune.',
    ],
    actions: [
      { id: 'bartender', label: 'Talk to the bartender', type: 'dialogue', description: 'Order a drink and chat.' },
      { id: 'gamble', label: 'Join the card game', type: 'barter', requiresCheck: { skill: 'gambling' as SkillName, difficulty: 15 }, description: 'Try your luck at cards.' },
      { id: 'loner', label: 'Approach the woman alone', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 20 }, description: 'Strike up a conversation.' },
      { id: 'eavesdrop', label: 'Listen to nearby conversations', type: 'sneak', requiresCheck: { skill: 'sneak' as SkillName, difficulty: 10 }, description: 'Pick up useful information.' },
    ],
    tags: ['settlement', 'social', 'bar'],
  },
  {
    id: 'faction_standoff',
    type: 'social',
    narrativeTemplates: [
      'Tensions run high at the town center. A group of Brotherhood of Steel knights stands opposite a contingent of Followers of the Apocalypse. The argument is about a cache of pre-war technology found beneath the old hospital. Both sides claim ownership. Townsfolk watch nervously from doorways. Someone needs to defuse this before it turns ugly.',
    ],
    actions: [
      { id: 'side_bos', label: 'Support the Brotherhood\'s claim', type: 'dialogue', description: 'Side with the Brotherhood of Steel.' },
      { id: 'side_followers', label: 'Support the Followers\' claim', type: 'dialogue', description: 'Side with the Followers.' },
      { id: 'mediate', label: 'Propose a compromise', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 40 }, description: 'Try to find middle ground.' },
      { id: 'steal_tech', label: 'Steal the tech while they argue', type: 'sneak', requiresCheck: { skill: 'steal' as SkillName, difficulty: 45 }, description: 'Take it for yourself.' },
    ],
    tags: ['faction', 'social', 'moral_choice', 'settlement'],
  },
  {
    id: 'wandering_merchant',
    type: 'merchant',
    narrativeTemplates: [
      'A figure waves you down from beside a two-headed brahmin loaded with packs. "Greetings, traveler! Name\'s Duc. I carry the finest goods from the Hub to the Boneyard and back. Fair prices, quality merchandise. Care to take a look? I also buy — scrap, weapons, chems, whatever you\'ve got."',
    ],
    actions: [
      { id: 'trade', label: 'Browse his wares', type: 'merchant', description: 'See what he\'s selling.' },
      { id: 'information', label: 'Ask about the road ahead', type: 'dialogue', description: 'Get intel on what lies ahead.' },
      { id: 'barter_hard', label: 'Haggle for better prices', type: 'barter', requiresCheck: { skill: 'barter' as SkillName, difficulty: 20 }, description: 'Try to negotiate discounts.' },
      { id: 'rob', label: 'Consider robbing him', type: 'combat', description: 'He\'s alone and loaded with goods...' },
    ],
    tags: ['merchant', 'wasteland', 'trade'],
  },

  // --- DISCOVERY ---
  {
    id: 'vehicle_wreck',
    type: 'discovery',
    narrativeTemplates: [
      'Half-buried in the sand, you spot the rusted shell of a pre-war vehicle. Something glints inside the shattered window. Nearby, a mostly intact footlocker lies wedged under the chassis. The lock is corroded but might still hold.',
    ],
    actions: [
      { id: 'lockpick', label: 'Pick the lock', type: 'investigate', requiresCheck: { skill: 'lockpick' as SkillName, difficulty: 15 }, description: 'Pick the lock on the footlocker.' },
      { id: 'force', label: 'Force it open', type: 'investigate', requiresCheck: { stat: 'strength' as any, difficulty: 20 }, description: 'Brute force the footlocker.' },
      { id: 'search', label: 'Search the vehicle interior', type: 'investigate', requiresCheck: { skill: 'traps' as SkillName, difficulty: 10 }, description: 'Check for traps and loot.' },
      { id: 'leave', label: 'Leave it and move on', type: 'explore', description: 'Not worth the risk.' },
    ],
    tags: ['discovery', 'loot', 'wasteland'],
  },
  {
    id: 'abandoned_bunker',
    type: 'discovery',
    narrativeTemplates: [
      'A hatch peeks out from beneath scorched earth, partially concealed by desert scrub. Military markings are still visible beneath layers of grime — pre-war. The handle turns with effort, revealing a ladder descending into darkness. The air below smells of stale recycled atmosphere and machine oil. Something hums faintly in the depths.',
    ],
    actions: [
      { id: 'descend', label: 'Climb down into the bunker', type: 'explore', description: 'Explore what\'s below.' },
      { id: 'check_traps', label: 'Check for traps first', type: 'investigate', requiresCheck: { skill: 'traps' as SkillName, difficulty: 25 }, description: 'Inspect the entrance for dangers.' },
      { id: 'science_terminal', label: 'Look for an access terminal', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 30 }, description: 'Find a terminal to learn more.' },
      { id: 'leave', label: 'Mark the location and leave', type: 'explore', description: 'Come back when better prepared.' },
    ],
    tags: ['discovery', 'bunker', 'prewar'],
  },
  {
    id: 'skeleton_message',
    type: 'discovery',
    narrativeTemplates: [
      'A skeleton slumps against a rock, bleached white by the sun. One bony hand clutches a leather journal, the other rests on a holstered pistol — still loaded. The journal is weathered but legible. Inside, a crude map shows a route to what the author called "the cache." The last entry reads: "The radiation is getting worse. If anyone finds this, the supplies are buried under the red boulder, 200 paces north of the old water tower. Don\'t trust the people at—" The rest is illegible.',
    ],
    actions: [
      { id: 'study_map', label: 'Study the map carefully', type: 'investigate', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 15 }, description: 'Try to identify the locations.' },
      { id: 'take_gun', label: 'Take the pistol', type: 'explore', description: 'It\'s not like he needs it anymore.' },
      { id: 'follow_map', label: 'Follow the map immediately', type: 'travel', description: 'Head toward the cache.' },
      { id: 'bury_remains', label: 'Give the skeleton a burial', type: 'rest', description: 'Show some respect for the dead.' },
    ],
    tags: ['discovery', 'map', 'loot', 'wasteland'],
  },
  {
    id: 'water_source',
    type: 'discovery',
    narrativeTemplates: [
      'Through the heat shimmer, you spot something impossible — green. An actual patch of vegetation growing around a crack in the earth where clear water seeps to the surface. It\'s a small spring, barely a trickle, but in the wasteland this is liquid gold. You notice boot prints in the soft mud. Someone else knows about this place.',
    ],
    actions: [
      { id: 'drink', label: 'Fill your canteen', type: 'rest', description: 'Drink and replenish your water supply.' },
      { id: 'test_water', label: 'Test the water for radiation', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 15 }, description: 'Check if it\'s safe to drink.' },
      { id: 'follow_tracks', label: 'Follow the boot prints', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 20 }, description: 'Find out who else uses this spring.' },
      { id: 'camp', label: 'Set up camp here', type: 'rest', description: 'Rest near the water source.' },
    ],
    tags: ['discovery', 'water', 'resource', 'wasteland'],
  },

  // --- QUEST HOOKS ---
  {
    id: 'missing_person',
    type: 'quest_hook',
    narrativeTemplates: [
      'A woman runs up to you, eyes wild with panic. "Please, you look capable — my daughter went into the old factory three days ago. Scavving for parts. She hasn\'t come back. The guards won\'t help — say it\'s too dangerous. I\'ll give you everything I have. Just bring her back alive." She presses a handful of caps into your palm, trembling.',
    ],
    actions: [
      { id: 'accept', label: 'Accept — head to the factory', type: 'quest', description: 'Take on the rescue mission.' },
      { id: 'negotiate', label: 'Ask for more details first', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 5 }, description: 'Learn more about the factory.' },
      { id: 'refuse', label: 'Sorry, not your problem', type: 'explore', description: 'Walk away.' },
      { id: 'demand_more', label: 'Demand better pay', type: 'barter', requiresCheck: { skill: 'barter' as SkillName, difficulty: 15 }, description: 'Charity doesn\'t fill your stomach.' },
    ],
    tags: ['quest', 'rescue', 'settlement'],
  },
  {
    id: 'suspicious_delivery',
    type: 'quest_hook',
    narrativeTemplates: [
      'A nervous man in a threadbare suit approaches you in the marketplace. "You look like someone who can be... discreet. I need a package delivered to a man named Decker in the Hub. No questions, no opening it, and definitely no telling anyone what you\'re carrying. 500 caps on delivery. What do you say?"',
    ],
    actions: [
      { id: 'accept', label: 'Accept the job', type: 'quest', description: 'Take the package and ask no questions.' },
      { id: 'inspect', label: 'Demand to know what\'s inside', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 25 }, description: 'You don\'t carry anything blind.' },
      { id: 'negotiate', label: 'Negotiate a higher price', type: 'barter', requiresCheck: { skill: 'barter' as SkillName, difficulty: 20 }, description: 'If it\'s risky, the pay should match.' },
      { id: 'refuse', label: 'Decline — too shady', type: 'explore', description: 'Walk away from the deal.' },
    ],
    tags: ['quest', 'delivery', 'moral_choice', 'settlement'],
  },
  {
    id: 'bounty_board',
    type: 'quest_hook',
    narrativeTemplates: [
      'A weather-beaten board outside the sheriff\'s office displays several bounty notices. Most are for petty thieves, but one stands out: "WANTED — Dead or Alive: \'Razor\' Eddie Vasquez. Former Khans raider. Multiple counts of murder, armed robbery, and destruction of property. Last seen near the old military outpost. REWARD: 1000 caps." Below it, someone has scrawled: "Good luck — you\'ll need it."',
    ],
    actions: [
      { id: 'take_bounty', label: 'Take the bounty on Razor Eddie', type: 'quest', description: 'Accept the challenge.' },
      { id: 'ask_sheriff', label: 'Ask the sheriff for details', type: 'dialogue', description: 'Get more information.' },
      { id: 'smaller_bounty', label: 'Pick an easier bounty', type: 'quest', description: 'Start with something less lethal.' },
      { id: 'leave', label: 'Not interested in bounty hunting', type: 'explore', description: 'Move on.' },
    ],
    tags: ['quest', 'bounty', 'combat', 'settlement'],
  },
  {
    id: 'strange_signal',
    type: 'quest_hook',
    narrativeTemplates: [
      'Your Pip-Boy crackles with static, then a faint voice breaks through: "...repeating... this is Dr. Lorenz at Vault-Tec Research Station Epsilon... if anyone can hear this... the experiment has gone wrong... we need... assistance..." The signal fades, but your Pip-Boy has triangulated an approximate location — somewhere to the northeast, in an area marked on old maps as a dead zone.',
    ],
    actions: [
      { id: 'follow_signal', label: 'Head toward the signal source', type: 'quest', description: 'Investigate the distress call.' },
      { id: 'analyze', label: 'Analyze the signal', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 30 }, description: 'Learn more before heading into danger.' },
      { id: 'ignore', label: 'Ignore the signal', type: 'explore', description: 'Could be a trap.' },
      { id: 'ask_around', label: 'Ask locals about the area', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 10 }, description: 'See if anyone knows about the station.' },
    ],
    tags: ['quest', 'vault', 'mystery', 'science'],
  },

  // --- ENVIRONMENTAL ---
  {
    id: 'radiation_storm',
    type: 'environmental',
    narrativeTemplates: [
      'The sky turns a sickly yellow-green. The wind picks up, carrying stinging particles of irradiated sand. A radiation storm is rolling in fast. Your Geiger counter starts clicking — slowly at first, then rapidly. You need shelter, and you need it now. You spot a half-collapsed overpass and a rusted-out bus nearby.',
    ],
    actions: [
      { id: 'overpass', label: 'Take shelter under the overpass', type: 'explore', description: 'Duck under the concrete for protection.' },
      { id: 'bus', label: 'Hide in the bus', type: 'explore', description: 'The enclosed space might block more radiation.' },
      { id: 'rad_x', label: 'Pop some Rad-X and push through', type: 'explore', description: 'Chemical protection and keep moving.' },
      { id: 'science_shield', label: 'Rig a makeshift radiation shield', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 30 }, description: 'Use available materials to block radiation.' },
    ],
    tags: ['environmental', 'radiation', 'survival', 'wasteland'],
  },
  {
    id: 'sandstorm',
    type: 'environmental',
    narrativeTemplates: [
      'A wall of brown advances from the west — a massive sandstorm that darkens the sky. Visibility drops to near zero within minutes. The wind howls, tearing at your clothes and gear. You can barely see your own hand. Getting lost out here means death.',
    ],
    actions: [
      { id: 'hunker', label: 'Hunker down and wait it out', type: 'rest', description: 'Find the lowest ground and cover up.' },
      { id: 'navigate', label: 'Use your Pip-Boy to navigate through', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 30 }, description: 'Trust your instruments.' },
      { id: 'rope', label: 'Tie yourself to a fixed object', type: 'investigate', requiresCheck: { skill: 'repair' as SkillName, difficulty: 10 }, description: 'Secure yourself against the wind.' },
    ],
    tags: ['environmental', 'sandstorm', 'survival', 'wasteland'],
  },
  {
    id: 'minefield',
    type: 'environmental',
    narrativeTemplates: [
      'Your foot crunches on something metallic. Looking down, your blood runs cold — you\'re standing on a pressure plate. All around you, barely visible beneath a thin layer of sand, are the telltale bumps of buried mines. Someone has turned this stretch of highway into a killing field. One wrong step and it\'s over.',
    ],
    actions: [
      { id: 'disarm', label: 'Carefully disarm the mines', type: 'investigate', requiresCheck: { skill: 'traps' as SkillName, difficulty: 35 }, description: 'Methodically disable each mine.' },
      { id: 'path', label: 'Pick your way through carefully', type: 'explore', requiresCheck: { skill: 'traps' as SkillName, difficulty: 20 }, description: 'Try to spot a safe path.' },
      { id: 'detour', label: 'Go around the minefield', type: 'travel', description: 'Take the long way — it\'s the safe way.' },
      { id: 'throw_rocks', label: 'Throw rocks to detonate a path', type: 'investigate', requiresCheck: { skill: 'throwing' as SkillName, difficulty: 15 }, description: 'Clear a lane with thrown objects.' },
    ],
    tags: ['environmental', 'traps', 'danger', 'wasteland'],
  },

  // --- MYSTERY ---
  {
    id: 'abandoned_camp',
    type: 'mystery',
    narrativeTemplates: [
      'You come across a campsite that looks recently abandoned. Food is still warm over dying embers. Three bedrolls are laid out, personal belongings scattered about — but no sign of the occupants. Then you notice the drag marks leading west, and the dark stains on the sand. Something happened here, and not long ago.',
    ],
    actions: [
      { id: 'follow_tracks', label: 'Follow the drag marks', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 15 }, description: 'Track whatever took the campers.' },
      { id: 'search_camp', label: 'Search the camp for clues', type: 'investigate', requiresCheck: { skill: 'traps' as SkillName, difficulty: 10 }, description: 'Look for information about what happened.' },
      { id: 'loot', label: 'Take what you can carry', type: 'explore', description: 'Their loss is your gain.' },
      { id: 'leave', label: 'Leave quickly — whatever did this might return', type: 'explore', description: 'Get out of here.' },
    ],
    tags: ['mystery', 'wasteland', 'danger'],
  },
  {
    id: 'strange_lights',
    type: 'mystery',
    narrativeTemplates: [
      'Night falls and you spot something unusual — green lights pulse rhythmically from within the ruins of a pre-war hospital. No generator sound, no fire — just a cold, steady glow. A caravan driver you passed earlier mentioned "ghost lights" in this area. The locals call this place cursed. But you\'re not superstitious. There has to be an explanation.',
    ],
    actions: [
      { id: 'investigate', label: 'Investigate the lights', type: 'explore', description: 'Find the source.' },
      { id: 'science', label: 'Scan with your Pip-Boy', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 20 }, description: 'Analyze the energy signatures.' },
      { id: 'ask_locals', label: 'Ask locals what they know', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 10 }, description: 'Gather local intelligence.' },
      { id: 'avoid', label: 'Give the area a wide berth', type: 'travel', description: 'Caution is the better part of valor.' },
    ],
    tags: ['mystery', 'prewar', 'science', 'ruins'],
  },
  {
    id: 'locked_vault_door',
    type: 'mystery',
    narrativeTemplates: [
      'Deep in the canyon, you find it — a massive vault door, Vault-Tec logo barely visible beneath decades of erosion. No number is visible. The door is sealed, but a small terminal beside it flickers with residual power. What secrets lie behind this door? And why is it unlisted on any Vault-Tec directory your Pip-Boy carries?',
    ],
    actions: [
      { id: 'hack', label: 'Hack the terminal', type: 'investigate', requiresCheck: { skill: 'science' as SkillName, difficulty: 40 }, description: 'Try to access the door controls.' },
      { id: 'lockpick', label: 'Look for a manual override', type: 'investigate', requiresCheck: { skill: 'lockpick' as SkillName, difficulty: 45 }, description: 'Find a mechanical way in.' },
      { id: 'repair', label: 'Repair the terminal', type: 'investigate', requiresCheck: { skill: 'repair' as SkillName, difficulty: 35 }, description: 'Get the terminal fully operational first.' },
      { id: 'mark', label: 'Mark the location for later', type: 'explore', description: 'You\'ll need better tools. Come back prepared.' },
    ],
    tags: ['mystery', 'vault', 'prewar', 'science'],
  },

  // --- REST / CAMP ---
  {
    id: 'campfire',
    type: 'rest',
    narrativeTemplates: [
      'You find a sheltered alcove in the rocks — a natural campsite with blackened stones from previous fires. The sun dips below the horizon, painting the wasteland in shades of orange and purple. It\'s as close to peaceful as the wasteland gets. Time to rest, check your gear, and plan your next move.',
    ],
    actions: [
      { id: 'sleep', label: 'Get some sleep', type: 'rest', description: 'Rest until dawn.' },
      { id: 'repair_gear', label: 'Repair your equipment', type: 'investigate', requiresCheck: { skill: 'repair' as SkillName, difficulty: 10 }, description: 'Fix up your gear while you have time.' },
      { id: 'first_aid', label: 'Tend to your wounds', type: 'rest', requiresCheck: { skill: 'firstAid' as SkillName, difficulty: 10 }, description: 'Patch yourself up.' },
      { id: 'keep_watch', label: 'Stay alert through the night', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 15 }, description: 'Skip sleep and keep watch.' },
    ],
    tags: ['rest', 'camp', 'wasteland'],
  },
  {
    id: 'oasis_pool',
    type: 'rest',
    narrativeTemplates: [
      'Tucked behind a cluster of boulders, you discover a small pool of surprisingly clear water, fed by an underground spring. Moss and even a few scraggly bushes grow around it. A family of gecko sunbathes on a flat rock nearby. It\'s a rare oasis in the scorched earth — a place to rest and recharge.',
    ],
    actions: [
      { id: 'drink', label: 'Drink and refill your canteen', type: 'rest', description: 'The water looks clean.' },
      { id: 'bathe', label: 'Clean yourself up', type: 'rest', description: 'When did you last wash?' },
      { id: 'hunt_gecko', label: 'Hunt the gecko for food', type: 'combat', description: 'Fresh meat is rare out here.' },
      { id: 'camp_here', label: 'Set up camp for the night', type: 'rest', description: 'Stay near the water.' },
    ],
    tags: ['rest', 'water', 'wasteland'],
  },

  // --- EXPLORATION ---
  {
    id: 'crossroads',
    type: 'exploration',
    narrativeTemplates: [
      'You reach a crossroads where three paths diverge. To the north, smoke rises from what might be a settlement. To the east, the land grows rockier — old pre-war structures are visible on the hillside. To the south, the road is well-traveled, with recent tire tracks. A rusted sign lists destinations, but most of the text has faded. Only "Hub — 2 days" remains legible.',
    ],
    actions: [
      { id: 'north', label: 'Head north toward the smoke', type: 'travel', description: 'Investigate the possible settlement.' },
      { id: 'east', label: 'Go east toward the ruins', type: 'travel', description: 'Explore the pre-war structures.' },
      { id: 'south', label: 'Follow the road south toward the Hub', type: 'travel', description: 'Take the well-traveled route.' },
      { id: 'camp', label: 'Camp at the crossroads', type: 'rest', description: 'Wait and observe traffic.' },
    ],
    tags: ['exploration', 'crossroads', 'travel', 'wasteland'],
  },
  {
    id: 'ruined_city_edge',
    type: 'exploration',
    narrativeTemplates: [
      'The ruins of a pre-war city stretch before you — hollowed-out skyscrapers like broken teeth against the sky. The streets are choked with debris, overturned vehicles, and the occasional skeleton. It\'s quiet. Too quiet. Cities like this are usually picked clean, but the deeper levels... those are where the real salvage is. And the real danger.',
    ],
    actions: [
      { id: 'enter', label: 'Enter the ruins', type: 'explore', description: 'Search the outer buildings.' },
      { id: 'scout', label: 'Scout from a high point first', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 15 }, description: 'Find a vantage point to survey the area.' },
      { id: 'stealth', label: 'Move through stealthily', type: 'sneak', requiresCheck: { skill: 'sneak' as SkillName, difficulty: 20 }, description: 'Avoid detection while exploring.' },
      { id: 'bypass', label: 'Go around the city', type: 'travel', description: 'Cities mean danger. Take the long way.' },
    ],
    tags: ['exploration', 'ruins', 'city', 'danger'],
  },
  {
    id: 'deathclaw_territory',
    type: 'exploration',
    narrativeTemplates: [
      'Massive claw marks scar the rocks ahead. Bones — large ones, from brahmin and worse — are scattered across the ground. The stench of death hangs heavy in the air. Your gut tells you this is deathclaw territory. Every instinct screams to turn back, but the path forward is the shortest route to your destination.',
    ],
    actions: [
      { id: 'sneak_through', label: 'Try to sneak through', type: 'sneak', requiresCheck: { skill: 'sneak' as SkillName, difficulty: 45 }, description: 'Move silently through the territory.' },
      { id: 'detour', label: 'Take a long detour around', type: 'travel', description: 'Add a day to your journey but stay alive.' },
      { id: 'prepare', label: 'Prepare for a fight and push through', type: 'combat', description: 'Ready your best weapons and armor.' },
      { id: 'observe', label: 'Observe from a distance', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 25 }, description: 'Watch for patterns to find a safe window.' },
    ],
    tags: ['exploration', 'deathclaw', 'danger', 'wasteland'],
  },
  {
    id: 'old_highway',
    type: 'exploration',
    narrativeTemplates: [
      'The remnants of a pre-war highway stretch into the distance, cracked asphalt and faded lane markings pointing the way forward. Rusted hulks of cars line the road, frozen in a traffic jam that\'s lasted two centuries. Between the wrecks, you can see signs of recent passage — cleared paths, stacked tires, even a crude watchtower made from stacked car frames.',
    ],
    actions: [
      { id: 'follow_road', label: 'Follow the cleared path', type: 'travel', description: 'Take the main route.' },
      { id: 'search_cars', label: 'Search the vehicle wrecks', type: 'investigate', requiresCheck: { skill: 'lockpick' as SkillName, difficulty: 10 }, description: 'Scavenge from the cars.' },
      { id: 'watchtower', label: 'Investigate the watchtower', type: 'explore', requiresCheck: { skill: 'sneak' as SkillName, difficulty: 15 }, description: 'Approach the watchtower carefully.' },
      { id: 'off_road', label: 'Leave the highway and cut cross-country', type: 'travel', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 20 }, description: 'Avoid the obvious route.' },
    ],
    tags: ['exploration', 'highway', 'wasteland', 'scavenge'],
  },

  // --- MORE ENCOUNTERS ---
  {
    id: 'injured_traveler',
    type: 'encounter',
    narrativeTemplates: [
      'A man lies propped against a rock, one leg bent at an unnatural angle. Blood soaks through a makeshift bandage on his torso. He weakly raises a hand. "Water... please. Radscorpion caught me off guard. I\'ve got caps... supplies back at my camp. Just help me get there."',
    ],
    actions: [
      { id: 'help', label: 'Administer first aid', type: 'dialogue', requiresCheck: { skill: 'firstAid' as SkillName, difficulty: 15 }, description: 'Patch him up.' },
      { id: 'doctor', label: 'Perform proper medical treatment', type: 'dialogue', requiresCheck: { skill: 'doctor' as SkillName, difficulty: 25 }, description: 'Set the bone and treat the wounds.' },
      { id: 'rob', label: 'Search him for valuables', type: 'explore', description: 'He\'s not in a position to stop you.' },
      { id: 'leave', label: 'Leave him — resources are scarce', type: 'explore', description: 'You can\'t save everyone.' },
    ],
    tags: ['encounter', 'moral_choice', 'medical', 'wasteland'],
  },
  {
    id: 'brahmin_herd',
    type: 'encounter',
    narrativeTemplates: [
      'A herd of wild brahmin grazes on scrub grass in a shallow valley. Their two heads chew contentedly, tails swishing flies. There must be twenty or more — a valuable find. A skilled outdoorsman could herd a few toward the nearest settlement for a tidy profit. Of course, where there are brahmin, predators aren\'t far behind.',
    ],
    actions: [
      { id: 'herd', label: 'Try to herd a few brahmin', type: 'explore', requiresCheck: { skill: 'outdoorsman' as SkillName, difficulty: 25 }, description: 'Round up some brahmin for trade.' },
      { id: 'hunt', label: 'Hunt one for meat and leather', type: 'combat', description: 'Fresh supplies.' },
      { id: 'observe', label: 'Watch from a distance', type: 'explore', description: 'See if predators are lurking nearby.' },
      { id: 'pass', label: 'Keep moving', type: 'travel', description: 'You have places to be.' },
    ],
    tags: ['encounter', 'brahmin', 'wasteland', 'trade'],
  },
  {
    id: 'slave_traders',
    type: 'encounter',
    narrativeTemplates: [
      'Three armed men lead a group of chained captives down the road. The prisoners — men, women, and a child — shuffle forward with empty eyes. One of the slavers notices you and calls out, "Don\'t mind us, stranger. Just commerce. Unless you\'re in the market — good stock, reasonable prices."',
    ],
    actions: [
      { id: 'free', label: 'Demand they free the prisoners', type: 'dialogue', requiresCheck: { skill: 'speech' as SkillName, difficulty: 35 }, description: 'Stand up for the captives.' },
      { id: 'attack', label: 'Attack the slavers', type: 'combat', description: 'Free the slaves by force.' },
      { id: 'buy_freedom', label: 'Buy the child\'s freedom', type: 'barter', requiresCheck: { skill: 'barter' as SkillName, difficulty: 20 }, description: 'Negotiate a purchase.' },
      { id: 'ignore', label: 'Walk past', type: 'explore', description: 'It\'s not your fight.' },
    ],
    tags: ['encounter', 'moral_choice', 'slavers', 'wasteland'],
  },
];

// ===== Quest Templates =====

export interface QuestTemplate {
  id: string;
  name: string;
  type: string;
  description: string;
  stages: Array<{ name: string; description: string }>;
  tags: string[];
}

export const QUEST_TEMPLATES: QuestTemplate[] = [
  {
    id: 'fetch_water_chip', name: 'Find the Water Chip', type: 'main',
    description: 'The vault\'s water recycling chip has failed. Without a replacement, Vault 13 is doomed. Find a working water chip somewhere in the wasteland.',
    stages: [
      { name: 'Leave the Vault', description: 'Exit Vault 13 and enter the wasteland.' },
      { name: 'Search Vault 15', description: 'Vault 15 may have a compatible water chip.' },
      { name: 'Explore other options', description: 'If Vault 15 is a dead end, find another source.' },
      { name: 'Return the chip', description: 'Bring the water chip back to the Overseer.' },
    ],
    tags: ['main', 'vault', 'fetch'],
  },
  {
    id: 'rescue_tandi', name: 'Rescue Tandi', type: 'side',
    description: 'Tandi, the daughter of Aradesh in Shady Sands, has been kidnapped by the Khans raiders.',
    stages: [
      { name: 'Learn about the kidnapping', description: 'Speak with Aradesh about his missing daughter.' },
      { name: 'Find the Khans camp', description: 'Locate the raiders\' hideout.' },
      { name: 'Free Tandi', description: 'Rescue Tandi by force, stealth, or negotiation.' },
      { name: 'Return to Shady Sands', description: 'Bring Tandi safely back.' },
    ],
    tags: ['side', 'rescue', 'khans', 'combat'],
  },
  {
    id: 'clear_radscorpion_cave', name: 'Radscorpion Menace', type: 'side',
    description: 'Radscorpions from a nearby cave are threatening the settlement. Clear them out.',
    stages: [
      { name: 'Accept the job', description: 'Agree to deal with the radscorpion problem.' },
      { name: 'Find the cave', description: 'Locate the radscorpion nest.' },
      { name: 'Eliminate the threat', description: 'Kill or drive off the radscorpions.' },
      { name: 'Report success', description: 'Return for your reward.' },
    ],
    tags: ['side', 'combat', 'creature', 'settlement'],
  },
  {
    id: 'bos_tech_retrieval', name: 'Brotherhood Retrieval', type: 'side',
    description: 'The Brotherhood of Steel wants pre-war technology recovered from a dangerous location.',
    stages: [
      { name: 'Meet the Brotherhood contact', description: 'Speak with the Brotherhood representative.' },
      { name: 'Travel to the site', description: 'Reach the technology cache.' },
      { name: 'Retrieve the tech', description: 'Secure the pre-war technology.' },
      { name: 'Deliver to the Brotherhood', description: 'Return the technology for your reward.' },
    ],
    tags: ['side', 'fetch', 'bos', 'science'],
  },
  {
    id: 'water_merchant_escort', name: 'Caravan Escort', type: 'side',
    description: 'A water merchant caravan needs an escort through dangerous territory.',
    stages: [
      { name: 'Join the caravan', description: 'Meet the caravan master and prepare to depart.' },
      { name: 'Guard the caravan', description: 'Protect the caravan from threats along the route.' },
      { name: 'Arrive at destination', description: 'Deliver the caravan safely.' },
    ],
    tags: ['side', 'escort', 'combat', 'trade'],
  },
  {
    id: 'hub_murder_mystery', name: 'Murder at the Hub', type: 'side',
    description: 'A prominent merchant has been found dead. The Hub police are stumped — or corrupt. Find the killer.',
    stages: [
      { name: 'Examine the crime scene', description: 'Investigate the murder site.' },
      { name: 'Question witnesses', description: 'Talk to people who knew the victim.' },
      { name: 'Follow the evidence', description: 'Track down leads and suspects.' },
      { name: 'Confront the killer', description: 'Bring the murderer to justice — or not.' },
    ],
    tags: ['side', 'mystery', 'investigation', 'social'],
  },
  {
    id: 'ghoul_diplomacy', name: 'Necropolis Negotiations', type: 'side',
    description: 'The ghouls of Necropolis need a human intermediary to negotiate with a nearby settlement.',
    stages: [
      { name: 'Meet the ghoul leader', description: 'Speak with Set in Necropolis.' },
      { name: 'Travel to the settlement', description: 'Deliver the ghoul proposal.' },
      { name: 'Negotiate terms', description: 'Broker a deal between the two groups.' },
      { name: 'Report back', description: 'Return with the settlement\'s answer.' },
    ],
    tags: ['side', 'diplomacy', 'social', 'ghoul'],
  },
  {
    id: 'chem_dealer', name: 'Breaking Bad Habits', type: 'side',
    description: 'A chem dealer is poisoning a settlement with tainted Jet. Stop the supply — by any means.',
    stages: [
      { name: 'Investigate the chem problem', description: 'Learn about the tainted chems.' },
      { name: 'Find the dealer', description: 'Track down the source of the bad chems.' },
      { name: 'Deal with the dealer', description: 'Confront them — violence, persuasion, or sabotage.' },
    ],
    tags: ['side', 'crime', 'moral_choice', 'settlement'],
  },
];

// ===== Action Outcome Templates =====

export const ACTION_OUTCOMES = {
  criticalSuccess: [
    'A flawless execution. {description} The wasteland rewards the skilled — and today, fortune favors you.',
    'Against all odds, you pull it off with style. {description} Even in this harsh world, moments of triumph exist.',
    'Perfection. {description} If anyone was watching, they\'d be impressed. But in the wasteland, the best witnesses are the ones who walk away.',
  ],
  success: [
    '{description} It\'s not elegant, but it gets the job done. Another small victory in the wasteland.',
    'You manage to {action}. {description} The wasteland is unforgiving, but today you came prepared.',
    '{description} Not bad for a day\'s work in the wastes.',
  ],
  partialSuccess: [
    'Not quite what you hoped for. {description} Still, it could have been worse. Much worse.',
    'You partially succeed — {description} The wasteland rarely gives you exactly what you want.',
    'Close, but not perfect. {description} You\'ll take what you can get.',
  ],
  failure: [
    'Things don\'t go as planned. {description} The wasteland teaches harsh lessons.',
    'You fail to {action}. {description} In the wastes, failure is just another word for experience — if you survive.',
    '{description} Not your finest moment. The wasteland doesn\'t care about your feelings.',
  ],
  criticalFailure: [
    'Everything goes wrong. {description} The wasteland is cruel, and today it reminds you just how cruel.',
    'A catastrophic failure. {description} You\'ll carry the scars of this one — literally or figuratively.',
    'Disaster. {description} The wasteland has a way of humbling even the most confident.',
  ],
};

export function pickTemplate(templates: string[]): string {
  return templates[Math.floor(Math.random() * templates.length)];
}
