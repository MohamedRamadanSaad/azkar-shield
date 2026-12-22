<?php
declare(strict_types=1);

/** The rules with no database in them: days, ages, phones, ayah ranges and marks. */
final class Rules
{
    /** Ayahs of each sura, al-Fatiha first (King Fahd Complex, Hafs), as in the app's quranMeta. */
    public const AYAHS = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
    public const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

    public static function latinDigits(string $s): string
    {
        return strtr($s, ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9', '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9']);
    }

    /** Digits with the country code, no plus: how WhatsApp writes a number. */
    public static function phone(string $s): ?string
    {
        $d = preg_replace('/^00/', '', (string) preg_replace('/[^\d]/', '', self::latinDigits($s)));
        // Typed with the home zero after the code: +20 0100…
        $d = preg_replace('/^(20|966|971|965|974|973|968|962|961|964|967|249|218|216|213|212|970|44|49|33|90)0+/', '$1', (string) $d);
        return preg_match('/^[1-9]\d{7,14}$/', (string) $d) ? $d : null;
    }

    /** WhatsApp keeps an old spelling of some numbers: a 9 in Brazil and Argentina, a 1 in Mexico. */
    public static function samePhone(string $a, string $b): bool
    {
        $plain = static fn (string $p): string => (string) preg_replace(['/^521(\d{10})$/', '/^549(\d{10})$/', '/^55(\d{2})9(\d{8})$/'], ['52$1', '54$1', '55$1$2'], $p);
        return hash_equals($plain($a), $plain($b));
    }

    /** Three names or more, letters only. */
    public static function fullName(string $s): bool
    {
        return (bool) preg_match("/^[\p{L}\p{M}'’-]{2,}( [\p{L}\p{M}'’-]{2,}){2,}$/u", $s);
    }

    public static function isDay(string $s): bool
    {
        return (bool) preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $s, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
    }

    public static function addDays(string $day, int $n): string
    {
        return gmdate('Y-m-d', strtotime($day . ' 00:00:00 UTC') + $n * 86400);
    }

    public static function daysBetween(string $a, string $b): int
    {
        return intdiv(strtotime($b . ' 00:00:00 UTC') - strtotime($a . ' 00:00:00 UTC'), 86400);
    }

    public static function age(string $birth, string $on): int
    {
        return (int) substr($on, 0, 4) - (int) substr($birth, 0, 4) - (substr($on, 5) < substr($birth, 5) ? 1 : 0);
    }

    /** [sura, ayah] to [sura, ayah], both real, the first not after the second. */
    public static function range(mixed $from, mixed $to): ?array
    {
        foreach ([$from, $to] as $p) {
            if (!is_array($p) || !is_int($p[0] ?? null) || !is_int($p[1] ?? null) || $p[0] < 1 || $p[0] > 114 || $p[1] < 1 || $p[1] > self::AYAHS[$p[0] - 1]) {
                return null;
            }
        }
        return $from[0] < $to[0] || ($from[0] === $to[0] && $from[1] <= $to[1]) ? [$from[0], $from[1], $to[0], $to[1]] : null;
    }

    /** Each prayer: 'm' the mosque or 'h' home, with '+' when the sunnah was prayed; or excused today. */
    public static function prayers(mixed $in): array
    {
        $out = [];
        foreach (self::PRAYERS as $p) {
            if (is_array($in) && in_array($in[$p] ?? null, ['m', 'h', 'm+', 'h+'], true)) {
                $out[$p] = $in[$p];
            }
        }
        return is_array($in) && ($in['excused'] ?? false) === true ? ['excused' => true] : $out;
    }

    /**
     * Days with both the morning and the evening azkar whole and in their time, out of the days so
     * far: from the academy's first day, or the day he was accepted if later, to the day of tasmee.
     * Today counts only once it is whole, so nobody loses marks at dawn.
     */
    public static function azkarDays(array $days, string $start, string $end, string $today, string $joined): array
    {
        $from = max($start, $joined);
        $to = min($end, $today);
        if ($from > $to) {
            return [0, 0];
        }
        $full = 0;
        $todayFull = false;
        foreach ($days as $d) {
            if ($d['day'] >= $from && $d['day'] <= $to && (int) $d['morning'] === 2 && (int) $d['evening'] === 2) {
                $full++;
                $todayFull = $todayFull || $d['day'] === $today;
            }
        }
        return [$full, self::daysBetween($from, $to) + ($to === $today && !$todayFull ? 0 : 1)];
    }

    public static function azkarPoints(int $full, int $total): int
    {
        return $total < 1 ? 0 : (int) round(20 * $full / $total);
    }

    public static function median(array $n): int
    {
        sort($n);
        $c = count($n);
        return $c === 0 ? 0 : (int) round(($n[intdiv($c - 1, 2)] + $n[intdiv($c, 2)]) / 2);
    }

    /** 5 for the middle of his age, more slowly towards 10; the manager decides. */
    public static function suggestExtra(int $dhikr, int $median): int
    {
        return $dhikr < 1 ? 0 : (int) round(10 * $dhikr / ($dhikr + max($median, 100)));
    }

    public static function contestNumber(int $year, int $n): string
    {
        return "RM-$year-$n";
    }
}
