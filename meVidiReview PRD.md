# meVidiReview

## Product Requirements Document (PRD)

**Status:** Active Planning / Pre-Build
**Owner:** Michael Kintner (LandWorks Services LLC)
**Build Environment:** Cursor
**Deployment Target:** Hostinger-compatible PHP + MySQL environment

---

## 1. Product Overview

meVidiReview is a collaborative video review and approval platform inspired by Frame.io, designed for agencies, freelance videographers, marketing teams, and internal creative departments that need a clean way to upload videos, collect timestamped feedback, manage project access, and centralize review activity.

The application focuses on three core outcomes:

1. Fast and reliable video uploads on lightweight hosting environments.
2. Frame-accurate collaboration between creators and stakeholders.
3. A structured review workflow that reduces confusion from email chains, text messages, and scattered revision requests.

meVidiReview is intended to run in a practical, cost-conscious hosting setup while still providing a professional user experience for modern video review.

---

## 2. Goals

### Primary Goals

* Allow administrators to create productions and upload video assets.
* Allow team members and stakeholders to leave timestamped comments tied to exact playback moments.
* Display feedback visually on the timeline and in a synchronized activity panel.
* Maintain stable playback and uploads for large media files using binary streaming.
* Provide controlled user access using role-based permissions.
* Support an extensible AI integration layer without locking the app to one model vendor.

### Secondary Goals

* Prepare for version stacking, notifications, and frame annotation.
* Keep the codebase simple enough to develop efficiently in Cursor.
* Make deployment realistic for a PHP/MySQL hosting environment.

---

## 3. Non-Goals for Version 1

To keep version 1 focused, the following are explicitly out of scope for initial release:

* Live multi-user collaborative editing.
* Full video transcoding pipeline.
* Native mobile apps.
* Advanced billing and subscription management.
* Public sharing links with watermarking.
* Enterprise SSO.

---

## 4. Target Users

### 4.1 Creative Agencies

Need a branded workspace for internal and client review cycles.

### 4.2 Freelance Videographers

Need a simple client-friendly way to upload edits and receive structured feedback.

### 4.3 Marketing Teams

Need version clarity, centralized comments, and easier approvals.

### 4.4 Internal Production Teams

Need a lightweight review platform without the complexity or cost of larger enterprise tools.

---

## 5. User Roles and Permissions

This application is intended to be a simple yet powerful video review tool with a complete end-to-end user management workflow, starting from a master Super Admin and extending through Admins, Members, and Stakeholders.

| Role          | Core Permissions                                                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Super Admin   | Full platform control, manage all users, approve accounts, manage global settings, view all productions, delete or archive any video, manage admins, manage invitations, configure platform-wide AI and security settings |
| Administrator | Create and manage productions, upload videos, invite users to productions, manage invited users within their productions, archive videos they own or manage, review comments, manage project-level access                 |
| Member        | Access assigned productions, view media, add timestamped comments, reply to comments, use project-enabled AI tools                                                                                                        |
| Stakeholder   | View assigned productions, optionally comment if enabled, otherwise view-only                                                                                                                                             |

### Super Admin Rules

* There is one default Super Admin at platform launch.
* Default Super Admin email: `mike@cnerd.us`
* Default password for initial bootstrap: `startup`
* The default password must be changed immediately on first login.
* Only one Super Admin exists at first launch.
* Additional Super Admins may be added later by the existing Super Admin.
* The Super Admin has a dedicated platform dashboard separate from the standard Admin dashboard.
* The Super Admin can control every user in the system.
* Only the Super Admin can permanently delete videos.
* Admins can archive videos but cannot permanently delete them.

### Permission Model Notes

* Permissions should be granular enough to support view-only stakeholders.
* Commenting rights should be configurable by project.
* Admin approval is required before new user accounts gain workspace access.
* Every user, including the Super Admin, must have access to a settings console where they can change their password and manage personal account settings.
* Admins can only manage users they invited into their own productions unless elevated by the Super Admin.
  ---|---|
  | Administrator | Create and delete productions, manage users, assign roles, verify accounts, configure permissions, view all comments, manage AI settings |
  | Member | Access assigned productions, view media, add timestamped comments, reply to comments, use project-enabled AI tools |
  | Stakeholder | View assigned productions, optionally comment if enabled, otherwise view-only |

