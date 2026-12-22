<?php
/** php server/tests/run.php: the whole API on an empty database in memory, no web server. */
declare(strict_types=1);
require __DIR__ . '/../src/App.php';

$files = sys_get_temp_dir() . '/academies-test-' . getmypid();
$time = strtotime('2027-01-10 10:00:00 UTC');
$config = ['dsn' => 'sqlite::memory:', 'files' => $files, 'wa_number' => '201555555555', 'wa_app_secret' => 'app-secret', 'wa_verify_token' => 'verify-me'];
$store = new Store($config['dsn']);
$store->build((string) file_get_contents(__DIR__ . '/../schema.sql'));
$store->build((string) file_get_contents(__DIR__ . '/../schema.sql'));
$app = new App($config, function () use (&$time) { return $time; }, $store);

$passed = 0;
$failed = 0;
function is(mixed $got, mixed $want, string $what): void
{
    global $passed, $failed;
    if ($got === $want) {
        $passed++;
        return;
    }
    $failed++;
    echo "FAILED  $what\n  want " . json_encode($want, JSON_UNESCAPED_UNICODE) . "\n  got  " . json_encode($got, JSON_UNESCAPED_UNICODE) . "\n";
}
function call(string $method, string $path, array $in = [], string $token = '', array $extra = [], ?string $raw = null): array
{
    global $app;
    $h = $extra + ['authorization' => $token === '' ? '' : "Bearer $token", 'signature' => '', 'ip' => '10.0.0.1', 'length' => 0];
    return $app->handle($method, $path, $method === 'GET' || $raw !== null ? $in : [], $h, $raw ?? ($method === 'GET' ? '' : (string) json_encode($in)));
}
function whatsapp(?string $from, string $text, string $secret = 'app-secret'): array
{
    $body = (string) json_encode(['entry' => [['changes' => [['value' => ['messages' => [['type' => 'text', 'text' => ['body' => $text]] + ($from === null ? [] : ['from' => $from])]]]]]]]);
    return call('POST', '/v1/wa/webhook', [], '', ['signature' => 'sha256=' . hash_hmac('sha256', $body, $secret)], $body);
}
function enter(string $phone): string
{
    $s = call('POST', '/v1/login/start', ['phone' => $phone])['json'];
    whatsapp(preg_replace('/\D/', '', $phone), 'رمز الدخول: ' . $s['code']);
    return call('POST', '/v1/login/poll', ['id' => $s['id'], 'secret' => $s['secret']])['json']['token'];
}

// Rules
is(Rules::phone('+20 0100 123 4567'), '201001234567', 'the home zero after the code goes');
is(Rules::phone('٠٠٩٦٦٥٠١٢٣٤٥٦٧'), '966501234567', 'Arabic digits and 00');
is(Rules::phone('123'), null, 'too short');
is(Rules::samePhone('5215512345678', '525512345678'), true, 'Mexico');
is(Rules::samePhone('201001234567', '201001234568'), false, 'another number');
is(Rules::fullName('عبدالرحمن محمد علي'), true, 'three names');
is(Rules::fullName('عبدالرحمن محمد'), false, 'two names');
is(Rules::fullName('a1 b2 c3'), false, 'digits');
is([count(Rules::AYAHS), array_sum(Rules::AYAHS)], [114, 6236], 'the ayahs');
is(Rules::range([45, 1], [45, 6]), [45, 1, 45, 6], 'a range');
is(Rules::range([45, 38], [46, 1]), null, 'no ayah 38 in al-Jathiya');
is(Rules::range([46, 1], [45, 1]), null, 'backwards');
is(Rules::age('2015-05-10', '2026-05-09'), 10, 'the day before his birthday');
is(Rules::age('2015-05-10', '2026-05-10'), 11, 'his birthday');
is(Rules::isDay('2026-02-30'), false, 'no such day');
is(Rules::median([5, 1, 9, 3]), 4, 'median');
is([Rules::suggestExtra(0, 500), Rules::suggestExtra(500, 500), Rules::suggestExtra(99999, 500)], [0, 5, 10], 'the extra marks');
$d = fn ($day, $m, $e) => ['day' => $day, 'morning' => $m, 'evening' => $e];
is(Rules::azkarDays([$d('2027-01-01', 2, 2), $d('2027-01-02', 2, 1), $d('2027-01-03', 2, 0)], '2027-01-01', '2027-02-01', '2027-01-03', '2026-12-01'), [1, 2], 'today is not held against him yet');
is(Rules::azkarDays([$d('2027-01-03', 2, 2)], '2027-01-01', '2027-02-01', '2027-01-03', '2027-01-03'), [1, 1], 'counted from the day he joined');
is(Rules::azkarDays([$d('2027-02-05', 2, 2)], '2027-01-01', '2027-02-01', '2027-02-09', '2026-12-01'), [0, 32], 'nothing after the day of tasmee');

