<?php
/**
 * Adds people and academies from the server's command line:
 *   php bin/add.php tables
 *   php bin/add.php academy alnoor "أكاديمية النور المبين" "السادات" 2027-01-01 2027-02-28
 *   php bin/add.php admin alnoor +201000000000 "الاسم"
 *   php bin/add.php teacher alnoor +201000000000 "الشيخ عبدالله" "حلقة الفجر" [m|f]
 *   php bin/add.php op alnoor +966500000000 "محمد رمضان"
 *   php bin/add.php contest alnoor open|closed 2026 2027-02-28
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    exit(1);
}
require __DIR__ . '/../src/App.php';
$config = require __DIR__ . '/../config.php';
$store = new Store($config['dsn'], $config['db_user'], $config['db_password']);
$app = new App($config, null, $store);
[$what, $a] = [$argv[1] ?? '', array_slice($argv, 2)];
try {
    match ($what) {
        'tables' => $store->build((string) file_get_contents(__DIR__ . '/../schema.sql')),
        'academy' => $app->placeAcademy(...$a),
        'admin', 'teacher', 'op' => $app->placeStaff($a[0], $a[1], $what, $a[2], $a[3] ?? '', $a[4] ?? ''),
        'contest' => $store->run('UPDATE academies SET contest_open = ?, contest_year = ?, contest_day = ? WHERE id = ?', [$a[1] === 'open' ? 1 : 0, (int) $a[2], $a[3], $a[0]]),
        'clean' => $app->dropOldAudio(),
        default => throw new Refuse('unknown command'),
    };
    echo "ok\n";
} catch (Refuse $e) {
    fwrite(STDERR, $e->word . "\n");
    exit(1);
}
