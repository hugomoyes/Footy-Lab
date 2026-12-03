/* Training Lab: built-in drill library, pre and post-session items, session templates and week templates.
   Drills describe what a coach would hand an assistant: purpose, setup, equipment, cues and what good looks like.
   "What good looks like" is a picture for the coach to judge against, not a pass mark. */
(function (TL) {
  'use strict';
  /* Groups a block lane can be run for. Line codes match the club list (F, M, B, R). */
  TL.LINES = { F: 'Forwards', M: 'Midfield', B: 'Backs', R: 'Rucks' };
  TL.LANES = { A: 'Whole squad', O: 'Everyone else', F: 'Forwards', M: 'Midfield', B: 'Backs', R: 'Rucks', T: 'Talls', S: 'Smalls', X: 'Not selected / top-up' };
  TL.CATS = ['Warm-up', 'Skills', 'Contest', 'Forward craft', 'Midfield & stoppage', 'Defence', 'Ruck', 'Ball movement', 'Structures', 'Game sim', 'Conditioning', 'Set shots & extras', 'Cool-down'];
  const d = (id, name, cat, min, int, who, purpose, setup, equip, cues, good) => ({ id, name, cat, min, int, who, purpose, setup, equip, cues, good });
  TL.DRILLS = [
    /* warm-up */
    d('w1', 'Dynamic warm-up and run-throughs', 'Warm-up', 10, 'Low', 'A', 'Raise heart rate and range of movement before ball work.', 'Two lines across the wing, 40 m. Mobility walk-throughs, then build-up runs at 60, 75 and 90%.', ['16 cones'], ['Tall posture, quick feet', 'Build each run, don’t sprint the first'], 'Whole group moving freely and on time, ready for ball work.'),
    d('w2', 'Handball race and pressure circle', 'Warm-up', 8, 'Low', 'A', 'Sharpen hands and voice before contact work.', 'Groups of 8 in a 10 m circle, two balls, one chaser added after round two.', ['6 balls', '12 cones'], ['Hands up as a target', 'Step and punch through', 'Call the name'], 'Clean hands at speed with the chaser on.'),
    d('w3', 'Rondo keepings off (5v2)', 'Warm-up', 8, 'Medium', 'A', 'Head up, scan and move the ball under light pressure.', '15 m squares, five on the ball against two, swap defenders on a turnover.', ['4 balls', '16 cones', 'Bibs'], ['Scan before you receive', 'Show early, show wide', 'Short and sharp'], 'Ball keeps moving and the defenders rarely touch it.'),
    /* skills */
    d('s1', 'Lane kicking 20-30-40', 'Skills', 10, 'Low', 'A', 'Groove kicking technique over set distances on both sides.', 'Pairs in lanes 20, 30 and 40 m apart. Five kicks each side at each distance.', ['1 ball per pair', '12 cones'], ['Guide the ball onto the foot', 'Follow through to target', 'Weak side every third kick'], 'Kicks hit the chest on both sides without the receiver moving.'),
    d('s2', 'Hit-up kicking on the lead', 'Skills', 12, 'Medium', 'A', 'Kick to a leading target at game speed.', 'Diamond of four stations, 35 m apart. Lead, mark, turn, kick to the next lead.', ['8 balls', '8 cones'], ['Hit the lead out in front', 'Lead hard, then present again', 'Kick to the advantage side'], 'Ball arrives in front of the leading player on the full.'),
    d('s3', 'Handball under pressure', 'Skills', 8, 'Medium', 'A', 'Release the ball cleanly with a tackler arriving.', 'Groups of three: feeder, receiver, chaser. 10 m channel.', ['6 balls', '10 cones'], ['Protect the ball in the tackle', 'Release before contact', 'Handball to space, not to a body'], 'Clean release at full speed as the tackler arrives.'),
    d('s4', 'Ground ball pick-up and dispose', 'Skills', 8, 'Medium', 'A', 'Clean pick-up at speed, then dispose on the first step.', 'Two lines facing, coach rolls the ball between. Pick up, dispose to the next line.', ['8 balls', '8 cones'], ['Low over the ball', 'Pick up off the outside foot', 'Eyes up after the pick-up'], 'One-touch pick-ups and quick disposal.'),
    d('s5', 'Marking circuit (overhead, chest, contested)', 'Skills', 10, 'Medium', 'A', 'Strong hands in every marking situation.', 'Three stations: overhead marks from a kick, chest marks on the lead, a pack mark with a bump bag.', ['8 balls', '2 bump bags'], ['Fingers spread, eyes on the ball', 'Hands out in front', 'Strong arms in the pack'], 'Marks stick, including with the bump bag on.'),
    /* contest */
    d('c1', 'Ground ball competition 1v1', 'Contest', 8, 'High', 'A', 'Win the loose ball against an opponent and get it out.', '10 m grids, pairs on a line, coach rolls the ball and calls the exit side.', ['6 balls', '16 cones'], ['Low and through the ball', 'Body between man and ball', 'Handball out on the first step'], 'Players win it cleanly and get it out, not just touch it.'),
    d('c2', 'Contested marking (2v1, 1v1)', 'Contest', 10, 'High', 'A', 'Compete in the air and bring the ball to ground if it isn’t marked.', 'Top of the goal square, kicker at 35 m. Pairs or two v one, rotate every rep.', ['8 balls', '4 cones'], ['Run and jump at the ball, not the man', 'Hands at the highest point', 'If you can’t mark it, bring it to ground in front'], 'Ball is marked or brought to ground in front of the contest.'),
    d('c3', 'Tackling technique and pressure', 'Contest', 8, 'High', 'A', 'Safe, effective tackles that stop the ball getting out.', 'Pairs with tackle bags, then live 1v1 in a 10 m grid at walk, jog, then game speed.', ['Tackle bags', '12 cones'], ['Close the space quickly', 'Arms over the ball', 'Bring him to ground side-on'], 'Tackles pin the arms and the ball doesn’t get out.'),
    d('c4', 'Shepherd and protect the ball carrier', 'Contest', 6, 'Medium', 'A', 'Help a teammate through a contest.', '3v2 in a 15 m channel, carrier must get through with a shepherd.', ['4 balls', '8 cones'], ['Talk: man on', 'Body between tackler and ball', 'Arms in, hip and shoulder'], 'Carrier gets through and the shepherd is legal.'),
    /* forward craft */
    d('f1', 'Front-and-square crumb', 'Forward craft', 12, 'Medium', 'F', 'Smalls set at the front of the marking contest before the ball lands, then win the first spill.', 'Forward 50, 30 m by 25 m. Kicker on the 45 m arc, two talls and a defender at the top of the goal square, two smalls start 15 m wide. Rotate every four reps.', ['8 balls', '10 cones', '4 bibs'], ['Beat the ball to the drop zone', 'Front and square, hips low', 'Read the hands, not the flight', 'First touch goes forward'], 'Smalls are set at the front before the ball drops and the first touch goes forward.'),
    d('f2', 'Leading patterns: lead, double lead, hold', 'Forward craft', 12, 'Medium', 'F', 'Forwards lead in sync so the kicker has a clear option.', 'Inside 50 split into three lanes. Mids deliver from the 50 m arc. One leads, one holds, one doubles back.', ['10 balls', '12 cones'], ['Lead into space, not into a teammate', 'Make the second effort', 'Hold the deep space'], 'Every delivery has a clear lead and the deep space stays open.'),
    d('f3', '3v2 forward entry', 'Forward craft', 15, 'High', 'F', 'Score from entries under pressure.', 'Mids deliver from the wing at 50 m. Three forwards against two defenders, a third defender released after three seconds.', ['10 balls', '12 cones', '6 bibs'], ['One leads, one holds, one sits front', 'Call front before the kick', 'Second effort if it spills'], 'Entries end in a shot or a forward-half stoppage.'),
    d('f4', 'Forward-half pressure and trap', 'Forward craft', 10, 'High', 'F', 'Lock the ball in after a turnover in the forward half.', 'Forward half, six forwards against four defenders exiting. Defenders try to rebound past the wing.', ['6 balls', '16 cones', '10 bibs'], ['First tackler goes, second shuts the space', 'Push the ball to the boundary', 'Talk and squeeze up'], 'Defenders struggle to get the ball out cleanly.'),
    d('f5', 'Set shots from the arc', 'Set shots & extras', 15, 'Low', 'F', 'Routine and conversion from 30 to 45 m.', 'Five spots around the arc, three shots each, one with a coach-called clock.', ['12 balls', '5 cones'], ['Same routine every time', 'Pick a target behind the goals', 'Commit through the ball'], 'The same routine on every shot and a confident strike.'),
    d('f6', 'Snap and checkside from a crumb', 'Forward craft', 10, 'Medium', 'F', 'Finish quickly off the ground in traffic.', 'Coach rolls the ball 20 m out, one defender closing. Smalls pick up and snap or checkside.', ['10 balls', '6 cones'], ['Low and balanced', 'Open the body to the goals', 'Commit to the kick'], 'Quick, balanced finishes under pressure.'),
    /* midfield & stoppage */
    d('m1', 'Stoppage cage (boundary throw-ins)', 'Midfield & stoppage', 10, 'High', 'M', 'Clearance roles at boundary throw-ins.', 'Boundary line. Ruck v ruck, three mids each side, coach throws in.', ['4 balls', '6 bibs'], ['Ruck works to your mids', 'Block before you go', 'Exit to the wing'], 'Each mid knows his role and exits are clean.'),
    d('m2', 'Centre bounce set-ups', 'Midfield & stoppage', 12, 'High', 'M', 'Rehearse centre bounce structures and roles.', 'Centre square, full midfield group plus wings and rucks. Opposed walk-through, then live.', ['4 balls', '8 bibs'], ['Set early, know your role', 'First possession or first tackle', 'Wings hold width'], 'Players set early and go to their roles without being told.'),
    d('m3', 'Clearance to the outside runner', 'Midfield & stoppage', 10, 'High', 'M', 'Link inside winners with runners on the outside.', 'Stoppage with three inside mids and two outside runners. Clear and hit the runner by hand.', ['6 balls', '10 cones'], ['Inside: win it and look outside', 'Outside: time your run, call', 'Second ball goes forward'], 'Clearances find a runner on the move.'),
    d('m4', 'Around-the-ground stoppages', 'Midfield & stoppage', 10, 'High', 'M', 'Structures at stoppages in each third of the ground.', 'Coach calls a stoppage in the back, middle or forward third. Live 4v4 plus rucks.', ['4 balls', '8 bibs'], ['Know where your exit is', 'Defensive mid stays goal-side', 'Talk before the throw-up'], 'Structure is set before the ball goes up, wherever it is.'),
    /* defence */
    d('b1', 'Kick-in exit patterns', 'Defence', 12, 'Medium', 'B', 'Find the first corridor option within five seconds of a behind.', 'Back 50, kicker in the goal square, four backs against three forwards zoning. Wing pushes up on cue.', ['6 balls', '8 cones', '7 bibs'], ['Scan before you take the ball', 'First look corridor, second look boundary', 'Leading player calls it'], 'The ball gets past the arc quickly and into the corridor when it’s on.'),
    d('b2', 'Intercept marking from deep', 'Defence', 10, 'Medium', 'B', 'Read the flight and take the intercept.', 'Kicker on the wing, two forwards and two backs in the back 50. Backs read and take the ball at the drop.', ['8 balls', '6 cones'], ['Read the kicker’s body', 'Come from behind the contest', 'Call it early'], 'Backs arrive at the drop of the ball and take it.'),
    d('b3', 'Rebound and switch', 'Defence', 10, 'Medium', 'B', 'Move the ball out of the back half through the corridor or a switch.', 'Back half, six backs against four forwards. Win the ball, rebound past the wing.', ['6 balls', '16 cones'], ['First look corridor', 'Switch if the press is on', 'Run past the ball carrier'], 'Rebounds get past the wing without a turnover.'),
    d('b4', 'Defensive zone and slide', 'Defence', 10, 'High', 'B', 'Hold shape and slide across the ground together.', 'Back half, eight in the zone, coach moves the ball by hand across the width.', ['4 balls', '20 cones'], ['Slide as one', 'Front-and-centre always filled', 'Talk across the line'], 'The zone moves together and no space opens in the corridor.'),
    d('b5', 'One-on-one defending', 'Defence', 8, 'High', 'B', 'Body position and spoiling against a leading forward.', 'Pairs in a 20 m channel in the back 50, kicker delivers to the lead.', ['8 balls', '6 cones'], ['Body on, eyes on the ball', 'Make him lead where you want', 'Spoil from behind with your fist'], 'Forwards rarely mark cleanly on the lead.'),
    /* ruck */
    d('r1', 'Ruck craft: tap to advantage', 'Ruck', 12, 'Medium', 'R', 'Hit the ruck to a nominated mid’s side.', 'Ruck v ruck with a coach throw-up, two mids calling the side. Centre bounces and boundary throw-ins.', ['4 balls'], ['Run and jump, use your body', 'Hit to the call', 'Follow up at ground level'], 'Hit-outs go to the called side, not just up.'),
    d('r2', 'Ruck around-the-ground work', 'Ruck', 10, 'Medium', 'R', 'Rucks as a marking target and a defender behind the ball.', 'Ruck leads and marks on the wing, then runs back to sit behind a forward contest.', ['6 balls', '6 cones'], ['Present as a target', 'Get back behind the ball', 'Talk to the backs'], 'Rucks provide a target and get back to help the backs.'),
    /* ball movement */
    d('v1', 'Corridor switch kicking', 'Ball movement', 12, 'Medium', 'A', 'Move the ball through the corridor with 35 to 45 m kicks.', 'Centre square and both wings. Four stations in a diamond, leads on cue.', ['8 balls', '12 cones'], ['Hit the lead out in front', 'Weight it to run onto', 'Look inside first'], 'The ball moves through the middle with pace and hits targets.'),
    d('v2', 'Possession chain to inside 50', 'Ball movement', 12, 'Medium', 'A', 'Chain possessions from defence to a shot.', 'Full ground unopposed, then with four defenders. Five disposals to a shot.', ['8 balls', '16 cones'], ['Run past the ball', 'Kick to the open side', 'Speed when it’s on, hold when it isn’t'], 'Chains finish with a shot and decisions look sharp.'),
    d('v3', 'Transition from defence (turnover to score)', 'Ball movement', 12, 'High', 'A', 'Score quickly after winning the ball back in defence.', 'Back half turnover, attack against a scrambling defence.', ['6 balls', '16 cones', 'Bibs'], ['First kick quickly', 'Spread wide and long', 'Run in numbers'], 'The team turns defence into a shot in a few kicks.'),
    /* structures */
    d('t1', 'Behind-the-ball structure', 'Structures', 10, 'Medium', 'A', 'Hold defensive shape when the ball is in the forward half.', 'Full ground, walk-through, then at pace with the coach moving the ball by hand.', ['4 balls', 'Bibs'], ['Know your zone', 'Talk to the man next to you', 'Shift with the ball'], 'Players are in their spots without being told.'),
    d('t2', 'Opposition structures walk-through', 'Structures', 10, 'Low', 'A', 'Rehearse this week’s opposition patterns.', 'Top-up players play the opposition’s set-ups at kick-ins, stoppages and entries.', ['4 balls', 'Bibs'], ['Recognise their set-up', 'Know your counter', 'Talk it through'], 'Players can name the opposition set-up and their counter.'),
    d('t3', 'Kick-in defence (press or zone)', 'Structures', 10, 'Medium', 'A', 'Defend the opposition’s kick-in with a set press.', 'Opposition kicker in the goal square, six players set the press, live.', ['6 balls', 'Bibs'], ['Set before the kick', 'Take away the short option', 'Push them wide'], 'The kick-in goes long down the line or turns over.'),
    /* game sim */
    d('g1', 'Conditioned match sim', 'Game sim', 20, 'High', 'A', 'Put the week’s focus into game-speed play.', 'Two-thirds of the ground, 15v15. Bonus points tied to the week’s priorities.', ['6 balls', '30 bibs', '20 cones'], ['Play the focus, not the score', 'Reset shape after every goal'], 'The focus shows up in live play without prompting.'),
    d('g2', 'Opposed match play (full ground)', 'Game sim', 20, 'High', 'A', 'Game-speed play with full structures.', 'Full ground, 18v18 with top-ups, four quarters of five minutes.', ['6 balls', '36 bibs'], ['Play to our game plan', 'Communicate at stoppages'], 'Structures hold at game speed.'),
    d('g3', 'Small-sided game (8v8)', 'Game sim', 12, 'High', 'A', 'High repetitions of decision-making in tight space.', 'Half ground width, 8v8, handball only for the first two minutes.', ['4 balls', '16 bibs', '12 cones'], ['Find space early', 'Decide before you get it'], 'Quick decisions and few turnovers in traffic.'),
    d('g4', 'Unopposed game plan run-through', 'Game sim', 10, 'Low', 'A', 'Walk the game plan at moderate pace before the match.', 'Full ground, ball moves through every phase, coach calls scenarios.', ['4 balls'], ['Know where to be', 'Talk through each scenario'], 'Everyone knows their role in each scenario.'),
    /* set shots & extras */
    d('x1', 'Goal kicking: set shot routine', 'Set shots & extras', 10, 'Low', 'A', 'Repeat a routine from different angles.', 'Five spots from 25 to 40 m on both pockets.', ['12 balls'], ['Same routine every time', 'Commit to the kick'], 'Calm, repeated routine on every shot.'),
    d('x2', 'Kick-in practice (kickers)', 'Set shots & extras', 10, 'Low', 'B', 'Kick-in decision-making and kicking accuracy.', 'Nominated kick-in takers, receivers leading to the pockets and the corridor.', ['10 balls', '8 cones'], ['Look before you go', 'Hit the lead'], 'Kickers make quick, clear choices.'),
    d('x3', 'Ruck extras: ruck v ruck', 'Set shots & extras', 10, 'Medium', 'R', 'Extra hit-out reps for the rucks.', 'Ruck v ruck with a coach throw-up and bounce.', ['4 balls'], ['Run and jump', 'Hit to the side'], 'Hit-outs go where the ruck wants them to.'),
    d('x4', 'Individual craft extras', 'Set shots & extras', 10, 'Low', 'A', 'Player-specific work set by the line coach.', 'Small groups by player. See the individual programs for each player.', ['Balls', 'Cones'], ['One thing at a time'], 'The player can describe what he worked on.'),
    /* conditioning (S&C runs the content; Training Lab only schedules it) */
    d('p1', 'Running block (S&C led)', 'Conditioning', 20, 'High', 'A', 'The S&C team\u2019s running session for the week.', 'Set by S&C: groups, distances and times sit in their program, not here.', ['Cones', 'Stopwatch'], ['Run with your group', 'Finish every rep'], 'Everyone completes the block in their group.'),
    d('p2', 'Repeat-effort contest circuit', 'Conditioning', 12, 'High', 'A', 'Contest work under fatigue: get up, go again.', 'Four stations: ground ball, tackle, spoil, chase. 30 seconds on, rotate.', ['Tackle bags', '8 balls', '16 cones'], ['Back on your feet first', 'Second and third effort', 'Talk when you\u2019re tired'], 'Quality holds up late in the circuit.'),
    d('p3', 'Kicking under fatigue', 'Conditioning', 10, 'Medium', 'A', 'Hold kicking technique after hard running.', 'Run 60 m, then hit a 30 m lead. Rotate through.', ['10 balls', '12 cones'], ['Breathe before you kick', 'Same technique as fresh'], 'Kicks still hit targets when players are blowing.'),
    d('g5', 'Intra-club match', 'Game sim', 40, 'High', 'A', 'Game conditions before the practice matches.', 'Full ground, two teams picked by the coaches, quarters of 10 to 15 minutes. Umpires if available.', ['6 balls', '44 bibs', 'Goal umpires'], ['Play our structures', 'Every contest counts'], 'Structures hold and players compete for spots.'),
    /* cool-down */
    d('k1', 'Cool-down and stretch', 'Cool-down', 8, 'Low', 'A', 'Bring the heart rate down and start recovery.', 'Light jog two laps, then a stretch circle.', [], ['Easy pace', 'Breathe'], 'Everyone completes the cool-down.')
  ];

  /* Pre-session and post-session items: meetings, vision, activation, extras, recovery. */
  TL.PRE_KINDS = ['Team meeting', 'Line meetings', 'Vision review', 'Opposition preview', 'Strapping and prep', 'Activation', 'Individual vision', 'Leadership meeting', 'Coaches’ meeting'];
  TL.POST_KINDS = ['Extras', 'Goal kicking', 'Ruck extras', 'Recovery', 'Weights (S&C)', 'Vision review', 'Line review', 'Coaches’ debrief', 'Match committee'];
  TL.SESSION_TYPES = ['Main session', 'Skills session', 'Captain’s run', 'Recovery', 'Weights and craft', 'Meetings only', 'Match sim'];

  /* Session templates. Blocks are time slots; each block has lanes that run at the same time.
     lane: [group, drillId, minutes?]  (minutes default to the block's) */
  const pre = (kind, min, who, note) => ({ kind, min, who: who || 'A', note: note || '' });
  TL.SESSION_TEMPLATES = {
    'Main session (night, 90 min)': {
      type: 'Main session', start: '18:00',
      pre: [pre('Vision review', 15, 'A', 'Last match: three clips per line'), pre('Line meetings', 15, 'A', 'Each line with its coach'), pre('Strapping and prep', 15)],
      blocks: [['Warm-up', 10, [['A', 'w1']]], ['Hands', 8, [['A', 'w2']]], ['Kicking', 10, [['A', 's2']]],
        ['Line work', 15, [['F', 'f1'], ['M', 'm1'], ['B', 'b1'], ['R', 'r1']]], ['Contest', 8, [['A', 'c1']]],
        ['Ball movement', 12, [['A', 'v1']]], ['Match sim', 20, [['A', 'g1']]], ['Cool-down', 7, [['A', 'k1']]]],
      post: [pre('Goal kicking', 15, 'F'), pre('Ruck extras', 10, 'R'), pre('Recovery', 20, 'A', 'Pool or ice bath'), pre('Coaches’ debrief', 15, 'A', 'Staff only')]
    },
    'Match-week session (night, 75 min)': {
      type: 'Main session', start: '18:00',
      pre: [pre('Opposition preview', 20, 'A', 'Their structures and key players'), pre('Strapping and prep', 15)],
      blocks: [['Warm-up', 10, [['A', 'w1']]], ['Skills', 10, [['A', 'w3']]], ['Opposition structures', 10, [['A', 't2']]],
        ['Line work', 12, [['F', 'f2'], ['M', 'm2'], ['B', 'b4'], ['R', 'r1']]], ['Match sim', 20, [['A', 'g2']]], ['Set shots', 8, [['A', 'x1']]], ['Cool-down', 5, [['A', 'k1']]]],
      post: [pre('Recovery', 15), pre('Match committee', 30, 'A', 'Selection for the weekend')]
    },
    'Main session (day, 90 min)': {
      type: 'Main session', start: '10:30',
      pre: [pre('Team meeting', 15, 'A', 'Week focus'), pre('Line meetings', 20), pre('Activation', 15, 'A', 'Gym activation with S&C')],
      blocks: [['Warm-up', 10, [['A', 'w1']]], ['Skills', 12, [['A', 's1']]], ['Line work', 15, [['F', 'f3'], ['M', 'm3'], ['B', 'b2'], ['R', 'r2']]],
        ['Contest', 10, [['A', 'c2']]], ['Ball movement', 12, [['A', 'v2']]], ['Match sim', 25, [['A', 'g1']]], ['Cool-down', 6, [['A', 'k1']]]],
      post: [pre('Extras', 20, 'A', 'Individual programs'), pre('Weights (S&C)', 45), pre('Recovery', 20)]
    },
    'Captain’s run (40 min)': {
      type: 'Captain’s run', start: '09:30',
      pre: [pre('Team meeting', 15, 'A', 'Game plan and roles')],
      blocks: [['Warm-up', 8, [['A', 'w1']]], ['Hands and kicking', 8, [['A', 'w2']]], ['Game plan', 10, [['A', 'g4']]], ['Set shots', 8, [['F', 'x1'], ['B', 'x2'], ['M', 'x1'], ['R', 'x3']]], ['Cool-down', 6, [['A', 'k1']]]],
      post: [pre('Recovery', 15)]
    },
    'Skills session (60 min)': {
      type: 'Skills session', start: '16:30',
      pre: [pre('Activation', 10)],
      blocks: [['Warm-up', 8, [['A', 'w2']]], ['Kicking', 12, [['A', 's1']]], ['Marking', 10, [['A', 's5']]], ['Line craft', 15, [['F', 'f6'], ['M', 'm4'], ['B', 'b5'], ['R', 'r1']]], ['Small-sided game', 12, [['A', 'g3']]]],
      post: [pre('Extras', 15)]
    },
    'Recovery and review': {
      type: 'Recovery', start: '09:00',
      pre: [pre('Vision review', 30, 'A', 'Last match, whole group'), pre('Line meetings', 20)],
      blocks: [['Recovery', 30, [['A', 'k1', 30]]]],
      post: [pre('Recovery', 20, 'A', 'Pool'), pre('Individual vision', 15)]
    },
    'Weights and craft': {
      type: 'Weights and craft', start: '10:00',
      pre: [],
      blocks: [['Craft', 20, [['F', 'f5'], ['M', 'm3'], ['B', 'b5'], ['R', 'x3']]]],
      post: [pre('Weights (S&C)', 50), pre('Extras', 15)]
    },
    'Pre-season main (night, 100 min)': {
      type: 'Main session', start: '18:00',
      pre: [pre('Strapping and prep', 15), pre('Activation', 10)],
      blocks: [['Warm-up', 10, [['A', 'w1']]], ['Skills', 15, [['A', 's1']]], ['Marking', 10, [['A', 's5']]], ['Line work', 15, [['F', 'f2'], ['M', 'm1'], ['B', 'b5'], ['R', 'r1']]],
        ['Contest under fatigue', 12, [['A', 'p2']]], ['Ball movement', 12, [['A', 'v2']]], ['Running', 20, [['A', 'p1']]], ['Cool-down', 6, [['A', 'k1']]]],
      post: [pre('Extras', 15), pre('Recovery', 15)]
    },
    'Pre-season main (day, 120 min)': {
      type: 'Main session', start: '08:30',
      pre: [pre('Team meeting', 15, 'A', 'Pre-season block focus'), pre('Activation', 15, 'A', 'Gym activation with S&C')],
      blocks: [['Warm-up', 12, [['A', 'w1']]], ['Skills', 15, [['A', 's2']]], ['Line work', 20, [['F', 'f3'], ['M', 'm2'], ['B', 'b1'], ['R', 'r2']]], ['Contest', 12, [['A', 'c2']]],
        ['Kicking under fatigue', 10, [['A', 'p3']]], ['Game sim', 25, [['A', 'g1']]], ['Running', 20, [['A', 'p1']]], ['Cool-down', 6, [['A', 'k1']]]],
      post: [pre('Weights (S&C)', 50), pre('Recovery', 20), pre('Coaches\u2019 debrief', 15, 'A', 'Staff only')]
    },
    'Intra-club match': {
      type: 'Match sim', start: '09:00',
      pre: [pre('Team meeting', 15, 'A', 'Teams and roles'), pre('Strapping and prep', 20)],
      blocks: [['Warm-up', 15, [['A', 'w1']]], ['Intra-club match', 60, [['A', 'g5', 60]]], ['Cool-down', 10, [['A', 'k1']]]],
      post: [pre('Recovery', 20), pre('Vision review', 30, 'A', 'Same day if possible')]
    },
    'Meetings only': { type: 'Meetings only', start: '18:00', pre: [pre('Line meetings', 30), pre('Vision review', 20)], blocks: [], post: [] }
  };

  /* Week templates. Each session sits on a fixed weekday (day: 0 = Monday) or a number of days before the match (before). AM or PM slot. Sessions that would land on or after match day are skipped. */
  TL.WEEK_TEMPLATES = {
    'VFLW pre-season (Tue and Thu nights, Sat morning)': [
      { day: 1, slot: 'PM', tpl: 'Pre-season main (night, 100 min)', title: 'Pre-season main' },
      { day: 3, slot: 'PM', tpl: 'Pre-season main (night, 100 min)', title: 'Pre-season main' },
      { day: 5, slot: 'AM', tpl: 'Skills session (60 min)', title: 'Saturday skills', start: '09:00' }],
    'AFLW pre-season (Mon to Fri, day)': [
      { day: 0, slot: 'AM', tpl: 'Pre-season main (day, 120 min)', title: 'Pre-season main' },
      { day: 1, slot: 'AM', tpl: 'Weights and craft', title: 'Weights and craft' },
      { day: 2, slot: 'AM', tpl: 'Pre-season main (day, 120 min)', title: 'Pre-season main' },
      { day: 3, slot: 'AM', tpl: 'Recovery and review', title: 'Recovery and review' },
      { day: 4, slot: 'AM', tpl: 'Pre-season main (day, 120 min)', title: 'Pre-season main' }],
    'VFLW standalone (Tue and Thu nights)': [
      { day: 0, slot: 'PM', tpl: 'Recovery and review', title: 'Recovery and review', start: '18:30' },
      { day: 1, slot: 'PM', tpl: 'Main session (night, 90 min)', title: 'Main session' },
      { day: 3, slot: 'PM', tpl: 'Match-week session (night, 75 min)', title: 'Match-week session' }],
    'AFLW-aligned VFLW (day sessions)': [
      { day: 0, slot: 'AM', tpl: 'Recovery and review', title: 'Recovery and review' },
      { day: 1, slot: 'AM', tpl: 'Weights and craft', title: 'Weights and craft' },
      { before: 3, slot: 'AM', tpl: 'Main session (day, 90 min)', title: 'Main session' },
      { before: 2, slot: 'PM', tpl: 'Skills session (60 min)', title: 'VFL skills' },
      { before: 1, slot: 'AM', tpl: 'Captain’s run (40 min)', title: 'Captain’s run' }],
    'AFLW full-time': [
      { day: 0, slot: 'AM', tpl: 'Recovery and review', title: 'Recovery and review' },
      { day: 1, slot: 'AM', tpl: 'Weights and craft', title: 'Weights and craft' },
      { before: 3, slot: 'AM', tpl: 'Main session (day, 90 min)', title: 'Main session' },
      { before: 3, slot: 'PM', tpl: 'Meetings only', title: 'Opposition meeting', start: '14:00' },
      { before: 1, slot: 'AM', tpl: 'Captain’s run (40 min)', title: 'Captain’s run' }]
  };
})(window.TL = window.TL || {});
