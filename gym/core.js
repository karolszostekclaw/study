(typeof self === 'undefined' ? globalThis : self)['GymSet:core.js'] = 'set-b860b1a363';   // the same in all scripts of one version, written by `npm run stamp`
/* Gym logic without any screen code: exercises, plans, sessions, recovery, readiness.
   The recovery and readiness numbers are simple rules with assumed constants, not a trained model. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Gym = m; })(typeof self !== 'undefined' ? self : this, function () {
  const HOUR = 3600e3, DAY = 24 * HOUR;
  // Hours for fatigue to fall to about a third. Set so that five hard sets are 90% recovered after about 2 days (upper body) or 3 (lower body).
  // The split between single muscles is a guess; soreness reports adjust it. Sources and reasons: docs/MODEL.md.
  const MUSCLES = { chest: ['Chest', 24], frontdelt: ['Front shoulders', 24], sidedelt: ['Side shoulders', 20], reardelt: ['Rear shoulders and cuff', 20], triceps: ['Triceps', 24], biceps: ['Biceps', 24], forearms: ['Forearms', 20], lats: ['Lats', 24], upperback: ['Upper back', 24], lowerback: ['Lower back', 36], abs: ['Abs', 20], glutes: ['Glutes', 34], quads: ['Quads', 34], hamstrings: ['Hamstrings', 34], calves: ['Calves', 24] };
  // One line per exercise: id | name | main muscles | assisting muscles | unit (kg, bw = added weight, body = no weight) | weight step |
  // movement, then flags (one = one side at a time, hold = timed, fast = explosive) | joints under load | equipment (space = and, / = or) |
  // fatigue for the whole body, 1 to 5 (guess) | seconds for one set, both sides together, without rest (guess). Reasons and limits: docs/EXERCISES.md.
  const X = `
# squat
high-bar-squat|High-bar squat|quads glutes|hamstrings lowerback|kg|2.5|squat|knee hip back|barbell rack|5|35
low-bar-squat|Low-bar squat|quads glutes|hamstrings lowerback|kg|2.5|squat|knee hip back|barbell rack|5|35
back-squat|Back squat|quads glutes|lowerback|kg|2.5|squat|knee hip back|barbell rack|5|35
front-squat|Front squat|quads|glutes upperback|kg|2.5|squat|knee hip back wrist|barbell rack|4|35
paused-squat|Paused squat|quads glutes|hamstrings lowerback|kg|2.5|squat|knee hip back|barbell rack|5|45
box-squat|Box squat|quads glutes|hamstrings lowerback|kg|2.5|squat|knee hip back|barbell rack box|4|40
safety-bar-squat|Safety-bar squat|quads glutes|hamstrings upperback lowerback|kg|2.5|squat|knee hip back|safetybar rack|5|35
smith-squat|Smith machine squat|quads glutes|lowerback|kg|2.5|squat|knee hip back|machines|4|35
hack-squat|Hack squat machine|quads|glutes|kg|5|squat|knee hip|machines|3|35
leg-press|Leg press|quads glutes||kg|5|squat|knee hip|machines|3|35
goblet-squat|Goblet squat|quads glutes|upperback abs|kg|2|squat|knee hip|dumbbells/kettlebell|2|35
bodyweight-squat|Bodyweight squat|quads|glutes|body|1|squat|knee hip||1|30
# one leg
bulgarian-split-squat|Bulgarian split squat|quads glutes|hamstrings|kg|2|lunge one|knee hip|dumbbells bench|3|70
split-squat|Split squat|quads glutes|hamstrings|kg|2|lunge one|knee hip|dumbbells|2|70
walking-lunge|Walking lunge|quads glutes|hamstrings|kg|2|lunge one|knee hip|dumbbells|3|60
reverse-lunge|Reverse lunge|quads glutes|hamstrings|kg|2|lunge one|knee hip|dumbbells|2|60
lateral-lunge|Lateral lunge|quads glutes|hamstrings|kg|2|lunge one|knee hip|dumbbells/kettlebell|2|60
step-up|Step-up|quads glutes|hamstrings|kg|2|lunge one|knee hip|dumbbells box/bench|2|60
pistol-squat|Pistol squat|quads glutes|abs|body|1|lunge one|knee hip ankle||2|60
# hinge
deadlift|Conventional deadlift|glutes hamstrings lowerback|quads upperback forearms|kg|2.5|hinge|hip back knee|barbell|5|35
sumo-deadlift|Sumo deadlift|glutes quads|hamstrings lowerback upperback forearms|kg|2.5|hinge|hip back knee|barbell|5|35
trap-bar-deadlift|Trap-bar deadlift|glutes quads hamstrings|lowerback upperback forearms|kg|2.5|hinge|hip back knee|trapbar|5|35
paused-deadlift|Paused deadlift|glutes hamstrings lowerback|quads upperback forearms|kg|2.5|hinge|hip back knee|barbell|5|45
deficit-deadlift|Deficit deadlift|glutes hamstrings lowerback|quads upperback forearms|kg|2.5|hinge|hip back knee|barbell|5|40
block-pull|Block pull|glutes hamstrings lowerback|upperback forearms|kg|2.5|hinge|hip back|barbell rack|4|35
romanian-deadlift|Romanian deadlift|hamstrings glutes|lowerback forearms|kg|2.5|hinge|hip back|barbell|4|40
db-romanian-deadlift|Dumbbell Romanian deadlift|hamstrings glutes|lowerback forearms|kg|2|hinge|hip back|dumbbells|3|40
single-leg-rdl|Single-leg Romanian deadlift|hamstrings glutes|lowerback|kg|2|hinge one|hip ankle|dumbbells/kettlebell|2|70
good-morning|Good morning|hamstrings glutes lowerback||kg|2.5|hinge|hip back|barbell rack|4|40
kettlebell-swing|Kettlebell swing|glutes hamstrings|lowerback forearms|kg|4|hinge fast|hip back|kettlebell/dumbbells|3|30
# hip extension without a loaded back, hips sideways
hip-thrust|Barbell hip thrust|glutes|hamstrings quads|kg|5|bridge|hip|barbell bench|3|35
single-leg-hip-thrust|Single-leg hip thrust|glutes|hamstrings|body|1|bridge one|hip|bench|1|60
glute-bridge|Glute bridge|glutes|hamstrings|body|1|bridge|hip||1|30
cable-pull-through|Cable pull-through|glutes hamstrings||kg|2.5|bridge|hip|cable|2|35
cable-kickback|Cable glute kickback|glutes||kg|1.25|bridge one|hip|cable|1|60
hip-abduction|Hip abduction machine|glutes||kg|5|hipside|hip|machines|1|35
band-side-steps|Band side steps|glutes||body|1|hipside|hip|band|1|40
copenhagen-plank|Copenhagen plank|abs||body|1|hipside one hold|hip knee|bench|2|50
# back extension
back-extension|Back extension|lowerback glutes|hamstrings|bw|2.5|backext|hip back|ghd|2|35
reverse-hyper|Reverse hyperextension|glutes lowerback|hamstrings|kg|5|backext|hip|ghd|2|35
bird-dog|Bird dog|lowerback abs|glutes|body|1|backext one|back||1|50
# leg isolation
leg-extension|Leg extension|quads||kg|2.5|kneeext|knee|machines|1|35
sissy-squat|Sissy squat|quads||body|1|kneeext|knee||2|35
spanish-squat|Spanish squat hold|quads||body|1|kneeext hold|knee|band|1|45
leg-curl|Leg curl|hamstrings|calves|kg|2.5|kneeflex|knee|machines|1|35
nordic-curl|Nordic hamstring curl|hamstrings|calves|body|1|kneeflex|knee||3|35
slider-leg-curl|Slider leg curl|hamstrings|glutes|body|1|kneeflex|knee hip||2|35
leg-press-calf-raise|Leg-press calf raise|calves||kg|5|calf|ankle|machines|1|40
standing-calf-raise|Standing calf raise|calves||kg|5|calf|ankle|machines|1|40
seated-calf-raise|Seated calf raise|calves||kg|2.5|calf|ankle|machines|1|40
single-leg-calf-raise|Single-leg calf raise|calves||bw|2|calf one|ankle||1|70
# olympic lifts and fast pulls
power-clean|Power clean|glutes|quads hamstrings upperback|kg|2.5|clean fast|hip knee back shoulder wrist|barbell|4|25
hang-power-clean|Hang power clean|glutes|quads hamstrings upperback|kg|2.5|clean fast|hip knee back shoulder wrist|barbell|4|25
power-snatch|Power snatch|glutes|quads hamstrings upperback sidedelt|kg|2.5|clean fast|hip knee back shoulder|barbell|4|25
clean-pull|Clean pull|glutes hamstrings|quads upperback lowerback forearms|kg|2.5|clean fast|hip knee back|barbell|4|25
push-press|Push press|frontdelt|triceps sidedelt quads|kg|2.5|vpush fast|shoulder elbow knee|barbell rack|4|25
# jumps
drop-jump|Drop jump|calves|quads glutes|body|1|jump fast|ankle knee|box|2|25
box-jump|Box jump|quads glutes|calves|body|1|jump fast|ankle knee|box|1|25
countermovement-jump|Countermovement jump|quads glutes|calves|body|1|jump fast|ankle knee||1|20
broad-jump|Broad jump|glutes quads|calves hamstrings|body|1|jump fast|ankle knee||2|25
approach-jump|Volleyball approach jump|quads calves|glutes|body|1|jump fast|ankle knee||2|40
pogo-jump|Pogo jumps|calves||body|1|jump fast|ankle||1|20
trap-bar-jump|Trap-bar jump|quads glutes|calves|kg|2.5|jump fast|ankle knee hip back|trapbar|3|25
single-leg-bound|Single-leg bounds|glutes calves|quads hamstrings|body|1|jump one fast|ankle knee hip||2|40
# horizontal push
bench-press|Bench press|chest|frontdelt triceps|kg|2.5|hpush|shoulder elbow wrist|barbell rack bench|4|35
paused-bench-press|Paused bench press|chest|frontdelt triceps|kg|2.5|hpush|shoulder elbow wrist|barbell rack bench|4|40
close-grip-bench|Close-grip bench press|chest triceps|frontdelt|kg|2.5|hpush|shoulder elbow wrist|barbell rack bench|4|35
incline-bench|Incline bench press|chest frontdelt|triceps|kg|2.5|hpush|shoulder elbow wrist|barbell rack bench|4|35
floor-press|Floor press|chest triceps|frontdelt|kg|2.5|hpush|shoulder elbow wrist|barbell/dumbbells|3|35
db-bench|Dumbbell bench press|chest|frontdelt triceps|kg|2|hpush|shoulder elbow|dumbbells bench|3|40
incline-db-bench|Incline dumbbell press|chest frontdelt|triceps|kg|2|hpush|shoulder elbow|dumbbells bench|3|40
machine-chest-press|Machine chest press|chest|frontdelt triceps|kg|2.5|hpush|shoulder elbow|machines|2|35
push-up|Push-up|chest|triceps frontdelt|body|1|hpush|shoulder elbow wrist||2|30
ring-push-up|Ring push-up|chest|triceps frontdelt abs|body|1|hpush|shoulder elbow|rings|2|35
dip|Weighted dip|chest triceps|frontdelt|bw|1.25|dip|shoulder elbow|dipbars/rings|3|35
bench-dip|Bench dip|triceps|chest frontdelt|body|1|dip|shoulder elbow wrist|bench|2|30
planche|Planche progression|frontdelt|chest triceps abs|body|1|armpush hold|shoulder elbow wrist||3|15
cable-fly|Cable fly|chest||kg|1.25|fly|shoulder|cable|1|40
db-fly|Dumbbell fly|chest||kg|1|fly|shoulder|dumbbells bench|1|40
pec-deck|Pec deck|chest||kg|2.5|fly|shoulder|machines|1|35
# vertical push
overhead-press|Overhead press|frontdelt|triceps sidedelt|kg|1.25|vpush|shoulder elbow back|barbell rack|3|35
seated-db-press|Seated dumbbell press|frontdelt|triceps sidedelt|kg|2|vpush|shoulder elbow|dumbbells bench|3|40
one-arm-db-press|One-arm dumbbell press|frontdelt|triceps sidedelt abs|kg|2|vpush one|shoulder elbow|dumbbells/kettlebell|2|70
landmine-press|Landmine press|frontdelt chest|triceps abs|kg|1.25|vpush one|shoulder elbow|barbell|2|70
machine-shoulder-press|Machine shoulder press|frontdelt|triceps sidedelt|kg|2.5|vpush|shoulder elbow|machines|2|35
handstand-push-up|Handstand push-up|frontdelt triceps|sidedelt|body|1|vpush|shoulder elbow wrist||3|30
pike-push-up|Pike push-up|frontdelt|triceps sidedelt|body|1|vpush|shoulder elbow wrist||2|30
# vertical pull
pull-up|Weighted pull-up|lats|biceps upperback forearms|bw|1.25|vpull|shoulder elbow|pullupbar/rings|3|35
chin-up|Weighted chin-up|lats biceps|upperback forearms|bw|1.25|vpull|shoulder elbow|pullupbar/rings|3|35
neutral-pull-up|Neutral-grip pull-up|lats|biceps upperback forearms|bw|1.25|vpull|shoulder elbow|pullupbar/rings|3|35
lat-pulldown|Lat pulldown|lats|biceps|kg|2.5|vpull|shoulder elbow|cable|2|35
one-arm-pulldown|One-arm lat pulldown|lats|biceps|kg|1.25|vpull one|shoulder elbow|cable|1|70
front-lever|Front lever progression|lats|abs upperback|body|1|armpull hold|shoulder elbow|pullupbar/rings|3|15
straight-arm-pulldown|Straight-arm pulldown|lats|triceps|kg|1.25|armpull|shoulder|cable|1|35
db-pullover|Dumbbell pullover|lats|chest triceps|kg|2|armpull|shoulder|dumbbells bench|2|40
dead-hang|Dead hang|forearms|lats|body|1|grip hold|shoulder wrist|pullupbar/rings|1|40
# horizontal pull
barbell-row|Barbell row|upperback lats|biceps lowerback reardelt|kg|2.5|hpull|shoulder elbow back|barbell|4|35
pendlay-row|Pendlay row|upperback lats|biceps lowerback reardelt|kg|2.5|hpull|shoulder elbow back|barbell|4|35
meadows-row|Meadows row|lats upperback|biceps reardelt|kg|1.25|hpull one|shoulder elbow back|barbell|2|70
db-row|One-arm dumbbell row|lats upperback|biceps reardelt|kg|2|hpull one|shoulder elbow|dumbbells bench|2|70
chest-supported-row|Chest-supported dumbbell row|upperback lats|biceps reardelt|kg|2|hpull|shoulder elbow|dumbbells bench|2|40
cable-row|Cable row|upperback lats|biceps|kg|2.5|hpull|shoulder elbow|cable|2|35
machine-row|Machine row|upperback lats|biceps reardelt|kg|2.5|hpull|shoulder elbow|machines|2|35
inverted-row|Inverted row|upperback lats|biceps reardelt|body|1|hpull|shoulder elbow|barbell rack/rings|2|35
shrug|Barbell shrug|upperback|forearms|kg|2.5|shrug|shoulder|barbell|2|35
# shoulders
lateral-raise|Lateral raise|sidedelt||kg|1|raise|shoulder|dumbbells|1|40
cable-lateral-raise|Cable lateral raise|sidedelt||kg|1.25|raise one|shoulder|cable|1|70
upright-row|Upright row|sidedelt|upperback biceps|kg|1.25|raise|shoulder elbow wrist|barbell/dumbbells|2|35
face-pull|Face pull|reardelt|upperback|kg|1.25|cuff|shoulder|cable|1|40
rear-delt-fly|Rear-delt fly|reardelt|upperback|kg|1|cuff|shoulder|dumbbells|1|40
reverse-pec-deck|Reverse pec deck|reardelt|upperback|kg|2.5|cuff|shoulder|machines|1|35
band-pull-apart|Band pull-apart|reardelt|upperback|body|1|cuff|shoulder|band|1|30
cable-external-rotation|90/90 cable external rotation|reardelt||kg|1.25|cuff one|shoulder|cable|1|60
side-lying-external-rotation|Side-lying external rotation|reardelt||kg|0.5|cuff one|shoulder|dumbbells|1|60
barbell-pass-through|Barbell pass-through|reardelt|frontdelt upperback|kg|2.5|cuff|shoulder|barbell|1|40
scapular-push-up|Scapular push-up|chest|frontdelt|body|1|scap|shoulder wrist||1|30
# arms and grip
biceps-curl|Biceps curl|biceps|forearms|kg|1|curl|elbow|dumbbells/barbell/cable|1|35
barbell-curl|Barbell curl|biceps|forearms|kg|1.25|curl|elbow wrist|barbell|1|35
hammer-curl|Hammer curl|biceps forearms||kg|1|curl|elbow|dumbbells|1|40
incline-curl|Incline dumbbell curl|biceps||kg|1|curl|elbow shoulder|dumbbells bench|1|40
preacher-curl|Preacher curl|biceps||kg|1.25|curl|elbow|machines|1|35
triceps-extension|Triceps extension|triceps||kg|1.25|armext|elbow|cable/dumbbells|1|35
triceps-pushdown|Triceps pushdown|triceps||kg|1.25|armext|elbow|cable|1|35
overhead-triceps-extension|Overhead triceps extension|triceps||kg|1.25|armext|elbow shoulder|cable/dumbbells|1|35
skull-crusher|Skull crusher|triceps||kg|1.25|armext|elbow|barbell bench|1|40
wrist-curl|Wrist curl|forearms||kg|1|grip|wrist|dumbbells/barbell|1|35
farmers-walk|Farmer's walk|forearms upperback|abs glutes|kg|2|carry hold|shoulder wrist back|dumbbells/kettlebell/trapbar|3|40
suitcase-carry|Suitcase carry|abs forearms|upperback|kg|2|carry one hold|wrist back|dumbbells/kettlebell|2|70
# trunk
weighted-sit-up|Weighted sit-up|abs||bw|1.25|crunch|back||1|35
cable-crunch|Cable crunch|abs||kg|2.5|crunch|back|cable|1|35
hanging-leg-raise|Hanging leg raise|abs|forearms|body|1|crunch|hip shoulder|pullupbar/rings|2|35
plank|Plank|abs||body|1|brace hold|shoulder||1|45
side-plank|Side plank|abs||body|1|brace one hold|shoulder||1|70
dead-bug|Dead bug|abs||body|1|brace|||1|45
hollow-hold|Hollow hold|abs||body|1|brace hold|||1|30
ab-wheel-rollout|Ab-wheel rollout|abs|lats|body|1|brace|shoulder|wheel|2|35
single-arm-rollout|Single-arm rollout|abs|lats|body|1|brace one|shoulder|wheel|2|60
pallof-press|Pallof press|abs||kg|1.25|twist one|back|cable/band|1|60
cable-spike-rotation|Cable spike rotation|abs|frontdelt lats|kg|1.25|twist one|back shoulder|cable|1|60
cable-woodchop|Cable woodchop|abs||kg|1.25|twist one|back|cable|1|60
med-ball-slam|Medicine-ball slam|abs lats|frontdelt|kg|1|throw fast|shoulder|medball|2|25
med-ball-rotational-throw|Medicine-ball rotational throw|abs|frontdelt glutes|kg|1|throw one fast|shoulder|medball|2|40
# mobility: never counted as fatigue or hard sets
couch-stretch|Couch stretch|||body|1|mobility one hold|hip knee||1|90
hip-90-90|90/90 hip switches|||body|1|mobility|hip||1|60
deep-squat-hold|Deep squat hold|||body|1|mobility hold|hip knee ankle||1|60
ankle-rock|Knee-to-wall ankle rocks|||body|1|mobility one|ankle||1|60
worlds-greatest-stretch|Lunge with rotation|||body|1|mobility one|hip back||1|70
thoracic-rotation|Upper-back rotation|||body|1|mobility one|back||1|60
shoulder-dislocate|Band shoulder pass-through|||body|1|mobility|shoulder|band|1|40
hamstring-stretch|Hamstring stretch|||body|1|mobility one hold|hip||1|80`;
  const words = s => s ? s.split(' ') : [];
  const LIB = Object.fromEntries(X.split('\n').filter(l => l && l[0] !== '#').map(l => { const [id, name, main, assist, unit, step, move, joints, equip, fatigue, secs] = l.split('|'), [kind, ...flags] = words(move); return [id, { id, name, main: words(main), assist: words(assist), unit, step: +step, move: kind, flags, joints: words(joints), equip: words(equip).map(e => e.split('/')), fatigue: +fatigue, secs: +secs }]; }));
  // Hard-set equivalents per hour at full effort. Rough assumptions.
  const ACTIVITIES = { volleyball: ['Volleyball', { quads: 2, calves: 2.5, glutes: 1.5, hamstrings: 1, frontdelt: 1.5, reardelt: 1.5, abs: 1 }], intervals: ['Bike or rower intervals', { quads: 4, glutes: 2, calves: 1, hamstrings: 1 }], run: ['Run', { calves: 3, quads: 2, hamstrings: 2, glutes: 1.5 }], climbing: ['Climbing', { forearms: 4, lats: 2.5, biceps: 2, upperback: 1.5 }], other: ['Other', {}] };
  const num = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), clone = v => JSON.parse(JSON.stringify(v));
  const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function info(ex, plan) {
    const own = plan && plan.exercises && plan.exercises[ex], lib = LIB[ex];
    if (own || lib) { const x = { id: ex, name: ex, main: [], assist: [], unit: 'kg', step: 2.5, ...lib, ...own }; x.main ??= []; x.assist ??= []; x.unit ??= 'kg'; x.step ??= 2.5; return x; /* a file may say null */ } return { id: ex, name: ex.replace(/-/g, ' '), main: [], assist: [], unit: 'kg', step: 2.5 };
  }

  // The nearest weight he really has: `step` apart, starting from `base`. Only where he set it himself (then `base` is a number); `way` -1 or 1 takes the next one down or up.
  function snap(kg, x, way = 0) { if (!num(kg) || !num(x.base)) return kg; const n = (kg - x.base) / x.step, k = way < 0 ? Math.floor(n + 1e-9) : way > 0 ? Math.ceil(n - 1e-9) : Math.round(n), v = x.base + k * x.step; return +(x.unit === 'kg' && v <= 0 ? x.base > 0 ? x.base : x.step : v).toFixed(2); }
  // His own steps live with the plan's exercises, so they go along with reviews, new plans and backups. The weights in the plan move to ones he has.
  function setStep(plan, ex, step, one) { const p = clone(plan), x = info(ex, p), base = +(((one % step) + step) % step).toFixed(3), own = { ...((p.exercises || {})[ex] || { name: x.name }), step, base: base > step - 1e-6 ? 0 : base }; p.exercises = { ...(p.exercises || {}), [ex]: own }; for (const w of p.workouts) for (const e of w.exercises) if (e.ex === ex) for (const s of [...e.sets, ...(e.before || [])]) if (num(s.kg)) s.kg = snap(s.kg, { ...x, ...own }); return p; }

  /* ---- how alike two exercises are, 0 to 1 ---- */
  // Movements that are not the same but related. Judgement, checked against tests/similar.txt.
  const KIN = { 'squat lunge': .7, 'squat kneeext': .4, 'squat hinge': .3, 'lunge kneeext': .3, 'lunge hinge': .3, 'hinge bridge': .5, 'hinge backext': .5, 'hinge clean': .5, 'bridge backext': .5, 'bridge hipside': .3, 'bridge kneeflex': .2, 'jump clean': .4, 'jump squat': .2, 'jump calf': .3, 'hpush dip': .6, 'hpush fly': .5, 'hpush vpush': .4, 'hpush scap': .4, 'dip vpush': .3, 'dip armext': .3, 'armpush hpush': .5, 'armpush vpush': .5, 'armpush dip': .4, 'hpush armext': .2, 'vpush raise': .3, 'vpull hpull': .5, 'vpull armpull': .6, 'vpull curl': .2, 'hpull curl': .2, 'hpull cuff': .4, 'hpull shrug': .3, 'cuff raise': .3, 'grip carry': .5, 'crunch brace': .4, 'crunch twist': .3, 'brace twist': .4, 'brace armpull': .2, 'brace carry': .3, 'twist throw': .6, 'throw crunch': .2 };
  const kin = (a, b) => a === b ? 1 : KIN[a + ' ' + b] || KIN[b + ' ' + a] || 0;
  const overlap = (a, b) => { const all = new Set([...a, ...b]); return all.size ? [...all].filter(x => a.includes(x) && b.includes(x)).length / all.size : 1; };
  // Muscles as a direction: main counts 1, assisting half.
  function muscleMatch(a, b) { const v = x => Object.fromEntries([...x.assist.map(m => [m, .5]), ...x.main.map(m => [m, 1])]), p = v(a), q = v(b), len = o => Math.sqrt(Object.values(o).reduce((s, n) => s + n * n, 0)); return len(p) && len(q) ? Object.keys(p).reduce((s, m) => s + p[m] * (q[m] || 0), 0) / (len(p) * len(q)) : len(p) === len(q) ? 1 : 0; }
  // Muscles 40%, movement 35%, joints 10%, one side/timed/explosive 8%, equipment 7%. Exercises a plan defines itself have no movement, so they are compared by muscles only.
  function similar(a, b, plan) {
    if (a === b) return 1; const p = info(a, plan), q = info(b, plan), m = muscleMatch({ main: p.main || [], assist: p.assist || [] }, { main: q.main || [], assist: q.assist || [] }), x = LIB[a], y = LIB[b]; if (!x || !y) return .8 * m;
    return .4 * m + .35 * kin(x.move, y.move) + .1 * overlap(x.joints, y.joints) + .08 * overlap(x.flags, y.flags) + .07 * overlap(x.equip.flat(), y.equip.flat());
  }
  // Sets for another exercise in the same place: timed ones get seconds, the others reps.
  const fitSets = (ex, sets) => { const x = LIB[ex]; return !x ? sets : sets.map(s => x.flags.includes('hold') ? s.secs != null ? s : { ...s, reps: null, secs: 30 } : s.reps != null ? s : { ...s, secs: null, reps: 8 }); };
  const alternatives = (ex, plan) => [...new Set([...Object.keys((plan && plan.exercises) || {}), ...Object.keys(LIB)])].filter(id => id !== ex).map(id => ({ id, like: similar(ex, id, plan) })).sort((a, b) => b.like - a.like);

  /* ---- plans ---- */
  function checkPlan(p) {
    const bad = [], say = (c, m) => { if (!c) bad.push(m); }, range = (v, a, b) => v == null || (num(v) && v >= a && v <= b);
    if (!p || typeof p !== 'object' || p.schema !== 'gym-plan/1') return ['This is not a workout plan (schema must be "gym-plan/1").'];
    say(typeof p.name === 'string' && p.name, 'The plan needs a name.');
    if (p.exercises != null) { if (typeof p.exercises !== 'object' || Array.isArray(p.exercises)) return bad.concat('"exercises" must be an object.');
      for (const [id, e] of Object.entries(p.exercises)) { say(e && typeof e.name === 'string', `Exercise ${id} needs a name.`); if (!e) continue; for (const k of ['main', 'assist']) say(e[k] == null || (Array.isArray(e[k]) && e[k].every(m => MUSCLES[m])), `Exercise ${id}: unknown muscle in "${k}".`); say(e.unit == null || ['kg', 'bw', 'body'].includes(e.unit), `Exercise ${id}: unit must be kg, bw or body.`); say(e.step == null || (num(e.step) && e.step > 0), `Exercise ${id}: step must be above 0.`); say(e.base == null || (num(e.base) && e.base >= 0 && e.base <= 500), `Exercise ${id}: base must be 0-500 kg.`); } }
    say(p.goalBodyweight == null || (num(p.goalBodyweight) && p.goalBodyweight >= 30 && p.goalBodyweight <= 300), '"goalBodyweight" must be 30-300 kg.');
    if (p.goals != null) { if (!Array.isArray(p.goals)) return bad.concat('"goals" must be a list.'); for (const g of p.goals) say(g && (LIB[g.ex] || (p.exercises && p.exercises[g.ex])) && ((num(g.kg) && g.kg > 0 && g.kg <= 1000) || (num(g.xbw) && g.xbw > 0 && g.xbw <= 10)), 'Each goal needs a known "ex" and "kg" or "xbw".'); }
    if (!Array.isArray(p.workouts) || !p.workouts.length) return bad.concat('The plan has no workouts.');
    const ids = new Set();
    p.workouts.forEach((w, i) => {
      const at = `Workout ${i + 1}`; if (!w || typeof w.id !== 'string' || typeof w.name !== 'string' || !Array.isArray(w.exercises)) return bad.push(`${at} needs id, name and exercises.`);
      say(!ids.has(w.id), `${at}: the id "${w.id}" is used twice.`); ids.add(w.id);
      w.exercises.forEach((e, j) => {
        const a2 = `${w.name}, exercise ${j + 1}`; if (!e || typeof e.ex !== 'string' || !Array.isArray(e.sets) || !e.sets.length) return bad.push(`${a2} needs "ex" and at least one set.`);
        say(LIB[e.ex] || (p.exercises && p.exercises[e.ex]), `${a2}: "${e.ex}" is unknown. Define it under "exercises".`); say(range(e.rest, 0, 1800), `${a2}: rest must be 0-1800 seconds.`); say(e.note == null || typeof e.note === 'string', `${a2}: the note must be text.`);
        e.sets.forEach(s => say(s && range(s.reps, 0, 200) && range(s.kg, info(e.ex, p).unit === 'bw' ? -200 : 0, 1000) && range(s.rpe, 1, 10) && range(s.secs, 0, 7200) && (s.reps != null || s.secs != null), `${a2}: every set needs reps or secs, within normal limits.`));
      });
    });
    return [...new Set(bad)];
  }

  /* ---- sessions ---- */
  const lastSets = (sessions, ex, before = Infinity) => { let best = null; for (const s of sessions) if (s.end && s.start < before && (!best || s.start > best.start)) { const sets = s.entries.filter(e => e.ex === ex).flatMap(e => e.sets.filter(x => x.done)); if (sets.length) best = { start: s.start, tz: s.tz, workout: s.workout, sets }; } return best; };
  // Weights from more than half a year ago are shown but never filled in: too heavy after a break.
  const recent = (last, now) => last && now - last.start < 180 * DAY ? last : null;
  // What workout `id` is filled in from: the last one, but not the test day, whose rising singles are no normal sets, if there is a normal one of the four weeks before it. A test day itself follows the last test day.
  const lastFill = (sessions, ex, now, id) => { const last = recent(lastSets(sessions, ex, now), now); if (!last || last.workout !== 'test-day' || id === 'test-day') return last; const usual = lastSets(sessions.filter(s => s.workout !== 'test-day'), ex, now); return usual && last.start - usual.start < 28 * DAY ? recent(usual, now) || last : last; };
  function makeEntry(e, sessions, planned, now, skip = 0 /* sets of the same lift earlier in the workout */, id) {
    const last = lastFill(sessions, e.ex, now, id);
    const entry = { id: uid(), ex: e.ex, planned, rest: e.rest ?? 120, note: typeof e.note === 'string' ? e.note : '', skipped: false, tie: null,
      sets: e.sets.map((s, i) => { const l = last && (last.sets[i + skip] || last.sets.at(-1)); return { plan: { reps: s.reps ?? null, kg: s.kg ?? null, rpe: s.rpe ?? null, secs: s.secs ?? null }, reps: s.reps ?? null, secs: s.secs ?? null, kg: s.kg ?? (l ? l.kg : null), rpe: null, done: null }; }) };
    entry.tie = entry.sets.map(q => q.kg); return entry;
  }
  const startSession = (w, sessions, now = Date.now()) => ({ id: uid(), workout: w.id, name: w.name, start: now, tz: -new Date(now).getTimezoneOffset(), end: null, effort: null, note: '', entries: w.exercises.map((e, i) => makeEntry(e, sessions, i, now, w.exercises.slice(0, i).filter(o => o.ex === e.ex).reduce((n, o) => n + o.sets.length, 0), w.id)) });
  // A changed weight carries over to later sets that began with the same weight and still have it. `tie` remembers what they began with: comparing only the present weight would drag back-off sets along when passing theirs.
  function setValue(entry, i, key, value) { const old = entry.sets[i][key], past = entry.sets[i].done && entry.sets.some((s, k) => k > i && s.done); /* correcting a set with later ones done: they say what he lifts now */ entry.sets[i][key] = value; if (key === 'kg' && !past) entry.sets.forEach((s, k) => { if (k > i && !s.done && s.kg === old && (!entry.tie || entry.tie[k] === entry.tie[i])) s.kg = value; }); }
  // Forgot to press Finish? More than an hour after the last set the workout ended at that set, or its length and load would be far too high.
  /* A planned workout done without the app: every set as planned, at a time he gives. `late` marks it; weights that were not planned come from the last time. */
  function logLate(w, sessions, end, minutes, effort, db = null) { const start = end - minutes * 60e3, before = sessions.filter(q => q.start < end), s = db ? begin(w, { ...db, sessions: before }, start) /* with the limits for pain */ : startSession(w, before, start), sets = s.entries.flatMap(e => e.sets); sets.forEach((q, i) => { q.done = Math.round(s.start + (end - s.start) * (i + 1) / sets.length); }); s.entries.forEach(e => { delete e.tie; }); return Object.assign(s, { end, effort, late: true }); }
  // Opened long before the first set: it starts 5 minutes before that set. Not when everything was logged in one go at the end: then the waiting was the training.
  const startOf = s => { const t = doneSets(s).map(q => q.done).sort((a, b) => a - b); return t.length && t[0] - s.start > 30 * 60e3 && t.at(-1) - t[0] > t.length * 45e3 ? t[0] - 5 * 60e3 : s.start; };
  const endOf = (s, now = Date.now()) => { const last = Math.max(s.start, ...doneSets(s).map(q => q.done)); return now - last > HOUR ? last : now; };
  const nextSet = e => e.skipped ? -1 : e.sets.findIndex(s => !s.done);
  function nextEntry(session, from) { const n = session.entries.length; for (let k = 0; k < n; k++) { const i = (from + k) % n; if (nextSet(session.entries[i]) >= 0) return i; } return -1; }
  const doneSets = s => s.entries.flatMap(e => e.sets.filter(x => x.done).map(x => ({ ...x, ex: e.ex })));
  // Order in which exercises were really done, next to their planned position.
  // Marked "it hurts" the last time it was in a workout, also when it was swapped away for that. Ends when it is done once without the mark.
  // A workout with a date in the future (the clock was wrong) counts only when it holds a mark: better careful for too long.
  const slotOf = id => (/-w\d+-([a-f])$/.exec(id || '') || [])[1] || id;   // the same day in another week
  const asks = q => [q.plan && q.plan.reps, q.plan && q.plan.secs, q.plan && q.plan.rpe].join();   // what a set was meant to be, without its weight
  const hurtIn = (e, ex) => e.hurtFrom === ex || Array.isArray(e.hurtToo) && e.hurtToo.includes(ex) || e.ex === ex && !!e.hurt, real = s => !!s.end && !(s.late && !s.fixed);
  const lastTime = (db, ex, now) => db.sessions.filter(q => real(q) && q.entries.some(e => hurtIn(e, ex) || e.ex === ex && q.start <= now && e.sets.some(x => x.done))).sort((a, b) => b.start - a.start)[0];
  function hurts(db, ex, now = Date.now()) { const s = lastTime(db, ex, now); return !!s && s.entries.some(e => hurtIn(e, ex)); }
  // A weight times a part, down to one he has. Added weight counts with the body, but never turns into help.
  function lighter(kg, part, x, body = 0) { const base = num(x.base) ? x.base : 0, want = kg < 0 && !body ? kg * (2 - part) /* help, bodyweight unknown */ : (body + kg) * part - body, v = +(Math.floor((want - base) / x.step + 1e-9) * x.step + base).toFixed(3); return x.unit === 'bw' ? kg >= 0 ? Math.max(0, v) : v : Math.max(Math.min(kg, x.step), v); }
  const bodyOf = (db, x) => x.unit === 'bw' ? bodyweight(db) || 0 : 0, mostOf = (xs, k) => Math.max(...xs.map(x => num(x[k]) ? x[k] : -Infinity)), setsIn = (s, ex) => s.entries.filter(e => e.ex === ex).flatMap(e => e.sets.filter(x => x.done));
  // Stopped early without going lighter: a set left out, repetitions missed, or swapped away before the first set.
  const cutShort = (s, ex) => { const did = setsIn(s, ex); if (!did.length) return true; return (did.at(-1).kg ?? 0) >= (did.some(q => num(q.kg)) ? mostOf(did, 'kg') : 0) && s.entries.some(e => e.ex === ex && (e.fewer || e.sets.some(x => !x.done || x.plan && num(x.plan.reps) && x.reps < x.plan.reps))); };
  /* The most for a lift marked "it hurts": what he ended with that day. Did he stop early without going lighter, a tenth less, because that weight was already too much. */
  function hurtLimit(db, ex, now = Date.now()) {
    const day = lastTime(db, ex, now), here = day && setsIn(day, ex), l = here && here.length ? here : (lastSets(db.sessions.filter(s => !(s.late && !s.fixed)), ex, now) || { sets: [] }).sets; if (!l.length) return {}; const e = l.at(-1), x = info(ex, db.plan), kg = e.kg ?? (x.unit === 'bw' ? 0 : null), less = !!day && day.entries.some(q => hurtIn(q, ex)) && cutShort(day, ex);
    const part = v => num(v) && less && !(kg > 0) ? Math.max(1, Math.floor(v * .9)) : v; /* without a weight: fewer repetitions or seconds */ 
    return { kg: less && num(kg) && kg > 0 ? lighter(kg, .9, x, bodyOf(db, x)) : kg, reps: part(Math.max(...l.map(q => q.reps || 0)) || null), secs: part(e.secs), sets: l.length, less };
  }
  /* Back after pain: done again without the mark, but not yet at the weight from before. How much at most now: a tenth above the heaviest painless time since, or one step, when the last time went as planned. It only ever limits: nothing starts heavier than the plan says. After a break of two weeks the steps begin lower.
     A light day done as planned does not lower the limit under what he ended with on the day it hurt. The tenth is a guess, on purpose careful; he can always change the weight by hand. { kg, reps, secs: the most now; full: the weight from before } or null. */
  function returning(db, ex, now = Date.now(), day) {
    // Without a day: the one that is allowed most. Whether the last time went well is asked of the same day of the plan: one hard day must not hold the others back for ever.
    if (day === undefined) { const ids = [...new Set(((db.plan || {}).workouts || []).filter(w => w.exercises.some(e => e.ex === ex)).map(w => slotOf(w.id)))], all = (ids.length ? ids : [null]).map(id => returning(db, ex, now, id)); if (all.some(r => !r)) return null; const most = { ...all[0] }; for (const k of ['kg', 'reps', 'secs']) if (all.every(r => num(r[k]))) most[k] = Math.max(...all.map(r => r[k])); else delete most[k]; return most; }
    const all = db.sessions.filter(s => real(s) && s.start <= now && s.entries.some(e => hurtIn(e, ex) || e.ex === ex && e.sets.some(x => x.done))).sort((a, b) => a.start - b.start), pain = s => s.entries.some(e => hurtIn(e, ex)), p = all.findLastIndex(pain); if (p < 0 || p === all.length - 1) return null;
    const x = info(ex, db.plan), body = bodyOf(db, x), key = x.unit === 'body' ? null : 'kg'; let before = null, from = 0, best = []; const written = ((db.plan || {}).workouts || []).flatMap(w => w.exercises.filter(e => e.ex === ex).flatMap(e => e.before || e.sets));   // from the start: the weight from before is the one before the first pain, also when it hurts again on the way back
    // It ends when the old weight was reached, and the old repetitions where he had cut them; not always in the same workout.
    const cutReps = s => setsIn(s, ex).some(q => q.plan && num(q.plan.reps) && q.reps < q.plan.reps), left = new Set(); let cut = false; all.forEach((s, i) => { const sets = setsIn(s, ex); if (pain(s)) { if (!before) { before = [...best.slice(-3).flat(), ...sets, ...(best.length ? [] : written)] /* never done before: on the way to what the plan says */; from = i; cut = false; left.clear(); (key ? ['kg'] : ['reps', 'secs']).forEach(k => left.add(k)); } if (key && !cut && cutReps(s)) { cut = true; left.add('reps'); } return; } if (before && before.length) { for (const k of [...left]) if (mostOf(sets, k) >= mostOf(before, k)) left.delete(k); if (left.size) return; } before = null; best.push(sets); }); if (!before || !before.length) return null;
    let after = all.slice(p + 1), rest = 1, fresh = true;
    // Only what came after the last long break counts; right after one, that and lighter.
    for (let i = after.length - 1; i > 0; i--) if (after[i].start - after[i - 1].start >= 14 * DAY) { after = after.slice(i); fresh = false; break; } if (after[0].start - all[p].start >= 14 * DAY) fresh = false; const gone = now - after.at(-1).start; if (gone >= 14 * DAY) rest = gone < 28 * DAY ? .95 : gone < 56 * DAY ? .9 : .8;
    const since = after.flatMap(s => setsIn(s, ex)), last = setsIn(after.findLast(s => slotOf(s.workout) === day) || after.at(-1), ex), felt = last.filter(q => num(q.rpe) && q.plan && num(q.plan.rpe)).map(q => q.rpe - q.plan.rpe), ok = rest === 1 && !last.some(q => q.plan && (num(q.plan.reps) && num(q.reps) && q.reps < q.plan.reps || num(q.plan.secs) && num(q.secs) && q.secs < q.plan.secs)) && !(felt.length && felt.reduce((a, v) => a + v, 0) / felt.length >= 1), out = {};
    const more = (k, up) => { const full = mostOf(before, k), top = Math.max(mostOf(since, k), fresh ? mostOf(setsIn(all[p], ex), k) : -Infinity) /* what he managed on the day it hurt is no step back */; if (full > 0 && top > 0 && top < full) out[k] = ok ? Math.min(full, Math.max(top + up, Math.floor(top * 1.1))) : Math.max(1, Math.floor(top * rest + 1e-9)); };
    if (x.unit === 'body') { more('reps', 1); more('secs', 5); return out.reps || out.secs ? out : null; }
    // Repetitions come back in steps too where he cut them because of the pain.
    if (left.has('reps')) more('reps', 1);
    const full = mostOf(before, 'kg'), top = mostOf(since, 'kg'); if (!Number.isFinite(full) || !Number.isFinite(top) || top >= full) return out.reps ? out : null;
    const sore = all[p], end = setsIn(sore, ex).at(-1), own = after.some(s => setsIn(s, ex).some(q => q.plan && num(q.plan.kg) && q.kg < q.plan.kg)) /* he chose less himself: go from there */, floor = end && num(end.kg) && !own && fresh && rest === 1 /* not from before a long break */ ? lighter(end.kg, cutShort(sore, ex) ? .9 : 1, x, body) : -Infinity;
    const aim = ok ? Math.min(full, Math.max(x.base != null ? lighter(top + x.step, 1, x, body) /* one he has */ : top + x.step, lighter(top, 1.1, x, body))) : lighter(top, rest, x, body); return { ...out, full, top, first: all[from].start, kg: Math.max(floor, aim) };
  }
  // The weight for one kind of set, from the weight done at another: by the chart, or outside it by a thirtieth per repetition (a rule of thumb). A set is { reps, rpe }; without an RPE both count as 8.
  function ratio(done, ask) { const a = { reps: done.reps, rpe: done.rpe ?? 8, kg: 1 }, b = { reps: ask.reps, rpe: ask.rpe ?? 8, kg: 1 }, x = a.rpe >= 6 && b.rpe >= 6 ? [e1rm(a), e1rm(b)] : [], hard = q => 1 + (q.reps + 10 - q.rpe) / 30; return x[0] && x[1] ? x[0] / x[1] : hard(a) / hard(b); }
  const effort = q => q.plan && num(q.plan.reps) && q.reps < q.plan.reps ? 10 : num(q.rpe) ? q.rpe : q.plan && num(q.plan.rpe) ? q.plan.rpe : null;   // missed repetitions: all out
  // What a workout says about the weight for such a set: the mean of its heavier sets, or null. Added weight counts with the body.
  function worth(sets, ask, body = 0) { const top = mostOf(sets, 'kg'), v = sets.filter(q => num(q.kg) && num(q.reps) && q.reps > 0 && q.kg + body > 0 && q.kg >= .85 * top && (effort(q) != null || !num(ask.rpe))).map(q => (body + q.kg) * ratio({ reps: q.reps, rpe: effort(q) }, ask) - body); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
  /* Weights the plan leaves open. startSession fills in those of the last time; that can be 2 RPE off when this day asks for other repetitions or another effort. So: the weight of the last time he did such a set (same repetitions and target RPE, last 28 days, no break of two weeks between), within a tenth of what the last two workouts say; never done: what they say, not above the heaviest of that time unless clearly fewer repetitions are asked. Without a target it stays the last weight. Tested in scripts/fill.mjs and scripts/months.mjs: a rule that only looks at the last time sinks from week to week. */
  function fillOpen(e, db, now, sessions = db.sessions) {
    const x = info(e.ex, db.plan), body = bodyOf(db, x); if (x.unit === 'body' || x.unit === 'bw' && !body || !e.sets.some(q => q.plan.kg == null && num(q.kg))) return; let run = sessions.filter(s => s.end && s.start < now && setsIn(s, e.ex).some(q => num(q.kg))).sort((a, b) => a.start - b.start); const end = run.at(-1); if (!end || !recent(end, now)) return;
    run = run.filter(s => end.start - s.start <= 28 * DAY); for (let i = run.length - 1; i > 0; i--) if (run[i].start - run[i - 1].start >= 14 * DAY) { run = run.slice(i); break; } const did = run.map(s => setsIn(s, e.ex)), last = did.at(-1), top = mostOf(did.flat(), 'kg'), base = num(x.base) ? x.base : 0, low = x.unit === 'kg' ? x.step : Math.min(0, top) /* never into help he did not use */, part = (v, k) => (body + v) * k - body, fit = (v, round) => Math.max(low, +(round((v - base) / x.step + (round === Math.floor ? 1e-9 : 0)) * x.step + base).toFixed(3));
    for (const [i, q] of e.sets.entries()) { const p = q.plan; if (p.kg != null || !num(p.reps) || !num(p.rpe)) continue; const says = did.slice(-2).map(l => worth(l, p, body)).filter(num), est = says.length ? says.reduce((a, b) => a + b, 0) / says.length : null, same = did.findLast(l => l.some(o => num(o.kg) && asks(o) === asks(q)));
      if (same) { const like = same.filter(o => num(o.kg) && asks(o) === asks(q)), kg = like.includes(same[i]) ? same[i].kg : Math.min(...like.map(o => o.kg)), failed = same === last && same.some(o => o.plan && num(o.plan.reps) && o.reps < o.plan.reps); q.kg = same === last && !failed || est == null ? kg : failed ? Math.min(kg, fit(part(est, 1.1), Math.floor)) /* down, never up */ : kg > part(est, 1.1) ? fit(part(est, 1.1), Math.floor) : kg < part(est, .9) ? Math.max(kg, Math.min(top, fit(part(est, .9), Math.floor))) : kg; continue; }
      if (est == null) continue; const fewer = last.filter(o => o.kg >= .85 * mostOf(last, 'kg')).every(o => o.reps - p.reps >= 2); q.kg = fewer && est > top ? Math.max(top, fit(Math.min(est, part(top, 1.1)), Math.floor)) : Math.min(fit(est, Math.round), top); } e.tie = e.sets.map(q => q.kg);
  }
  /* The same on the way back after pain: what he would lift by the workouts before the pain, but not above what is allowed now, and that limit counts for sets as hard as the last ones. */
  function openBack(e, db, now, lim, skip = 0, id) {
    const x = info(e.ex, db.plan), body = bodyOf(db, x), before = db.sessions.filter(s => s.start < lim.first), was = makeEntry({ ex: e.ex, sets: e.sets.map(q => q.plan) }, before, 0, now, skip, id); fillOpen(was, db, now, before); const l = lastSets(db.sessions, e.ex, now).sets, same = q => l.some(o => asks(o) === asks(q));
    e.sets.forEach((q, i) => { const p = q.plan, want = was.sets[i].kg ?? (num(p.reps) && num(p.rpe) ? Infinity : null); /* nothing before the pain: as far as is allowed */ if (p.kg != null || want == null) return; let may = lim.kg; if (num(q.plan.reps) && !same(q)) { const v = worth(l, q.plan, body); if (v != null) may = Math.min(may, lighter(v, (body + lim.kg) / (body + lim.top), x, body)); } if (Number.isFinite(may)) q.kg = Math.min(want, may); });
  }
  // He said which joint hurts at a marked lift: other lifts that load it are held until the marked one is done without the mark. A precaution, no diagnosis. Null, or { joint, lifts: the marked ones }.
  function heldFor(db, ex, now = Date.now()) {
    const mine = info(ex, db.plan).joints || [], lifts = new Map(), inPlan = id => !!db.plan && db.plan.workouts.some(w => w.exercises.some(e => e.ex === id)); let joint = null; const still = (id, s) => hurts(db, id, now) && !db.sessions.some(o => o.start > s.start && o.start <= now && real(o) && setsIn(o, id).length && !o.entries.some(e => hurtIn(e, id))); /* a later mark without an answer does not end it */ if (!mine.length) return null;   // a lift that left the plan is never done without the mark: then it ends after four weeks
    for (const s of db.sessions) if (real(s)) for (const e of s.entries) for (const [id, j] of [[e.hurt && e.ex, e.hurtJoint], [e.hurtFrom, e.fromJoint], ...Object.entries(e.tooJoints || {})]) if (id && j && mine.includes(j) && id !== ex && !lifts.has(id) && (inPlan(id) || now - s.start < 28 * DAY) && still(id, s)) { lifts.set(id, j); joint = j; }
    return lifts.size && !hurts(db, ex, now) ? { joint, lifts: [...lifts.keys()].filter(id => lifts.get(id) === joint) } : null;
  }
  // The most for a held lift: the best of its last three times on that day of the plan, or of any day.
  function holdLimit(db, w, ex, now = Date.now()) {
    const all = db.sessions.filter(s => real(s) && s.start <= now && setsIn(s, ex).length).sort((a, b) => a.start - b.start), here = all.filter(s => s.start >= ((db.plan || {}).from ?? 0)), same = here.filter(s => slotOf(s.workout) === slotOf(w.id)), use = (same.length ? same : all).slice(-3), sets = use.flatMap(s => setsIn(s, ex)), top = k => { const v = mostOf(sets, k); return Number.isFinite(v) ? v : null; }, rpe = mostOf(sets.map(q => q.plan || {}), 'rpe');
    if (sets.length && !same.length) return top('kg') != null ? { kg: top('kg') } : { reps: top('reps'), secs: top('secs') }; /* a day not done yet on this plan: other days have other sets, so only the weight can be compared */ return sets.length ? { kg: top('kg'), reps: top('reps'), secs: top('secs'), sets: Math.max(...use.map(s => setsIn(s, ex).length)), rpe: Number.isFinite(rpe) ? rpe : null } : {};
  }
  // Brings sets down to a limit; true if that changed something.
  function holdSets(sets, lim) { const was = JSON.stringify(sets); if (lim.sets) sets.splice(lim.sets); for (const q of sets) for (const k of ['kg', 'reps', 'secs', 'rpe']) if (num(q[k]) && num(lim[k])) q[k] = Math.min(q[k], lim[k]); return JSON.stringify(sets) !== was; }
  // A workout as it begins: a lift marked "it hurts" last time starts no heavier, longer or with more sets than it ended then, whatever the plan says; one that comes back from pain in steps.
  // The sets this workout will really have: the full ones, unless the lift still hurts.
  const full = (w, db, now = Date.now()) => ({ ...w, exercises: w.exercises.map(e => { if (!e.before || hurts(db, e.ex, now)) return e; /* a held lift too: begin() applies the hold */ const { before, ...rest } = e; return { ...rest, sets: before }; }) });
  const LESS = ' Light week: about 10% less than last week.';
  function begin(w, db, now = Date.now()) {
    const hurt = new Map(w.exercises.map(e => [e.ex, hurts(db, e.ex, now)])), held = new Map(w.exercises.map(e => [e.ex, heldFor(db, e.ex, now)])), s = startSession(full(w, db, now), db.sessions, now), low = (v, m) => num(v) && num(m) ? Math.min(v, m) : v;
    for (const e of s.entries) fillOpen(e, db, now); for (const e of s.entries) if (e.note.includes(LESS)) { const x = info(e.ex, db.plan), last = lastFill(db.sessions, e.ex, now, w.id), week = id => String(id).replace(/-[a-f]$/, ''); const top = last ? mostOf(last.sets, 'kg') : -Infinity, again = last && week(last.workout) === week(w.id); /* done this week already: that weight */ if (again) { e.note = e.note.replace(LESS, top > 0 ? ' Light week: lighter than last week.' : ''); continue; } const less = top > 0 ? lighter(top, .9, x, bodyOf(db, x)) : top; if (!(less < top)) { e.note = e.note.replace(LESS, ''); continue; } for (const q of e.sets) if (q.plan.kg == null && num(q.kg)) q.kg = Math.min(q.kg, less); e.note = e.note.replace(LESS, ' Light week: lighter than last week.'); e.tie = e.sets.map(q => q.kg); } /* the note says so, and the plan has no weight for it */
    for (const e of s.entries) { const bad = hurt.get(e.ex), lim = bad ? hurtLimit(db, e.ex, now) : returning(db, e.ex, now, slotOf(w.id)); if (!lim) continue; if (bad && !lim.sets) { const x = info(e.ex, db.plan); for (const q of e.sets) if (num(q.kg) && q.kg > 0) q.kg = q.plan.kg = lighter(q.kg, .9, x, bodyOf(db, x)); else for (const k of ['reps', 'secs']) if (num(q[k])) q[k] = q.plan[k] = Math.max(1, Math.floor(q[k] * .9)); } /* swapped away before he ever did it */ const was = JSON.stringify(e.sets.map(q => [q.kg, q.reps, q.secs])); if (!bad && num(lim.kg) && !e.note.includes('Light week: ')) openBack(e, db, now, lim, s.entries.slice(0, s.entries.indexOf(e)).filter(o => o.ex === e.ex).reduce((n, o) => n + o.sets.length, 0), w.id);  if (bad && lim.sets) { const had = s.entries.slice(0, s.entries.indexOf(e)).filter(o => o.ex === e.ex).reduce((a, o) => a + o.sets.length, 0); e.sets = e.sets.slice(0, Math.max(0, lim.sets - had)); if (!e.sets.length) continue; } /* counted over the whole workout, also when the lift stands in it twice */ for (const q of e.sets) for (const k of ['kg', 'reps', 'secs']) { q[k] = low(q[k], lim[k]); q.plan[k] = low(q.plan[k], lim[k]); } if (!bad && JSON.stringify(e.sets.map(q => [q.kg, q.reps, q.secs])) === was) continue; e.tie = e.sets.map(q => q.kg);
      e.note = (bad ? `You marked last time that this hurts, so it starts ${lim.less ? `a little ${num(lim.kg) && lim.kg > 0 ? 'lighter' : 'easier'} than you ended then` : 'no heavier and with no more sets than you did then'}. Leave it out if in doubt. ` : `Back after pain: ${[num(lim.kg) && lim.kg + ' kg', num(lim.reps) && lim.reps + ' reps', num(lim.secs) && lim.secs + ' s'].filter(Boolean).join(' and ')} at most for now, whatever the target RPE; a little more after each time that goes well. You can still change it by hand. `) + e.note; }
    for (const e of s.entries) if (held.get(e.ex)) { const h = held.get(e.ex), lim = holdLimit(db, w, e.ex, now), a = holdSets(e.sets, { ...lim, rpe: null }); for (const q of e.sets) for (const k of ['kg', 'reps', 'secs', 'rpe']) q.plan[k] = low(q.plan[k], lim[k]); if (a) { e.tie = e.sets.map(q => q.kg); e.note = `Held as a precaution: it loads the ${h.joint} too, which hurts at ${h.lifts.map(id => info(id, db.plan).name.toLowerCase()).join(' and ')}. ` + e.note; } }   // last: open weights are fitted to the repetitions the plan asks, not to held ones
    s.entries = s.entries.filter(e => e.sets.length); return s;
  }
  const actualOrder = s => s.entries.filter(e => e.sets.some(x => x.done)).map(e => ({ ex: e.ex, planned: e.planned, first: Math.min(...e.sets.filter(x => x.done).map(x => x.done)) })).sort((a, b) => a.first - b.first);
  // Percent of a 1-rep max by reps plus reps left in reserve (common powerlifting RPE chart), in steps of half a rep.
  const RPE_CHART = [1, .978, .955, .939, .922, .907, .892, .878, .863, .85, .837, .824, .811, .799, .786, .774, .762, .751, .739, .723, .707, .694, .68];
  function e1rm(s) { if (!num(s.kg) || s.kg <= 0 || !num(s.reps) || s.reps < 1) return null; const pct = RPE_CHART[Math.round((s.reps + (num(s.rpe) ? clamp(10 - s.rpe, 0, 4) : 0) - 1) * 2)]; return pct ? s.kg / pct : null; }
  // Logged afterwards "as planned" and not yet corrected: assumed, so never a best.
  const assumed = s => !!s.late && !s.fixed;
  const bodyweight = db => { const d = Object.keys(db.checkins).filter(k => num(db.checkins[k].bw)).sort().at(-1); return d ? db.checkins[d].bw : null; };
  // Best estimate per kg lift since a time, and progress towards the plan's goals.
  function bests(db, since = 0) { const out = {}; for (const s of db.sessions) if (s.start >= since && !assumed(s)) for (const q of doneSets(s)) { if (info(q.ex, db.plan).unit !== 'kg') continue; const v = e1rm(q); if (v && v > (out[q.ex] || 0)) out[q.ex] = v; } return out; }
  function goals(db, now = Date.now()) { const b = bests(db, now - 90 * DAY), old = bests({ ...db, sessions: db.sessions.filter(s => s.start < now - 90 * DAY) }, now - 180 * DAY), aim = db.plan && db.plan.goalBodyweight, bw = aim || bodyweight(db);
    // Weighted pull-ups and dips: bodyweight counts in the goal and in the best.
    for (const g of (db.plan && db.plan.goals) || []) if (info(g.ex, db.plan).unit === 'bw') for (const p of maxSeries(db, g.ex)) { const age = now - p.t, at = age <= 90 * DAY ? b : age <= 180 * DAY ? old : null; if (at && p.v > (at[g.ex] || 0)) at[g.ex] = p.v; }
    return ((db.plan && db.plan.goals) || []).map(g => { const target = g.kg != null ? g.kg : bw ? g.xbw * bw : null, best = b[g.ex] || null; return { ex: g.ex, xbw: g.xbw ?? null, target, best, pct: target && best ? Math.min(100, Math.round(100 * best / target)) : null, before: old[g.ex] || null }; }); }

  /* ---- progress over time ---- */
  // Best estimate per workout. Lifts with added weight count bodyweight too, taken from the last check-in before that day (or the first one after).
  function maxSeries(db, ex) {
    const bw = info(ex, db.plan).unit === 'bw', ws = bw ? Object.entries(db.checkins).filter(([, c]) => num(c.bw)).map(([d, c]) => [d, c.bw]).sort() : [], out = [];
    for (const s of db.sessions) { if (assumed(s)) continue; let best = null; const body = bw ? (ws.filter(([d]) => d <= dayKey(s.start)).at(-1) || ws[0] || [])[1] : 0; if (body == null) continue;
      for (const q of doneSets(s)) if (q.ex === ex) { const v = e1rm(bw ? { ...q, kg: body + (q.kg || 0) } : q); if (v && (!best || v > best.v)) best = { t: s.start, tz: s.tz, v, set: q }; } if (best) out.push(best); }
    return out.sort((a, b) => a.t - b.t);
  }
  // Timed holds: the longest one of each workout, with the note of that day, because the position decides what the seconds mean.
  function holdSeries(db, ex) { const out = []; for (const s of db.sessions) { const es = s.entries.filter(e => e.ex === ex), sets = es.flatMap(e => e.sets.filter(q => q.done && num(q.secs) && q.secs > 0)); if (!sets.length) continue; const set = sets.reduce((a, q) => q.secs > a.secs ? q : a); out.push({ t: s.start, tz: s.tz, v: set.secs, set, note: es.map(e => e.userNote).filter(Boolean).join(' · ') }); } return out.sort((a, b) => a.t - b.t); }
  /* A typing mistake? Returns the best so far when a set is far above it, else null. A limit of 1.2 asked too often; 1.4 passed on fresh made-up logs: scripts/typo.mjs. */
  function tooGood(db, ex, set, now = Date.now()) {
    if (!num(set.kg) || set.kg <= 0) return null; const hang = info(ex, db.plan).unit === 'bw', body = hang ? bodyweight(db) : 0;
    // Added weight is small next to the body, so a digit too much (50 for 5) hides in the total: looked at on its own.
    if (hang && set.kg >= 20) { const most = Math.max(0, ...db.sessions.filter(s => s.end && s.start < now).flatMap(s => doneSets(s).filter(q => q.ex === ex)).map(q => q.kg || 0)); if (most > 0 && set.kg >= 8 * most) return { kg: most, old: true }; }
    if (body == null) return null; /* added weight alone says nothing */ const est = q => e1rm(hang ? { ...q, kg: body + (q.kg || 0) } : q), all = db.sessions.filter(s => s.end && s.start < now).map(s => ({ t: s.start, q: doneSets(s).filter(q => q.ex === ex) })).filter(s => s.q.length), year = all.filter(s => now - s.t < 365 * DAY), old = !year.length, past = (old ? all : year).map(s => s.q);
    // Never logged: only a weight hardly anybody lifts. Only older workouts: the plain rule, because he may have grown much stronger.
    if (!past.length) { const today = Math.max(0, ...(db.active ? doneSets(db.active).filter(q => q.ex === ex && q.done !== set.done).map(q => q.kg || 0) : [])); return !hang && set.kg > 300 && set.kg > 1.6 * today ? { kg: null } : null; }
    const bests = past.map(q => Math.max(0, ...q.map(x => est(x) || 0))).filter(Boolean), mine = est(set); if (mine && bests.length >= 3 && !old) { const best = Math.max(...bests); return mine > 1.4 * best ? { max: best } : null; }
    const top = Math.max(...past.flat().map(q => q.kg || 0)); return top + body > 0 && set.kg + body > 1.6 * (top + body) ? { kg: top, ...(old ? { old } : {}) } : null;
  }
  const monday = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  // A hard set: RPE 6 or more (the target counts if none was logged). Jumps, throws and mobility are not hard sets. Assisting muscles count half.
  /* A warm-up: a weight in kg without a logged or a target RPE, before a heavier done set of the same exercise that has one, and by the chart under RPE 6 next to it (beyond the chart one repetition is 1/30). Back-off sets come after the heavy one and count. Without any RPE nobody can tell, so everything counts. */
  const isWarm = (e, i, unit) => { const w = e.sets[i], own = q => num(q.rpe) ? q.rpe : q.plan && num(q.plan.rpe) ? q.plan.rpe : null, max = (q, rpe) => e1rm({ kg: q.kg, reps: q.reps, rpe }) ?? q.kg * (1 + (q.reps + 10 - rpe) / 30); if (unit !== 'kg' || !w.done || !(w.kg > 0) || !(w.reps > 0) || own(w) != null) return false; return e.sets.slice(i + 1).some(q => q.done && q.kg > w.kg && q.reps > 0 && own(q) != null && max(w, 6) < max(q, own(q)) - 1e-9); };
  // The done sets of a workout for counting work: warm-ups are marked.
  const workSets = (s, plan) => s.entries.flatMap(e => { const unit = info(e.ex, plan).unit; const same = { sets: s.entries.filter(q => q.ex === e.ex).flatMap(q => q.sets) }; /* warm-ups may stand in an entry of their own */ return e.sets.map(x => x.done ? { ...x, ex: e.ex, ...(isWarm(same, same.sets.indexOf(x), unit) ? { warm: true } : {}) } : null).filter(Boolean); });
  const hard = q => !q.warm && !['jump', 'throw', 'mobility'].includes((LIB[q.ex] || {}).move) && rpeOf(q) >= 6;
  // The muscles the plan trains as main muscles, with sets that count as hard.
  const planned = db => new Set(((db.plan || {}).workouts || []).flatMap(w => w.exercises.filter(e => e.sets.some(q => hard({ ex: e.ex, plan: q }))).flatMap(e => info(e.ex, db.plan).main)));
  function weeklySets(db, now = Date.now(), weeks = 6) {
    const from = Array.from({ length: weeks }, (_, i) => { const d = monday(now); d.setDate(d.getDate() - 7 * (weeks - 1 - i)); return d.getTime(); }), muscles = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, Array(weeks).fill(0)]));
    for (const s of db.sessions) for (const q of workSets(s, db.plan)) { const w = from.findLastIndex(t => q.done >= t); if (w < 0 || q.done > now || !hard(q)) continue; const x = info(q.ex, db.plan); for (const m of x.main) if (muscles[m]) muscles[m][w]++; for (const m of x.assist) if (muscles[m]) muscles[m][w] += .5; }
    return { from, muscles };
  }

  /* ---- recovery per muscle ---- */
  const SORE = [0, 0.8, 2, 4], levelOf = F => F < .4 ? 0 : F < 1.4 ? 1 : F < 3 ? 2 : 3, pctOf = F => Math.round(100 * Math.exp(-F / 4)), rpeOf = s => num(s.rpe) ? s.rpe : s.plan && num(s.plan.rpe) ? s.plan.rpe : 7.5, effortOf = rpe => clamp((rpe - 4) / 6, 0.2, 1);
  function loadOf(session, plan) { const out = []; for (const s of workSets(session, plan)) { const x = info(s.ex, plan), f = effortOf(s.warm ? 4 : rpeOf(s)); for (const m of x.main) out.push({ t: s.done, m, f }); for (const m of x.assist) out.push({ t: s.done, m, f: f / 2 }); } return out; }
  // Runs through everything that happened, in order. `asks` are moments ({ t, m }) that get the estimate as it was then, without later knowledge.
  function replay(db, now, asks = []) {
    const by = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, []])), put = e => { if (by[e.m] && e.t <= now) by[e.m].push(e); }, reports = [], state = {};
    for (const s of db.sessions) for (const e of loadOf(s, db.plan)) put(e);
    for (const a of db.activities || []) for (const [m, w] of Object.entries((Object.hasOwn(ACTIVITIES, a.kind) ? ACTIVITIES[a.kind] : ACTIVITIES.other)[1])) put({ t: a.at, m, f: w * a.min / 60 * a.effort / 10 });
    for (const c of Object.values(db.checkins || {})) if (c.sore) for (const m in MUSCLES) put({ t: c.at, m, sore: clamp(c.sore[m] || 0, 0, 3) });
    asks.forEach(put); const rank = e => e.f == null ? 0 : 1;
    for (const m in MUSCLES) {
      let F = 0, t = null, k = 1, trained = null, learned = null, n = 0; const tau = () => MUSCLES[m][1] * k * HOUR;
      for (const e of by[m].sort((a, b) => a.t - b.t || rank(a) - rank(b))) {
        if (t != null) F *= Math.exp(-(e.t - t) / tau()); t = e.t;
        if (e.ask) { e.pct = pctOf(F); continue; }
        if (e.f != null) { F += e.f; trained = e.t; continue; }
        const target = SORE[e.sore], since = trained == null ? Infinity : e.t - trained;
        if (since > 12 * HOUR && since < 96 * HOUR) { reports.push({ t: e.t, m, said: e.sore, expected: levelOf(F), days: Math.floor(since / DAY) }); n++; }
        // Learn once per training of this muscle, in small steps. No soreness is weak evidence of recovery, so it counts half.
        if (since > 24 * HOUR && since < 96 * HOUR && learned !== trained) { if (target > F + 0.5) { k = Math.min(1.8, k * 1.04); learned = trained; } else if (target < F - 0.5) { k = Math.max(0.6, k * 0.98); learned = trained; } }
        // Soreness comes late: "none" on the first day says nothing yet.
        if (target > F) F = (F + target) / 2; else if (since > 24 * HOUR) F = F * .75 + target * .25; }
      if (t != null) F *= Math.exp(-(now - t) / tau()); state[m] = { F, k, trained, n, tau: tau() };
    }
    return { state, reports };
  }
  function recovery(db, now = Date.now()) {
    const { state } = replay(db, now), out = {};
    for (const m in MUSCLES) { const { F, k, n, tau } = state[m], left = F > 0.42 ? tau * Math.log(F / 0.42) : 0;   // 0.42 is about 90%
      const trained = now - state[m].trained > 14 * DAY ? null : state[m].trained;   // old workouts say nothing about today
      out[m] = { name: MUSCLES[m][0], pct: pctOf(F), trained, hoursTo90: Math.round(left / HOUR), speed: +k.toFixed(2), reports: n }; }
    return out;
  }
  /* A rival for the recovery model that only counts days: for each number of days since training, the soreness reported most often before. It learns only from earlier check-ins. Both are scored on the same reports, from the sixth check-in on. */
  function countingDays(reports) {
    const seen = Array.from({ length: 4 }, () => [0, 0, 0, 0]), by = new Map(); for (const r of reports) by.set(r.t, [...(by.get(r.t) || []), r]); let n = 0, model = 0, rule = 0, k = 0;
    for (const t of [...by.keys()].sort((a, b) => a - b)) { const rs = by.get(t); if (k++ >= 5) for (const r of rs) { n++; model += r.said === r.expected; const s = seen[r.days]; rule += r.said === s.indexOf(Math.max(...s)); } for (const r of rs) seen[r.days][r.said]++; }
    return { days: k, model: n ? Math.round(100 * model / n) : null, rule: n ? Math.round(100 * rule / n) : null };
  }
  // Did the estimates come true? Soreness against the next report, and strength against the same lift last time.
  function accuracy(db, now = Date.now()) {
    const lifts = []; for (const ex of new Set(db.sessions.flatMap(s => s.entries.map(e => e.ex)))) { const main = info(ex, db.plan).main.filter(m => MUSCLES[m]), pts = maxSeries(db, ex); if (main.length) pts.forEach((p, i) => { const q = pts[i - 1]; if (q && p.t <= now && p.t - q.t < 28 * DAY && num(p.set.rpe) === num(q.set.rpe)) lifts.push({ t: p.t, tz: p.tz, change: 100 * (p.v / q.v - 1), asks: main.map(m => ({ t: p.t, m, ask: true })) }); }); }
    const { reports } = replay(db, now, lifts.flatMap(l => l.asks)), share = f => reports.length ? Math.round(100 * reports.filter(f).length / reports.length) : null;
    const mean = xs => ({ n: xs.length, change: xs.length ? +(xs.reduce((a, l) => a + l.change, 0) / xs.length).toFixed(1) : null }), split = (value, limit) => { const known = lifts.filter(l => value(l) != null); return { limit, below: mean(known.filter(l => value(l) < limit)), above: mean(known.filter(l => value(l) >= limit)) }; };
    const known = {}, ready = l => { const d = dayKey(l.t); if (!(d in known)) { const r = readiness(db.checkins, d); known[d] = r ? r.score : null; } return known[d]; };
    return { soreness: { n: reports.length, right: share(r => r.said === r.expected), close: share(r => Math.abs(r.said - r.expected) <= 1), alwaysNone: share(r => r.said === 0) }, counting: countingDays(reports), recovery: split(l => Math.min(...l.asks.map(a => a.pct)), 85), readiness: split(ready, 70) };
  }
  const workoutReady = (w, rec, plan) => { const ms = [...new Set(w.exercises.flatMap(e => info(e.ex, plan).main))].filter(m => rec[m]).sort((a, b) => rec[a].pct - rec[b].pct); return ms.length ? { muscle: rec[ms[0]].name, pct: rec[ms[0]].pct } : null; };

  /* ---- readiness and training load ---- */
  function readiness(checkins, day) {
    const c = checkins[day]; if (!c) return null;
    // Look up only the days needed: going through years of check-ins for every lift took seconds.
    const back = (from, to) => Array.from({ length: from - to + 1 }, (_, i) => checkins[new Date(Date.parse(day) - (from - i) * DAY).toISOString().slice(0, 10)]).filter(Boolean), past = back(28, 1), parts = [], waiting = [];
    // One night of heart rate or HRV is noisy, so the last three days count together.
    const recent3 = key => back(2, 0).map(v => v[key]).filter(v => num(v) && v > 0);
    const versus = (key, label, sign, weight, f = x => x) => { if (!num(c[key]) || c[key] <= 0) return; const xs = past.map(p => p[key]).filter(v => num(v) && v > 0).map(f); if (xs.length < 7) return waiting.push(`${label} (${xs.length} of 7 days)`);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length, sd = Math.max(Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length), Math.abs(mean) * 0.02); parts.push([label, clamp(70 + sign * 20 * (recent3(key).map(f).reduce((a, b, _, l) => a + b / l.length, 0) - mean) / sd, 0, 100), weight]); };
    if (num(c.sleepH)) parts.push(['Sleep length', clamp(c.sleepH / 8, 0, 1) * 100, 2]); if (num(c.sleepQ)) parts.push(['Sleep quality', c.sleepQ * 20, 1.5]); if (num(c.energy)) parts.push(['Energy', c.energy * 20, 3]);
    versus('rhr', 'Resting heart rate', -1, 1); versus('hrv', 'HRV', 1, 1, Math.log);
    const W = parts.reduce((a, p) => a + p[2], 0); return { score: W ? Math.round(parts.reduce((a, p) => a + p[1] * p[2], 0) / W) : null, parts: parts.map(([n, v]) => [n, Math.round(v)]), waiting };
  }
  // How long it took, in ms. A pause of more than an hour between two sets does not count: Finish was forgotten and he went on later.
  const lengthOf = s => { const t = [...doneSets(s)].sort((a, b) => a.done - b.done); return Math.max(0, s.end - s.start - t.reduce((n, q, i) => { const gap = i ? q.done - t[i - 1].done - (q.secs || 0) * 1000 : 0; return gap > HOUR ? n + gap : n; }, 0)); };
  // Session load = minutes x effort (1-10).
  function trainingLoad(db, now = Date.now()) {
    const xs = [...db.sessions.filter(s => s.end && num(s.effort)).map(s => [s.start, clamp(lengthOf(s) / 60e3, 1, 300) * s.effort]), ...(db.activities || []).map(a => [a.at, a.min * a.effort])].filter(([t]) => t <= now);
    const sum = (a, b) => xs.filter(([t]) => now - t >= a * DAY && now - t < b * DAY).reduce((s, x) => s + x[1], 0), oldest = xs.length ? (now - Math.min(...xs.map(x => x[0]))) / DAY : 0;
    return { week: Math.round(sum(0, 7)), usual: oldest >= 28 ? Math.round(sum(7, 35) / Math.min(4, (oldest - 7) / 7)) : null };
  }

  /* ---- files shared with an AI ---- */
  // Every exercise id by movement, for an AI that has only the exported file: + = added weight, 0 = no weight, s = timed hold.
  function idList() { const by = {}; for (const x of Object.values(LIB)) (by[x.move] ??= []).push(x.id + (x.flags.includes('hold') ? '(s)' : x.unit === 'bw' ? '(+)' : x.unit === 'body' ? '(0)' : '')); return Object.fromEntries(Object.entries(by).map(([m, ids]) => [m, ids.join(' ')])); }
  // What the app would accept but silently lose or split: said before importing.
  function planDoubts(p) {
    const out = [], flat = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, ''), names = {}, known = { workout: ['id', 'name', 'exercises'], exercise: ['ex', 'rest', 'note', 'sets', 'before'], set: ['reps', 'secs', 'kg', 'rpe'] }, odd = new Set(), look = (o, k) => Object.keys(o).forEach(f => known[k].includes(f) || odd.add(f)); for (const x of Object.values(LIB)) { names[flat(x.name)] = x; names[flat(x.id)] = x; }
    for (const [id, x] of Object.entries(p.exercises || {})) { const own = !LIB[id] && (names[flat(id)] || names[flat(x.name)]); if (own) out.push(`"${x.name}" is defined as a new exercise, but the app already has "${own.name}" (${own.id}). Its history and records would be kept apart.`); }
    for (const w of p.workouts) { look(w, 'workout'); for (const e of w.exercises) { look(e, 'exercise'); e.sets.forEach(s => look(s, 'set')); } } const inWeeks = p.workouts.filter(w => /-w\d+-[a-f]$/.test(w.id)); if (inWeeks.length && inWeeks.length < p.workouts.length && !(p.made && Array.isArray(p.made.on))) out.push(`The plan has weeks, but these workouts do not belong to one, so the app shows everything in one list: ${p.workouts.filter(w => !inWeeks.includes(w)).map(w => w.name).slice(0, 4).join(', ')}. Every id must end like -w2-a, with a letter from a to f.`); if (odd.size) out.push(`The app does not know these fields and leaves them out: ${[...odd].slice(0, 6).join(', ')}.`); return out;
  }
  const emptyDb = () => ({ v: 1, plan: null, sessions: [], activities: [], checkins: {}, active: null, coach: [] });
  /* The stored text as a log, or null when it cannot be used: not JSON, or a part has the wrong shape and would stop the app at every start. Only the shape is checked, never the content, so data the app once accepted stays readable. */
  function readStore(text) {
    if (!text) return emptyDb(); let o; try { o = JSON.parse(text); } catch { return null; }
    const rec = v => !!v && typeof v === 'object' && !Array.isArray(v), list = (v, ok) => Array.isArray(v) && v.every(ok), sess = s => rec(s) && num(s.start) && list(s.entries, e => rec(e) && typeof e.ex === 'string' && list(e.sets, rec)); if (!rec(o)) return null;
    const db = { ...emptyDb(), ...Object.fromEntries(Object.entries(o).filter(([k, v]) => !(v === null && ['activities', 'checkins', 'coach'].includes(k)))) };
    // Small things of the app itself, not training data: dropped when they are of the wrong kind.
    if (!Array.isArray(db.restored)) delete db.restored; if (!(rec(db.alerts) && Array.isArray(db.alerts.asked))) delete db.alerts; for (const k of ['before', 'prev']) if (!(rec(db[k]) && rec(db[k].plan) && Array.isArray(db[k].plan.workouts))) delete db[k];
    const p = db.plan, ownOk = x => rec(x) && ['main', 'assist'].every(k => x[k] == null || Array.isArray(x[k])); if (rec(p) && !((p.goals == null || list(p.goals, rec)) && (p.exercises == null || rec(p.exercises) && Object.values(p.exercises).every(ownOk)))) return null;
    return list(db.sessions, sess) && list(db.activities, rec) && list(db.coach, rec) && rec(db.checkins) && Object.values(db.checkins).every(rec) && (db.active === null || sess(db.active)) && (db.plan === null || rec(db.plan) && list(db.plan.workouts, w => rec(w) && list(w.exercises, e => rec(e) && typeof e.ex === 'string' && list(e.sets, rec)))) ? db : null;
  }
  function exportFile(db, now = Date.now()) {
    return { schema: 'gym-backup/1', exported: new Date(now).toISOString(), about: 'Workout log. To change the plan, send back one complete gym-plan/1 file as JSON: take "plan", change it, explain what and why in "note". Keep the ids of workouts and exercises, and the goals. Use the ids in "known" ((+) = kg is added weight, (0) = no weight, (s) = secs instead of reps); define an exercise under "exercises" only if none of them fits. Each set: reps or secs, kg, rpe (target, 1-10). Leave kg out if unsure. Pain in the notes means less or something else, never pushing through. Recovery and readiness are rule-based estimates.', known: { exercises: idList(), muscles: Object.keys(MUSCLES).join(' ') }, plan: db.plan, sessions: db.sessions, activities: db.activities, checkins: db.checkins, coach: db.coach, ...(db.active && doneSets(db.active).length ? { active: db.active } : {}),
      summary: { how: 'As the app shows it. goals.best: best estimated 1-rep max in kg of the last 90 days, from weight, repetitions and RPE by the common powerlifting chart, without RPE as if all out; pct is best / target. before: the same for the 90 days before.', recovery: recovery(db, now), readiness: readiness(db.checkins, dayKey(now)), load: trainingLoad(db, now), goals: goals(db, now), accuracy: accuracy(db, now) } };
  }
  function readFile(text) {
    let f; try { f = JSON.parse(String(text).replace(/^\uFEFF/, '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); } catch { return { error: 'This is not valid JSON.' }; }
    if (f && f.schema === 'gym-plan/1') { const bad = checkPlan(f); return bad.length ? { error: bad.slice(0, 5).join(' ') } : { kind: 'plan', file: f, foreign: true }; }
    if (f && f.schema === 'gym-backup/1') { const whole = s => s && typeof s.id === 'string' && num(s.start) && Array.isArray(s.entries) && s.entries.every(e => e && typeof e.ex === 'string' && Array.isArray(e.sets) && e.sets.every(x => x && typeof x === 'object')), ok = Array.isArray(f.sessions) && f.sessions.every(s => whole(s) && num(s.end)) && (f.active == null || whole(f.active));
      const acts = f.activities == null || (Array.isArray(f.activities) && f.activities.every(a => a && a.id && num(a.at) && num(a.min) && num(a.effort)));
      // An imported file is stored before it is drawn, so a part of the wrong kind would stop the app at every start.
      const rec = o => !!o && typeof o === 'object' && !Array.isArray(o), days = f.checkins == null || rec(f.checkins) && Object.values(f.checkins).every(rec), coach = f.coach == null || Array.isArray(f.coach) && f.coach.every(rec), plan = f.plan ? checkPlan(f.plan) : [];
      const bad = [!ok && 'workouts', !acts && 'activities', !days && 'check-ins', !coach && 'coach notes', plan.length && 'plan'].filter(Boolean); return bad.length ? { error: `This backup is damaged (${bad.join(', ')}). Nothing was imported.` } : { kind: 'backup', file: f }; }
    if (f && f.schema === 'gym-signals/1') return Array.isArray(f.days) && f.days.length && f.days.every(d => d && /^\d{4}-\d\d-\d\d$/.test(d.date)) ? { kind: 'signals', file: f } : { error: 'The signals file needs "days" with dates.' };
    return { error: 'Unknown file. Expected a plan, a backup or a signals file.' };
  }
  /* After the phone's clock was ahead for a while: the app's own marks (last review, "keep", when the plan came, last backup) lie in the future and would silence the review and the backup reminder until then. They were made before now, so they count as now. Workouts keep their dates. A mark up to a week ahead is left alone: that passes by itself, and a clock a few days behind looks the same. With two or more workouts in the future it is rather the clock that is behind now, and nothing is touched, unless they lie more than three weeks after his last one: then it was ahead. */
  function tidyClock(db, now = Date.now()) {
    const late = t => num(t) && t > now + 7 * DAY, p = db.plan, marks = ['backupAt', 'backupLater', 'restoredAt'].filter(k => late(db[k])), own = p ? ['since', 'from', 'reviewed'].filter(k => late(p[k])) : [], kept = p && p.kept && late(p.kept.at); const future = db.sessions.filter(s => s.start > now + 60e3).map(s => s.start), past = db.sessions.filter(s => s.start <= now).map(s => s.start);
    if (!marks.length && !own.length && !kept || future.length > 1 && !(past.length > future.length && Math.min(...future) - Math.max(...past) > 21 * DAY)) return db;
    return { ...db, ...Object.fromEntries(marks.map(k => [k, now])), ...(own.length || kept ? { plan: { ...p, ...Object.fromEntries(own.map(k => [k, now])), ...(kept ? { kept: { ...p.kept, at: now } } : {}) } } : {}) };
  }
  // Does a backup bring another plan than the one in use? Then he chooses. Dates and notes of the app itself do not count.
  const planCore = p => JSON.stringify([p.name, p.workouts, p.goals || [], p.goalBodyweight ?? null]);
  function otherPlan(db, f) { if (f.schema !== 'gym-backup/1' || !f.plan || !db.plan) return false; const kept = joinPlans(db, f), has = kept.exercises || {}; return planCore(f.plan) !== planCore(kept) || Object.entries(f.plan.exercises || {}).some(([id, x]) => JSON.stringify(has[id]) !== JSON.stringify(x)); }
  // The plan after a backup came in: the one on the phone, or with `theirs` the one from the backup. Exercises of his own that only the other plan knows stay known, or their history would lose its name and muscles. Weight steps that only the other plan has come along with the plan of the backup, or to a phone without workouts. No weight in the plan changes here.
  // The same workouts on a phone without workouts: then the backup's plan is this plan with its history (since when, from whom, reviews), so that one is taken.
  function joinPlans(d, f, theirs) {
    if (!d.plan || !f.plan) return d.plan || (f.plan ? clone(f.plan) : null); if (!d.sessions.length && planCore(d.plan) === planCore(f.plan)) theirs = true; const p = clone(theirs ? f.plan : d.plan), other = (theirs ? d.plan : f.plan).exercises || {}, own = p.exercises || {}, more = Object.keys(other).filter(id => !Object.hasOwn(own, id) && (!Object.hasOwn(LIB, id) || theirs || !d.sessions.length));
    if (more.length) p.exercises = { ...own, ...Object.fromEntries(more.map(id => [id, clone(other[id])])) }; return p;
  }
  // Exercises of his own that `p` does not know but `from` does: kept when a plan is taken back.
  const keepOwn = (p, from) => { const more = Object.entries((from || {}).exercises || {}).filter(([id]) => !Object.hasOwn(LIB, id) && !Object.hasOwn(p.exercises || {}, id)); return more.length ? { ...p, exercises: { ...(p.exercises || {}), ...Object.fromEntries(more) } } : p; };
  // One day of check-in from two files. What is on the phone wins, but a value typed by hand beats one from a watch.
  function joinDay(a, b) {
    if (!a || !b) return clone(a || b); const has = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null)), d = { ...clone(has(b)), ...clone(has(a)) }, mine = a.typed || [], theirs = (Array.isArray(b.typed) ? b.typed : []).filter(k => b[k] != null);
    for (const k of theirs) if (!mine.includes(k)) d[k] = b[k]; if (a.typed || theirs.length) d.typed = [...new Set([...mine, ...theirs])]; const some = o => !!o.sore && Object.values(o.sore).some(v => v > 0); if (b.sore && num(b.at) && (!a.sore || some(b) && !some(a) && b.at > a.at)) { d.sore = clone(b.sore); d.at = b.at; } /* the later entry; the form writes "none" also when only a weight was entered */ return d;
  }
  function applyFile(db, r, now = Date.now()) {
    const d = clone(db), f = r.file, note = x => { if (typeof x === 'string' && x.trim()) d.coach.unshift({ at: now, by: String(f.by || 'AI').slice(0, 40), text: x.slice(0, 4000) }); };
    // Exercises an older plan defined stay known, or the history would lose their names. `since` tells the weekly review what was trained on this plan.
    if (r.kind === 'plan') { const own = { ...((d.plan || {}).exercises || {}), ...(f.exercises || {}) }; d.plan = { ...clone(f), ...(Object.keys(own).length ? { exercises: clone(own) } : {}), since: now, from: r.change && d.plan ? d.plan.from ?? d.plan.since ?? now : now /* when this plan came, not moved by its reviews */ }; if (r.foreign) { d.plan.foreign = true; if (!r.change) { delete d.plan.kept; delete d.plan.reviewed; } /* notes of the app about the plan before */ } else delete d.plan.foreign; if (r.foreign && !r.change) { const key = (w, e) => `${w.id} ${e.ex} ${w.exercises.filter(o => o.ex === e.ex).indexOf(e)}`, had = new Map(((db.plan || {}).workouts || []).flatMap(w => w.exercises.map(e => [key(w, e), e]))); for (const w of d.plan.workouts) for (const e of w.exercises) { const o = had.get(key(w, e)); delete e.before; if (o && o.before && JSON.stringify(o.sets) === JSON.stringify(e.sets)) e.before = clone(o.before); /* sent back unchanged: the full sets come back after the pain; otherwise the coach's sets are his decision */ } } note(f.note); }
    if (r.kind === 'signals') for (const s of f.days) { const c = d.checkins[s.date] || { at: Date.parse(s.date + 'T08:00:00') }; for (const k of ['sleepH', 'rhr', 'hrv', 'stress', 'bodyBattery', 'bw']) if (num(s[k]) && s[k] >= ({ sleepH: .1, rhr: 25, hrv: 3, bw: 30 }[k] ?? 0) && s[k] <= ({ sleepH: 24, rhr: 150, hrv: 300, bw: 300 }[k] ?? 100) /* nothing measured is often written as 0 */ && !(c.typed || []).includes(k)) c[k] = s[k]; d.checkins[s.date] = c; }
    if (r.kind === 'backup') { const fresh = joinPlans(d, f, r.theirs), join = (a, b) => [...a, ...(b || []).filter(x => !a.some(y => y.id === x.id))]; const newer = new Map(f.sessions.filter(s => num(s.fixed)).map(s => [s.id, s])); /* the same workout, corrected later in the backup */
      d.sessions = join(d.sessions.map(s => newer.has(s.id) && newer.get(s.id).fixed > (s.fixed || 0) ? clone(newer.get(s.id)) : s), f.sessions.filter(s => !d.active || s.id !== d.active.id)); d.activities = join(d.activities, f.activities); for (const [k, c] of Object.entries(f.checkins || {})) d.checkins[k] = joinDay(d.checkins[k], c); d.plan = fresh; if (!d.active && f.active && !d.sessions.some(s => s.id === f.active.id)) { d.active = clone(f.active); delete d.active.rest; } for (const c of f.coach || []) if (!d.coach.some(x => x.at === c.at && x.text === c.text)) d.coach.push(c); }
    return d;
  }
  return { HOUR, DAY, MUSCLES, LIB, ACTIVITIES, info, snap, setStep, returning, heldFor, holdLimit, holdSets, lighter, bodyOf, isWarm, similar, alternatives, fitSets, slug, uid, dayKey, checkPlan, recent, lastSets, lastFill, makeEntry, startSession, logLate, setValue, startOf, endOf, lengthOf, nextSet, nextEntry, doneSets, hurts, hurtLimit, full, LESS, begin, actualOrder, e1rm, bests, goals, bodyweight, maxSeries, holdSeries, tooGood, weeklySets, planned, recovery, accuracy, workoutReady, readiness, trainingLoad, emptyDb, readStore, exportFile, idList, planDoubts, readFile, applyFile, otherPlan, planCore, keepOwn, tidyClock };
});