### Permission Model Notes

* Permissions should be granular enough to support view-only stakeholders.
* Commenting rights should be configurable by project.
* Admin approval is required before new user accounts gain workspace access.

---

## 6. Core User Stories

### Super Admin

* As the Super Admin, I want a dedicated platform dashboard so I can oversee the entire application.
* As the Super Admin, I want to manage every user in the system so I can control access and roles globally.
* As the Super Admin, I want to permanently delete videos when necessary so media governance remains centralized.
* As the Super Admin, I want to add future Super Admins later so the platform can grow without redesign.

### Administrator

* As an administrator, I want to create a project and upload a video so my team can review it.
* As an administrator, I want to assign users to specific productions so only the right people can see them.
* As an administrator, I want to invite users by email to view and comment on productions.
* As an administrator, I want to manage the people I invited so I can control collaboration on my productions.
* As an administrator, I want to archive videos rather than delete them so records are preserved.
* As an administrator, I want to verify new accounts through the platform workflow after users confirm their email address.

### Member

* As a member, I want to pause a video and leave a comment at the current timestamp so feedback is precise.
* As a member, I want to see markers on the timeline so I know where comments are clustered.
* As a member, I want a synchronized list of comments so I can jump directly to feedback points.

### Stakeholder

* As a stakeholder, I want a simple review screen so I can watch, comment, and approve without technical friction.
* As a stakeholder, I want restricted access limited to only the projects I am involved in.
* As a stakeholder, I want to receive an email invitation with a secure link so I can access the assigned video quickly.

---

## 7. Functional Requirements

### 7.1 Authentication and Access Control

* Users can register with email, password, and verification code flow.
* Email verification is required for all users, including invited users.
* Email verification code is required for all new users.
* New accounts remain pending until administrator approval.
* The Super Admin can view and manage all user accounts platform-wide.
* Authenticated sessions persist securely.
* Role-based access is enforced on both frontend and backend.
* Every user has access to a settings console to change password and manage basic account settings.
* The system must support first-login password change enforcement for the default Super Admin account.

### 7.2 Workspace Dashboard

* The application must include two dashboard experiences:

  1. A Super Admin dashboard for platform-wide control.
  2. An Admin/User dashboard for production-level work.
* The Super Admin dashboard must provide visibility into total users, pending verifications, active productions, archived productions, invitation activity, and video management controls.
* The Admin dashboard must display active productions in a responsive card grid.
* Each card includes thumbnail, title, duration, status, and updated timestamp.
* Search and filtering should be supported for scalability.
* Display active productions in a responsive card grid.
* Each card includes thumbnail, title, duration, status, and updated timestamp.
* Search and filtering should be supported for scalability.

### 7.3 Production Creation

* Admins can create a production with title, brief, team assignment, and optional due date.
* Admins can upload one primary video asset for version 1.
* Accepted file types: MP4, MOV, WEBM.
* Admins can invite collaborators by email to specific productions.
* Invited users can be assigned role-based access such as Member or Stakeholder.
* Admins can manage the invited users for their productions.

### 7.4 Video Upload Engine

* Uploads must use raw binary via FormData.
* Upload progress must be shown in real time.
* Diagnostic upload states should be logged in a user-visible upload console.
* Files are stored in a dedicated uploads directory.
* Saved filenames must use the project ID as a prefix.
* Backend must validate MIME type, size, and extension.
* Once a video is uploaded, the Admin must be able to share the video to a user's email so they can view and make comments if permitted.
* Shared access must be tied to secure invitation or access tokens and role assignment.
* Videos can have statuses such as Active, Archived, and Deleted.
* Only the Super Admin can permanently delete a video.
* Admins can archive videos but cannot permanently delete them.

### 7.5 Review Experience

