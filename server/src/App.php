<?php
declare(strict_types=1);
require_once __DIR__ . '/Store.php';
require_once __DIR__ . '/Rules.php';

/** A refusal the phone understands: a short word it has a sentence for. */
final class Refuse extends RuntimeException
{
    public function __construct(public readonly string $word, public readonly int $status = 400)
    {
        parent::__construct($word);
    }
}

/**
 * The academies' API. `handle` takes a request and gives back a status and a body, so the tests
 * call it without a web server. Who may do what is decided by the data, on every call: a student's
 * page needs that student to belong to the phone, and a staff page needs the phone in `staff`.
 */
final class App
{
    public const MAX_AUDIO = 12_000_000;
    private const LOGIN_SECS = 600;
    private const SESSION_SECS = 180 * 86400;
    private const AUDIO_SECS = 30 * 86400;

    private Store $db;
    /** @var callable():int */
    private $clock;

    public function __construct(private array $config, ?callable $clock = null, ?Store $store = null)
    {
        $this->db = $store ?? new Store($config['dsn'], $config['db_user'] ?? '', $config['db_password'] ?? '');
        $this->clock = $clock ?? 'time';
    }

    private function now(): int
    {
        return ($this->clock)();
    }

    public function handle(string $method, string $path, array $query, array $headers, string $body): array
    {
        try {
            return $this->route($method, $path, $query, $headers, $body);
        } catch (Refuse $e) {
            return ['status' => $e->status, 'json' => ['error' => $e->word]];
        } catch (Throwable $e) {
            error_log('academies: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
            return ['status' => 500, 'json' => ['error' => 'server']];
        }
    }

    private function route(string $method, string $path, array $query, array $headers, string $body): array
    {
        if ($path === '/v1/wa/webhook') {
            return $method === 'GET' ? $this->waVerify($query) : $this->waReceive($headers, $body);
        }
        $parts = explode('/', trim(substr($path, 4), '/'));
        $route = $method . ' ' . $parts[0] . (isset($parts[1]) ? '/' . (isset($parts[2]) || !$this->isWord($parts[1]) ? '*' : $parts[1]) : '') . (isset($parts[2]) ? '/' . $parts[2] : '');
        $id = $parts[1] ?? '';
        if ($route === 'GET academies') {
            return $this->ok(['academies' => $this->academies(), 'sms' => false]);
        }
        if ($route === 'POST login/start') {
            return $this->ok($this->loginStart($this->json($body), (string) $headers['ip']));
        }
        if ($route === 'POST login/poll') {
            return $this->ok($this->loginPoll($this->json($body)));
        }

        $user = $this->user((string) $headers['authorization']);
        if ($route === 'PUT submissions/*/audio' || $route === 'PUT submissions/*/reply-audio') {
            return $this->ok($this->putAudio($user, $id, $parts[2] === 'reply-audio', $body, (int) ($query['secs'] ?? 0)));
        }
        if ($route === 'GET submissions/*/audio' || $route === 'GET submissions/*/reply-audio') {
            return ['status' => 200, 'file' => $this->getAudio($user, $id, $parts[2] === 'reply-audio')];
        }
        $in = $method === 'GET' ? $query : $this->json($body);
        return $this->ok(match ($route) {
            'GET me' => $this->me($user),
            'DELETE me' => $this->deleteMe($user),
            'POST logout' => $this->logout((string) $headers['authorization']),
            'GET teachers' => ['teachers' => $this->teachers($this->str($in, 'academy', 32))],
            'POST requests' => $this->join($user, $in),
            'POST requests/*' => $this->decide($user, $id, $in),
            'GET home' => $this->home($user, $this->str($in, 'student', 32), $this->day($in, 'day')),
            'PUT days' => $this->putDay($user, $in),
            'GET days' => $this->getDays($user, $this->str($in, 'student', 32), $this->day($in, 'from'), $this->day($in, 'to')),
            'POST wirds' => $this->addWirds($user, $in),
            'POST wirds/*' => $this->wirdDone($user, $id),
            'POST submissions' => $this->submit($user, $in),
            'GET submissions' => $this->submissions($user, $this->str($in, 'student', 32)),
            'POST submissions/*' => $this->review($user, $id, $in),
            'GET circle' => $this->circle($user, $this->str($in, 'staff', 32), $this->day($in, 'day')),
            'GET score' => $this->myScore($user, $this->str($in, 'student', 32), $this->day($in, 'day')),
            'GET results' => $this->results($user, $this->str($in, 'staff', 32), $this->day($in, 'day')),
            'PUT results' => $this->putScore($user, $in),
            'POST contest' => $this->enter($user, $in),
            'GET ops' => $this->ops($user, $this->str($in, 'staff', 32), $this->day($in, 'day')),
            'POST staff' => $this->addStaff($user, $in),
            default => throw new Refuse('not_found', 404),
        });
    }

    private function isWord(string $s): bool
    {
        return in_array($s, ['start', 'poll'], true);
    }

    private function ok(array $json): array
    {
        return ['status' => 200, 'json' => $json];
    }

    // ---- reading what came in ------------------------------------------------------------------

    private function json(string $body): array
    {
        if ($body === '') {
            return [];
        }
        $v = json_decode($body, true, 16);
        if (!is_array($v)) {
            throw new Refuse('bad_json');
        }
        return $v;
    }

    private function str(array $in, string $key, int $max, bool $must = true): string
    {
        $v = $in[$key] ?? '';
        $v = is_string($v) ? trim($v) : '';
        if (($must && $v === '') || mb_strlen($v) > $max) {
            throw new Refuse('bad_' . $key);
        }
        return $v;
    }

    private function int(array $in, string $key, int $min, int $max, ?int $else = null): int
    {
        $v = $in[$key] ?? $else;
        if (!is_int($v) || $v < $min || $v > $max) {
            throw new Refuse('bad_' . $key);
        }
        return $v;
    }

    private function day(array $in, string $key): string
    {
        $v = $in[$key] ?? '';
        if (!is_string($v) || !Rules::isDay($v)) {
            throw new Refuse('bad_' . $key);
        }
        return $v;
    }

    private function one(array $in, string $key, array $allowed): string
    {
        $v = $in[$key] ?? '';
        if (!is_string($v) || !in_array($v, $allowed, true)) {
            throw new Refuse('bad_' . $key);
        }
        return $v;
    }

    /** At most `$max` calls under a name in `$secs` seconds. */
    private function limit(string $name, int $max, int $secs): void
    {
        $since = $this->now() - $secs;
        $n = (int) $this->db->value('SELECT COUNT(*) FROM hits WHERE name = ? AND at > ?', [$name, $since]);
        if ($n >= $max) {
            throw new Refuse('too_many', 429);
        }
        $this->db->run('INSERT INTO hits (name, at) VALUES (?, ?)', [$name, $this->now()]);
        $this->db->run('DELETE FROM hits WHERE at < ?', [$this->now() - 86400]);
    }

    private function newId(): string
    {
        return bin2hex(random_bytes(12));
    }

    // ---- entering: the phone sends us a code from WhatsApp -------------------------------------

    private function academies(): array
    {
        return array_map(
            fn ($a) => ['id' => $a['id'], 'name' => $a['name'], 'place' => $a['place']],
            $this->db->all('SELECT id, name, place FROM academies WHERE active = 1 ORDER BY name'),
        );
    }

    private function loginStart(array $in, string $ip): array
    {
        $phone = Rules::phone($this->str($in, 'phone', 24));
        if ($phone === null) {
            throw new Refuse('bad_phone');
        }
        if (($this->config['wa_number'] ?? '') === '') {
            throw new Refuse('no_whatsapp', 503);
        }
        $this->limit('login:' . $phone, 6, 3600);
        $this->limit('ip:' . hash('sha256', $ip), 40, 3600);
        $now = $this->now();
        $this->db->run('DELETE FROM logins WHERE created_at < ?', [$now - self::LOGIN_SECS]);
        // The newest try is the only one that works.
        $this->db->run('DELETE FROM logins WHERE phone = ?', [$phone]);
        do {
            $code = (string) random_int(100000, 999999);
        } while ($this->db->value('SELECT COUNT(*) FROM logins WHERE code = ?', [$code]));
        $id = $this->newId();
        $secret = bin2hex(random_bytes(24));
        $this->db->run(
            'INSERT INTO logins (id, phone, code, secret_hash, state, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            [$id, $phone, $code, hash('sha256', $secret), 'waiting', $now],
        );
        return ['id' => $id, 'secret' => $secret, 'code' => $code, 'to' => $this->config['wa_number'], 'secs' => self::LOGIN_SECS];
    }

    private function loginPoll(array $in): array
    {
        $row = $this->db->row('SELECT * FROM logins WHERE id = ?', [$this->str($in, 'id', 32)]);
        if (!$row || !hash_equals($row['secret_hash'], hash('sha256', $this->str($in, 'secret', 64)))) {
            throw new Refuse('expired', 410);
        }
        if ((int) $row['created_at'] < $this->now() - self::LOGIN_SECS) {
            throw new Refuse('expired', 410);
        }
        if ($row['state'] !== 'ok') {
            return ['state' => $row['state']];
        }
        // Used once: the row goes, then the phone gets its key.
        if ($this->db->run('DELETE FROM logins WHERE id = ? AND state = ?', [$row['id'], 'ok']) !== 1) {
            throw new Refuse('expired', 410);
        }
        $now = $this->now();
        $user = $this->db->row('SELECT * FROM users WHERE phone = ?', [$row['phone']]);
        if (!$user) {
            $user = ['id' => $this->newId(), 'phone' => $row['phone']];
            $this->db->run('INSERT INTO users (id, phone, created_at, seen_at) VALUES (?, ?, ?, ?)', [$user['id'], $row['phone'], $now, $now]);
        }
        $token = bin2hex(random_bytes(32));
        $this->db->run('INSERT INTO sessions (token_hash, user_id, created_at, seen_at) VALUES (?, ?, ?, ?)', [hash('sha256', $token), $user['id'], $now, $now]);
        return ['state' => 'ok', 'token' => $token] + $this->me($user);
    }

    private function waVerify(array $query): array
    {
        $want = (string) ($this->config['wa_verify_token'] ?? '');
        if ($want === '' || !hash_equals($want, (string) ($query['hub_verify_token'] ?? ''))) {
            throw new Refuse('forbidden', 403);
        }
        return ['status' => 200, 'text' => (string) ($query['hub_challenge'] ?? '')];
    }

    /** A message reached our number: Meta signs the call, and tells us which phone it came from. */
    private function waReceive(array $headers, string $body): array
    {
        $secret = (string) ($this->config['wa_app_secret'] ?? '');
        $sign = 'sha256=' . hash_hmac('sha256', $body, $secret);
        if ($secret === '' || !hash_equals($sign, (string) $headers['signature'])) {
            throw new Refuse('forbidden', 403);
        }
        foreach ($this->json($body)['entry'] ?? [] as $entry) {
            foreach ($entry['changes'] ?? [] as $change) {
                foreach ($change['value']['messages'] ?? [] as $m) {
                    $this->waMessage($m);
                }
            }
        }
        // Always 200: Meta sends again whatever it was not told arrived.
        return $this->ok(['ok' => true]);
    }

    private function waMessage(mixed $m): void
    {
        $text = is_array($m) && ($m['type'] ?? '') === 'text' ? (string) ($m['text']['body'] ?? '') : '';
        if (!preg_match('/(?<!\d)(\d{6})(?!\d)/', Rules::latinDigits($text), $found)) {
            return;
        }
        $row = $this->db->row(
            'SELECT * FROM logins WHERE code = ? AND state = ? AND created_at > ?',
            [$found[1], 'waiting', $this->now() - self::LOGIN_SECS],
        );
        if (!$row) {
            return;
        }
        $from = preg_replace('/\D/', '', (string) ($m['from'] ?? ''));
        // A WhatsApp user name can hide the number; then the phone is asked to use another way.
        $state = $from === '' ? 'hidden' : (Rules::samePhone($from, $row['phone']) ? 'ok' : 'other');
        $this->db->run('UPDATE logins SET state = ? WHERE id = ?', [$state, $row['id']]);
    }

    private function user(string $authorization): array
    {
        if (!preg_match('/^Bearer ([0-9a-f]{64})$/', $authorization, $m)) {
            throw new Refuse('sign_in', 401);
        }
        $hash = hash('sha256', $m[1]);
        $now = $this->now();
        $u = $this->db->row('SELECT u.*, s.seen_at AS session_seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?', [$hash]);
        if (!$u || (int) $u['session_seen'] < $now - self::SESSION_SECS) {
            throw new Refuse('sign_in', 401);
        }
        if ((int) $u['session_seen'] < $now - 3600) {
            $this->db->run('UPDATE sessions SET seen_at = ? WHERE token_hash = ?', [$now, $hash]);
            $this->db->run('UPDATE users SET seen_at = ? WHERE id = ?', [$now, $u['id']]);
        }
        return $u;
    }

    private function logout(string $authorization): array
    {
        $this->db->run('DELETE FROM sessions WHERE token_hash = ?', [hash('sha256', substr($authorization, 7))]);
        return ['ok' => true];
    }

    /** Who this phone is: its students (brothers share their father's phone) and its staff places. */
    private function me(array $user): array
    {
        $students = $this->db->all(
            'SELECT s.*, a.name AS academy, t.name AS teacher FROM students s JOIN academies a ON a.id = s.academy_id
             LEFT JOIN staff t ON t.id = s.teacher_id WHERE s.user_id = ? ORDER BY s.created_at',
            [$user['id']],
        );
        $staff = $this->db->all(
            'SELECT f.id, f.role, f.name, f.circle, f.academy_id, a.name AS academy FROM staff f JOIN academies a ON a.id = f.academy_id WHERE f.phone = ? ORDER BY f.role',
            [$user['phone']],
        );
        return [
            'phone' => $user['phone'],
            'students' => array_map(fn ($s) => $this->studentOut($s) + ['academy' => $s['academy'], 'teacher' => (string) $s['teacher'], 'reason' => $s['reason']], $students),
            'staff' => array_map(fn ($f) => ['id' => $f['id'], 'role' => $f['role'], 'name' => $f['name'], 'circle' => $f['circle'], 'academyId' => $f['academy_id'], 'academy' => $f['academy']], $staff),
        ];
    }

    private function studentOut(array $s): array
    {
        return [
            'id' => $s['id'], 'academyId' => $s['academy_id'], 'teacherId' => $s['teacher_id'], 'name' => $s['name'], 'birth' => $s['birth'],
            'gender' => $s['gender'], 'grade' => $s['grade'], 'juz' => (int) $s['juz'], 'mutun' => json_decode($s['mutun'], true) ?: [],
            'sahabi' => $s['sahabi'], 'guardian' => $s['guardian'], 'state' => $s['state'], 'createdAt' => (int) $s['created_at'], 'decidedAt' => (int) $s['decided_at'],
        ];
    }

    /** Google Play asks for this wherever there are accounts: everything of this phone goes, recordings too. */
    private function deleteMe(array $user): array
    {
        $ids = array_column($this->db->all('SELECT id FROM students WHERE user_id = ?', [$user['id']]), 'id');
        $files = [];
        $this->db->together(function () use ($ids, $user, &$files) {
            foreach ($ids as $id) {
                foreach ($this->db->all('SELECT audio, reply_audio FROM submissions WHERE student_id = ?', [$id]) as $r) {
                    array_push($files, $r['audio'], $r['reply_audio']);
                }
                foreach (['wirds', 'days', 'submissions', 'scores', 'contest'] as $table) {
                    $this->db->run("DELETE FROM $table WHERE student_id = ?", [$id]);
                }
            }
            $this->db->run('DELETE FROM students WHERE user_id = ?', [$user['id']]);
            $this->db->run('DELETE FROM sessions WHERE user_id = ?', [$user['id']]);
            $this->db->run('DELETE FROM users WHERE id = ?', [$user['id']]);
        });
        foreach (array_filter($files) as $f) {
            $this->dropFile($f);
        }
        return ['ok' => true];
    }

    // ---- who may see whom ----------------------------------------------------------------------

    /** The user's own accepted student. */
    private function mine(array $user, string $id): array
    {
        $s = $this->db->row('SELECT * FROM students WHERE id = ? AND user_id = ?', [$id, $user['id']]);
        if (!$s) {
            throw new Refuse('not_found', 404);
        }
        if ($s['state'] !== 'accepted') {
            throw new Refuse('waiting', 403);
        }
        return $s;
    }

    private function staff(array $user, string $id, array $roles): array
    {
        $f = $this->db->row('SELECT * FROM staff WHERE id = ? AND phone = ?', [$id, $user['phone']]);
        if (!$f || !in_array($f['role'], $roles, true)) {
            throw new Refuse('forbidden', 403);
        }
        return $f;
    }

    /** The staff place that lets this phone look after a student: his teacher, or his academy's manager. */
    private function over(array $user, array $student): array
    {
        $f = $this->db->row(
            "SELECT * FROM staff WHERE phone = ? AND academy_id = ? AND (role = 'admin' OR (role = 'teacher' AND id = ?)) ORDER BY role DESC",
            [$user['phone'], $student['academy_id'], $student['teacher_id']],
        );
        if (!$f) {
            throw new Refuse('forbidden', 403);
        }
        return $f;
    }

    private function student(string $id): array
    {
        return $this->db->row('SELECT * FROM students WHERE id = ?', [$id]) ?? throw new Refuse('not_found', 404);
    }

    /** The students a staff place looks after. */
    private function under(array $staff, string $state = 'accepted'): array
    {
        return match ($staff['role']) {
            'teacher' => $this->db->all('SELECT * FROM students WHERE teacher_id = ? AND state = ? ORDER BY name', [$staff['id'], $state]),
            'admin' => $this->db->all('SELECT * FROM students WHERE academy_id = ? AND state = ? ORDER BY name', [$staff['academy_id'], $state]),
            default => $this->db->all('SELECT * FROM students WHERE state = ? ORDER BY name', [$state]),
        };
    }

    // ---- asking to join ------------------------------------------------------------------------

    private function teachers(string $academy): array
    {
        return array_map(
            fn ($t) => ['id' => $t['id'], 'name' => $t['name'], 'circle' => $t['circle'], 'students' => $t['students']],
            $this->db->all("SELECT id, name, circle, students FROM staff WHERE academy_id = ? AND role = 'teacher' ORDER BY name", [$academy]),
        );
    }

    private function join(array $user, array $in): array
    {
        $academy = $this->str($in, 'academy', 32);
        if (!$this->db->value('SELECT COUNT(*) FROM academies WHERE id = ? AND active = 1', [$academy])) {
            throw new Refuse('bad_academy');
        }
        $name = preg_replace('/\s+/u', ' ', $this->str($in, 'name', 80));
        if (!Rules::fullName($name)) {
            throw new Refuse('bad_name');
        }
        $birth = $this->day($in, 'birth');
        $age = Rules::age($birth, gmdate('Y-m-d', $this->now()));
        if ($age < 3 || $age > 100) {
            throw new Refuse('bad_birth');
        }
        $gender = $this->one($in, 'gender', ['m', 'f']);
        $teacher = $this->db->row("SELECT * FROM staff WHERE id = ? AND academy_id = ? AND role = 'teacher'", [$this->str($in, 'teacher', 32), $academy]);
        if (!$teacher || ($teacher['students'] !== '' && $teacher['students'] !== $gender)) {
            throw new Refuse('bad_teacher');
        }
        $guardian = $this->str($in, 'guardian', 80, $age < 18);
        if ($age < 18 && ($in['guardianOk'] ?? false) !== true) {
            throw new Refuse('bad_guardianOk');
        }
        $mutun = array_values(array_filter(array_slice(is_array($in['mutun'] ?? null) ? $in['mutun'] : [], 0, 10), fn ($m) => is_string($m) && $m !== '' && mb_strlen($m) <= 40));
        $fields = [
            $teacher['id'], $birth, $gender, $this->str($in, 'grade', 8), $this->int($in, 'juz', 0, 30),
            json_encode($mutun, JSON_UNESCAPED_UNICODE), $this->str($in, 'sahabi', 60), $guardian, $age < 18 ? 1 : 0,
        ];
        $old = $this->db->row('SELECT * FROM students WHERE user_id = ? AND academy_id = ? AND name = ?', [$user['id'], $academy, $name]);
        if ($old && $old['state'] === 'accepted') {
            throw new Refuse('already');
        }
        if ($old) {
            // Sent again after a refusal, or corrected while it waits.
            $this->db->run(
                "UPDATE students SET teacher_id = ?, birth = ?, gender = ?, grade = ?, juz = ?, mutun = ?, sahabi = ?, guardian = ?, guardian_ok = ?, state = 'waiting', reason = '', created_at = ? WHERE id = ?",
                [...$fields, $this->now(), $old['id']],
            );
        } else {
            if ((int) $this->db->value('SELECT COUNT(*) FROM students WHERE user_id = ?', [$user['id']]) >= 12) {
                throw new Refuse('too_many', 429);
            }
            $this->db->run(
                "INSERT INTO students (teacher_id, birth, gender, grade, juz, mutun, sahabi, guardian, guardian_ok, state, id, user_id, academy_id, name, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'waiting', ?, ?, ?, ?, ?)",
                [...$fields, $this->newId(), $user['id'], $academy, $name, $this->now()],
            );
        }
        return $this->me($user);
    }

    private function decide(array $user, string $id, array $in): array
    {
        $s = $this->student($id);
        $f = $this->over($user, $s);
        $yes = $this->one($in, 'answer', ['accept', 'decline']) === 'accept';
        // The manager may put him in another circle while accepting.
        $teacher = $this->str($in, 'teacher', 32, false) ?: $s['teacher_id'];
        if ($teacher !== $s['teacher_id'] && ($f['role'] !== 'admin' || !$this->db->value("SELECT COUNT(*) FROM staff WHERE id = ? AND academy_id = ? AND role = 'teacher'", [$teacher, $s['academy_id']]))) {
            throw new Refuse('bad_teacher');
        }
        // Only a waiting one: the teacher and the manager may both press at once.
        $n = $this->db->run(
            "UPDATE students SET state = ?, reason = ?, teacher_id = ?, decided_at = ? WHERE id = ? AND state = 'waiting'",
            [$yes ? 'accepted' : 'declined', $yes ? '' : $this->str($in, 'reason', 300, false), $teacher, $this->now(), $id],
        );
        if ($n !== 1) {
            throw new Refuse('decided', 409);
        }
        return ['ok' => true];
    }

    // ---- the student's day ---------------------------------------------------------------------

    private function wirdOut(array $w): array
    {
        return ['id' => $w['id'], 'kind' => $w['kind'], 'from' => [(int) $w['from_sura'], (int) $w['from_aya']], 'to' => [(int) $w['to_sura'], (int) $w['to_aya']], 'due' => $w['due_day'], 'state' => $w['state'], 'doneAt' => (int) $w['done_at']];
    }

    private function dayOut(?array $d, string $day): array
    {
        return ['day' => $day, 'morning' => (int) ($d['morning'] ?? 0), 'evening' => (int) ($d['evening'] ?? 0), 'dhikr' => (int) ($d['dhikr'] ?? 0), 'prayers' => (object) (json_decode($d['prayers'] ?? '{}', true) ?: [])];
    }

    private function home(array $user, string $id, string $day): array
    {
        $s = $this->mine($user, $id);
        $this->nearToday($day);
        $row = $this->db->row('SELECT * FROM days WHERE student_id = ? AND day = ?', [$id, $day]);
        if ($row) {
            $this->db->run('UPDATE days SET opens = opens + 1 WHERE student_id = ? AND day = ?', [$id, $day]);
        } else {
            $this->db->run('INSERT INTO days (student_id, day, opens) VALUES (?, ?, 1)', [$id, $day]);
        }
        $a = $this->db->row('SELECT * FROM academies WHERE id = ?', [$s['academy_id']]);
        $entry = $this->db->row('SELECT * FROM contest WHERE student_id = ? AND year = ?', [$id, $a['contest_year']]);
        // What waits, and what he finished since yesterday (so a finished card stays on its day).
        $wirds = $this->db->all("SELECT * FROM wirds WHERE student_id = ? AND (state = 'open' OR done_at > ?) ORDER BY due_day, created_at", [$id, $this->now() - 86400]);
        return [
            'wirds' => array_map($this->wirdOut(...), $wirds),
            'day' => $this->dayOut($row, $day),
            'replies' => (int) $this->db->value("SELECT COUNT(*) FROM submissions WHERE student_id = ? AND state = 'done' AND seen = 0", [$id]),
            'contest' => (int) $a['contest_open'] || $entry ? ['open' => (bool) $a['contest_open'], 'day' => $a['contest_day'], 'number' => $entry ? Rules::contestNumber((int) $entry['year'], (int) $entry['number']) : null, 'level' => $entry['level'] ?? null] : null,
        ];
    }

    /** A phone's day may be one off ours (time zones), no more: nobody fills in last month. */
    private function nearToday(string $day, int $back = 1): void
    {
        $diff = Rules::daysBetween($day, gmdate('Y-m-d', $this->now()));
        if ($diff > $back + 1 || $diff < -1) {
            throw new Refuse('bad_day');
        }
    }

    private function putDay(array $user, array $in): array
    {
        $s = $this->mine($user, $this->str($in, 'student', 32));
        $day = $this->day($in, 'day');
        $this->nearToday($day, 7);
        $row = $this->db->row('SELECT * FROM days WHERE student_id = ? AND day = ?', [$s['id'], $day]);
        if (!$row) {
            $this->db->run('INSERT INTO days (student_id, day) VALUES (?, ?)', [$s['id'], $day]);
        }
        // What was said is not unsaid: a phone that lost its count never lowers a day.
        $morning = max((int) ($row['morning'] ?? 0), $this->int($in, 'morning', 0, 2, 0));
        $evening = max((int) ($row['evening'] ?? 0), $this->int($in, 'evening', 0, 2, 0));
        $dhikr = max((int) ($row['dhikr'] ?? 0), $this->int($in, 'dhikr', 0, 20000, 0));
        $prayers = $row['prayers'] ?? '{}';
        if (isset($in['prayers'])) {
            $prayers = json_encode((object) Rules::prayers($in['prayers']), JSON_UNESCAPED_UNICODE);
        }
        $this->db->run('UPDATE days SET morning = ?, evening = ?, dhikr = ?, prayers = ? WHERE student_id = ? AND day = ?', [$morning, $evening, $dhikr, $prayers, $s['id'], $day]);
        return ['day' => $this->dayOut($this->db->row('SELECT * FROM days WHERE student_id = ? AND day = ?', [$s['id'], $day]), $day)];
    }

    private function getDays(array $user, string $id, string $from, string $to): array
    {
        $s = $this->student($id);
        if ($s['user_id'] !== $user['id']) {
            $this->over($user, $s);
        }
        if (Rules::daysBetween($from, $to) > 62) {
            throw new Refuse('bad_to');
        }
        return ['days' => array_map(fn ($d) => $this->dayOut($d, $d['day']), $this->db->all('SELECT * FROM days WHERE student_id = ? AND day >= ? AND day <= ? ORDER BY day', [$id, $from, $to]))];
    }

    // ---- the wird the teacher sets -------------------------------------------------------------

    private function range(array $in): array
    {
        $r = Rules::range($in['from'] ?? null, $in['to'] ?? null);
        if ($r === null) {
            throw new Refuse('bad_range');
        }
        return $r;
    }

    private function addWirds(array $user, array $in): array
    {
        $ids = array_slice(array_unique(array_filter(is_array($in['students'] ?? null) ? $in['students'] : [], 'is_string')), 0, 100);
        if (!$ids) {
            throw new Refuse('bad_students');
        }
        $kind = $this->one($in, 'kind', ['new', 'review']);
        $range = $this->range($in);
        $due = $this->day($in, 'due');
        $weeks = $this->int($in, 'weeks', 1, 12, 1);
        // Every student is checked before the first line is written.
        $places = [];
        foreach ($ids as $id) {
            $s = $this->student($id);
            if ($s['state'] !== 'accepted') {
                throw new Refuse('bad_students');
            }
            $places[$id] = $this->over($user, $s)['id'];
        }
        $this->db->together(function () use ($places, $kind, $range, $due, $weeks) {
            foreach ($places as $id => $staff) {
                for ($w = 0; $w < $weeks; $w++) {
                    $this->db->run(
                        "INSERT INTO wirds (id, student_id, staff_id, kind, from_sura, from_aya, to_sura, to_aya, due_day, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)",
                        [$this->newId(), (string) $id, $staff, $kind, ...$range, Rules::addDays($due, 7 * $w), $this->now()],
                    );
                }
            }
        });
        return ['ok' => true, 'count' => count($places) * $weeks];
    }

    private function wirdDone(array $user, string $id): array
    {
        $w = $this->db->row('SELECT * FROM wirds WHERE id = ?', [$id]) ?? throw new Refuse('not_found', 404);
        $this->mine($user, $w['student_id']);
        $this->db->run("UPDATE wirds SET state = 'done', done_at = ? WHERE id = ? AND state = 'open'", [$this->now(), $id]);
        return ['ok' => true];
    }

    // ---- a recording or a question, and the teacher's answer -----------------------------------

    private function submit(array $user, array $in): array
    {
        $s = $this->mine($user, $this->str($in, 'student', 32));
        $this->limit('submit:' . $s['id'], 30, 86400);
        $kind = $this->one($in, 'kind', ['tasmee', 'question']);
        $range = $kind === 'tasmee' ? $this->range($in) : [0, 0, 0, 0];
        $body = $this->str($in, 'body', 1500, $kind === 'question');
        $id = $this->newId();
        // A recording shows to the teacher once its sound has arrived.
        $this->db->run(
            "INSERT INTO submissions (id, student_id, teacher_id, kind, from_sura, from_aya, to_sura, to_aya, body, state, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?)",
            [$id, $s['id'], $s['teacher_id'], $kind, ...$range, $body, $kind === 'tasmee' ? 'sending' : 'new', $this->now()],
        );
        return ['id' => $id];
    }

    private function submissionOut(array $r): array
    {
        return [
            'id' => $r['id'], 'student' => $r['student_id'], 'kind' => $r['kind'], 'from' => [(int) $r['from_sura'], (int) $r['from_aya']], 'to' => [(int) $r['to_sura'], (int) $r['to_aya']],
            'body' => $r['body'], 'audio' => $r['audio'] !== '', 'secs' => (int) $r['secs'], 'state' => $r['state'], 'grade' => $r['grade'], 'reply' => $r['reply'],
            'notes' => json_decode($r['notes'], true) ?: [], 'replyAudio' => $r['reply_audio'] !== '', 'replySecs' => (int) $r['reply_secs'],
            'createdAt' => (int) $r['created_at'], 'repliedAt' => (int) $r['replied_at'], 'seen' => (bool) $r['seen'],
        ];
    }

    private function submissions(array $user, string $id): array
    {
        $s = $this->student($id);
        $own = $s['user_id'] === $user['id'];
        if (!$own) {
            $this->over($user, $s);
        }
        $rows = $this->db->all("SELECT * FROM submissions WHERE student_id = ? AND state <> 'sending' ORDER BY created_at DESC LIMIT 60", [$id]);
        if ($own) {
            $this->db->run("UPDATE submissions SET seen = 1 WHERE student_id = ? AND state = 'done'", [$id]);
        }
        return ['submissions' => array_map($this->submissionOut(...), $rows)];
    }

    private function review(array $user, string $id, array $in): array
    {
        $r = $this->submission($id);
        $this->over($user, $this->student($r['student_id']));
        $grade = $r['kind'] === 'tasmee' ? $this->one($in, 'grade', ['mutqin', 'jayyid2', 'jayyid', 'repeat']) : '';
        $reply = $this->str($in, 'reply', 1500, $r['kind'] === 'question' && $r['reply_audio'] === '');
        $notes = [];
        foreach (array_slice(is_array($in['notes'] ?? null) ? $in['notes'] : [], 0, 40) as $n) {
            if (is_array($n) && is_int($n['at'] ?? null) && is_string($n['text'] ?? null) && trim($n['text']) !== '') {
                $notes[] = ['at' => max(0, min($n['at'], (int) $r['secs'])), 'text' => mb_substr(trim($n['text']), 0, 300)];
            }
        }
        usort($notes, fn ($a, $b) => $a['at'] <=> $b['at']);
        $this->db->run(
            "UPDATE submissions SET state = 'done', grade = ?, reply = ?, notes = ?, replied_at = ?, seen = 0 WHERE id = ?",
            [$grade, $reply, json_encode($notes, JSON_UNESCAPED_UNICODE), $this->now(), $id],
        );
        return ['ok' => true];
    }

    private function submission(string $id): array
    {
        return $this->db->row('SELECT * FROM submissions WHERE id = ?', [$id]) ?? throw new Refuse('not_found', 404);
    }

    private function putAudio(array $user, string $id, bool $reply, string $bytes, int $secs): array
    {
        $r = $this->submission($id);
        $reply ? $this->over($user, $this->student($r['student_id'])) : $this->mine($user, $r['student_id']);
        if (!$reply && $r['state'] === 'done') {
            throw new Refuse('decided', 409);
        }
        if (strlen($bytes) > self::MAX_AUDIO) {
            throw new Refuse('too_big', 413);
        }
        // An MPEG-4 sound file, whatever the phone calls it.
        if (strlen($bytes) < 100 || substr($bytes, 4, 4) !== 'ftyp') {
            throw new Refuse('bad_audio');
        }
        $name = $this->newId() . '.m4a';
        if (!is_dir($this->config['files']) && !mkdir($this->config['files'], 0700, true)) {
            throw new RuntimeException('no files folder');
        }
        if (file_put_contents($this->config['files'] . '/' . $name, $bytes, LOCK_EX) !== strlen($bytes)) {
            throw new RuntimeException('could not keep the recording');
        }
        $secs = max(1, min($secs, 3600));
        if ($reply) {
            $this->db->run('UPDATE submissions SET reply_audio = ?, reply_secs = ? WHERE id = ?', [$name, $secs, $id]);
        } else {
            $this->db->run("UPDATE submissions SET audio = ?, secs = ?, state = 'new' WHERE id = ?", [$name, $secs, $id]);
        }
        $this->dropFile($r[$reply ? 'reply_audio' : 'audio']);
        $this->dropOldAudio();
        return ['ok' => true];
    }

    private function getAudio(array $user, string $id, bool $reply): string
    {
        $r = $this->submission($id);
        $s = $this->student($r['student_id']);
        if ($s['user_id'] !== $user['id']) {
            $this->over($user, $s);
        }
        $name = $r[$reply ? 'reply_audio' : 'audio'];
        $file = $this->config['files'] . '/' . $name;
        if ($name === '' || !is_file($file)) {
            throw new Refuse('not_found', 404);
        }
        return $file;
    }

    private function dropFile(string $name): void
    {
        if (preg_match('/^[0-9a-f]{24}\.m4a$/', $name) && is_file($this->config['files'] . '/' . $name)) {
            unlink($this->config['files'] . '/' . $name);
        }
    }

    /** A child's voice is kept thirty days, then only the teacher's words stay. */
    public function dropOldAudio(): int
    {
        $rows = $this->db->all("SELECT id, audio, reply_audio FROM submissions WHERE created_at < ? AND (audio <> '' OR reply_audio <> '') LIMIT 200", [$this->now() - self::AUDIO_SECS]);
        foreach ($rows as $r) {
            $this->dropFile($r['audio']);
            $this->dropFile($r['reply_audio']);
            $this->db->run("UPDATE submissions SET audio = '', reply_audio = '' WHERE id = ?", [$r['id']]);
        }
        return count($rows);
    }

    // ---- the teacher's circle and the manager's academy ----------------------------------------

    private function circle(array $user, string $staffId, string $day): array
    {
        $f = $this->staff($user, $staffId, ['teacher', 'admin']);
        $students = $this->under($f);
        $ids = array_column($students, 'id');
        $weekAgo = Rules::addDays($day, -6);
        $days = $this->byStudent($ids, 'SELECT * FROM days WHERE day >= ? AND day <= ? AND student_id IN', [$weekAgo, $day]);
        $wirds = $this->byStudent($ids, "SELECT * FROM wirds WHERE state IN ('open', 'done') AND created_at > ? AND student_id IN", [$this->now() - 60 * 86400]);
        $inbox = $f['role'] === 'admin'
            ? $this->db->all("SELECT s.* FROM submissions s JOIN students t ON t.id = s.student_id WHERE t.academy_id = ? AND s.state = 'new' ORDER BY s.created_at", [$f['academy_id']])
            : $this->db->all("SELECT * FROM submissions WHERE teacher_id = ? AND state = 'new' ORDER BY created_at", [$f['id']]);
        $phones = [];
        $asks = $this->under($f, 'waiting');
        foreach ($asks as $a) {
            $phones[$a['id']] = (string) $this->db->value('SELECT phone FROM users WHERE id = ?', [$a['user_id']]);
        }
        return [
            'requests' => array_map(fn ($s) => $this->studentOut($s) + ['phone' => $phones[$s['id']]], $asks),
            'students' => array_map(function ($s) use ($days, $wirds, $day) {
                $mine = $days[$s['id']] ?? [];
                $done = array_filter(array_column($wirds[$s['id']] ?? [], 'done_at'));
                $last = null;
                foreach ($wirds[$s['id']] ?? [] as $w) {
                    $last = !$last || $w['created_at'] >= $last['created_at'] ? $w : $last;
                }
                $opened = array_filter($mine, fn ($d) => (int) $d['opens'] > 0);
                return $this->studentOut($s) + [
                    'openedToday' => in_array($day, array_column($opened, 'day'), true),
                    'azkarDays' => count(array_filter($mine, fn ($d) => (int) $d['morning'] === 2 && (int) $d['evening'] === 2)),
                    'lastDoneAt' => $done ? (int) max($done) : 0,
                    'lastWird' => $last ? $this->wirdOut($last) : null,
                ];
            }, $students),
            'inbox' => array_map($this->submissionOut(...), $inbox),
            'teachers' => $this->teachers($f['academy_id']),
        ];
    }

    /** Rows of many students at once, grouped; one question to the database, not one each. */
    private function byStudent(array $ids, string $sql, array $args): array
    {
        $out = [];
        foreach (array_chunk($ids, 400) as $some) {
            foreach ($this->db->all($sql . ' (' . implode(',', array_fill(0, count($some), '?')) . ')', [...$args, ...$some]) as $r) {
                $out[$r['student_id']][] = $r;
            }
        }
        return $out;
    }

    // ---- the result ----------------------------------------------------------------------------

    private function scoreOf(array $s, array $academy, array $days, ?array $score, string $day): array
    {
        [$full, $total] = Rules::azkarDays($days, $academy['start_day'], $academy['tasmee_day'], $day, gmdate('Y-m-d', (int) $s['decided_at'] ?: $this->now()));
        return [
            'hifz' => $score && (int) $score['hifz'] >= 0 ? (int) $score['hifz'] : null,
            'azkar' => Rules::azkarPoints($full, $total), 'azkarDays' => $full, 'azkarTotal' => $total,
            'extra' => $score && (int) $score['extra'] >= 0 ? (int) $score['extra'] : null,
            'dhikr' => array_sum(array_map(fn ($d) => (int) $d['dhikr'], $days)),
        ];
    }

    private function myScore(array $user, string $id, string $day): array
    {
        $s = $this->mine($user, $id);
        $a = $this->db->row('SELECT * FROM academies WHERE id = ?', [$s['academy_id']]);
        $days = $this->db->all('SELECT * FROM days WHERE student_id = ? AND day >= ?', [$id, $a['start_day']]);
        return ['score' => $this->scoreOf($s, $a, $days, $this->db->row('SELECT * FROM scores WHERE student_id = ?', [$id]), $day), 'from' => $a['start_day'], 'to' => $a['tasmee_day']];
    }

    private function results(array $user, string $staffId, string $day): array
    {
        $f = $this->staff($user, $staffId, ['teacher', 'admin']);
        $a = $this->db->row('SELECT * FROM academies WHERE id = ?', [$f['academy_id']]);
        $students = $this->under($f);
        $ids = array_column($students, 'id');
        $days = $this->byStudent($ids, 'SELECT * FROM days WHERE day >= ? AND student_id IN', [$a['start_day']]);
        $scores = $this->byStudent($ids, 'SELECT * FROM scores WHERE 1 = 1 AND student_id IN', []);
        $rows = [];
        foreach ($students as $s) {
            $rows[] = ['id' => $s['id'], 'name' => $s['name'], 'age' => Rules::age($s['birth'], $day), 'juz' => (int) $s['juz']] + $this->scoreOf($s, $a, $days[$s['id']] ?? [], $scores[$s['id']][0] ?? null, $day);
        }
        foreach ($rows as &$r) {
            // Beside those near his age (two years either way), never beside the grown-ups.
            $near = array_values(array_filter(array_map(fn ($o) => $o['id'] !== $r['id'] && abs($o['age'] - $r['age']) <= 2 ? $o['dhikr'] : null, $rows), 'is_int'));
            $r['median'] = Rules::median($near);
            $r['suggest'] = Rules::suggestExtra($r['dhikr'], $r['median']);
        }
        return ['results' => $rows, 'from' => $a['start_day'], 'to' => $a['tasmee_day']];
    }

    private function putScore(array $user, array $in): array
    {
        $s = $this->student($this->str($in, 'student', 32));
        $f = $this->over($user, $s);
        if (!$this->db->value('SELECT COUNT(*) FROM scores WHERE student_id = ?', [$s['id']])) {
            $this->db->run('INSERT INTO scores (student_id, updated_at) VALUES (?, ?)', [$s['id'], $this->now()]);
        }
        if (isset($in['hifz'])) {
            $this->db->run('UPDATE scores SET hifz = ?, updated_at = ? WHERE student_id = ?', [$this->int($in, 'hifz', 0, 80), $this->now(), $s['id']]);
        }
        if (isset($in['extra'])) {
            // The extra ten are the manager's to give.
            if ($f['role'] !== 'admin') {
                throw new Refuse('forbidden', 403);
            }
            $this->db->run('UPDATE scores SET extra = ?, updated_at = ? WHERE student_id = ?', [$this->int($in, 'extra', 0, 10), $this->now(), $s['id']]);
        }
        return ['ok' => true];
    }

    // ---- the Ramadan contest -------------------------------------------------------------------

    private function enter(array $user, array $in): array
    {
        $s = $this->mine($user, $this->str($in, 'student', 32));
        $level = $this->one($in, 'level', ['juz1', 'juz5', 'juz10', 'juz30']);
        $a = $this->db->row('SELECT * FROM academies WHERE id = ?', [$s['academy_id']]);
        $year = (int) $a['contest_year'];
        $old = $this->db->row('SELECT * FROM contest WHERE student_id = ? AND year = ?', [$s['id'], $year]);
        if (!(int) $a['contest_open']) {
            throw new Refuse('closed', 403);
        }
        if ($old) {
            // The number is his for good; only the level may change.
            $this->db->run('UPDATE contest SET level = ? WHERE student_id = ? AND year = ?', [$level, $s['id'], $year]);
            return ['number' => Rules::contestNumber($year, (int) $old['number']), 'level' => $level];
        }
        // Two at the same moment ask for the same number; the table lets one in and the other tries the next.
        for ($try = 0; $try < 20; $try++) {
            $n = max(1000, 1 + (int) $this->db->value('SELECT COALESCE(MAX(number), 999) FROM contest WHERE year = ?', [$year]));
            try {
                $this->db->run('INSERT INTO contest (student_id, year, number, level, created_at) VALUES (?, ?, ?, ?, ?)', [$s['id'], $year, $n, $level, $this->now()]);
                return ['number' => Rules::contestNumber($year, $n), 'level' => $level];
            } catch (PDOException $e) {
                if (!str_starts_with((string) $e->getCode(), '23')) {
                    throw $e;
                }
            }
        }
        throw new Refuse('try_again', 503);
    }

    // ---- the operation account -----------------------------------------------------------------

    private function ops(array $user, string $staffId, string $day): array
    {
        $this->staff($user, $staffId, ['op']);
        $students = $this->db->all("SELECT s.*, a.name AS academy FROM students s JOIN academies a ON a.id = s.academy_id WHERE s.state = 'accepted' ORDER BY s.name");
        $days = $this->byStudent(array_column($students, 'id'), 'SELECT * FROM days WHERE day >= ? AND day <= ? AND student_id IN', [Rules::addDays($day, -6), $day]);
        return ['students' => array_map(fn ($s) => [
            'id' => $s['id'], 'name' => $s['name'], 'age' => Rules::age($s['birth'], $day), 'academy' => $s['academy'], 'sahabi' => $s['sahabi'],
            // Seven days, oldest first: opens, morning, evening, the extra dhikr.
            'week' => array_map(function ($i) use ($days, $s, $day) {
                $on = Rules::addDays($day, $i - 6);
                foreach ($days[$s['id']] ?? [] as $d) {
                    if ($d['day'] === $on) {
                        return [(int) $d['opens'], (int) $d['morning'], (int) $d['evening'], (int) $d['dhikr']];
                    }
                }
                return [0, 0, 0, 0];
            }, range(0, 6)),
        ], $students)];
    }

    private function addStaff(array $user, array $in): array
    {
        $this->staff($user, $this->str($in, 'staff', 32), ['op']);
        return ['id' => $this->placeStaff($this->str($in, 'academy', 32), $this->str($in, 'phone', 24), $this->one($in, 'role', ['admin', 'teacher']), $this->str($in, 'name', 80), $this->str($in, 'circle', 80, false), $this->str($in, 'students', 1, false))];
    }

    /** Used by bin/add.php too. */
    public function placeStaff(string $academy, string $phone, string $role, string $name, string $circle = '', string $students = ''): string
    {
        $digits = Rules::phone($phone) ?? throw new Refuse('bad_phone');
        if (!in_array($role, ['admin', 'teacher', 'op'], true) || !in_array($students, ['', 'm', 'f'], true)) {
            throw new Refuse('bad_role');
        }
        if (!$this->db->value('SELECT COUNT(*) FROM academies WHERE id = ?', [$academy])) {
            throw new Refuse('bad_academy');
        }
        $old = $this->db->value('SELECT id FROM staff WHERE academy_id = ? AND phone = ? AND role = ?', [$academy, $digits, $role]);
        if ($old) {
            $this->db->run('UPDATE staff SET name = ?, circle = ?, students = ? WHERE id = ?', [$name, $circle, $students, $old]);
            return $old;
        }
        $id = $this->newId();
        $this->db->run('INSERT INTO staff (id, academy_id, phone, role, name, circle, students) VALUES (?, ?, ?, ?, ?, ?, ?)', [$id, $academy, $digits, $role, $name, $circle, $students]);
        return $id;
    }

    public function placeAcademy(string $id, string $name, string $place, string $start, string $tasmee): void
    {
        if (!preg_match('/^[a-z0-9-]{2,32}$/', $id) || !Rules::isDay($start) || !Rules::isDay($tasmee)) {
            throw new Refuse('bad_academy');
        }
        if ($this->db->value('SELECT COUNT(*) FROM academies WHERE id = ?', [$id])) {
            $this->db->run('UPDATE academies SET name = ?, place = ?, start_day = ?, tasmee_day = ? WHERE id = ?', [$name, $place, $start, $tasmee, $id]);
        } else {
            $this->db->run('INSERT INTO academies (id, name, place, start_day, tasmee_day) VALUES (?, ?, ?, ?, ?)', [$id, $name, $place, $start, $tasmee]);
        }
    }
}
