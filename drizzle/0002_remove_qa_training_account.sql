-- Remove only the known synthetic QA reviewer account from the hackathon demo.
DELETE FROM account_events
WHERE target IN (SELECT user_id FROM accounts WHERE email='qa-training-be0e5da2@example.invalid' AND role='reviewer' AND name='QA Training Reviewer')
   OR actor IN (SELECT user_id FROM accounts WHERE email='qa-training-be0e5da2@example.invalid' AND role='reviewer' AND name='QA Training Reviewer');
--> statement-breakpoint
DELETE FROM app_sessions WHERE user_id IN (SELECT user_id FROM accounts WHERE email='qa-training-be0e5da2@example.invalid' AND role='reviewer' AND name='QA Training Reviewer');
--> statement-breakpoint
DELETE FROM accounts WHERE email='qa-training-be0e5da2@example.invalid' AND role='reviewer' AND name='QA Training Reviewer';
