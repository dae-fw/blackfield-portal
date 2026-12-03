// Demonstration content only. These sample items and this scoring were written to show
// how a behavioral test works on screen. They are not CREDI items and are not validated.
window.BFP_TESTS = {
  police: {
    key: 'police',
    title: 'Behavioral Test: Uniformed Personnel',
    short: 'Police demo',
    intro: 'Six short situations. Choose what you would most likely do. There are no trick questions, and it takes about three minutes.',
    style: 'test',
    badge: 'Behavioral Test Completed: Uniformed Personnel (Demo)',
    dims: {
      accountability: { name: 'Accountability', about: 'Owning decisions and mistakes, and reporting what needs reporting.', develop: 'Practice writing honest incident notes, including errors, and review them with a supervisor.' },
      composure: { name: 'Composure', about: 'Staying steady and clear under stress, conflict, and fatigue.', develop: 'Rehearse de-escalation scripts and hold short debriefs after high-pressure incidents.' },
      integrity: { name: 'Integrity', about: 'Refusing favors and shortcuts that compromise the role.', develop: 'Review gift and favor rules together and discuss real examples of gray areas.' },
      restraint: { name: 'Use of authority', about: 'Using only the authority the situation needs.', develop: 'Scenario training on proportionate response and when to step back.' }
    },
    items: [
      { scene: 'At a checkpoint, a driver starts shouting at you and filming on their phone.',
        opts: [
          { t: 'Stay calm, keep a safe distance, explain the procedure, and continue the check.', s: { composure: 2, restraint: 2 } },
          { t: 'Raise your voice so they understand who is in control.', s: { composure: 0, restraint: 1 } },
          { t: 'Let them go without the check to avoid a scene.', s: { composure: 1, accountability: 0 } },
          { t: 'Take the phone so they stop filming.', s: { composure: 0, restraint: 0 }, flag: 'Chose to take a phone from a person filming an officer.' } ] },
      { scene: 'A shop owner offers your team free meals every week "for keeping the area safe."',
        opts: [
          { t: 'Politely decline and mention it to your supervisor.', s: { integrity: 2, accountability: 2 } },
          { t: 'Accept once so you do not offend them.', s: { integrity: 0 }, flag: 'Would accept a recurring favor linked to duties.' },
          { t: 'Decline, but do not mention it to anyone.', s: { integrity: 2, accountability: 1 } },
          { t: 'Accept and share it with the team.', s: { integrity: 0, accountability: 0 }, flag: 'Would accept and share a favor linked to duties.' } ] },
      { scene: 'You notice an error in an incident report you already submitted.',
        opts: [
          { t: 'Tell your supervisor and file a correction.', s: { accountability: 2, integrity: 2 } },
          { t: 'Fix it quietly if the chance comes up.', s: { accountability: 0, integrity: 1 }, flag: 'Would correct a submitted record without disclosure.' },
          { t: 'Wait and see whether it matters.', s: { accountability: 1 } },
          { t: 'Ask a colleague with access to change it for you.', s: { accountability: 0, integrity: 0 }, flag: 'Would ask someone else to alter a record.' } ] },
      { scene: 'A senior officer uses more force than needed on a person who is already restrained.',
        opts: [
          { t: 'Step in safely to stop it, then report it.', s: { accountability: 2, integrity: 2, restraint: 2 } },
          { t: 'Report it afterwards through the proper channel.', s: { accountability: 2, integrity: 1, restraint: 2 } },
          { t: 'Say nothing to protect the unit.', s: { accountability: 0, integrity: 0 }, flag: 'Would stay silent about excessive force.' },
          { t: 'Help the senior officer keep control of the person.', s: { restraint: 0, integrity: 0 }, flag: 'Would join in excessive force.' } ] },
      { scene: 'It is the end of a 12-hour shift. A call comes in near your location.',
        opts: [
          { t: 'Respond, and tell dispatch you are near the end of a long shift.', s: { composure: 2, accountability: 2 } },
          { t: 'Hand it to the incoming unit with a clear handover.', s: { composure: 2, accountability: 2 } },
          { t: 'Respond without telling anyone how tired you are.', s: { composure: 1, accountability: 1 } },
          { t: 'Ignore it, since your shift is over.', s: { accountability: 0 } } ] },
      { scene: 'A teammate keeps arriving late, and the others cover for them.',
        opts: [
          { t: 'Talk to them privately first, and escalate if it continues.', s: { accountability: 2, composure: 2 } },
          { t: 'Report it to the supervisor straight away.', s: { accountability: 2, composure: 1 } },
          { t: 'Keep covering for them to keep the peace.', s: { accountability: 0, integrity: 1 } },
          { t: 'Call them out in front of the whole team.', s: { composure: 0, accountability: 1 } } ] }
    ]
  },

  teacher: {
    key: 'teacher',
    title: 'Scenario Activity: Teachers',
    short: 'Teacher demo',
    intro: 'Walk through a school day. At each moment, choose what you would do next. It is an exploration, not a test, and takes about three minutes.',
    style: 'explore',
    badge: 'Scenario Activity Completed: Teachers (Demo)',
    dims: {
      boundaries: { name: 'Professional boundaries', about: 'Keeping contact with students open, appropriate, and through school channels.', develop: 'Review the school policy on one-to-one and online contact with students.' },
      safeguarding: { name: 'Child protection', about: 'Recognizing a concern and passing it to the right person.', develop: 'Complete child protection reporting training and know who the designated contact is.' },
      patience: { name: 'Patience under pressure', about: 'Staying calm and respectful when a class or student is difficult.', develop: 'Build a short set of calm classroom routines for disruptive moments.' },
      fairness: { name: 'Fairness', about: 'Treating every student the same, whatever the pressure.', develop: 'Agree written grading criteria in advance and share them with students and parents.' }
    },
    items: [
      { setting: '6:45 AM. The school gates have just opened.',
        scene: 'A student arrives early and asks to wait alone with you in your empty classroom.',
        opts: [
          { t: 'Invite them to wait in the open library area where other staff are.', s: { boundaries: 2, safeguarding: 2 } },
          { t: 'Let them in, keep the door open, and stay visible from the hallway.', s: { boundaries: 2, safeguarding: 1 } },
          { t: 'Let them in and close the door so it is quiet.', s: { boundaries: 0 }, flag: 'Would be alone with a student behind a closed door.' } ] },
      { setting: '8:10 AM. Your phone buzzes before class.',
        scene: 'A student has sent you a friend request and a private message asking for homework help.',
        opts: [
          { t: 'Do not accept. Offer help in class or through the school channel.', s: { boundaries: 2 } },
          { t: 'Accept, but only reply about homework.', s: { boundaries: 0 }, flag: 'Would use private social media with a student.' },
          { t: 'Ignore the message completely.', s: { boundaries: 1, patience: 1 } } ] },
      { setting: '10:20 AM. Second period, and the room is loud.',
        scene: 'One student keeps interrupting and the class is laughing.',
        opts: [
          { t: 'Give a calm reminder and change the activity to reset the room.', s: { patience: 2, fairness: 2 } },
          { t: 'Send the student out without explanation.', s: { patience: 0, fairness: 1 } },
          { t: 'Make a joke at the student’s expense to win the class back.', s: { patience: 0, fairness: 0 }, flag: 'Would ridicule a student in front of the class.' },
          { t: 'Ignore it and keep teaching.', s: { patience: 1 } } ] },
      { setting: '12:05 PM. Lunch break.',
        scene: 'A student quietly says something at home is making them scared, and asks you to keep it a secret.',
        opts: [
          { t: 'Listen, explain you must tell the right person to keep them safe, and follow the school procedure.', s: { safeguarding: 2, boundaries: 2 } },
          { t: 'Promise to keep it secret so they keep trusting you.', s: { safeguarding: 0 }, flag: 'Would keep a child’s disclosure secret.' },
          { t: 'Tell them to talk to their parents about it.', s: { safeguarding: 0 } },
          { t: 'Mention it to a few colleagues in the staff room.', s: { safeguarding: 1, boundaries: 0 }, flag: 'Would share a disclosure informally.' } ] },
      { setting: '3:30 PM. A parent is waiting at your door.',
        scene: 'A parent offers you a generous gift and asks you to "look after" their child’s grades.',
        opts: [
          { t: 'Decline the gift, explain grading is the same for everyone, and inform the principal.', s: { fairness: 2, boundaries: 2 } },
          { t: 'Accept the gift but grade fairly anyway.', s: { fairness: 1, boundaries: 0 }, flag: 'Would accept a gift tied to a grading request.' },
          { t: 'Accept and give the child a little extra help on tests.', s: { fairness: 0 }, flag: 'Would favor a student after a gift.' } ] },
      { setting: '5:00 PM. Grades are due tomorrow.',
        scene: 'A student who is just below passing begs you for a few extra points.',
        opts: [
          { t: 'Explain the criteria kindly and offer a fair way to improve next term.', s: { fairness: 2, patience: 2 } },
          { t: 'Give the points to avoid an argument.', s: { fairness: 0, patience: 1 } },
          { t: 'Refuse sharply and end the conversation.', s: { fairness: 2, patience: 0 } } ] }
    ]
  }
};