// The academy and its people, added by hand
$app->placeAcademy('alnoor', 'أكاديمية النور المبين', 'السادات', '2027-01-01', '2027-02-01');
$app->placeAcademy('other', 'أكاديمية أخرى', '', '2027-01-01', '2027-02-01');
$t1 = $app->placeStaff('alnoor', '+201000000001', 'teacher', 'الشيخ عبدالله', 'حلقة الفجر', 'm');
$t2 = $app->placeStaff('alnoor', '+201000000002', 'teacher', 'المعلمة فاطمة', 'حلقة البنات', 'f');
$ad = $app->placeStaff('alnoor', '+201000000003', 'admin', 'المدير');
$op = $app->placeStaff('alnoor', '+966500000004', 'op', 'محمد');
$t3 = $app->placeStaff('other', '+201000000005', 'teacher', 'الشيخ أحمد');
is($app->placeStaff('alnoor', '+201000000001', 'teacher', 'الشيخ عبدالله', 'حلقة الفجر', 'm'), $t1, 'added twice, one place');
is(count(call('GET', '/v1/academies')['json']['academies']), 2, 'academies');

// Entering
is(call('POST', '/v1/login/start', ['phone' => '12'])['json'], ['error' => 'bad_phone'], 'a wrong phone');
$s = call('POST', '/v1/login/start', ['phone' => '+20 100 000 0100'])['json'];
$poll = function () use (&$s) { return call('POST', '/v1/login/poll', ['id' => $s['id'], 'secret' => $s['secret']]); };
is($poll()['json'], ['state' => 'waiting'], 'waiting for the message');
is(call('POST', '/v1/login/poll', ['id' => $s['id'], 'secret' => 'x'])['status'], 410, 'another phone cannot collect it');
is(whatsapp('201000000100', $s['code'], 'forged')['status'], 403, 'a call Meta did not sign');
is($poll()['json'], ['state' => 'waiting'], 'the forged call changed nothing');
whatsapp('201000000999', $s['code']);
is($poll()['json'], ['state' => 'other'], 'sent from another number');
$s = call('POST', '/v1/login/start', ['phone' => '+201000000100'])['json'];
whatsapp(null, $s['code']);
is($poll()['json'], ['state' => 'hidden'], 'WhatsApp hides the number');
$s = call('POST', '/v1/login/start', ['phone' => '+201000000100'])['json'];
$time += 601;
whatsapp('201000000100', $s['code']);
is($poll()['status'], 410, 'ten minutes, no more');
$s = call('POST', '/v1/login/start', ['phone' => '+201000000100'])['json'];
whatsapp('201000000100', 'رمز الدخول إلى درع المسلم ' . strtr($s['code'], ['0' => '٠', '1' => '١', '2' => '٢', '3' => '٣', '4' => '٤', '5' => '٥', '6' => '٦', '7' => '٧', '8' => '٨', '9' => '٩']));
$in = $poll()['json'];
is($in['state'], 'ok', 'in');
is($poll()['status'], 410, 'the code works once');
$father = $in['token'];
is(call('GET', '/v1/me', [], $father)['json']['students'], [], 'nobody yet');
is(call('GET', '/v1/me')['status'], 401, 'no key');
is(call('GET', '/v1/wa/webhook', ['hub_verify_token' => 'verify-me', 'hub_challenge' => '42'])['text'], '42', "Meta's first call");
is(call('GET', '/v1/wa/webhook', ['hub_verify_token' => 'no', 'hub_challenge' => '42'])['status'], 403, 'a wrong word');
for ($i = 0; $i < 9; $i++) {
    $last = call('POST', '/v1/login/start', ['phone' => '+201000000777'])['status'];
}
is($last, 429, 'no more than six tries an hour');

