/**
 * The version name of a CI build (Mohamed, 11 Dec): builds up to 100 were 1.0.<build> (101 was
 * cancelled before it finished); from
 * build 102 the name is 1.1.1, and each part counts 1 to 10 only: 1.1.1 … 1.1.10, then 1.2.1
 * … 1.10.10, then 2.1.1. The version code stays the build number, so Google Play always sees
 * a newer one.
 */
const FIRST = 102;

function versionName(build) {
  if (build < FIRST) return `1.0.${build}`;
  const i = build - FIRST;
  const patch = (i % 10) + 1;
  const minor = (Math.floor(i / 10) % 10) + 1;
  const major = Math.floor(i / 100) + 1;
  return `${major}.${minor}.${patch}`;
}

module.exports = { versionName, FIRST };

// `node version.js 101` prints the name, for the build workflow.
if (require.main === module) process.stdout.write(versionName(Number.parseInt(process.argv[2], 10)));
