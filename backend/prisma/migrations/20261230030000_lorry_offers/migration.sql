-- Lorries their owners offer on the website. Only a new table, so it does no harm if it is already there
CREATE TABLE IF NOT EXISTS `lorry_offers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `name` VARCHAR(60) NOT NULL,
    `phone` VARCHAR(10) NOT NULL,
    `lorries` INTEGER NOT NULL,
    `numbers` VARCHAR(255) NOT NULL,
    `town` VARCHAR(60) NOT NULL,
    `closed` BOOLEAN NOT NULL DEFAULT false,
    `transporterId` INTEGER NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `lorry_offers_transporterId_fkey` FOREIGN KEY (`transporterId`) REFERENCES `transporters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