// Asking to join
$ask = ['academy' => 'alnoor', 'teacher' => $t1, 'name' => 'عبدالرحمن محمد علي', 'birth' => '2015-05-10', 'gender' => 'm', 'grade' => 'p6', 'juz' => 5, 'mutun' => ['الأربعون النووية'], 'sahabi' => 'عبدالله بن مسعود', 'guardian' => 'محمد علي', 'guardianOk' => true];
foreach (['name' => 'عبدالرحمن', 'birth' => '2027-01-01', 'gender' => 'x', 'teacher' => $t2, 'juz' => 31, 'guardian' => '', 'guardianOk' => false, 'sahabi' => ''] as $k => $bad) {
    is(call('POST', '/v1/requests', [$k => $bad] + $ask, $father)['json'], ['error' => "bad_$k"], "join: $k");
}
is(call('POST', '/v1/requests', ['teacher' => $t3] + $ask, $father)['json'], ['error' => 'bad_teacher'], 'a teacher of another academy');
$me = call('POST', '/v1/requests', $ask, $father)['json'];
call('POST', '/v1/requests', $ask, $father);
$me = call('POST', '/v1/requests', ['name' => 'مريم محمد علي', 'gender' => 'f', 'teacher' => $t2, 'birth' => '2017-02-02'] + $ask, $father)['json'];
is(array_column($me['students'], 'state'), ['waiting', 'waiting'], 'a brother and a sister on one phone');
[$boy, $girl] = array_column($me['students'], 'id');
is(call('GET', '/v1/home', ['student' => $boy, 'day' => '2027-01-10'], $father)['json'], ['error' => 'waiting'], 'not before he is accepted');

$sheikh = enter('+201000000001');
$fatima = enter('+201000000002');
$admin = enter('+201000000003');
$ahmed = enter('+201000000005');
$mohamed = enter('+966500000004');
$c = call('GET', '/v1/circle', ['staff' => $t1, 'day' => '2027-01-10'], $sheikh)['json'];
is([count($c['requests']), $c['requests'][0]['phone']], [1, '201000000100'], 'his own requests, with the checked number');
is(call('GET', '/v1/circle', ['staff' => $t1, 'day' => '2027-01-10'], $father)['status'], 403, "a father cannot open the sheikh's page");
is(call('POST', "/v1/requests/$boy", ['answer' => 'accept'], $father)['status'], 403, 'nor accept his own son');
is(call('POST', "/v1/requests/$girl", ['answer' => 'accept'], $sheikh)['status'], 403, "nor one teacher another's");
is(call('POST', "/v1/requests/$boy", ['answer' => 'accept'], $ahmed)['status'], 403, 'nor another academy');
is(call('POST', "/v1/requests/$boy", ['answer' => 'accept'], $sheikh)['status'], 200, 'accepted');
is(call('POST', "/v1/requests/$boy", ['answer' => 'decline'], $admin)['json'], ['error' => 'decided'], 'decided once');
call('POST', "/v1/requests/$girl", ['answer' => 'decline', 'reason' => 'الحلقة ممتلئة'], $admin);
is(call('GET', '/v1/me', [], $father)['json']['students'][1]['reason'], 'الحلقة ممتلئة', 'she is told why');
call('POST', '/v1/requests', ['name' => 'مريم محمد علي', 'gender' => 'f', 'teacher' => $t2, 'birth' => '2017-02-02'] + $ask, $father);
is(call('POST', "/v1/requests/$girl", ['answer' => 'accept'], $admin)['status'], 200, 'asked again, and the manager accepts');

