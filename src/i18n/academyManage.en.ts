/** Running an academy, in English (shape and notes: academyManage.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const manageEn: AcademyText['manage'] = {
  kinds: { academy: 'Academy', charity: 'Charity', circle: 'Quran circle' },
  kindHints: { academy: 'Many teachers and circles', charity: 'Quran teaching and good works', circle: 'One sheikh and his students' },
  pages: { web: 'Website', fb: 'Facebook', yt: 'YouTube', ig: 'Instagram', tg: 'Telegram', wa: 'WhatsApp', x: 'X', tt: 'TikTok' },
  members: counted('student', 'students'),
  stars: (n, raters) => `Rated ${n} of 5 by ${raters}`,
  errors: {
    bad_link_web: 'The website link is not right.', bad_link_fb: 'The Facebook link is not right.', bad_link_yt: 'The YouTube link is not right.', bad_link_ig: 'The Instagram link is not right.',
    bad_link_tg: 'The Telegram link is not right.', bad_link_wa: 'The WhatsApp number or link is not right.', bad_link_x: 'The X link is not right.', bad_link_tt: 'The TikTok link is not right.',
    bad_meet: 'The meeting link is not right.', bad_logo: 'This picture was not accepted. Choose another one.', bad_code: 'This code is not right, or its invitation has ended.',
    bad_circle: 'This circle does not suit the student. Choose another one.', bad_perms: 'Choose at least one task.', bad_name: 'Enter the full name in letters: three names.',
    full: 'The circle is full. Choose another one, or add seats.', already: 'This number was already added.', has_students: 'He has students. Move them to another teacher first.',
  },
  find: {
    search: 'Search by academy or city', filter: 'Filter', none: 'No academy matches this choice.', clear: 'Clear the filter', kind: 'Kind', all: 'All', country: 'Country', members: 'Number of students',
    from: (n) => `${n} or more`, rating: 'Rating', sort: 'Order', sorts: { name: 'Name', members: 'Most students', stars: 'Highest rated' }, show: (n) => `Show ${n}`,
    code: 'I have an invitation code', codeAsk: 'Enter the code your teacher sent you', codeGo: 'Open the circle', invited: (circle) => `Invitation to ${circle}`, with: (teacher) => `with ${teacher}`,
  },
  apply: {
    plus: 'Ask for your academy to join', title: 'Request to join', step: (n, of) => `Step ${n} of ${of}`, kind: 'What are you registering?', name: 'Name',
    names: { academy: 'e.g. Al-Furqan Academy', charity: 'e.g. Al-Birr Charity', circle: 'e.g. An-Nur Mosque circle' }, country: 'Country', city: 'City', boss: 'Manager’s name', sheikh: 'Sheikh’s name',
    phone: 'His WhatsApp number', phoneWhy: 'We check the number with a WhatsApp code; he enters with it once accepted.', phoneOk: 'Checked number', way: 'How do you teach?', ways: { in: 'In person', on: 'Online', both: 'Both' },
    links: 'Your pages (all optional)', linksHint: 'Press the ones you have. The rest is shown to nobody.', linkOf: (page) => `${page} link or name`, color: 'Card colour',
    preview: 'This is how it shows once accepted. You add the logo afterwards.', next: 'Next', back: 'Back', send: 'Send the request',
    problems: { name: 'Enter the name.', country: 'Choose the country.', city: 'Enter the city.', boss: 'Enter the name.', phone: 'The phone number is not right.' },
    mine: 'Your requests', state: { waiting: 'In review', accepted: 'Accepted', declined: 'Not accepted' }, waitingHint: 'We review it, then your academy shows here and you become its manager.', open: 'Open its panel',
    owner: 'Requests waiting for you', accept: 'Accept', decline: 'Decline', reason: 'The reason, shown to whoever asked (optional)', declineYes: 'Send the refusal', acceptHint: 'Accepting creates it, and makes the owner of this number its manager at once.',
  },
  panel: {
    students: 'Students', circles: 'Circles', teachers: 'Teachers', supers: 'Supervisors', contests: 'Contests', follow: 'Follow-up', look: 'Academy page',
    followHint: 'Wirds, recitations, questions', contestsHint: 'Announce and mark', lookHint: 'Logo, colour, links', supersHint: 'Who helps you run it',
    waiting: counted('request waiting', 'requests waiting'), circlesN: counted('circle', 'circles'), teachersN: counted('teacher', 'teachers'), supersN: counted('supervisor', 'supervisors'),
    noneYet: 'Add now', start: 'Set up your academy', steps: ['Logo and links', 'Teachers', 'Circles', 'Invite students'], noRating: 'No ratings yet',
  },
  staff: {
    add: { teacher: 'Add a teacher', super: 'Add a supervisor' }, none: { teacher: 'No teacher added yet.', super: 'No supervisor yet. A supervisor helps you with the tasks you choose.' },
    name: 'Name', phone: 'His WhatsApp number', who: 'Teaches', whoAll: { all: 'Everyone', m: 'Boys', f: 'Girls' }, perms: 'What he may do',
    permNames: { academy: 'Academy page', teachers: 'Teachers', circles: 'Circles', students: 'Students', contests: 'Contests' }, save: 'Save', invite: 'Send him the invitation on WhatsApp',
    inviteText: (name, academy, role, link) => `Assalamu alaikum ${name},\nWe added you (${role}) to “${academy}” in the Muslim Shield app.\nGet the app, then enter with this number from “Academies”:\n${link}`,
    roles: { teacher: 'teacher', super: 'supervisor' }, stopped: 'Paused', stop: 'Pause for now', stopHint: 'He opens nothing until you bring him back. His students stay.', resume: 'Bring back',
    move: 'Move his students and circles to another teacher', remove: 'Remove from the academy', removeYes: 'Yes, remove',
  },
  circles: {
    add: 'Add a circle', edit: 'Change the circle', none: 'No circle yet.', name: 'Circle name', example: 'e.g. Fajr circle', teacher: 'Teacher', noTeacher: 'No teacher yet', days: 'Days', time: 'Time', noTime: 'No fixed time',
    seats: 'Seats', open: 'No limit', way: 'Place', ways: { in: 'In person', on: 'Online' }, meet: 'Meeting link (optional)', who: 'For whom?', save: 'Save the circle', remove: 'Delete the circle',
    removeAsk: 'Its students stay with their teacher, and its invitation stops.', removeYes: 'Yes, delete', count: (n, of) => (of ? `${n} of ${of}` : n), invite: 'Invite students', inviteTitle: 'Circle invitation',
    inviteHint: 'Whoever opens the link or scans the code sends a request straight to this circle.', share: 'Share the invitation',
    shareText: (circle, academy, link, code) => `Join ${circle}, ${academy}.\nOpen this link on your phone:\n${link}\nOr type the code ${code} under “Academies” in the Muslim Shield app.`, mine: 'My circles', yours: 'Your circle', enter: 'Join the meeting',
  },
  students: {
    waiting: 'Waiting', all: 'Students', noneWaiting: 'No new requests.', none: 'No students yet. Send a circle’s invitation.', checked: 'Checked number', byCode: (circle) => `invited to ${circle}`, write: 'Message', written: (day) => `Messaged: ${day}`,
    writeText: (name, academy) => `Assalamu alaikum,\nThis is the office of “${academy}”. We received the request of ${name} to join, and would like to know you before accepting.`,
    accept: 'Accept', acceptIn: 'Which circle?', acceptWith: 'Which teacher?', decline: 'Decline', add: 'Add a student by number', addHint: 'He enters with his number at once, without a request.', phone: 'His number, or his guardian’s',
    guardianOk: 'His guardian agrees to his joining', needPlace: 'Add a teacher or a circle first.', move: 'Move to another circle', remove: 'Remove from the academy', removeYes: 'Yes, remove', search: 'Search by student', gender: 'Boy or girl?', direct: 'With the teacher directly', toCircle: 'Put him in a circle', toTeacher: 'Move to another teacher',
  },
  look: { logo: 'Logo', logoPick: 'Choose a picture', logoChange: 'Change the picture', logoRemove: 'Remove', motion: 'Background', motions: { stars: 'Stars', waves: 'Waves', light: 'Light', still: 'Still' }, save: 'Save', saved: 'Saved. The students see it now.' },
  join: {
    send: 'Send the request', hint: 'It reaches the academy’s office, which messages you on WhatsApp and then accepts you.', waitTitle: 'Your request arrived', waitBody: 'The office messages you on WhatsApp, then your academy opens here.', office: 'the academy’s office',
    cardTitle: 'Complete your card', cardHint: 'Your school year, what you have memorised, and your companion', cardSave: 'Save the card', leave: 'Leave this academy', leaveAsk: 'Everything of yours in it is deleted: wirds, recordings and marks. It cannot be brought back.', leaveYes: 'Yes, leave it',
  },
  rate: { title: 'Rate your academy', hint: 'Your name is shown to nobody, not even its office.', yours: 'Your rating; you can change it', star: (n) => `${n} of 5` },
};
