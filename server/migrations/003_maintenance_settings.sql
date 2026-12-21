ALTER TABLE settings ADD COLUMN tagline TEXT NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN maintenance_mode INTEGER NOT NULL DEFAULT 0;
ALTER TABLE settings ADD COLUMN maintenance_message TEXT NOT NULL DEFAULT 'We are temporarily closed for maintenance. Please check back soon.';

ALTER TABLE categories ADD COLUMN icon TEXT NOT NULL DEFAULT '';
