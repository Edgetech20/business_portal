-- Loads people ask for on the website. Only a new table, so it does no harm if it is already there
CREATE TABLE IF NOT EXISTS `order_requests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `name` VARCHAR(60) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `from` VARCHAR(60) NOT NULL,
    `to` VARCHAR(60) NOT NULL,
    `material` VARCHAR(60) NOT NULL,
    `tonnes` INTEGER NOT NULL,
    `tyres` INTEGER NOT NULL,
    `closed` BOOLEAN NOT NULL DEFAULT false,
    `tripId` INTEGER NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `order_requests_tripId_fkey` FOREIGN KEY (`tripId`) REFERENCES `trips`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