* Video player supports play, pause, seek, volume, fullscreen, and scrub bar.
* Users can create comments linked to current playback time.
* Comments are stored with timestamp in seconds plus display format.
* Timeline markers show exact positions where comments exist.
* Clicking a comment jumps the player to that timestamp.
* Clicking a marker opens or highlights associated comments.

### 7.6 Activity Feed

* Sidebar or panel shows comments in chronological order.
* Feed updates after new comments without full page refresh.
* Comments include author, timestamp, text, created date, and optional reply chain.

### 7.7 AI Assistance Layer

* AI tools must be provider-agnostic.
* Initial implementation should support pluggable adapters rather than being hard-wired to Gemini.
* Cursor is the build environment, not the runtime AI provider.
* Suggested first AI features:

  * Summarize review comments.
  * Draft revision notes.
  * Detect repeated feedback themes.
  * Generate project status summaries.

### 7.8 Admin Tools

* Approve or reject new users.
* Assign project access.
* Manage invited collaborators on owned productions.
* Archive productions or videos under Admin control.
* View project-level activity and collaboration status.

### 7.9 Super Admin Tools

* View and manage all users across the platform.
* Promote or demote user roles, including adding future Super Admins.
* View all productions across all Admin accounts.
* Permanently delete videos.
* Archive or restore videos.
* View platform-level audit logs.
* Monitor pending email verifications and account approvals.
* Manage global settings, security policies, and future platform-wide integrations.

---

## 8. Technical Architecture

### 8.1 Recommended Stack

**Frontend**

* React 19
* Tailwind CSS
* React Router 7
* Native HTML5 video element with custom overlay UI

**Backend**

* PHP 8.x REST-style endpoints
* MySQL
* Apache with .htaccess support

**Development Environment**

* Cursor for coding, scaffolding, refactoring, code review, and implementation support

**AI Layer**

* Provider abstraction service
* Optional adapters for OpenAI, Anthropic, Groq, or local model endpoints later

### 8.2 Architecture Decisions

* SPA frontend served separately or from the same domain.
* PHP handles authentication, uploads, project CRUD, comments, permissions, and AI routing.
* MySQL stores normalized relational data.
* Upload flow uses XMLHttpRequest where progress events are needed.
* JSON APIs use fetch for standard CRUD requests.

### 8.3 Suggested Folder Structure

```text
/mevidireview
  /frontend
    /src
      /components
      /pages
      /hooks
      /services
      /contexts
      /utils
  /backend
    /api
    /config
    /controllers
    /middleware
    /models
    /services
    /utils
  /uploads
  /.env
  /.htaccess
```

---

## 9. Database Design

### Core Tables

* users
* email_verifications
* roles
* projects
* project_users
* video_assets
* comments
* comment_replies
* audit_logs
* ai_requests

### Key Relationships

* A project has many video assets.
* A project has many comments.
* A user can belong to many projects through project_users.
* A comment belongs to a project, video asset, and user.
* Deleting a project should remove associated comments and uploaded file records.

### Example Data Fields

**users**

* id
* name
* email
* password_hash
* role_id
* is_email_verified
* is_admin_approved
* created_at

**projects**

* id
* title
* brief
* status
* created_by
* created_at
* updated_at

**video_assets**

* id
* project_id
* original_filename
* stored_filename
* file_path
* mime_type
* duration_seconds
* file_size
* uploaded_by
* created_at

**comments**

* id
* project_id
* video_asset_id
* user_id
* timestamp_seconds
* timestamp_label
* body
* created_at

---

## 10. Security Requirements

* Passwords must be hashed with PHP password_hash.
* Session or token validation must occur on every protected endpoint.
* Role checks must occur server-side.
* CORS must be restricted to approved origins.
* Upload validation must block executable files and unsupported formats.
* Rate limiting should be added on login, registration, invitation redemption, and AI endpoints.
* Environment secrets must never be stored in source control.
* All exposed credentials should be rotated before deployment.
* All invitations sent by email must use secure, expiring tokens.
* Email verification must be enforced before workspace access is granted.
* The default Super Admin password must be changed immediately after first login.

### Critical Note