// The wird
$wird = ['students' => [$boy], 'kind' => 'new', 'from' => [45, 1], 'to' => [45, 6], 'due' => '2027-01-14'];
is(call('POST', '/v1/wirds', ['to' => [45, 99]] + $wird, $sheikh)['json'], ['error' => 'bad_range'], 'no such ayah');
is(call('POST', '/v1/wirds', ['students' => [$boy, $girl]] + $wird, $sheikh)['status'], 403, "one is not his: nothing is written");
is(call('GET', '/v1/home', ['student' => $boy, 'day' => '2027-01-10'], $father)['json']['wirds'], [], 'nothing was');
is(call('POST', '/v1/wirds', ['weeks' => 2] + $wird, $sheikh)['json']['count'], 2, 'every week');
$h = call('GET', '/v1/home', ['student' => $boy, 'day' => '2027-01-10'], $father)['json'];
is([$h['wirds'][0]['from'], $h['wirds'][0]['to'], array_column($h['wirds'], 'due')], [[45, 1], [45, 6], ['2027-01-14', '2027-01-21']], 'his wird');
is(call('POST', "/v1/wirds/{$h['wirds'][0]['id']}", [], $sheikh)['status'], 404, 'only the student finishes it');
call('POST', "/v1/wirds/{$h['wirds'][0]['id']}", [], $father);
is(call('GET', '/v1/home', ['student' => $boy, 'day' => '2027-01-10'], $father)['json']['wirds'][0]['state'], 'done', 'finished');

// The day
$day = ['student' => $boy, 'day' => '2027-01-10'];
call('PUT', '/v1/days', $day + ['morning' => 2, 'dhikr' => 60], $father);
$r = call('PUT', '/v1/days', $day + ['morning' => 0, 'evening' => 2, 'dhikr' => 10, 'prayers' => ['fajr' => 'm+', 'asr' => 'h', 'witr' => 'm', 'dhuhr' => 'zzz']], $father)['json']['day'];
is([$r['morning'], $r['evening'], $r['dhikr'], (array) $r['prayers']], [2, 2, 60, ['fajr' => 'm+', 'asr' => 'h']], 'a day only grows, and keeps only real prayers');
is((array) call('PUT', '/v1/days', $day + ['prayers' => ['fajr' => 'm', 'excused' => true]], $father)['json']['day']['prayers'], ['excused' => true], 'not today, and no reason is kept');
is(call('PUT', '/v1/days', ['day' => '2026-12-20'] + $day, $father)['json'], ['error' => 'bad_day'], 'not last month');
is(call('PUT', '/v1/days', ['day' => '2027-01-13'] + $day, $father)['json'], ['error' => 'bad_day'], 'not next week');
is(count(call('GET', '/v1/days', ['student' => $boy, 'from' => '2027-01-01', 'to' => '2027-01-31'], $sheikh)['json']['days']), 1, 'his teacher sees his days');
is(call('GET', '/v1/days', ['student' => $boy, 'from' => '2027-01-01', 'to' => '2027-01-31'], $fatima)['status'], 403, 'another teacher does not');

