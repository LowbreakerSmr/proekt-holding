<?php
declare(strict_types=1);

function feedbackThrottle(int $seconds): void
{
    header('Retry-After: ' . $seconds);
    respond(429, 'Слишком много попыток. Повторите отправку через ' . $seconds . ' сек.');
}

function saveFeedbackState($file, array $state): bool
{
    $json = json_encode($state, JSON_THROW_ON_ERROR);
    return rewind($file)
        && fwrite($file, $json) === strlen($json)
        && ftruncate($file, strlen($json))
        && fflush($file);
}

function sendGuardedFeedback(string $digits, string $type, string $subject, callable $send): void
{
    $directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'proekt-feedback-' . hash('sha256', __DIR__);
    if (!is_dir($directory) && !@mkdir($directory, 0700) && !is_dir($directory)) {
        respond(503, 'Отправка временно недоступна. Свяжитесь с нами по телефону.');
    }
    if (is_link($directory) || (DIRECTORY_SEPARATOR === '/' && (fileperms($directory) & 0077) !== 0)) {
        respond(503, 'Отправка временно недоступна. Свяжитесь с нами по телефону.');
    }
    $file = @fopen($directory . DIRECTORY_SEPARATOR . 'state.json', 'c+b');
    if ($file === false) {
        respond(503, 'Отправка временно недоступна. Свяжитесь с нами по телефону.');
    }

    $status = 503;
    $message = 'Отправка временно недоступна. Свяжитесь с нами по телефону.';
    $retryAfter = 0;
    try {
        if (!flock($file, LOCK_EX | LOCK_NB)) {
            $retryAfter = 3;
        } else {
            $raw = stream_get_contents($file, 65537);
            if ($raw === false || strlen($raw) > 65536) {
                throw new RuntimeException('Invalid feedback state size');
            }
            $state = $raw === ''
                ? ['key' => bin2hex(random_bytes(32)), 'attempts' => [], 'sent' => []]
                : json_decode($raw, true, 16, JSON_THROW_ON_ERROR);

            $now = time();
            $state['attempts'] = array_values(array_filter(
                $state['attempts'], static fn (array $attempt): bool => $attempt[0] > $now - 60
            ));
            $state['sent'] = array_filter($state['sent'], static fn (int $sentAt): bool => $sentAt > $now - 300);
            $address = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $state['key']);
            $number = strlen($digits) === 11 && $digits[0] === '8' ? '7' . substr($digits, 1) : $digits;
            $fingerprint = hash_hmac('sha256', json_encode([$number, $type, $subject], JSON_THROW_ON_ERROR), $state['key']);
            $clientAttempts = array_values(array_filter(
                $state['attempts'], static fn (array $attempt): bool => $attempt[1] === $address
            ));

            if (isset($state['sent'][$fingerprint])) {
                $status = 200;
            } elseif (count($state['attempts']) >= 20) {
                $retryAfter = max(1, 60 - ($now - $state['attempts'][0][0]));
            } elseif (count($clientAttempts) >= 3) {
                $retryAfter = max(1, 60 - ($now - $clientAttempts[0][0]));
            } else {
                $state['attempts'][] = [$now, $address];
                if (saveFeedbackState($file, $state) && $send()) {
                    $state['sent'][$fingerprint] = time();
                    if (!saveFeedbackState($file, $state)) {
                        error_log('Feedback sent, but its duplicate guard state could not be saved.');
                    }
                    $status = 200;
                }
            }
            if ($status === 200) {
                $message = 'Спасибо! Ваша заявка принята.';
            }
        }
    } catch (Throwable $error) {
        error_log('Feedback guard failed: ' . get_class($error));
    } finally {
        fclose($file);
    }

    if ($retryAfter > 0) {
        feedbackThrottle($retryAfter);
    }
    respond($status, $message);
}
