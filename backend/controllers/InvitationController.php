<?php
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../middleware/Auth.php';
require_once __DIR__ . '/../middleware/CORS.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../models/Production.php';
require_once __DIR__ . '/../models/ProductionUser.php';
require_once __DIR__ . '/../models/Invitation.php';
require_once __DIR__ . '/../utils/Mailer.php';

class InvitationController {

    private static function requireProductionAdmin(int $productionId): void {
        $claims = Auth::requireAuth();
        $userId = (int) $claims->sub;
        $roleName = $claims->role ?? '';

        if ($roleName === 'super_admin') {
            $production = Production::findById($productionId);
            if (!$production) {
                Response::error('Production not found', 404);
            }
            return;
        }

        $production = Production::findById($productionId);
        if (!$production) {
            Response::error('Production not found', 404);
        }

        $prodRole = ProductionUser::getRole($productionId, $userId);
        if ($prodRole !== 'admin') {
            Response::error('Admin access required on production', 403);
        }
    }

    public static function send(int $productionId): void {
        CORS::handle();
        self::requireProductionAdmin($productionId);

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['email', 'role'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $email = strtolower(trim($body['email'] ?? ''));
        $role = $body['role'] ?? 'member';
        $canComment = $body['can_comment'] ?? true;

        if (!Validator::email($email)) {
            Response::error('Invalid email address', 400);
        }
        if (!Validator::inArray($role, ['admin', 'member', 'stakeholder'])) {
            Response::error('Invalid role', 400);
        }

        $existingUser = User::findByEmail($email);
        if ($existingUser && ProductionUser::hasAccess($productionId, (int) $existingUser['id'])) {
            Response::error('User is already a team member', 400);
        }

        try {
            $token = bin2hex(random_bytes(32));
            $expiresAt = date('Y-m-d H:i:s', time() + INVITATION_EXPIRY);

            Invitation::create(
                $productionId,
                $email,
                $role,
                $canComment,
                $token,
                (int) Auth::$user->sub,
                $expiresAt
            );
        } catch (Exception $e) {
            Response::error('Failed to create invitation: ' . $e->getMessage(), 500);
        }

        $production = Production::findById($productionId);
        $inviter = User::findById((int) Auth::$user->sub);

        $mailError = null;
        try {
            $appUrl = getenv('APP_URL') ?: 'https://cnerd.us/projects/mevidireview';
            $inviteUrl = "{$appUrl}/invite/{$token}";
            Mailer::sendInvitation(
                $email,
                $inviter['name'] ?? 'A team member',
                $production['title'] ?? 'a production',
                $role,
                $inviteUrl
            );
        } catch (Exception $e) {
            $mailError = $e->getMessage();
            error_log("Invitation email failed for {$email}: " . $e->getMessage());
        }

        Response::success([
            'token' => $token,
            'email' => $email,
            'role' => $role,
            'can_comment' => $canComment,
            'expires_at' => $expiresAt,
            'production_title' => $production['title'] ?? '',
            'inviter_name' => $inviter['name'] ?? '',
            'email_sent' => $mailError === null,
            'email_error' => $mailError,
        ], $mailError ? 'Invitation created but email failed to send' : 'Invitation created and email sent', 201);
    }

    public static function getByToken(string $token): void {
        CORS::handle();
        // Public endpoint - no auth required

        try {
            $invitation = Invitation::findByToken($token);
            if (!$invitation) {
                Response::error('Invalid or expired invitation', 404);
            }

            $production = Production::findById((int) $invitation['production_id']);
            $inviter = User::findById((int) $invitation['invited_by']);

            Response::success([
                'production_title' => $production['title'] ?? '',
                'inviter_name' => $inviter['name'] ?? '',
                'role' => $invitation['role'],
                'email' => $invitation['email'],
            ], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch invitation', 500);
        }
    }

    public static function accept(string $token): void {
        CORS::handle();
        Auth::requireAuth();

        try {
            $invitation = Invitation::findByToken($token);
            if (!$invitation) {
                Response::error('Invalid or expired invitation', 404);
            }

            $userId = (int) Auth::$user->sub;
            $productionId = (int) $invitation['production_id'];

            if (strtolower($invitation['email']) !== strtolower(User::findById($userId)['email'] ?? '')) {
                Response::error('Invitation was sent to a different email address', 403);
            }

            ProductionUser::add(
                $productionId,
                $userId,
                $invitation['role'],
                (bool) $invitation['can_comment'],
                (int) $invitation['invited_by']
            );

            Invitation::accept($token);

            $production = Production::findById($productionId);
            Response::success(['production' => $production], 'Invitation accepted');
        } catch (Exception $e) {
            Response::error('Failed to accept invitation', 500);
        }
    }

    public static function getByProduction(int $productionId): void {
        CORS::handle();
        self::requireProductionAdmin($productionId);

        try {
            $invitations = Invitation::getByProduction($productionId);
            Response::success(['invitations' => $invitations], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch invitations', 500);
        }
    }

    public static function delete(int $productionId, int $invitationId): void {
        CORS::handle();
        self::requireProductionAdmin($productionId);

        try {
            $invitation = Invitation::findById($invitationId);
            if (!$invitation) {
                Response::error('Invitation not found', 404);
            }
            if ((int) $invitation['production_id'] !== $productionId) {
                Response::error('Invitation does not belong to this production', 403);
            }

            Invitation::deleteById($invitationId);
            Response::success(null, 'Invitation deleted');
        } catch (Exception $e) {
            Response::error('Failed to delete invitation', 500);
        }
    }

    public static function resend(int $productionId, int $invitationId): void {
        CORS::handle();
        self::requireProductionAdmin($productionId);

        try {
            $invitation = Invitation::findById($invitationId);
            if (!$invitation) {
                Response::error('Invitation not found', 404);
            }
            if ((int) $invitation['production_id'] !== $productionId) {
                Response::error('Invitation does not belong to this production', 403);
            }
            if ($invitation['accepted_at'] !== null) {
                Response::error('Invitation has already been accepted', 400);
            }

            $production = Production::findById($productionId);
            $inviter = User::findById((int) Auth::$user->sub);
            $appUrl = getenv('APP_URL') ?: 'https://cnerd.us/projects/mevidireview';
            $inviteUrl = "{$appUrl}/invite/{$invitation['token']}";

            Mailer::sendInvitation(
                $invitation['email'],
                $inviter['name'] ?? 'A team member',
                $production['title'] ?? 'a production',
                $invitation['role'],
                $inviteUrl
            );

            Response::success(null, 'Invitation email resent');
        } catch (MailerException $e) {
            Response::error('Failed to send email: ' . $e->getMessage(), 500);
        } catch (Exception $e) {
            Response::error('Failed to resend invitation', 500);
        }
    }
}
