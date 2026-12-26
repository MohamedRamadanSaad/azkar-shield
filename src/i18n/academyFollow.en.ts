/** Following the students, in English (shape and notes: academyFollow.ts). */
import type { AcademyText } from './academy';

const counted = (one: string, many: string) => (n: number, s: string) => `${s} ${n === 1 ? one : many}`;
const states = { here: 'Present', late: 'Late', away: 'Absent', excused: 'Excused' };

export const followEn: AcademyText['follow'] = {
  came: {
    title: 'Attendance', before: 'Day before', after: 'Next day', sub: 'Who came today, and who did not', hint: 'Everyone is present until you tap. Each tap moves to the next state.', states, girls: states, circle: 'Which circle?', noCircle: 'My other students',
    nobody: 'No students in this circle yet.', holiday: (name) => `Holiday: ${name}`, save: 'Save attendance', saved: 'Attendance saved', run: counted('absence', 'absences in a row'),
    absent: 'Absent', tell: 'Tell the family',
    tellText: (name, circle, academy) => `As-salamu alaykum,\n${name} did not reach us today in ${circle}, ${academy}.\nWe hope all is well, and look forward to next time, in sha Allah.`,
    mine: 'Your attendance', month: (here, of) => `${here} of ${of} in the last month`, none: 'No attendance written yet.',
  },
  lost: {
    title: 'Drifting away', hint: 'Absent twice in a row, a wird left for a week, or a week without opening the app.', none: 'Nobody is drifting away, al-hamdu lillah.',
    why: { away: 'Repeated absence', wird: 'A wird left for a week', open: 'A week without opening the app' }, write: 'Ask after them',
    text: (name, academy) => `As-salamu alaykum,\nThis is ${academy}. We have missed ${name} these past days and hope you are all well. His place with us is kept, and we would be glad to see him back.`,
    girlText: (name, academy) => `As-salamu alaykum,\nThis is ${academy}. We have missed ${name} these past days and hope you are all well. Her place with us is kept, and we would be glad to see her back.`,
  },
  table: {
    title: 'Timetable and holidays', none: 'No circle has days yet. Choose their days and time under Circles.', off: 'Coming holidays', noOff: 'No coming holidays.', add: 'Add a holiday', name: 'Name of the holiday', example: 'e.g. Eid break',
    from: 'First day', to: 'Last day', save: 'Save the holiday', remove: 'Delete', removeYes: 'Yes, delete', hint: 'On a holiday there is no reminder of the circle, and new plans place no wird on it.',
    wrong: 'The last day cannot come before the first, and a holiday is 90 days at most.', span: (from, to) => `${from} to ${to}`, remind: 'Remind me before the circle', remindHint: 'Half an hour before', next: (when) => `Next circle: ${when}`,
  },
  news: {
    title: 'Announcements', add: 'New announcement', to: 'For whom?', all: 'The whole academy', name: 'Title', example: 'e.g. Juz Amma test on Thursday', body: 'Details (optional)', send: 'Send the announcement', none: 'No announcements yet.',
    read: (n, of) => `Read by ${n} of ${of}`, remove: 'Delete', removeYes: 'Yes, delete', fresh: counted('new announcement', 'new announcements'), hint: 'Students see it on their page, and so do guardians.',
  },
  plan: {
    title: 'Memorising plan', row: 'The app spreads memorising and revision over the days', from: 'Starts at', way: 'Direction', ways: { down: 'Towards an-Nas', up: 'Towards al-Baqarah' }, amount: 'New memorising each time',
    amounts: { 0.25: 'Quarter page', 0.5: 'Half page', 1: 'One page', 2: 'Two pages' }, days: 'Memorising days', needDay: 'Choose at least one day.', weeks: 'Length', weeksN: counted('week', 'weeks'), review: 'Revision before each new portion',
    reviews: { 0: 'No revision', 1: 'Last wird', 3: 'Last 3 wirds', 5: 'Last 5 wirds' }, preview: 'The first days', sum: counted('memorising wird', 'memorising wirds'), ends: (day, at) => `Last one ${day}: ${at}`, start: 'Start the plan', replace: 'Start it instead of the old one',
    now: 'Current plan', done: (n, of) => `${n} of ${of} done`, again: 'Spread the rest again', againHint: 'Choose what suits him now, then start it. What is done stays.', stop: 'Stop the plan', stopAsk: 'The plan’s wirds that are not done are deleted. What is done stays.', stopYes: 'Yes, stop it',
  },
  guardian: {
    title: 'Guardian’s number', hint: 'The guardian opens Academies with this number and sees attendance, wirds and the teacher’s words.', none: 'Add it so they can follow with you', noneStaff: 'Add it so they can follow and hear of an absence', save: 'Save the number', remove: 'Remove the number',
  },
  child: {
    title: 'Your children', hint: 'You follow here; nothing changes from your side.', came: 'Attendance in the last month', week: 'Last seven days', azkar: 'Morning and evening azkar in full', open: 'Opened the app', ofWeek: (n) => `${n} of 7`, wirds: 'Wirds', noWirds: 'No wird now.',
    done: 'Done', late: 'Not done yet', due: (day) => `Due ${day}`, words: 'The teacher’s words', noWords: 'No reply from the teacher to a recitation yet.',
  },
};
