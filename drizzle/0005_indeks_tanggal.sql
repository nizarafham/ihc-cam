CREATE INDEX `audit_logs_created_at_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `inventory_ledger_created_at_idx` ON `inventory_ledger` (`created_at`);--> statement-breakpoint
CREATE INDEX `stock_requests_requested_at_idx` ON `stock_requests` (`requested_at`);--> statement-breakpoint
CREATE INDEX `stock_returns_sent_at_idx` ON `stock_returns` (`sent_at`);