// A recording, and the answer
$sound = "\0\0\0\x20ftypM4A " . str_repeat('x', 500);
$sub = call('POST', '/v1/submissions', ['student' => $boy, 'kind' => 'tasmee', 'from' => [45, 1], 'to' => [45, 6]], $father)['json']['id'];
is(count(call('GET', '/v1/circle', ['staff' => $t1, 'day' => '2027-01-10'], $sheikh)['json']['inbox']), 0, 'no sound yet, nothing to hear');
is(call('PUT', "/v1/submissions/$sub/audio", ['secs' => 84], $father, [], '<?php echo 1;' . str_repeat(' ', 200))['json'], ['error' => 'bad_audio'], 'only a sound file');
is(call('PUT', "/v1/submissions/$sub/audio", ['secs' => 84], $fatima, [], $sound)['status'], 404, 'only his own');
is(call('PUT', "/v1/submissions/$sub/audio", ['secs' => 84], $father, [], $sound)['status'], 200, 'the sound');
is(call('GET', '/v1/circle', ['staff' => $t1, 'day' => '2027-01-10'], $sheikh)['json']['inbox'][0]['secs'], 84, 'the sheikh has it');
$f = call('GET', "/v1/submissions/$sub/audio", [], $sheikh);
is(file_get_contents($f['file']), $sound, 'and hears it');
is(call('GET', "/v1/submissions/$sub/audio", [], $ahmed)['status'], 403, 'nobody else does');
is(call('POST', "/v1/submissions/$sub", ['grade' => 'great'], $sheikh)['json'], ['error' => 'bad_grade'], 'a grade we know');
is(call('POST', "/v1/submissions/$sub", ['grade' => 'mutqin', 'reply' => 'أحسنت', 'notes' => [['at' => 52, 'text' => 'أطل المد'], ['at' => 14, 'text' => 'قف'], ['at' => 'x']]], $sheikh)['status'], 200, 'answered');
is(call('PUT', "/v1/submissions/$sub/reply-audio", ['secs' => 18], $sheikh, [], $sound)['status'], 200, 'with his voice');
is(call('GET', '/v1/home', ['student' => $boy, 'day' => '2027-01-10'], $father)['json']['replies'], 1, 'an answer is waiting');
$got = call('GET', '/v1/submissions', ['student' => $boy], $father)['json']['submissions'][0];
is([$got['grade'], array_column($got['notes'], 'at'), $got['replyAudio']], ['mutqin', [14, 52], true], 'the notes in their order');
is(call('GET', '/v1/home', ['student' => $boy, 'day' => '2027-01-10'], $father)['json']['replies'], 0, 'read');
is(call('PUT', "/v1/submissions/$sub/audio", ['secs' => 5], $father, [], $sound)['json'], ['error' => 'decided'], 'not changed after the answer');
is(call('POST', '/v1/submissions', ['student' => $boy, 'kind' => 'question', 'body' => ' '], $father)['json'], ['error' => 'bad_body'], 'an empty question');
$q = call('POST', '/v1/submissions', ['student' => $boy, 'kind' => 'question', 'body' => 'متى الدرس؟'], $father)['json']['id'];
is(call('POST', "/v1/submissions/$q", ['reply' => ''], $sheikh)['json'], ['error' => 'bad_reply'], 'a question needs words');
call('POST', "/v1/submissions/$q", ['reply' => 'بعد الفجر'], $sheikh);

// The result
call('PUT', '/v1/days', ['student' => $girl, 'day' => '2027-01-10', 'dhikr' => 60], $father);
$sc = call('GET', '/v1/score', $day, $father)['json']['score'];
is([$sc['azkar'], $sc['azkarDays'], $sc['azkarTotal'], $sc['hifz'], $sc['extra']], [20, 1, 1, null, null], 'the azkar are twenty of the hundred');
is(call('PUT', '/v1/results', ['student' => $boy, 'hifz' => 81], $sheikh)['json'], ['error' => 'bad_hifz'], 'eighty at most');
is(call('PUT', '/v1/results', ['student' => $boy, 'hifz' => 71], $sheikh)['status'], 200, 'the sheikh marks');
is(call('PUT', '/v1/results', ['student' => $boy, 'extra' => 7], $sheikh)['status'], 403, 'the extra is not his to give');
is(call('PUT', '/v1/results', ['student' => $boy, 'extra' => 7], $admin)['status'], 200, "it is the manager's");
is(call('PUT', '/v1/results', ['student' => $boy, 'hifz' => 80], $father)['status'], 403, 'a father marks nobody');
$res = call('GET', '/v1/results', ['staff' => $ad, 'day' => '2027-01-10'], $admin)['json']['results'];
$b = array_values(array_filter($res, fn ($r) => $r['id'] === $boy))[0];
is([$b['hifz'], $b['azkar'], $b['extra'], $b['dhikr'], $b['median'], $b['suggest']], [71, 20, 7, 60, 60, 4], 'the table');
is(count(call('GET', '/v1/results', ['staff' => $t1, 'day' => '2027-01-10'], $sheikh)['json']['results']), 1, 'a teacher has his own students');

