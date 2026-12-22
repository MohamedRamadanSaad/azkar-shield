<?php
// Copy to config.php beside this file (never inside public/, never in git) and fill it in.
return [
    'dsn' => 'mysql:host=localhost;dbname=DATABASE;charset=utf8mb4',
    'db_user' => '',
    'db_password' => '',
    // Recordings are kept here: outside public/, writable by PHP.
    'files' => __DIR__ . '/files',
    // The academy's WhatsApp number, digits only with the country code.
    'wa_number' => '',
    // Meta › the app › Settings › Basic › App secret. Every webhook call is checked against it.
    'wa_app_secret' => '',
    // Any long random text; typed once more in Meta's webhook page.
    'wa_verify_token' => '',
];
