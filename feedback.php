<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require __DIR__ . '/feedback-guard.php';

function respond(int $status, string $message): void
{
    http_response_code($status);
    echo json_encode(['ok' => $status === 200, 'message' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function field(string $name): string
{
    $value = $_POST[$name] ?? '';
    return is_string($value) ? trim($value) : '';
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, 'Используйте форму на сайте.');
}

if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) {
    respond(413, 'Заявка слишком большая. Проверьте поля формы.');
}

$name = field('username');
$phone = field('phone');
$type = field('formtype');
$subject = field('subject');
$digits = preg_replace('/\D/', '', $phone);
$types = [
    'Первая форма',
    'Остались вопросы?',
    'Получить консультацию',
    'Заказать звонок',
    'Заказать услугу',
    'Узнать стоимость моего проекта',
];

if ($name === '' || strlen($name) > 400 || strlen($subject) > 1000 ||
    !preg_match('/^[+0-9() .-]{7,32}$/D', $phone) ||
    strlen($digits) < 7 || strlen($digits) > 15 ||
    (str_starts_with($phone, '+7') && strlen($digits) !== 11) ||
    !in_array($type, $types, true)) {
    respond(422, 'Проверьте имя и номер телефона.');
}

$recipient = 'info@proekt-holding.ru';
$sender = getenv('FEEDBACK_FROM');
if (!$sender || !filter_var($sender, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $sender)) {
    respond(503, 'Отправка заявок ещё не настроена. Свяжитесь с нами по телефону.');
}

$body = "Форма: $type\nТема: $subject\nИмя: $name\nТелефон: $phone\n";
foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_term'] as $key) {
    $value = field($key);
    if ($value !== '' && strlen($value) <= 1000) {
        $body .= "$key: $value\n";
    }
}
$encodedSubject = '=?UTF-8?B?' . base64_encode('Заявка с сайта ПРОЕКТ Холдинг') . '?=';
$headers = [
    'From' => $sender,
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64',
];
sendGuardedFeedback(
    $digits,
    $type,
    $subject,
    static fn (): bool => @mail($recipient, $encodedSubject, chunk_split(base64_encode($body)), $headers)
);