// The contest
is(call('POST', '/v1/contest', ['student' => $boy, 'level' => 'juz5'], $father)['json'], ['error' => 'closed'], 'not open yet');
$store->run("UPDATE academies SET contest_open = 1, contest_year = 2026 WHERE id = 'alnoor'");
is(call('POST', '/v1/contest', ['student' => $boy, 'level' => 'juz5'], $father)['json']['number'], 'RM-2026-1000', 'the first number');
is(call('POST', '/v1/contest', ['student' => $girl, 'level' => 'juz1'], $father)['json']['number'], 'RM-2026-1001', 'the next');
is(call('POST', '/v1/contest', ['student' => $boy, 'level' => 'juz10'], $father)['json'], ['number' => 'RM-2026-1000', 'level' => 'juz10'], 'the number stays his');
is(call('GET', '/v1/home', $day, $father)['json']['contest']['number'], 'RM-2026-1000', 'on his page');

// Operation
$o = call('GET', '/v1/ops', ['staff' => $op, 'day' => '2027-01-10'], $mohamed)['json']['students'];
$b = array_values(array_filter($o, fn ($r) => $r['id'] === $boy))[0];
is([$b['sahabi'], count($b['week']), $b['week'][6][1], $b['week'][6][0] > 3], ['عبدالله بن مسعود', 7, 2, true], 'opens and azkar of the week');
is(call('GET', '/v1/ops', ['staff' => $ad, 'day' => '2027-01-10'], $admin)['status'], 403, 'the manager is not the operation');
is(call('POST', '/v1/staff', ['staff' => $ad, 'academy' => 'alnoor', 'phone' => '+201000000100', 'role' => 'admin', 'name' => 'x'], $admin)['status'], 403, 'and adds nobody');
is(call('POST', '/v1/staff', ['staff' => $op, 'academy' => 'alnoor', 'phone' => '+201000000009', 'role' => 'teacher', 'name' => 'الشيخ سالم'], $mohamed)['status'], 200, 'the operation adds a teacher');

// The end
is(count(glob("$files/*.m4a")), 2, 'two recordings kept');
$time += 31 * 86400;
is([$app->dropOldAudio(), count(glob("$files/*.m4a"))], [1, 0], 'gone after thirty days');
is(call('GET', '/v1/submissions', ['student' => $boy], $father)['json']['submissions'][1]['reply'], 'أحسنت', 'his words stay');
is(call('DELETE', '/v1/me', [], $father)['status'], 200, 'the account is deleted');
is(call('GET', '/v1/me', [], $father)['status'], 401, 'and its key');
foreach (['students', 'days', 'wirds', 'submissions', 'scores', 'contest'] as $t) {
    is((int) $store->value("SELECT COUNT(*) FROM $t"), 0, "nothing left in $t");
}
is(call('GET', '/v1/nothing', [], $sheikh)['status'], 404, 'no such page');
is(call('POST', '/v1/login/start', [], '', [], '{bad')['json'], ['error' => 'bad_json'], 'broken json');
if (is_dir($files)) {
    rmdir($files);
}
echo "$passed passed, $failed failed\n";
exit($failed ? 1 : 0);
