<?php
declare(strict_types=1);
require __DIR__ . '/../src/App.php';

$config = require __DIR__ . '/../config.php';
$app = new App($config);
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
// Works in a folder too: everything before /v1 is dropped.
$at = strpos($path, '/v1/');
$res = $app->handle(
    $_SERVER['REQUEST_METHOD'] ?? 'GET',
    $at === false ? $path : substr($path, $at),
    $_GET,
    [
        'authorization' => $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '',
        'signature' => $_SERVER['HTTP_X_HUB_SIGNATURE_256'] ?? '',
        'length' => (int) ($_SERVER['CONTENT_LENGTH'] ?? 0),
        'ip' => $_SERVER['REMOTE_ADDR'] ?? '',
    ],
    // One byte past the limit is enough to refuse it, without filling the memory.
    (string) file_get_contents('php://input', false, null, 0, App::MAX_AUDIO + 1),
);
http_response_code($res['status']);
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (isset($res['file'])) {
    header('Content-Type: audio/mp4');
    header('Content-Length: ' . filesize($res['file']));
    readfile($res['file']);
} elseif (isset($res['text'])) {
    header('Content-Type: text/plain; charset=utf-8');
    echo $res['text'];
} else {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($res['json'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}
