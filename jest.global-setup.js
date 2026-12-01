// Runs once before the test workers start, so every worker inherits the zone.
// (Setting TZ inside a worker is too late: dates are already initialised.)
module.exports = async () => {
  // JEST_TZ lets one test re-run itself in a zone with daylight saving.
  process.env.TZ = process.env.JEST_TZ || 'Asia/Riyadh';
};
