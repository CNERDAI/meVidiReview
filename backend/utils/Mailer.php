<?php

class MailerException extends Exception {}

class Mailer {

    private static function env(string $key, string $default = ''): string {
        $v = getenv($key);
        if ($v !== false && $v !== '') return $v;
        $v = $_ENV[$key] ?? null;
        return ($v !== null && $v !== '') ? (string) $v : $default;
    }

    private static function getFromAddress(): string {
        return self::env('SENDGRID_FROM_EMAIL') ?: self::env('MAIL_FROM') ?: 'noreply@example.com';
    }

    private static function getFromName(): string {
        return self::env('SENDGRID_FROM_NAME') ?: self::env('MAIL_FROM_NAME') ?: 'meVidiReview';
    }

    /**
     * @throws MailerException on any failure
     */
    private static function send(string $to, string $subject, string $htmlBody): bool {
        $apiKey = self::env('SENDGRID_API_KEY');
        if (!$apiKey) {
            throw new MailerException('SENDGRID_API_KEY not configured');
        }

        if (!function_exists('curl_init')) {
            throw new MailerException('cURL extension not available on server');
        }

        $fromEmail = self::getFromAddress();
        $fromName = self::getFromName();

        $payload = json_encode([
            'personalizations' => [[
                'to' => [['email' => $to]],
            ]],
            'from' => [
                'email' => $fromEmail,
                'name' => $fromName,
            ],
            'subject' => $subject,
            'content' => [[
                'type' => 'text/html',
                'value' => $htmlBody,
            ]],
        ]);

        $ch = curl_init('https://api.sendgrid.com/v3/mail/send');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $apiKey,
                'Content-Type: application/json',
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($curlError) {
            throw new MailerException("cURL error: {$curlError}");
        }

        if ($httpCode >= 200 && $httpCode < 300) {
            return true;
        }

        $decoded = json_decode($response, true);
        $detail = '';
        if (isset($decoded['errors'])) {
            $msgs = array_map(fn($e) => $e['message'] ?? '', $decoded['errors']);
            $detail = implode('; ', array_filter($msgs));
        }

        throw new MailerException(
            "SendGrid HTTP {$httpCode}" . ($detail ? ": {$detail}" : ": {$response}")
        );
    }

