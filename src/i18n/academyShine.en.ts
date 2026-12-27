/** The academies' third stage, in English (shape and notes: academyShine.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;

export const shineEn: AcademyText['shine'] = {
  exams: {
    title: 'Juz tests', tile: 'Date, committee, certificate', add: 'Set a test', who: 'Who is tested?', juz: 'In which juz?', juzN: (n) => `Juz ${n}`, day: 'Day', time: 'Time', noTime: 'To be decided', committee: 'Committee (optional)', save: 'Save the date',
    coming: 'Coming', past: 'Done', none: 'No tests yet.', grade: 'Grade', note: 'The committee’s words (optional)', send: 'Save the result', change: 'Change the result', remove: 'Cancel the date', removeYes: 'Yes, cancel it', mine: 'Your next test', with: (c) => `Committee: ${c}`,
  },
  cert: {
    title: 'Your certificates', open: 'Certificate', name: 'Certificate of completion', given: 'The academy certifies that', givenGirl: 'The academy certifies that',
    text: (juz, grade) => `has memorised juz ${juz} and passed its test. Grade: ${grade}.`, textGirl: (juz, grade) => `has memorised juz ${juz} and passed its test. Grade: ${grade}.`,
    pray: 'We ask Allah to make him one of the people of the Quran.', prayGirl: 'We ask Allah to make her one of the people of the Quran.', number: 'Certificate number', share: 'Share as a picture', hint: 'Keep it, print it or send it.',
    none: 'No certificates yet. The first comes when you pass a juz test.', some: counted('certificate', 'certificates'),
  },
  honor: { title: 'Board of honour', hint: 'Who finished a juz this month', pray: 'May Allah bless them and make them of benefit.' },
  report: {
    title: 'Monthly report', tile: 'For the academy and each student', month: 'Month', circle: 'Circle', all: 'All', branch: 'Branch', students: 'Students', came: 'Attendance', fresh: 'Pages memorised', review: 'Pages revised', juz: 'Juz passed',
    share: 'Share the report as a picture', each: 'Each student', send: 'Send to the guardian', empty: 'No students here.', line: (came, fresh, review) => `Attendance ${came}, memorised ${fresh}, revised ${review}`,
    text: (name, month, academy, lines) => `As-salamu alaykum,\n${name}’s report for ${month}, from ${academy}:\n${lines}\nMay Allah reward you for following up.`,
    lineCame: (n) => `Attendance: ${n}`, lineFresh: (n) => `Pages memorised: ${n}`, lineReview: (n) => `Pages revised: ${n}`, lineAzkar: (n) => `Days with morning and evening azkar in full: ${n}`, lineJuz: (l) => `Passed: ${l}`, noCame: 'not written',
  },
  watch: {
    title: 'Teachers’ follow-up', sub: 'Who needs help answering', hint: 'Only you see this, to help whoever is behind.', waiting: counted('waits for an answer', 'wait for an answer'), clear: 'Nothing waits for an answer', answers: (n, h) => `Answered ${n} this month, in ${h} hours on average`,
    came: (n) => `Wrote attendance on ${n} days this month`, seen: (d) => `Last seen: ${d}`, never: 'Has not signed in yet', behind: 'Behind', write: 'Message', none: 'No teachers yet.',
  },
  branches: {
    title: 'Branches', sub: 'One academy in several cities', hint: 'Choose each circle’s branch on the Circles page, then filter the report by it.', add: 'Add a branch', name: 'Name of the branch', example: 'e.g. Tanta branch', city: 'City (optional)', save: 'Save the branch', remove: 'Delete the branch',
    removeAsk: 'Its circles and students stay, with no branch.', removeYes: 'Yes, delete it', none: 'No branches. Add them if the academy is in more than one place.', circles: counted('circle', 'circles'), pick: 'Branch', noBranch: 'No branch',
  },
  log: {
    title: 'Activity log', sub: 'Who did what, and when', hint: 'Kept for six months, seen by the manager alone.', none: 'Nothing yet.',
    acts: {
      remove: 'Agreed to delete an account', keep: 'Kept an account asked to be deleted',
      accept: 'Accepted a student', decline: 'Declined a student', addStudent: 'Added a student', moveStudent: 'Moved a student', dropStudent: 'Removed a student', addStaff: 'Added a staff member', editStaff: 'Changed a staff member', dropStaff: 'Removed a staff member', stop: 'Paused a staff member', resume: 'Restored a staff member',
      addCircle: 'Made a circle', editCircle: 'Changed a circle', dropCircle: 'Deleted a circle', look: 'Changed the academy page', contest: 'Announced or changed a contest', results: 'Announced contest results', holiday: 'Added a holiday', dropHoliday: 'Deleted a holiday', news: 'Sent an announcement', dropNews: 'Deleted an announcement',
      setExam: 'Set a test', pass: 'Recorded a pass', again: 'Recorded a test to repeat', dropExam: 'Cancelled a test', addBranch: 'Added a branch', editBranch: 'Changed a branch', dropBranch: 'Deleted a branch', came: 'Wrote attendance', plan: 'Made a memorising plan', dropPlan: 'Stopped a memorising plan', other: 'Something else',
    },
  },
  cup: {
    title: 'Academies’ contest', sub: 'Ranked by students taking part', how: 'Each academy has a share of a hundred: on how many days its students opened their academy, on average. So a big academy does not pass a small one by its number. At least five students are needed.',
    none: 'No contest now. It is announced here and on the site before it begins.', enter: 'Enter my academy', entered: 'Your academy is in', leave: 'Withdraw', dates: (a, b) => `${a} to ${b}`, entrants: counted('academy taking part', 'academies taking part'), prize: (w) => `Prize: ${w}`, first: 'The first three',
    share: (n) => `${n} of 100`, yours: (p, s) => `Your academy is number ${p}, taking part ${s} of 100`, few: 'It joins the ranking once it has five students.', done: 'Over', add: 'Announce a contest', name: 'Name of the contest', example: 'e.g. First academies’ contest', prizeAsk: 'Prize (optional)', save: 'Announce it',
    wrong: 'From one week to four months.', end: 'Fix the result', cancel: 'Cancel the contest', sure: 'Press again to confirm',
  },
};