The credentials included in the working draft must be treated as compromised because they were placed in shared plain text. They should be changed immediately and moved into a secure `.env` file that is not committed.

---

## 11. UI and UX Requirements

* Use Inter or a similar modern sans-serif typeface.
* Color direction: dark professional workspace with strong contrast.
* Dashboard should scale from mobile to ultra-wide desktop.
* Review page should prioritize video visibility and quick commenting.
* Markers must remain visually clear against the progress bar.
* Comment entry should feel instant and low friction.
* Annotation tools should be planned into layout, even if deferred from V1.

---

## 12. Performance Requirements

* Initial dashboard should load core metadata quickly before heavy assets.
* Videos should stream reliably from stored files.
* Upload progress must remain responsive for large files.
* Server timeouts and file-size limits must be tuned in PHP and hosting settings.
* Thumbnail generation can be deferred or handled through poster-frame upload in V1 if server-side ffmpeg is unavailable.

---

## 13. Success Metrics

* Upload success rate.
* Average time from upload to first stakeholder comment.
* Average number of comments per project.
* Comment-to-revision turnaround time.
* Percentage of projects completed without feedback leaving the platform.

---

## 14. Risks and Constraints

### Risks

* Shared hosting constraints may limit large-file handling.
* Video processing capabilities may vary by host.
* Large uploads can fail if PHP, Apache, or hosting limits are misconfigured.
* Timeline marker density can become cluttered on long videos.

### Constraints

* Must remain deployable in a Hostinger-compatible environment.
* Must avoid architecture that requires heavy always-on infrastructure in V1.
* Must be developed efficiently in Cursor with clear modular prompts and file boundaries.

---

## 15. Roadmap

### Version 1

* Default Super Admin bootstrap account
* Super Admin dashboard
* Auth and email verification
* User settings console with password change
* Admin approval flow
* Project dashboard
* Video upload
* Email sharing and invitation flow
* Video player
* Timestamped comments
* Timeline markers
* Activity feed
* Basic AI summaries

### Version 1.5

* Auth and email verification
* Admin approval flow
* Project dashboard
* Video upload
* Video player
* Timestamped comments
* Timeline markers
* Activity feed
* Basic AI summaries

### Version 1.5

* Comment replies
* Project search and filters
* Approval status tracking
* Enhanced audit logs

### Version 2

* Multi-version stack per project
* Drawing tools / telestrator
* Browser notifications
* Sharable external review links
* Stronger AI workflow automation

---

# Build Plan

## 1. Build Strategy

Build meVidiReview in Cursor as a modular full-stack project with clear separation between frontend, backend, database, and deployment layers.

The key principle is this:
**Cursor is the development accelerator, not the application runtime dependency.**

That means:

* Use Cursor to scaffold, refactor, test, and document.
* Do not hard-wire the product to Google Gemini.
* Build an AI provider abstraction so the app can later use OpenAI, Anthropic, Groq, or local endpoints.

---

## 2. Recommended Implementation Order

### Phase 0: Project Setup and Security

* Create repository structure.
* Add `.env.example`.
* Rotate all exposed FTP and MySQL credentials.
* Set up local dev config and production config.
* Create SQL schema and seed roles.
* Confirm PHP upload limits and writable directories.

**Deliverables**

* Clean repo structure
* Environment template
* Initial database schema
* Secure config loader

### Phase 1: Authentication and User Approval

* Build registration form.
* Build login form.
* Build email verification code workflow.
* Build admin approval workflow.
* Create role middleware.

**Deliverables**

* Auth endpoints
* Protected routes
* Pending approval UI
* Admin user approval screen

### Phase 2: Dashboard and Project CRUD

* Create dashboard layout.
* Create project creation modal/form.
* Add project cards with metadata.
* Add role-aware navigation.

**Deliverables**

* Dashboard page
* Project list API
* Project create/edit/delete flows

### Phase 3: Video Upload System

* Build upload API with FormData handling.
* Add upload progress UI with diagnostics.
* Prefix stored filenames with project ID.
* Save metadata in video_assets table.

**Deliverables**

* Stable upload endpoint
* Progress bar
* Upload console
* File validation rules

