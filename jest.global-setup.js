// Runs once before the test workers start, so every worker inherits the zone.
// (Setting TZ inside a worker is too late: dates are already initialised.)
module.exports = async () => {
  process.env.TZ = 'Asia/Riyadh';
};
