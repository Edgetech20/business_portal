-- Freight and hire are settled between the party and the transporter. Only the brokerage, paid by the transporter, is kept.

-- First, so that it stops here if any payment from a party is on record
ALTER TABLE `payments` DROP FOREIGN KEY `payments_transporterId_fkey`;
ALTER TABLE `payments` MODIFY `transporterId` INTEGER NOT NULL;
ALTER TABLE `payments` ADD CONSTRAINT `payments_transporterId_fkey` FOREIGN KEY (`transporterId`) REFERENCES `transporters`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `payments` DROP FOREIGN KEY `payments_partyId_fkey`;
ALTER TABLE `payments` DROP COLUMN `partyId`;

-- A booking keeps the brokerage it had: its freight less its hire
ALTER TABLE `trips` ADD COLUMN `brokerage` INTEGER NOT NULL DEFAULT 0;
UPDATE `trips` SET `brokerage` = GREATEST(0, (SELECT COALESCE(SUM(`freight`), 0) FROM `loads` WHERE `loads`.`tripId` = `trips`.`id`) - `hire`) WHERE `transporterId` IS NOT NULL;
ALTER TABLE `trips` ALTER COLUMN `brokerage` DROP DEFAULT;
ALTER TABLE `trips` DROP COLUMN `hire`;
ALTER TABLE `loads` DROP COLUMN `freight`;
ALTER TABLE `parties` DROP COLUMN `opening`;
