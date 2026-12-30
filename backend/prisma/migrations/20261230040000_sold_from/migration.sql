-- Which purchase the bags on a sale came from. Only a new column, so it does no harm if it is already there
ALTER TABLE `trade_bill_items` ADD COLUMN IF NOT EXISTS `purchaseId` INTEGER NULL;
ALTER TABLE `trade_bill_items` ADD CONSTRAINT `trade_bill_items_purchaseId_fkey` FOREIGN KEY IF NOT EXISTS (`purchaseId`) REFERENCES `trade_bills`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
