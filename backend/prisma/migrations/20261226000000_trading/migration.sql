-- CreateTable
CREATE TABLE `trade_contacts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` VARCHAR(10) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `type` VARCHAR(20) NOT NULL,
    `contact` VARCHAR(60) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `city` VARCHAR(60) NOT NULL,
    `address` VARCHAR(200) NOT NULL,
    `gstin` VARCHAR(15) NOT NULL,
    `opening` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL,

    UNIQUE INDEX `trade_contacts_kind_name_key`(`kind`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_products` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `hsn` VARCHAR(8) NOT NULL,
    `gst` DOUBLE NOT NULL,
    `active` BOOLEAN NOT NULL,

    UNIQUE INDEX `trade_products_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_bills` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` VARCHAR(10) NOT NULL,
    `contactId` INTEGER NOT NULL,
    `date` DATE NOT NULL,
    `due` DATE NULL,
    `gst` BOOLEAN NOT NULL,
    `igst` BOOLEAN NOT NULL,
    `number` VARCHAR(40) NOT NULL,
    `series` VARCHAR(12) NULL,
    `serial` INTEGER NULL,
    `vehicle` VARCHAR(16) NOT NULL,
    `freight` INTEGER NOT NULL,
    `note` VARCHAR(200) NOT NULL,
    `cancelled` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `trade_bills_series_serial_key`(`series`, `serial`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_bill_items` (
    `billId` INTEGER NOT NULL,
    `place` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `hsn` VARCHAR(8) NOT NULL,
    `gst` DOUBLE NOT NULL,
    `bags` INTEGER NOT NULL,
    `rate` DECIMAL(8, 2) NOT NULL,

    PRIMARY KEY (`billId`, `place`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `date` DATE NOT NULL,
    `contactId` INTEGER NOT NULL,
    `amount` INTEGER NOT NULL,
    `mode` VARCHAR(20) NOT NULL,
    `reference` VARCHAR(40) NOT NULL,
    `reversesId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `trade_payments_reversesId_key`(`reversesId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trade_business` (
    `id` INTEGER NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `address` VARCHAR(200) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `gstin` VARCHAR(15) NOT NULL,
    `bank` VARCHAR(100) NOT NULL,
    `account` VARCHAR(20) NOT NULL,
    `ifsc` VARCHAR(11) NOT NULL,
    `upi` VARCHAR(100) NOT NULL,
    `terms` VARCHAR(500) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `trade_bills` ADD CONSTRAINT `trade_bills_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `trade_contacts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trade_bill_items` ADD CONSTRAINT `trade_bill_items_billId_fkey` FOREIGN KEY (`billId`) REFERENCES `trade_bills`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trade_bill_items` ADD CONSTRAINT `trade_bill_items_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `trade_products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trade_payments` ADD CONSTRAINT `trade_payments_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `trade_contacts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `trade_payments` ADD CONSTRAINT `trade_payments_reversesId_fkey` FOREIGN KEY (`reversesId`) REFERENCES `trade_payments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

