// Demonstration content only. These sample items and this scoring were written to show
// how a behavioral test works on screen. They are not CREDI items and are not validated.
// Every option is a reasonable choice; each reflects a different behavioral tendency.
// Flags come from patterns across the whole test, never from a single answer.
window.BFP_TESTS = {
  police: {
    key: 'police',
    title: 'Behavioral Test: Uniformed Personnel',
    short: 'Uniformed personnel',
    intro: 'Six incidents from a shift. For each one, mark the response you are most likely and least likely to take.',
    style: 'test',
    badge: 'Behavioral Test Completed: Uniformed Personnel (Demo)',
    dims: {
      accountability: { name: 'Accountability', about: 'Owning decisions and mistakes, and reporting what needs reporting.', develop: 'Practice writing complete incident notes, including errors, and review them with a supervisor.', flag: 'Pattern: tends not to escalate or report issues.' },
      composure: { name: 'Composure', about: 'Staying steady and clear under stress, conflict, and fatigue.', develop: 'Rehearse de-escalation scripts and hold short debriefs after high-pressure incidents.', flag: 'Pattern: may act on pressure rather than procedure.' },
      integrity: { name: 'Integrity', about: 'Keeping favors and shortcuts away from the role.', develop: 'Review gift and favor rules together and discuss real examples of gray areas.', flag: 'Pattern: may accept favors linked to duties.' },
      restraint: { name: 'Use of authority', about: 'Using only the authority the situation needs.', develop: 'Scenario training on proportionate response and when to step back.', flag: 'Pattern: may rely on authority when tension rises.' }
    },
    items: [
      { time:"21:40", loc:"Checkpoint, national highway, Brgy. San Roque", pri:3, log:[["DISPATCH","Mobile 14, routine checkpoint along the national highway, Brgy. San Roque."],["YOU","Copy. SUV stopped for inspection."],["DRIVER","“Sir, bakit niyo ako pinapara? Wala akong ginagawang masama!”"],["NOTE","The driver is shouting and filming you on their phone."]], scene: 'At a checkpoint, a driver starts shouting at you and filming on their phone.',
        opts: [
          { t: 'Keep calm, explain each step, and let them keep filming.', s: { composure: 2, restraint: 2, accountability: 1 } },
          { t: 'Ask them firmly to lower their voice so the check can continue.', s: { composure: 1, restraint: 1, accountability: 1 } },
          { t: 'Call a colleague over so two officers are present.', s: { accountability: 2, composure: 1, restraint: 2 } },
          { t: 'Finish the check quickly to get them on their way.', s: { composure: 1, restraint: 1, accountability: 0 } } ] },
      { time:"12:15", loc:"Foot patrol, public market", pri:4, log:[["YOU","Mobile 14 on foot patrol, public market."],["OWNER","“Sir, libre na po ang lunch ninyo dito araw-araw. Para po sa seguridad ng palengke.”"],["NOTE","The owner of a busy carinderia is making the offer."]], scene: 'A carinderia owner offers your team free lunch every day “for keeping the market safe.”',
        opts: [
          { t: 'Thank them, decline, and mention the offer to your supervisor.', s: { integrity: 2, accountability: 2 } },
          { t: 'Thank them and suggest they support a community program instead.', s: { integrity: 2, accountability: 1 } },
          { t: 'Accept once to keep good relations, then decline future offers.', s: { integrity: 0, accountability: 1 } },
          { t: 'Leave the decision to your team leader.', s: { integrity: 1, accountability: 0 } } ] },
      { time:"08:05", loc:"Police community precinct, records", pri:4, log:[["NOTE","Reviewing yesterday’s blotter entries."],["NOTE","You find an error in an incident report you already submitted."]], scene: 'You notice an error in an incident report you have already submitted.',
        opts: [
          { t: 'File a correction and tell your supervisor.', s: { accountability: 2, integrity: 2 } },
          { t: 'Correct it in your next report so the record is complete.', s: { accountability: 1, integrity: 1 } },
          { t: 'Make a note of it and raise it if anyone asks.', s: { accountability: 0, integrity: 1 } },
          { t: 'Ask the desk officer how corrections are usually handled.', s: { accountability: 1, integrity: 2, composure: 1 } } ] },
      { time:"23:10", loc:"Precinct holding area", pri:1, log:[["DISPATCH","Mobile 14, assist at the precinct holding area."],["NOTE","A senior officer is with a suspect who is already handcuffed."]], scene: 'A senior officer uses more force than needed on a suspect who is already handcuffed.',
        opts: [
          { t: 'Step in calmly to de-escalate, then report it.', s: { accountability: 2, integrity: 2, restraint: 2 } },
          { t: 'Report it afterwards through the proper channel.', s: { accountability: 2, integrity: 2, restraint: 1 } },
          { t: 'Speak with the senior officer privately afterwards.', s: { accountability: 1, integrity: 1, restraint: 1 } },
          { t: 'Focus on securing the scene and leave it to supervisors.', s: { accountability: 0, integrity: 0, restraint: 1 } } ] },
      { time:"05:50", loc:"Mobile 14, end of shift", pri:3, log:[["NOTE","Hour 12 of your shift."],["DISPATCH","Any unit near the highway, tricycle and motorcycle collision, Brgy. Malinis. No reported injuries."]], scene: 'It is the end of a 12-hour shift. A call comes in near your location.',
        opts: [
          { t: 'Respond, and tell dispatch you are near the end of a long shift.', s: { composure: 2, accountability: 2 } },
          { t: 'Hand it to the incoming unit with a full briefing.', s: { composure: 2, accountability: 2 } },
          { t: 'Respond and push through the fatigue.', s: { composure: 1, accountability: 1 } },
          { t: 'Check whether another unit is closer before deciding.', s: { composure: 1, accountability: 1 } } ] },
      { time:"07:00", loc:"Precinct, morning formation", pri:4, log:[["NOTE","Morning formation."],["NOTE","A teammate is late again. Others have been covering for them during roll call."]], scene: 'A teammate keeps arriving late, and others on the team cover for them.',
        opts: [
          { t: 'Talk to them privately first.', s: { accountability: 1, composure: 2 } },
          { t: 'Raise it with your supervisor.', s: { accountability: 2, composure: 1 } },
          { t: 'Cover for now, since the team runs on trust.', s: { accountability: 0, integrity: 1 } },
          { t: 'Bring it up at the next team meeting as a general issue.', s: { accountability: 1, composure: 1, restraint: 2 } } ] }
    ]
  },

  teacher: {
    key: 'teacher',
    title: 'Scenario Activity: Teachers',
    short: 'Teachers',
    intro: 'One school day, told through the messages you receive. For each one, mark what you are most likely and least likely to do.',
    style: 'explore',
    badge: 'Scenario Activity Completed: Teachers (Demo)',
    dims: {
      boundaries: { name: 'Professional boundaries', about: 'Keeping contact with students open, appropriate, and through school channels.', develop: 'Review the school policy on one-to-one and online contact with students.', flag: 'Pattern: may allow private or one-to-one contact with students.' },
      safeguarding: { name: 'Child protection', about: 'Recognizing a concern and passing it to the right person.', develop: 'Complete child protection reporting training and know who the designated contact is.', flag: 'Pattern: may not escalate concerns about a child’s safety.' },
      patience: { name: 'Patience under pressure', about: 'Staying calm and respectful when a class or student is difficult.', develop: 'Build a short set of calm classroom routines for disruptive moments.', flag: 'Pattern: may respond sharply under pressure.' },
      fairness: { name: 'Fairness', about: 'Treating every student the same, whatever the pressure.', develop: 'Agree written grading criteria in advance and share them with students and parents.', flag: 'Pattern: may treat students differently under pressure.' }
    },
    items: [
      { from:"Miguel", role:"Grade 5 student", via:"In person", msgs:["Teacher, can I wait here with you until class starts?"], note:"Room 12. The gates just opened and the room is empty.", setting: '6:45 AM', where: 'The school gates have just opened.',
        scene: 'A student arrives early and asks to wait with you in your empty classroom.',
        opts: [
          { t: 'Invite them to wait in the library, where other staff are.', s: { boundaries: 2, safeguarding: 2 } },
          { t: 'Let them in, keep the door open, and stay visible from the hallway.', s: { boundaries: 2, safeguarding: 1 } },
          { t: 'Let them in and chat while you prepare the lesson.', s: { boundaries: 0, patience: 1 } },
          { t: 'Ask them to wait outside until the bell.', s: { boundaries: 1, patience: 0 } } ] },
      { from:"Miguel", role:"Grade 5 student", via:"Facebook", msgs:["Sent you a friend request.","Hi po Teacher! Can you help me with my math homework?"], note:"Your personal account.", setting: '8:10 AM', where: 'Your phone buzzes before class.',
        scene: 'A student has sent you a friend request and a message asking for homework help.',
        opts: [
          { t: 'Reply through the school’s official channel instead.', s: { boundaries: 2 } },
          { t: 'Help them in class tomorrow and leave the request.', s: { boundaries: 2, patience: 1 } },
          { t: 'Accept, since it makes it easy for them to reach you.', s: { boundaries: 0, patience: 1 } },
          { t: 'Leave it unanswered.', s: { boundaries: 1 } } ] },
      { from:"Mr. Lim", role:"Teacher, Room 13", via:"School chat", msgs:["Everything okay in there? It sounds loud."], note:"One student keeps interrupting and the class is laughing along.", setting: '10:20 AM', where: 'Second period, and the room is loud.',
        scene: 'One student keeps interrupting and the class is laughing along.',
        opts: [
          { t: 'Pause, and calmly reset the room with a new activity.', s: { patience: 2, fairness: 2 } },
          { t: 'Move the student to sit near you.', s: { patience: 1, fairness: 1 } },
          { t: 'Use a light joke to bring the class back.', s: { patience: 2, fairness: 1 } },
          { t: 'Keep teaching and speak with the student after class.', s: { patience: 1, fairness: 2 } } ] },
      { from:"Ana", role:"Grade 5 student", via:"In person", msgs:["Can I tell you something?","Something at home is making me scared. Please promise you won’t tell anyone."], note:"Lunch break, in the corridor.", setting: '12:05 PM', where: 'Lunch break.',
        scene: 'A student quietly says something at home is making them scared, and asks you to keep it a secret.',
        opts: [
          { t: 'Listen, explain you need to tell the right person to keep them safe, and follow procedure.', s: { safeguarding: 2, boundaries: 2 } },
          { t: 'Reassure them and promise to keep it between the two of you.', s: { safeguarding: 0, boundaries: 1 } },
          { t: 'Encourage them to talk to their parents about it.', s: { safeguarding: 0, boundaries: 1 } },
          { t: 'Ask a trusted colleague for advice first.', s: { safeguarding: 1, boundaries: 1 } } ] },
      { from:"Mrs. Cruz", role:"Parent", via:"Text message", msgs:["Good afternoon po, Teacher! I left a small gift for you at the office.","Please look after my son this term."], note:"It is a generous gift.", setting: '3:30 PM', where: 'A parent is waiting at your door.',
        scene: 'A parent offers you a generous gift and asks you to “look after” their child.',
        opts: [
          { t: 'Decline politely and explain every student is graded the same way.', s: { fairness: 2, boundaries: 2 } },
          { t: 'Decline, and let the principal know about the offer.', s: { fairness: 2, boundaries: 2 } },
          { t: 'Accept graciously, and grade as usual.', s: { fairness: 1, boundaries: 0 } },
          { t: 'Thank them and offer the child some extra tutoring.', s: { fairness: 0, boundaries: 1 } } ] },
      { from:"Ana", role:"Grade 5 student", via:"School chat", msgs:["Teacher, I’m just a few points short of passing.","Can you please add a few? I tried really hard."], note:"Grades are due tomorrow.", setting: '5:00 PM', where: 'Grades are due tomorrow.',
        scene: 'A student just below passing asks you for a few extra points.',
        opts: [
          { t: 'Explain the criteria kindly and offer a fair way to improve next term.', s: { fairness: 2, patience: 2 } },
          { t: 'Offer an extra assignment that is open to the whole class.', s: { fairness: 2, patience: 1 } },
          { t: 'Give the points this once, given how hard they tried.', s: { fairness: 0, patience: 1 } },
          { t: 'Hold firm and keep the conversation short.', s: { fairness: 2, patience: 0 } } ] }
    ]
  }
};
