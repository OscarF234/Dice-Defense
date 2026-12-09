import { coreId } from './coreRoster.js';
// Five purchased milestones + the base attack = six visible pip stages.
// Each entry is a reusable behavior operation with its own cadence and limits.
const skill = (name, description, op, values = {}) => ({ name, description, op, cadence: 5, cost: 150, ...values });
const paths = {
Dart: [
 ['Twin Darts','Every fifth impact launches a second dart at another enemy within 90 range (45% damage).','projectiles',{count:1,ratio:.45}],
 ['Pinning Point','Every fifth impact slows the target by 30% for 1.4s.','slow',{movement:.7,duration:1.4}],
 ['Needle Line','Every fifth impact pierces two enemies within 90 path units (35% damage).','pierce',{count:2,ratio:.35}],
 ['Triple Volley','Every eighth impact launches three darts at separate enemies (40% damage each).','projectiles',{cadence:8,count:3,ratio:.4}],
 ['Pin Cushion','Every eighth impact marks enemies within 70 range for 15% increased allied damage for 2s.','mark',{cadence:8,radius:70,strength:.15}]],
Cannon: [
 ['Aftershock','Every fifth impact causes a second explosion after 0.45s, 65 radius, 40% damage.','delayed',{radius:65,ratio:.4}],
 ['Concussion','Every fifth impact slows enemies within 65 range by 25% for 1.5s.','slow',{radius:65,movement:.75}],
 ['Shrapnel','Every fifth impact launches two shards at other enemies (30% damage).','projectiles',{count:2,ratio:.3}],
 ['Crater','Every eighth impact leaves a 3s damaging crater, 55 radius, 10% damage per second.','zone',{cadence:8,radius:55,duration:3,ratio:.1}],
 ['Siege Shell','Every eighth impact explodes again after 0.8s, 95 radius, 90% damage.','delayed',{cadence:8,radius:95,ratio:.9,delay:.8}]],
Sniper: [
 ['Through Shot','Every third impact pierces one additional enemy within 100 path units (60% damage).','pierce',{cadence:3,count:1,ratio:.6,range:100}],
 ['Exposed Weakness','Every third hit marks the target for 20% increased allied damage for 3s.','mark',{cadence:3,strength:.2,radius:0,duration:3}],
 ['Aim Discipline','Choose Precision: a second 60% shot at the same target, or Penetration: hit three enemies behind it.','specialize',{cadence:4,choices:['precision','penetration']}],
 ['Crippling Shot','Every fourth hit slows its target by 35% for 2s; bosses retain 65% speed.','slow',{cadence:4,movement:.65,duration:2}],
 ['Kill Corridor','Every sixth impact pierces four enemies along 160 path units (65% damage).','pierce',{cadence:6,count:4,range:160,ratio:.65}]],
Gatling: [
 ['Tracer','Every eighth hit marks its target for 12% increased allied damage for 2s.','mark',{cadence:8,strength:.12,radius:0}],
 ['Side Barrel','Every eighth impact fires one extra shot at another target (40% damage).','projectiles',{cadence:8,count:1,ratio:.4}],
 ['Suppressive Fire','Every eighth impact slows enemies in 55 range by 20% for 1s.','slow',{cadence:8,radius:55,movement:.8,duration:1}],
 ['Belt Feed','Every twelfth impact fires three secondary rounds (30% damage each).','projectiles',{cadence:12,count:3,ratio:.3}],
 ['Crossfire','Every twelfth impact pierces three enemies within 110 path units (40% damage).','pierce',{cadence:12,count:3,range:110,ratio:.4}]],
Piercing: [
 ['Long Needle','Every fourth impact pierces two additional enemies along 120 path units (45% damage).','pierce',{cadence:4,count:2,range:120,ratio:.45}],
 ['Barbed Tip','Every fourth hit applies a 3s bleed (12% attack damage per second).','poison',{cadence:4,ratio:.12,duration:3}],
 ['Pin Line','Every fourth impact slows enemies in 60 range by 25% for 1.5s.','slow',{cadence:4,radius:60,movement:.75}],
 ['Exit Wound','Every sixth impact launches two 45% secondary shots.','projectiles',{cadence:6,count:2,ratio:.45}],
 ['Rail Lance','Every sixth impact pierces five enemies along 180 path units (50% damage).','pierce',{cadence:6,count:5,range:180,ratio:.5}]],
Ricochet: [
 ['Extra Cushion','Every fourth impact chains once more at 45% damage.','chain',{cadence:4,count:1,ratio:.45}],
 ['Bank Shot','Every fourth impact marks enemies within 65 range for 12% increased allied damage.','mark',{cadence:4,radius:65,strength:.12}],
 ['Splitter Bounce','Every sixth impact launches two 35% secondary shots.','projectiles',{cadence:6,count:2,ratio:.35}],
 ['Stagger Bounce','Every sixth impact slows enemies in 70 range by 30% for 1.5s.','slow',{cadence:6,radius:70,movement:.7}],
 ['House Circuit','Every sixth impact chains through five extra enemies at 40% starting damage.','chain',{cadence:6,count:5,range:115,ratio:.4}]],
Mortar: [
 ['Double Fuse','Every third hit schedules a second 60% blast after 0.6s, 75 radius.','delayed',{cadence:3,delay:.6,radius:75,ratio:.6}],
 ['Smoke Screen','Every third impact leaves a 2s slowing field, 60 radius, 25% slow.','zone',{cadence:3,radius:60,duration:2,movement:.75,ratio:0}],
 ['Cluster Shell','Every fourth impact launches three 30% bomblets.','projectiles',{cadence:4,count:3,ratio:.3}],
 ['Burning Crater','Every fourth impact burns nearby enemies for 12% damage per second for 3s.','burn',{cadence:4,radius:70,ratio:.12,duration:3}],
 ['Carpet Salvo','Every fourth impact creates a delayed 100-radius blast at 90% damage.','delayed',{cadence:4,radius:100,ratio:.9,delay:1}]],
Executioner: [
 ['No Recovery','Every third hit blocks target healing for 3s.','burn',{cadence:3,ratio:.01,duration:3}],
 ['Next Contract','Every third impact fires a 50% shot at another low-health enemy.','projectiles',{cadence:3,count:1,ratio:.5}],
 ['Death Mark','Every fourth hit marks the target for 20% increased allied damage for 3s.','mark',{cadence:4,radius:0,strength:.2,duration:3}],
 ['Cull Line','Every fourth impact pierces two enemies for 55% damage.','pierce',{cadence:4,count:2,ratio:.55}],
 ['Final Judgment','Every sixth impact sends three 75% finishing projectiles toward low-health targets.','projectiles',{cadence:6,count:3,ratio:.75}]],
Frost: [
 ['Ice Shards','Every fourth impact launches two shards at other enemies (30% damage).','projectiles',{cadence:4,count:2,ratio:.3}],
 ['Permafrost','Every fourth impact leaves a 2.5s slowing field: 55 radius, 30% slow.','zone',{cadence:4,radius:55,duration:2.5,movement:.7,ratio:0}],
 ['Frozen Choice','Choose Shatter: a 75% area blast, or Deep Freeze: a brief area freeze every sixth impact.','specialize',{cadence:6,choices:['shatter','deep-freeze']}],
 ['Crystal Chain','Every sixth impact chains frost to three other targets at 35% damage.','chain',{cadence:6,count:3,ratio:.35}],
 ['Dragonfrost','Every eighth impact freezes enemies in 85 range for 0.65s; bosses are slowed.','slow',{cadence:8,radius:85,movement:0,duration:.65}]],
Lightning: [
 ['Forked Bolt','Every fourth impact adds two extra chain jumps at 40% damage.','chain',{cadence:4,count:2,ratio:.4}],
 ['Static Field','Every fourth impact leaves a 2s electric field, 55 radius, 12% damage per second.','zone',{cadence:4,radius:55,duration:2,ratio:.12}],
 ['Circuit Choice','Choose Network: four extra jumps, or Overload: a delayed 85% explosion.','specialize',{cadence:6,choices:['network','overload']}],
 ['Shock Lock','Every sixth impact slows enemies in 65 range by 35% for 1.5s.','slow',{cadence:6,radius:65,movement:.65}],
 ['Thunder Evolution','Every eighth impact chains to six additional enemies, 115 range, 55% starting damage.','chain',{cadence:8,count:6,range:115,ratio:.55}]],
Venom: [
 ['Seeping Toxin','Every fourth hit adds a separate 12% poison lasting 3s.','poison',{cadence:4,ratio:.12,duration:3}],
 ['Contagion','Every fourth impact poisons enemies within 65 range for 8% damage per second.','poison',{cadence:4,radius:65,ratio:.08,duration:3}],
 ['Toxic Pool','Every sixth impact leaves a 3s poison field, 55 radius, 15% damage per second.','zone',{cadence:6,radius:55,duration:3,ratio:.15}],
 ['Numbing Venom','Every sixth impact slows enemies in 65 range by 25% for 2s.','slow',{cadence:6,radius:65,movement:.75,duration:2}],
 ['Venom Bloom','Every eighth impact poisons enemies in 100 range for 20% damage per second for 4s.','poison',{cadence:8,radius:100,ratio:.2,duration:4}]],
Acid: [
 ['Corrosive Splash','Every fourth impact marks enemies in 55 range for 12% increased allied damage.','mark',{cadence:4,radius:55,strength:.12}],
 ['Acid Rain','Every fourth impact leaves a 2s damaging field, 55 radius, 10% damage per second.','zone',{cadence:4,radius:55,duration:2,ratio:.1}],
 ['Etched Shell','Every sixth impact pierces two enemies at 50% damage.','pierce',{cadence:6,count:2,ratio:.5}],
 ['Caustic Shards','Every sixth impact fires three 35% shards.','projectiles',{cadence:6,count:3,ratio:.35}],
 ['Meltdown','Every eighth impact exposes enemies in 90 range: 22% increased allied damage for 3s.','mark',{cadence:8,radius:90,strength:.22,duration:3}]],
Gale: [
 ['Crosswind','Every fourth impact slows nearby runners in 65 range by 25% for 1.5s.','slow',{cadence:4,radius:65,movement:.75}],
 ['Wind Tunnel','Every sixth impact pushes enemies in 65 range back 25 path units. Displacement recovery applies.','pull',{cadence:6,radius:65,distance:25}],
 ['Air Blades','Every sixth impact launches two 40% projectiles.','projectiles',{cadence:6,count:2,ratio:.4}],
 ['Headwind','Every eighth impact leaves a 2.5s field that slows by 35%.','zone',{cadence:8,radius:70,duration:2.5,movement:.65,ratio:0}],
 ['Typhoon','Every tenth impact pushes enemies in 100 range back 50 path units; bosses move one quarter as far.','pull',{cadence:10,radius:100,distance:50}]],
Gravity: [
 ['Gravity Well','Every fifth impact leaves a 2s field that slows by 25%.','zone',{radius:60,duration:2,movement:.75,ratio:0}],
 ['Compression','Every sixth impact pulls enemies in 85 range back 24 path units. Shared recovery prevents loops.','pull',{cadence:6,radius:85,distance:24}],
 ['Mass Driver','Every sixth impact chains to two targets at 45% damage.','chain',{cadence:6,count:2,ratio:.45}],
 ['Singularity','Every eighth impact leaves a 3s field: 70 radius, 12% damage per second, 30% slow.','zone',{cadence:8,radius:70,duration:3,ratio:.12,movement:.7}],
 ['Event Horizon','Every tenth impact pulls enemies in 110 range backward 45 path units and briefly groups them.','pull',{cadence:10,radius:110,distance:45}]],
Time: [
 ['Stasis Edge','Every fourth impact slows enemies within 65 range by 35% for 1.5s.','slow',{cadence:4,radius:65,movement:.65}],
 ['Afterimage','Every fifth impact fires a 45% echo projectile at another enemy.','projectiles',{count:1,ratio:.45}],
 ['Time Lock','Every sixth impact freezes enemies within 60 range for 0.45s; bosses retain 65% speed.','slow',{cadence:6,radius:60,movement:0,duration:.45}],
 ['Rewind','Every eighth impact rewinds enemies in 70 range by 25 path units.','pull',{cadence:8,radius:70,distance:25}],
 ['Stopped Clock','Every tenth impact creates a 4s stasis field, 85 radius, 35% slow.','zone',{cadence:10,radius:85,duration:4,movement:.65,ratio:0}]],
Silence: [
 ['Hush Pulse','Every fourth impact silences enemies in 50 range for 1s.','silence',{cadence:4,radius:50,duration:1}],
 ['Mute Signal','Every fifth impact fires two 30% projectiles at nearby enemies.','projectiles',{count:2,ratio:.3}],
 ['Broken Chant','Every sixth impact marks enemies in 60 range for 15% increased allied damage.','mark',{cadence:6,radius:60,strength:.15}],
 ['Quiet Zone','Every eighth impact slows enemies in 75 range by 25% for 2s.','slow',{cadence:8,radius:75,movement:.75,duration:2}],
 ['Grand Silence','Every tenth impact silences enemies in 95 range for 2.5s.','silence',{cadence:10,radius:95,duration:2.5}]],
Beacon: [
 ['Paint Targets','Every fourth impact spreads a 12% allied damage mark to enemies in 60 range.','mark',{cadence:4,radius:60,strength:.12}],
 ['Searchlight','Every fifth impact fires two 35% light bolts.','projectiles',{count:2,ratio:.35}],
 ['Signal Chain','Every sixth impact chains to three targets at 35% damage.','chain',{cadence:6,count:3,ratio:.35}],
 ['Guiding Light','Every eighth impact slows enemies in 80 range by 20% for 2s.','slow',{cadence:8,radius:80,movement:.8,duration:2}],
 ['All Seeing','Every tenth impact exposes enemies in 110 range for 22% increased allied damage for 3s.','mark',{cadence:10,radius:110,strength:.22,duration:3}]],
Dispel: [
 ['Barrier Break','Every third impact strips shield equal to 40% attack damage from enemies in 55 range.','shield',{cadence:3,radius:55,ratio:.4}],
 ['Disrupting Shards','Every fourth impact fires two 35% secondary shots.','projectiles',{cadence:4,count:2,ratio:.35}],
 ['Spell Break','Every fifth impact silences enemies in 60 range for 1s.','silence',{radius:60,duration:1}],
 ['Unravel','Every sixth impact marks enemies in 65 range for 15% increased allied damage.','mark',{cadence:6,radius:65,strength:.15}],
 ['Null Field','Every eighth impact strips shields equal to 100% attack damage in 90 range.','shield',{cadence:8,radius:90,ratio:1}]],
Warden: [
 ['Ward Shot','Every fourth impact launches a protective retaliation bolt at another enemy (40% damage).','projectiles',{cadence:4,count:1,ratio:.4}],
 ['Ward Breaker','Every fifth impact silences enemies within 55 range for 1s.','silence',{radius:55,duration:1}],
 ['Retaliate','Every sixth impact fires two 40% shots at nearby enemies.','projectiles',{cadence:6,count:2,ratio:.4}],
 ['Safe Passage','Every eighth impact gives its protected ally 15 extra range for 3s.','buff',{cadence:8,range:15,duration:3}],
 ['Sanctuary','Every tenth impact grants its chosen die 3s of debuff protection and 15% attack speed.','buff',{cadence:10,duration:3,protection:true,haste:1.15}]],
Haste: [
 ['Quick Beat','Every fifth impact grants its chosen die 12% attack speed for 2s. Strongest buff wins.','buff',{haste:1.12}],
 ['Relay Shot','Every sixth impact fires a 45% shot at another enemy.','projectiles',{cadence:6,count:1,ratio:.45}],
 ['Quick Recovery','Every sixth impact cleanses one debuff from its chosen die.','cleanse',{cadence:6}],
 ['Tempo Shift','Every eighth impact grants its chosen die 18% attack speed for 3s.','buff',{cadence:8,haste:1.18,duration:3}],
 ['Double Time','Every tenth impact grants its chosen die 24% attack speed for 4s.','buff',{cadence:10,haste:1.24,duration:4}]],
Scope: [
 ['Spotter Round','Every fifth hit marks its target for 15% increased allied damage.','mark',{radius:0,strength:.15}],
 ['Linked Sight','Every sixth impact grants its chosen die 20 extra range for 3s.','buff',{cadence:6,range:20,duration:3}],
 ['Line Up','Every sixth impact pierces two enemies at 40% damage.','pierce',{cadence:6,count:2,ratio:.4}],
 ['Target Lock','Every eighth impact grants its chosen die 30 extra range for 4s.','buff',{cadence:8,range:30,duration:4}],
 ['Overwatch','Every tenth impact pierces four enemies along 150 path units at 50% damage.','pierce',{cadence:10,count:4,range:150,ratio:.5}]],
Amplifier: [
 ['Power Link','Every fifth impact grants its chosen die 12% power for 2s.','buff',{power:1.12}],
 ['Feedback','Every sixth impact chains to two enemies at 35% damage.','chain',{cadence:6,count:2,ratio:.35}],
 ['Stable Signal','Every sixth impact cleanses one debuff from its chosen die.','cleanse',{cadence:6}],
 ['Overdrive','Every eighth impact grants its chosen die 18% power for 3s.','buff',{cadence:8,power:1.18,duration:3}],
 ['Resonance','Every tenth impact grants its chosen die 20% power and 12% attack speed for 4s.','buff',{cadence:10,power:1.2,haste:1.12,duration:4}]],
Catalyst: [
 ['Reaction Spark','Every fifth impact spreads a 3s poison, 8% attack damage per second, in 55 range.','poison',{radius:55,ratio:.08,duration:3}],
 ['Reagent','Every sixth impact grants its chosen die 12% power for 2s.','buff',{cadence:6,power:1.12}],
 ['Chain Reaction','Every sixth impact chains to three enemies at 30% damage.','chain',{cadence:6,count:3,ratio:.3}],
 ['Volatile Mix','Every eighth impact creates a 3s field, 65 radius, 12% damage per second.','zone',{cadence:8,radius:65,duration:3,ratio:.12}],
 ['Catalytic Bloom','Every tenth impact spreads poison in 95 range for 16% damage per second for 4s.','poison',{cadence:10,radius:95,ratio:.16,duration:4}]],
Conductor: [
 ['Cross Link','Every fifth impact chains to two extra targets at 35% damage.','chain',{count:2,ratio:.35}],
 ['Live Wire','Every sixth impact grants its chosen die 12% attack speed for 2s.','buff',{cadence:6,haste:1.12}],
 ['Relay Arc','Every sixth impact fires two 35% secondary shots.','projectiles',{cadence:6,count:2,ratio:.35}],
 ['Conductive Field','Every eighth impact leaves a 2.5s field, 60 radius, 12% damage per second.','zone',{cadence:8,radius:60,duration:2.5,ratio:.12}],
 ['Grand Circuit','Every tenth impact chains to six targets at 45% starting damage.','chain',{cadence:10,count:6,ratio:.45}]],
Oracle: [
 ['Foresight','Every fifth hit marks its target for 15% increased allied damage.','mark',{radius:0,strength:.15}],
 ['Good Omen','Every sixth impact grants its chosen die 12% attack speed for 2s.','buff',{cadence:6,haste:1.12}],
 ['Fated Echo','Every sixth impact fires two 40% secondary shots.','projectiles',{cadence:6,count:2,ratio:.4}],
 ['Clear Future','Every eighth impact cleanses one debuff from its chosen die.','cleanse',{cadence:8}],
 ['Destiny','Every tenth impact grants its chosen die 18% power and 15% attack speed for 3s.','buff',{cadence:10,power:1.18,haste:1.15,duration:3}]],
Mint: [
 ['Stamped Coin','Every fifth impact marks a target for a capped 10% bonus chip reward.','bounty',{strength:.1,radius:0}],
 ['Coin Spray','Every sixth impact fires two 30% secondary shots.','projectiles',{cadence:6,count:2,ratio:.3}],
 ['Mint Network','Every sixth impact spreads a capped 10% reward mark in 60 range.','bounty',{cadence:6,radius:60,strength:.1}],
 ['Security Ink','Every eighth impact slows marked groups in 70 range by 25% for 2s.','slow',{cadence:8,radius:70,movement:.75,duration:2}],
 ['Reserve Fund','Every tenth impact spreads a capped 18% reward mark in 100 range for 5s.','bounty',{cadence:10,radius:100,strength:.18,duration:5}]],
Bounty: [
 ['Contract','Every fourth impact spreads a capped 12% reward mark in 50 range.','bounty',{cadence:4,radius:50,strength:.12}],
 ['Tracking Shot','Every fifth impact fires one 45% secondary shot.','projectiles',{count:1,ratio:.45}],
 ['Wanted','Every sixth hit marks its target for 18% increased allied damage for 3s.','mark',{cadence:6,radius:0,strength:.18,duration:3}],
 ['Network','Every eighth impact spreads a capped 16% reward mark in 80 range.','bounty',{cadence:8,radius:80,strength:.16}],
 ['House Contract','Every tenth impact spreads a capped 22% reward mark in 110 range for 5s.','bounty',{cadence:10,radius:110,strength:.22,duration:5}]],
Loaded: [
 ['Second Chance','Every fifth impact fires one 45% secondary shot at its target.','projectiles',{count:1,ratio:.45,same:true}],
 ['Loaded Chamber','Every sixth impact fires two 35% secondary shots.','projectiles',{cadence:6,count:2,ratio:.35}],
 ['Doubles','Every sixth impact chains to two enemies at 40% damage.','chain',{cadence:6,count:2,ratio:.4}],
 ['Winning Hand','Every eighth impact marks enemies in 70 range for 15% increased allied damage.','mark',{cadence:8,radius:70,strength:.15}],
 ['Jackpot Evolution','Every tenth impact explodes after 0.6s, 95 radius, 100% damage.','delayed',{cadence:10,radius:95,ratio:1,delay:.6}]],
Battery: [
 ['Stored Spark','Every fifth impact chains to one enemy at 45% damage.','chain',{count:1,ratio:.45}],
 ['Discharge','Every sixth impact fires two 35% secondary shots.','projectiles',{cadence:6,count:2,ratio:.35}],
 ['Power Share','Every sixth impact grants its chosen die 15% power for 2s.','buff',{cadence:6,power:1.15}],
 ['Capacitor Field','Every eighth impact leaves a 3s field, 65 radius, 12% damage per second.','zone',{cadence:8,radius:65,duration:3,ratio:.12}],
 ['Full Charge','Every tenth impact chains to five targets at 55% starting damage.','chain',{cadence:10,count:5,ratio:.55}]]
};
export const CORE_SKILLS = Object.fromEntries(Object.entries(paths).map(([name, nodes]) => [coreId(name), nodes.map(args => { const node = skill(...args); if (node.op === 'buff') node.description += ' Bonuses add percentage points to the strongest innate aura; milestone buffs use the strongest final value.'; return node; })]));
export const CORE_SPECIALIZATIONS = Object.fromEntries(Object.entries(CORE_SKILLS).filter(([,nodes]) => nodes.some(n => n.choices))
    .map(([id,nodes]) => [id, nodes.find(n => n.choices).choices]));
