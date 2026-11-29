/** A small location pin for the widget's place line, in one colour. */
export function pinSvg(color: string): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="20" viewBox="0 0 16 20">' +
    `<path d="M8 19c3.6-4.4 6.4-8 6.4-11.2A6.4 6.4 0 0 0 1.6 7.8C1.6 11 4.4 14.6 8 19z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<circle cx="8" cy="7.8" r="2.3" fill="${color}"/>` +
    '</svg>'
  );
}