### Phase 4: Video Review Interface

* Build project review page.
* Add video player and scrub bar.
* Add timestamped comment creation.
* Add comment list with jump-to-time behavior.
* Add timeline markers.

**Deliverables**

* Review page
* Comment API
* Synced comment/timeline experience

### Phase 5: AI Assistance Layer

* Create provider interface.
* Build initial summarization endpoint.
* Add UI panel for AI-generated summaries.
* Log AI requests for debugging and cost tracking.

**Deliverables**

* AI service abstraction
* Summary feature
* Basic prompt templates

### Phase 6: Admin and Cleanup Tools

* Build user management page.
* Build project assignment page.
* Add delete workflows for comments, videos, and projects.
* Add audit logging.

**Deliverables**

* Admin console
* Assignment management
* Deletion safeguards
* Audit records

### Phase 7: QA and Deployment

* Test upload edge cases.
* Test role restrictions.
* Test long-video commenting.
* Tune PHP and MySQL settings.
* Deploy to Hostinger.

**Deliverables**

* Deployment checklist
* Production config
* QA bug list
* Launch-ready build

---

## 3. Suggested Cursor Workflow

### Recommended Cursor Usage Pattern

Use Cursor as your implementation copilot in structured passes:

1. **Architecture Pass**
   Ask Cursor to scaffold file structures, route maps, and service boundaries.

2. **Single-Feature Passes**
   Build one feature at a time: auth, uploads, comments, AI, admin.

3. **Refactor Passes**
   After each feature, have Cursor reduce duplication and improve naming consistency.

4. **Test and Validation Passes**
   Use Cursor to generate endpoint tests, validation checklists, and edge-case coverage.

5. **Deployment Pass**
   Use Cursor to produce `.htaccess`, `.env.example`, deployment notes, and host-specific configuration reminders.

### Good Cursor Prompting Style

When using Cursor, prompt with highly bounded tasks such as:

* “Build the PHP endpoint for video upload with MIME validation, size validation, and project-ID-prefixed filenames.”
* “Create a React review page with video player, comment sidebar, and synchronized timestamp markers.”
* “Refactor this auth middleware so admin approval and email verification are enforced separately.”

---

## 4. Technical Decisions to Lock Early

* Decide whether auth will use PHP sessions or token-based auth.
* Decide whether thumbnails are generated server-side or uploaded manually in V1.
* Decide whether one project supports one active video in V1 or multiple immediately.
* Decide where AI providers are configured and how failover works.
* Decide max upload size based on real Hostinger limits.

---

## 5. MVP Definition

The MVP is complete when the following are working end to end:

* A user can register, verify email, and await admin approval.
* An admin can approve the user.
* An admin can create a production.
* An admin can upload a supported video successfully.
* A member can open the production and leave timestamped comments.
* Comments appear in the activity feed and on the timeline.
* The system stores files and metadata correctly.
* AI can generate a basic project summary from comments.

---

## 6. Deployment Notes

For Hostinger deployment:

* Keep uploads outside publicly executable paths if possible.
* Lock down `.htaccess` for SPA routing and file protections.
* Increase `upload_max_filesize`, `post_max_size`, `max_execution_time`, and `max_input_time` as allowed.
* Confirm folder permissions for `/uploads`.
* Use HTTPS only.
* Keep `.env` inaccessible from the web.

---

## 7. Immediate Next Steps

1. Rotate the exposed credentials.
2. Freeze the MVP scope.
3. Approve the database schema.
4. Set the auth approach.
5. Generate the repo structure and starter files in Cursor.
6. Build Phase 1 first before touching AI.

---

## 8. Recommended AI Change from Original Draft

Replace this:

* Google Gemini API (@google/genai SDK)

With this:

* **AI Integration Layer:** Provider-agnostic abstraction built in PHP, with adapters for optional providers such as OpenAI, Anthropic, Groq, or future local models.
* **Development Workflow:** Cursor is used as the coding environment and implementation assistant for building and maintaining the application.

This gives you long-term flexibility and prevents vendor lock-in.