    public static function diagnose(): array {
        $apiKey = self::env('SENDGRID_API_KEY');
        $result = [
            'curl_available' => function_exists('curl_init'),
            'api_key_set' => (bool) $apiKey,
            'api_key_prefix' => substr($apiKey, 0, 10) . '...',
            'from_email' => self::getFromAddress(),
            'from_name' => self::getFromName(),
        ];

        if (!$result['curl_available'] || !$result['api_key_set']) {
            return $result;
        }

        $ch = curl_init('https://api.sendgrid.com/v3/scopes');
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $apiKey,
                'Content-Type: application/json',
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
        ]);
        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        $result['sendgrid_auth_test'] = $httpCode;
        $result['sendgrid_auth_ok'] = ($httpCode >= 200 && $httpCode < 300);
        if ($curlError) {
            $result['curl_error'] = $curlError;
        }
        if (!$result['sendgrid_auth_ok']) {
            $result['sendgrid_response'] = $response;
        }

        return $result;
    }

    public static function sendVerificationCode(string $to, string $code, string $name = ''): bool {
        $greeting = $name ? "Hi {$name}," : 'Hi,';
        $subject = "Your meVidiReview verification code: {$code}";

        $html = <<<HTML
<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f172a;color:#e2e8f0;">
<div style="max-width:480px;margin:40px auto;padding:32px;background:#1e293b;border-radius:12px;">
  <h2 style="margin:0 0 8px;color:#f1f5f9;">meVidiReview</h2>
  <p style="margin:0 0 24px;color:#94a3b8;font-size:14px;">Email Verification</p>
  <p style="margin:0 0 16px;color:#cbd5e1;">{$greeting}</p>
  <p style="margin:0 0 24px;color:#cbd5e1;">Your verification code is:</p>
  <div style="text-align:center;margin:0 0 24px;">
    <span style="display:inline-block;font-size:32px;font-weight:700;letter-spacing:8px;color:#f1f5f9;background:#334155;padding:16px 32px;border-radius:8px;">{$code}</span>
  </div>
  <p style="margin:0 0 8px;color:#94a3b8;font-size:13px;">This code expires in 1 hour.</p>
  <p style="margin:0;color:#94a3b8;font-size:13px;">If you didn't create an account, you can safely ignore this email.</p>
</div>
</body></html>
HTML;

        return self::send($to, $subject, $html);
    }

    public static function sendProductionUpdate(
        string $to,
        string $recipientName,
        string $senderName,
        string $productionTitle,
        string $productionUrl,
        string $notes = '',
        array $activityFeed = []
    ): bool {
        $subject = "Review requested: \"{$productionTitle}\" on meVidiReview";
        $greeting = $recipientName ? "Hi {$recipientName}," : 'Hi,';
        $titleEscaped = htmlspecialchars($productionTitle, ENT_QUOTES, 'UTF-8');
        $senderEscaped = htmlspecialchars($senderName, ENT_QUOTES, 'UTF-8');
        $urlEscaped = htmlspecialchars($productionUrl, ENT_QUOTES, 'UTF-8');

        $notesHtml = '';
        if ($notes) {
            $notesEscaped = htmlspecialchars($notes, ENT_QUOTES, 'UTF-8');
            $notesHtml = <<<HTML
  <div style="margin:0 0 24px;padding:16px;background:#334155;border-radius:8px;border-left:3px solid #6366f1;">
    <p style="margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;">Notes from {$senderEscaped}</p>
    <p style="margin:0;color:#cbd5e1;white-space:pre-wrap;">{$notesEscaped}</p>
  </div>
HTML;
        }

        $activityHtml = '';
        if (!empty($activityFeed)) {
            $rows = '';
            $shown = array_slice($activityFeed, 0, 20);
            foreach ($shown as $entry) {
                $author = htmlspecialchars($entry['author_name'] ?? 'Unknown', ENT_QUOTES, 'UTF-8');
                $body = htmlspecialchars(mb_substr($entry['body'] ?? '', 0, 200), ENT_QUOTES, 'UTF-8');
                $ts = htmlspecialchars($entry['timestamp_label'] ?? '', ENT_QUOTES, 'UTF-8');
                $date = '';
                if (!empty($entry['created_at'])) {
                    $date = date('M j, g:ia', strtotime($entry['created_at']));
                }
                $rows .= <<<HTML
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #334155;vertical-align:top;">
        <p style="margin:0 0 2px;font-size:13px;color:#e2e8f0;"><strong>{$author}</strong><span style="color:#64748b;font-size:12px;"> @ {$ts}</span></p>
        <p style="margin:0;font-size:13px;color:#94a3b8;">{$body}</p>
        <p style="margin:4px 0 0;font-size:11px;color:#64748b;">{$date}</p>
      </td>
    </tr>
HTML;
            }
            $remaining = count($activityFeed) - count($shown);
            $moreHtml = $remaining > 0
                ? "<tr><td style=\"padding:8px 12px;text-align:center;font-size:12px;color:#64748b;\">+ {$remaining} more comments &mdash; <a href=\"{$urlEscaped}\" style=\"color:#818cf8;text-decoration:none;\">view all</a></td></tr>"
                : '';
            $activityHtml = <<<HTML
  <div style="margin:0 0 24px;">
    <p style="margin:0 0 12px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;">Activity Feed</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;border-radius:8px;border:1px solid #334155;">
      {$rows}
      {$moreHtml}
    </table>
  </div>
HTML;
        }

        $html = <<<HTML
<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f172a;color:#e2e8f0;">
<div style="max-width:520px;margin:40px auto;padding:32px;background:#1e293b;border-radius:12px;">
  <h2 style="margin:0 0 8px;color:#f1f5f9;">meVidiReview</h2>
  <p style="margin:0 0 24px;color:#94a3b8;font-size:14px;">Production Update</p>
  <p style="margin:0 0 16px;color:#cbd5e1;">{$greeting}</p>
  <p style="margin:0 0 24px;color:#cbd5e1;"><strong>{$senderEscaped}</strong> has made edits to <strong>{$titleEscaped}</strong> and is requesting your review.</p>
  {$notesHtml}
  {$activityHtml}
  <div style="text-align:center;margin:24px 0;">
    <a href="{$urlEscaped}" style="display:inline-block;padding:12px 32px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">View Production &amp; Comment</a>
  </div>
  <p style="margin:0;color:#94a3b8;font-size:13px;">You are receiving this because you are a member of this production.</p>
</div>
</body></html>
HTML;

        return self::send($to, $subject, $html);
    }

    public static function sendInvitation(
        string $to,
        string $inviterName,
        string $productionTitle,
        string $role,
        string $inviteUrl
    ): bool {
        $subject = "{$inviterName} invited you to \"{$productionTitle}\" on meVidiReview";

        $html = <<<HTML
<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f172a;color:#e2e8f0;">
<div style="max-width:480px;margin:40px auto;padding:32px;background:#1e293b;border-radius:12px;">
  <h2 style="margin:0 0 8px;color:#f1f5f9;">meVidiReview</h2>
  <p style="margin:0 0 24px;color:#94a3b8;font-size:14px;">Production Invitation</p>
  <p style="margin:0 0 16px;color:#cbd5e1;"><strong>{$inviterName}</strong> has invited you to join <strong>{$productionTitle}</strong> as a <strong>{$role}</strong>.</p>
  <div style="text-align:center;margin:24px 0;">
    <a href="{$inviteUrl}" style="display:inline-block;padding:12px 32px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Accept Invitation</a>
  </div>
  <p style="margin:0 0 8px;color:#94a3b8;font-size:13px;">This invitation expires in 7 days.</p>
  <p style="margin:0;color:#94a3b8;font-size:13px;">If you don't have an account yet, you'll be able to create one when you accept.</p>
</div>
</body></html>
HTML;

        return self::send($to, $subject, $html);
    }
}
