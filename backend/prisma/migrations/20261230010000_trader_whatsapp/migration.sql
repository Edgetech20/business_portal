-- Trader has templates and sent messages too, in the same tables as Transport
ALTER TABLE `whatsapp_templates`
    ADD COLUMN `business` VARCHAR(10) NOT NULL DEFAULT 'transport',
    DROP INDEX `whatsapp_templates_name_key`,
    ADD UNIQUE INDEX `whatsapp_templates_business_name_key`(`business`, `name`);

ALTER TABLE `whatsapp_messages`
    ADD COLUMN `business` VARCHAR(10) NOT NULL DEFAULT 'transport',
    ADD COLUMN `about` VARCHAR(100) NOT NULL DEFAULT '',
    ADD COLUMN `contactId` INTEGER NULL,
    ADD COLUMN `billId` INTEGER NULL,
    MODIFY `tripId` INTEGER NULL;
UPDATE `whatsapp_messages` SET `about` = CONCAT('TB-', `tripId`);

-- AddForeignKey
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `trade_contacts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_billId_fkey` FOREIGN KEY (`billId`) REFERENCES `trade_bills`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Ready to use, and all off until someone turns them on
INSERT INTO `whatsapp_templates` (`business`, `name`, `event`, `recipient`, `phone`, `days`, `time`, `message`, `active`) VALUES
('trading', 'Invoice to customer', 'sale', 'customer', '', 0, '', 'Hello {name},\n\nYour invoice {bill} dated {date}:\n{items}\nBill total: {total}\nPending on this bill: {pending}\nPay by: {pay by}\n\n{balance}\n\n{business}', false),
('trading', 'Payment received', 'received', 'customer', '', 0, '', 'Hello {name},\n\nWe have received {amount} on {paid on} by {paid by} ({receipt}).\n\n{balance}\n\n{business}', false),
('trading', 'Payment reminder', 'pending', 'customer', '', 1, '10:00', 'Hello {name},\n\n{pending} is pending on invoice {bill} dated {date}. It was to be paid by {pay by}.\n\n{balance}\n\nPlease pay it soon.\n\n{business}', false),
('trading', 'Purchase entered', 'purchase', 'supplier', '', 0, '', 'Hello {name},\n\nWe have entered your bill {bill} dated {date}:\n{items}\nBill total: {total}\n\n{balance}\n\n{business}', false),
('trading', 'Payment to supplier', 'paid', 'supplier', '', 0, '', 'Hello {name},\n\nWe have paid you {amount} on {paid on} by {paid by} ({receipt}).\n\n{balance}\n\n{business}', false);
