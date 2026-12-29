/**
 * Where the phone's back button goes (Mohamed, 15 Dec: «زر الرجوع في الموبايل
 * يرجع للي فات»). Every move to a new page remembers the page it left; back
 * returns to it. Going to the page just left (the header arrow, or a tab tapped
 * twice in a row) counts as going back, so the arrow and the phone button agree
 * and the trail never loops.
 */

/** Pages kept for back; older ones are dropped. */
export const MAX_HISTORY = 30;

export interface Nav<R> {
  route: R;
  history: R[];
}

const same = <R>(a: R, b: R) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** The state after moving to `next`. */
export function navigate<R>(nav: Nav<R>, next: R): Nav<R> {
  if (same(nav.route, next)) return nav;
  const last = nav.history[nav.history.length - 1];
  if (last !== undefined && same(last, next)) return { route: next, history: nav.history.slice(0, -1) };
  const history = [...nav.history, nav.route];
  return { route: next, history: history.length > MAX_HISTORY ? history.slice(history.length - MAX_HISTORY) : history };
}

/**
 * The state after the back button, or null when back should leave the app
 * (home with nothing behind it). With no trail (a page opened from a link or a
 * widget) it goes to `parent` when the page has one, else home.
 */
export function goBack<R>(nav: Nav<R>, home: R, parent?: R): Nav<R> | null {
  if (nav.history.length) return { route: nav.history[nav.history.length - 1], history: nav.history.slice(0, -1) };
  if (parent !== undefined) return { route: parent, history: [] };
  if (!same(nav.route, home)) return { route: home, history: [] };
  return null;
}

/**
 * The state after the header's arrow: the parent, with everything opened after it forgotten, so the phone's back
 * button then goes on back from there and never forward again (Mohamed, 29 Dec: «دايمًا يرجع لورا خطوة»).
 */
export function backTo<R>(nav: Nav<R>, parent: R): Nav<R> {
  for (let i = nav.history.length - 1; i >= 0; i -= 1) if (same(nav.history[i], parent)) return { route: parent, history: nav.history.slice(0, i) };
  return { route: parent, history: nav.history };
}

/**
 * The state after leaving a finished page for `next`: the finished page is not kept for back
 * (Mohamed, 20 Dec: after today's hadith, the phone's back button opened the finished lesson
 * again, an empty page). When `next` is the page just behind, it is the same as going back.
 */
export function replaceWith<R>(nav: Nav<R>, next: R): Nav<R> {
  if (same(nav.route, next)) return nav;
  const last = nav.history[nav.history.length - 1];
  if (last !== undefined && same(last, next)) return { route: next, history: nav.history.slice(0, -1) };
  return { route: next, history: nav.history };
}

/**
 * The state after a whole flow ends (signed in, a request sent): the pages of the flow behind it
 * (`drop`) go too, so back leaves to where the flow was opened from.
 */
export function restartAt<R>(nav: Nav<R>, next: R, drop: (r: R) => boolean): Nav<R> {
  let n = nav.history.length;
  while (n > 0 && drop(nav.history[n - 1])) n -= 1;
  return { route: next, history: nav.history.slice(0, n) };
}
